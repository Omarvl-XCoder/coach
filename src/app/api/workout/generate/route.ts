import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { WorkoutPlanJsonSchema } from "@/lib/schemas/workout";
import { BASELINE_EXCEL_WORKOUT } from "@/lib/domain/baseline-workout";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { data: plan } = await supabase
    .from("workout_plans")
    .select("*")
    .eq("user_id", user.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  return NextResponse.json({ plan });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "baseline" ? "baseline" : "gemini";

  const [{ data: profile }, { data: latestPlan }] = await Promise.all([
    supabase.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("workout_plans")
      .select("version")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (!profile) {
    return NextResponse.json(
      { error: "Primero completa tu perfil en /onboarding." },
      { status: 400 }
    );
  }

  const nextVersion = (latestPlan?.version ?? 0) + 1;

  try {
    let planJson = BASELINE_EXCEL_WORKOUT;
    let motivo = "Rutina base importada de tu archivo Excel (Rutina24-agosto-2026).";

    if (mode === "gemini") {
      const prompt = `
Diseña una rutina semanal personalizada para este perfil completo:
${JSON.stringify(profile, null, 2)}

Requisitos obligatorios:
- Exactamente ${profile.dias_por_semana} días de entrenamiento (usando nombres en español: Lunes, Martes, Miércoles, Jueves, Viernes, Sábado o Domingo).
- Cada sesión debe caber en ~${profile.minutos_por_sesion} minutos con el equipo disponible.
- Si hay lesiones ("${profile.lesiones || "ninguna"}"), sustituye cualquier ejercicio riesgoso y explícalo en "sustituciones_por_lesiones" y en "nota_lesion".
- Incluye calentamiento de 5 a 10 minutos, descanso en segundos, RIR objetivo, alternativa si el equipo está ocupado y una regla clara de progresión (cuándo subir peso, repeticiones o hacer descarga).

Devuelve ÚNICAMENTE un JSON con esta forma exacta:
{
  "division": "string",
  "motivo_division": "string",
  "calentamiento_general": "string",
  "regla_progresion": "string",
  "sustituciones_por_lesiones": "string",
  "dias": [
    {
      "dia": "Lunes",
      "enfoque": "string",
      "calentamiento": ["string", "string"],
      "ejercicios": [
        {
          "grupo_muscular": "string",
          "ejercicio": "string",
          "series": 3,
          "repeticiones": "8-12",
          "descanso_seg": 90,
          "rir_objetivo": "1-2",
          "alternativa_equipo_ocupado": "string",
          "nota_lesion": ""
        }
      ]
    }
  ]
}
`.trim();

      planJson = await generateStructuredJson(prompt, WorkoutPlanJsonSchema);
      motivo = "Rutina generada con Gemini a partir de tu perfil completo.";
    }

    const { data: saved, error } = await supabase
      .from("workout_plans")
      .insert({
        user_id: user.id,
        version: nextVersion,
        division: planJson.division,
        json_plan: planJson,
        motivo_del_cambio: motivo,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ plan: saved });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error generando rutina.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = WorkoutPlanJsonSchema.safeParse(body.plan);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join(" | "),
      },
      { status: 400 }
    );
  }

  const { data: latestPlan } = await supabase
    .from("workout_plans")
    .select("version")
    .eq("user_id", user.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersion = (latestPlan?.version ?? 0) + 1;
  const motivo =
    typeof body.motivo === "string" && body.motivo.trim()
      ? body.motivo.trim()
      : "Edición manual de ejercicio en rutina.";

  const { data: saved, error } = await supabase
    .from("workout_plans")
    .insert({
      user_id: user.id,
      version: nextVersion,
      division: parsed.data.division,
      json_plan: parsed.data,
      motivo_del_cambio: motivo,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ plan: saved });
}