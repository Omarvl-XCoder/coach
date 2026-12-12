import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { WeeklyReviewAiSchema } from "@/lib/schemas/coach-review";
import {
  buildWeeklyCoachSnapshot,
  type DailyMetricRow,
  type FoodLogLike,
  type WeightLogLike,
  type WorkoutSetLike,
} from "@/lib/domain/weekly-coach";
import { HEALTH_TABLE, userTimeZone } from "@/lib/health/store";
import type { WorkoutLike } from "@/lib/domain/health";

export const REVIEWS_TABLE = "weekly_reviews";
const DAILY_TABLE = "health_daily_metrics";

function isoDaysAgo(todayIso: string, days: number): string {
  const d = new Date(`${todayIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from(REVIEWS_TABLE)
    .select("*")
    .eq("user_id", user.id)
    .order("semana", { ascending: false })
    .limit(12);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ reviews: data ?? [] });
}

export async function POST(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return NextResponse.json(
      { error: "Falta GOOGLE_API_KEY para generar la evaluación con Gemini." },
      { status: 500 }
    );
  }

  const tz = userTimeZone();
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const sinceIso = isoDaysAgo(todayIso, 84); // 12 semanas

  const [
    { data: profile },
    { data: latestTarget },
    { data: latestPlan },
    { data: workouts },
    { data: dailyMetrics },
    { data: foodLogs },
    { data: weights },
    { data: workoutLogs },
    { data: checkins },
  ] = await Promise.all([
    supabase.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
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
    supabase
      .from(HEALTH_TABLE)
      .select("id, tipo, fecha, duracion_seg, kcal_activas, distancia_km, fc_promedio, fc_max")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: false }),
    supabase
      .from(DAILY_TABLE)
      .select("*")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: false }),
    supabase
      .from("food_logs")
      .select("fecha, calorias, proteina_g, carbohidratos_g, grasa_g")
      .eq("user_id", user.id)
      .gte("fecha", isoDaysAgo(todayIso, 28)),
    supabase
      .from("daily_weights")
      .select("fecha, peso_kg")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: true }),
    supabase
      .from("workout_logs")
      .select("fecha, ejercicio, serie, peso_kg, unidad_carga, repeticiones, rir")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: true }),
    supabase
      .from("weekly_checkins")
      .select("semana, peso_promedio, adherencia_dieta_pct, energia, sueno, hambre, notas")
      .eq("user_id", user.id)
      .order("semana", { ascending: false })
      .limit(4),
  ]);

  if (!profile) {
    return NextResponse.json(
      { error: "Completa primero tu perfil en Onboarding." },
      { status: 400 }
    );
  }

  const snapshot = buildWeeklyCoachSnapshot({
    todayIso,
    weeks: 8,
    workouts: (workouts ?? []).map((w) => ({
      id: w.id,
      tipo: w.tipo,
      fecha: w.fecha,
      duracion_seg: Number(w.duracion_seg),
      kcal_activas: w.kcal_activas !== null ? Number(w.kcal_activas) : null,
      distancia_km: w.distancia_km !== null ? Number(w.distancia_km) : null,
      fc_promedio: w.fc_promedio !== null ? Number(w.fc_promedio) : null,
      fc_max: w.fc_max !== null ? Number(w.fc_max) : null,
    })) as WorkoutLike[],
    dailyMetrics: (dailyMetrics ?? []) as DailyMetricRow[],
    foodLogs: (foodLogs ?? []) as FoodLogLike[],
    weights: (weights ?? []) as WeightLogLike[],
    workoutLogs: (workoutLogs ?? []) as WorkoutSetLike[],
  });

  const planExercises = latestPlan?.json_plan?.dias
    ? latestPlan.json_plan.dias.flatMap(
        (d: { dia: string; ejercicios: Array<{ ejercicio: string; series: number; repeticiones: string }> }) =>
          d.ejercicios.map((e) => `${d.dia}: ${e.ejercicio} (${e.series}x${e.repeticiones})`)
      )
    : [];

  const prompt = `
Evalúa la semana actual (${snapshot.semana_actual} a ${snapshot.hoy}) de este usuario y genera recomendaciones accionables y basadas exclusivamente en sus datos reales.

PERFIL Y METAS:
- Objetivo: ${profile.objetivo}
- Meta medible: ${profile.meta_medible} (fecha meta: ${profile.fecha_meta})
- Lesiones: ${profile.lesiones || "ninguna"}
- Pausa aumentos de carga activa: ${Boolean(profile.pausa_aumentos_carga)}
- Meta nutricional vigente: ${latestTarget ? `${latestTarget.calorias} kcal (P:${latestTarget.proteina_g}g / C:${latestTarget.carbohidratos_g}g / G:${latestTarget.grasa_g}g)` : "sin meta definida"}

RESUMEN COMPARATIVO (Esta semana vs semana pasada vs prom 4 semanas):
${JSON.stringify({
  esta_semana: snapshot.esta_semana,
  semana_pasada: snapshot.semana_pasada,
  promedio_4_semanas: snapshot.promedio_4_semanas,
})}

DÍA POR DÍA DE ESTA SEMANA:
${JSON.stringify(snapshot.dias_semana_actual)}

PROGRESIÓN DE FUERZA POR EJERCICIO (cargas reales):
${JSON.stringify(snapshot.progresion_fuerza)}

ÚLTIMOS CHECK-INS SEMANALES (energía, sueño, adherencia, notas):
${JSON.stringify(checkins ?? [])}

RUTINA ACTUAL:
${planExercises.join(" | ") || "Sin rutina cargada"}

INSTRUCCIONES DE EVALUACIÓN:
1. Analiza si el progreso de peso, calorías comidas vs gastadas en entrenos, progresión de cargas y recuperación (sueño, energía, HRV si existe) van alineados con su objetivo (${profile.objetivo}).
2. Si "Pausa aumentos de carga activa" es true, PROHIBIDO recomendar subir carga o subir series (recomienda mantener o descargar).
3. En "recomendacion_calorias": decide si subir, bajar (máx +-300 kcal) o mantener, indicando exactamente qué macro ajustar ("carbohidratos", "grasas", "proteina" o "ninguno") y cuántos gramos.
4. En "recomendacion_entrenamiento": decide si conviene "subir_serie" (+1 serie en ejercicios concretos que estén respondiendo bien), "subir_carga", "mantener", "descargar" (si sueño/energía < 5 o fatiga), o "cambiar_ejercicio" (si alguno lleva 3+ sesiones estancado). Usa nombres EXACTOS de ejercicios de la rutina actual cuando los listes en "ejercicios_ajustar".
5. Sé concreto, directo y honesto: si faltan datos (ej. pocos días de comida registrada), menciónalo sin inventar cifras.

Devuelve ÚNICAMENTE JSON válido con esta estructura exacta:
{
  "veredicto": "progresando | estable | fatiga | estancado",
  "score_semana": 0-100,
  "resumen_ejecutivo": "2-3 oraciones directas",
  "analisis_fuerza": "análisis de sus marcas, series y ejercicios",
  "analisis_nutricion": "análisis de kcal/proteína vs gasto de entrenos y peso",
  "analisis_recuperacion": "análisis de sueño, energía, pulso/HRV",
  "recomendacion_calorias": {
    "accion": "subir | bajar | mantener",
    "delta_kcal": 0,
    "macro_objetivo": "carbohidratos | grasas | proteina | ninguno",
    "delta_gramos": 0,
    "motivo": "razón concreta"
  },
  "recomendacion_entrenamiento": {
    "accion": "subir_serie | subir_carga | mantener | descargar | cambiar_ejercicio",
    "detalle": "explicación clara del ajuste semanal",
    "ejercicios_ajustar": [
      {
        "ejercicio": "nombre exacto del ejercicio",
        "cambio": "ej. +1 serie (4 → 5)",
        "delta_series": 1,
        "ejercicio_nuevo": null,
        "motivo": "por qué"
      }
    ]
  }
}
`.trim();

  try {
    const ai = await generateStructuredJson(prompt, WeeklyReviewAiSchema);

    const { data: saved, error: saveErr } = await supabase
      .from(REVIEWS_TABLE)
      .upsert(
        {
          user_id: user.id,
          semana: snapshot.semana_actual,
          veredicto: ai.veredicto,
          score_semana: ai.score_semana,
          resumen_ejecutivo: ai.resumen_ejecutivo,
          analisis_fuerza: ai.analisis_fuerza,
          analisis_nutricion: ai.analisis_nutricion,
          analisis_recuperacion: ai.analisis_recuperacion,
          recomendacion_calorias: ai.recomendacion_calorias,
          recomendacion_entrenamiento: ai.recomendacion_entrenamiento,
          datos_snapshot: snapshot,
          aplicado_calorias: false,
          aplicado_rutina: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,semana" }
      )
      .select()
      .single();

    if (saveErr) {
      return NextResponse.json({ error: saveErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, review: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error generando evaluación con Gemini" },
      { status: 500 }
    );
  }
}
