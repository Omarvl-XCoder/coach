import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  WeeklyCheckinInputSchema,
  AdjustmentAiResponseSchema,
} from "@/lib/schemas/checkin";
import {
  evaluateWeeklyCheckin,
  reduceWorkoutVolume20Pct,
  type CheckinRecord,
  type SimpleWorkoutLog,
} from "@/lib/domain/adjustments";
import type { Objetivo } from "@/lib/domain/nutrition";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";
import { generateStructuredJson } from "@/lib/ai/gemini";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = WeeklyCheckinInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const input = parsed.data;

  const [
    { data: profile },
    { data: prevCheckins },
    { data: logs },
    { data: latestTarget },
    { data: latestWorkout },
  ] = await Promise.all([
    supabase.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("weekly_checkins")
      .select("*")
      .eq("user_id", user.id)
      .order("semana", { ascending: true })
      .limit(12),
    supabase
      .from("workout_logs")
      .select("fecha, ejercicio, peso_kg, repeticiones")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .limit(300),
    supabase
      .from("nutrition_targets")
      .select("*")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_plans")
      .select("*")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!profile) {
    return NextResponse.json(
      { error: "Completa tu perfil en /onboarding antes de registrar check-ins." },
      { status: 400 }
    );
  }

  const historyAsc: CheckinRecord[] = [
    ...((prevCheckins ?? []) as CheckinRecord[]),
    {
      semana: input.semana,
      peso_promedio: input.peso_promedio,
      adherencia_dieta_pct: input.adherencia_dieta_pct,
      energia: input.energia,
      sueno: input.sueno,
      notas: input.notas,
    },
  ];

  const evaluation = evaluateWeeklyCheckin({
    objetivo: profile.objetivo as Objetivo,
    historyAsc,
    workoutLogs: (logs ?? []) as SimpleWorkoutLog[],
  });

  // 1. Guardar weekly_checkin
  const { data: savedCheckin, error: checkinErr } = await supabase
    .from("weekly_checkins")
    .insert({
      user_id: user.id,
      semana: input.semana,
      peso_promedio: input.peso_promedio,
      cintura_cm: input.cintura_cm ?? null,
      cadera_cm: input.cadera_cm ?? null,
      brazo_cm: input.brazo_cm ?? null,
      adherencia_dieta_pct: input.adherencia_dieta_pct,
      energia: input.energia,
      sueno: input.sueno,
      hambre: input.hambre,
      notas: input.notas,
      alerta_medica: evaluation.alerta_medica.hasAlert,
    })
    .select()
    .single();

  if (checkinErr) {
    return NextResponse.json({ error: checkinErr.message }, { status: 500 });
  }

  // 2. Actualizar bandera de seguridad si hubo alerta médica
  if (evaluation.pausar_aumentos_carga !== Boolean(profile.pausa_aumentos_carga)) {
    await supabase
      .from("profile")
      .update({
        pausa_aumentos_carga: evaluation.pausar_aumentos_carga,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);
  }

  let explicacionAi: string | null = null;
  let aiExerciseSwap: {
    ejercicio_anterior: string;
    ejercicio_nuevo: string;
    series: number;
    repeticiones: string;
    motivo: string;
  } | null = null;

  // 3. Si hubo ajustes disparados en código, pedir a Gemini solo la explicación y el cambio puntual
  if (evaluation.ajustes.length > 0 && process.env.GOOGLE_API_KEY) {
    try {
      const stalledAdj = evaluation.ajustes.find((a) => a.tipo === "ejercicio");
      const prompt = `
El usuario acaba de registrar su check-in semanal (objetivo: ${profile.objetivo}, lesiones: "${profile.lesiones || "ninguna"}").
Reglas activadas automáticamente por sus datos reales:
${JSON.stringify(evaluation.ajustes, null, 2)}

Redacta una explicación breve y clara (2-4 oraciones) explicando por qué se hizo cada ajuste.
${
  stalledAdj?.ejercicio_estancado
    ? `Además propón un reemplazo o cambio de esquema concreto para "${stalledAdj.ejercicio_estancado}" en reemplazo_ejercicio.`
    : 'Deja "reemplazo_ejercicio" en null.'
}

Devuelve ÚNICAMENTE un JSON con esta forma:
{
  "explicacion_general": "string",
  "reemplazo_ejercicio": null
}
`.trim();

      const aiRes = await generateStructuredJson(
        prompt,
        AdjustmentAiResponseSchema
      );
      explicacionAi = aiRes.explicacion_general;
      aiExerciseSwap = aiRes.reemplazo_ejercicio ?? null;
    } catch {
      explicacionAi =
        "Ajustes aplicados automáticamente en código según tus registros de progreso.";
    }
  }

  // 4. Aplicar solo la parte del plan que cambió
  const calAdj = evaluation.ajustes.find((a) => a.tipo === "calorias");
  if (calAdj?.delta_calorias && latestTarget) {
    const newCalories = Math.max(1500, latestTarget.calorias + calAdj.delta_calorias);
    const deltaCarbs = Math.round(calAdj.delta_calorias / 4);
    const newCarbs = Math.max(50, latestTarget.carbohidratos_g + deltaCarbs);

    await supabase.from("nutrition_targets").insert({
      user_id: user.id,
      calorias: newCalories,
      proteina_g: latestTarget.proteina_g,
      grasa_g: latestTarget.grasa_g,
      carbohidratos_g: newCarbs,
      formula_usada: `Ajuste automático (${calAdj.delta_calorias > 0 ? "+" : ""}${calAdj.delta_calorias} kcal sobre ${latestTarget.calorias})`,
    });
  }

  const volAdj = evaluation.ajustes.find((a) => a.tipo === "volumen");
  const exAdj = evaluation.ajustes.find((a) => a.tipo === "ejercicio");

  if ((volAdj || exAdj) && latestWorkout) {
    let updatedPlan = latestWorkout.json_plan as WorkoutPlanJson;
    const reasons: string[] = [];

    if (volAdj) {
      updatedPlan = reduceWorkoutVolume20Pct(updatedPlan);
      reasons.push("Reducción de volumen semanal 20% por baja energía/sueño.");
    }

    if (exAdj?.ejercicio_estancado) {
      updatedPlan = {
        ...updatedPlan,
        dias: updatedPlan.dias.map((d) => ({
          ...d,
          ejercicios: d.ejercicios.map((ex) => {
            if (ex.ejercicio !== exAdj.ejercicio_estancado) return ex;
            if (aiExerciseSwap) {
              return {
                ...ex,
                ejercicio: aiExerciseSwap.ejercicio_nuevo,
                series: aiExerciseSwap.series,
                repeticiones: aiExerciseSwap.repeticiones,
              };
            }
            return {
              ...ex,
              ejercicio: ex.alternativa_equipo_ocupado,
            };
          }),
        })),
      };
      reasons.push(
        `Cambio de ejercicio estancado (${exAdj.ejercicio_estancado}).`
      );
    }

    await supabase.from("workout_plans").insert({
      user_id: user.id,
      version: latestWorkout.version + 1,
      division: updatedPlan.division,
      json_plan: updatedPlan,
      motivo_del_cambio: reasons.join(" "),
    });
  }

  // 5. Registrar cada ajuste en tabla adjustments
  const savedAdjustments = [];
  for (const adj of evaluation.ajustes) {
    const detalleFinal =
      adj.tipo === "ejercicio" && aiExerciseSwap
        ? `${adj.detalle} Nuevo: ${aiExerciseSwap.ejercicio_nuevo} (${aiExerciseSwap.series}×${aiExerciseSwap.repeticiones}).`
        : adj.detalle;

    const { data: row } = await supabase
      .from("adjustments")
      .insert({
        user_id: user.id,
        tipo: adj.tipo,
        detalle: detalleFinal,
        dato_que_lo_motivo: adj.dato_que_lo_motivo,
      })
      .select()
      .single();

    if (row) savedAdjustments.push(row);
  }

  return NextResponse.json({
    checkin: savedCheckin,
    evaluation,
    explicacion_ai: explicacionAi,
    adjustments_saved: savedAdjustments,
  });
}