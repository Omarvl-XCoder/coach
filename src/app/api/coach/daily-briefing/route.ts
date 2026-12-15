import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { DailyBriefingAiSchema } from "@/lib/schemas/coach-review";
import { computeReadinessAndLoad } from "@/lib/domain/readiness";
import { DAILY_METRICS_TABLE, HEALTH_TABLE, userTimeZone } from "@/lib/health/store";
import type { WorkoutLike } from "@/lib/domain/health";
import type {
  CheckinLike,
  DailyMetricRow,
  WorkoutSetLike,
} from "@/lib/domain/weekly-coach";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";

const WEEKDAY_MAP: Record<string, string> = {
  monday: "Lunes",
  tuesday: "Martes",
  wednesday: "Miércoles",
  thursday: "Jueves",
  friday: "Viernes",
  saturday: "Sábado",
  sunday: "Domingo",
};

function isoDaysAgo(todayIso: string, days: number): string {
  const d = new Date(`${todayIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export async function POST(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return NextResponse.json(
      { error: "Falta GOOGLE_API_KEY para generar el briefing diario con Gemini." },
      { status: 500 }
    );
  }

  const tz = userTimeZone();
  const now = new Date();
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(now);
  const weekdayEn = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "long",
  })
    .format(now)
    .toLowerCase();
  const todayName = WEEKDAY_MAP[weekdayEn] || "Lunes";
  const sinceIso = isoDaysAgo(todayIso, 65);

  const [
    { data: profile },
    { data: target },
    { data: latestPlan },
    { data: workouts },
    { data: dailyMetrics },
    { data: workoutLogs },
    { data: latestCheckin },
  ] = await Promise.all([
    supabase.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("nutrition_targets")
      .select("calorias, proteina_g, carbohidratos_g, grasa_g")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("workout_plans")
      .select("json_plan")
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
      .from(DAILY_METRICS_TABLE)
      .select("*")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: false }),
    supabase
      .from("workout_logs")
      .select("fecha, ejercicio, serie, peso_kg, repeticiones")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso),
    supabase
      .from("weekly_checkins")
      .select("semana, peso_promedio, adherencia_dieta_pct, energia, sueno, notas")
      .eq("user_id", user.id)
      .order("semana", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const readiness = computeReadinessAndLoad({
    todayIso,
    edad: profile?.edad ? Number(profile.edad) : null,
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
    workoutLogs: (workoutLogs ?? []) as WorkoutSetLike[],
    latestCheckin: (latestCheckin as CheckinLike | null) ?? null,
  });

  const planJson = latestPlan?.json_plan as WorkoutPlanJson | undefined;
  const todayPlanDay = planJson?.dias?.find(
    (d) => d.dia.toLowerCase() === todayName.toLowerCase()
  );

  const rutinaHoyResumen = todayPlanDay
    ? `${todayPlanDay.enfoque}: ${todayPlanDay.ejercicios
        .map((e) => `${e.ejercicio} (${e.series}x${e.repeticiones})`)
        .join(", ")}`
    : "Día de descanso o cardio ligero según rutina";

  const prompt = `
Genera el Briefing Diario de entrenamiento y recuperación para HOY (${todayName} ${todayIso}).

PERFIL Y SEGURIDAD:
- Objetivo: ${profile?.objetivo ?? "salud"}
- Lesiones: ${profile?.lesiones || "ninguna"}
- Pausa de aumentos de carga activa: ${Boolean(profile?.pausa_aumentos_carga)}
- Meta diaria: ${target ? `${target.calorias} kcal (P:${target.proteina_g}g / C:${target.carbohidratos_g}g / G:${target.grasa_g}g)` : "sin meta"}

ESTADO FISIOLÓGICO CALCULADO EN CÓDIGO:
- Readiness Score: ${readiness.readiness_score ?? "sin datos suficientes"}/100 (veredicto base: ${readiness.veredicto})
- Fitness (CTL 42d): ${readiness.ctl} | Fatiga (ATL 7d): ${readiness.atl} | Forma (TSB): ${readiness.tsb} (${readiness.forma_estado})
- Ratio ACWR: ${readiness.acwr ?? "N/A"} | Carga últimos 7d: ${readiness.carga_7d}
- Sueño último: ${readiness.sueno_ultimo_h ?? "N/A"}h | Promedio 7d: ${readiness.sueno_prom_7d_h ?? "N/A"}h | Deuda 7d: ${readiness.deuda_sueno_7d_h ?? "N/A"}h
- HRV actual: ${readiness.hrv_actual ?? "N/A"} ms (base 14d: ${readiness.hrv_baseline_14d ?? "N/A"} ms, delta: ${readiness.hrv_delta_pct ?? "N/A"}%)
- FC reposo actual: ${readiness.fc_reposo_actual ?? "N/A"} lpm (base 14d: ${readiness.fc_reposo_baseline_14d ?? "N/A"} lpm)
- Factores detallados: ${JSON.stringify(readiness.factores)}

RUTINA PROGRAMADA PARA HOY (${todayName}):
${rutinaHoyResumen}

INSTRUCCIONES:
1. Sé específico al día de hoy y a la rutina programada (ej. si toca pierna y el TSB/sueño están bajos, sugiere quitar 1 serie o mantener RIR 2-3; si el Readiness es >=80 y no hay pausa médica, sugiere buscar PR o progresión controlada).
2. Si "Pausa de aumentos de carga activa" es true, PROHIBIDO recomendar subir peso o buscar récords.
3. Si faltan métricas biométricas (HRV, sueño), díselo brevemente en señales clave sin inventar números.

Devuelve ÚNICAMENTE JSON válido:
{
  "titular": "Frase directa de 6-15 palabras resumiendo cómo encarar hoy",
  "veredicto": "apretar | normal | moderar | descansar",
  "recomendacion_entreno": "Cómo ejecutar exactamente la sesión de hoy",
  "recomendacion_nutricion": "Enfoque práctico de calorías/carbos/hidratación para hoy",
  "recomendacion_recuperacion": "Consejo concreto para dormir/recuperar esta noche",
  "senales_clave": ["2 a 4 puntos cortos basados en los datos reales"]
}
`.trim();

  try {
    const briefing = await generateStructuredJson(prompt, DailyBriefingAiSchema);
    return NextResponse.json({
      ok: true,
      fecha: todayIso,
      dia: todayName,
      rutina_hoy: todayPlanDay?.enfoque ?? "Descanso",
      readiness,
      briefing,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error generando briefing diario" },
      { status: 500 }
    );
  }
}
