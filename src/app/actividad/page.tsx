import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/nav/BottomNav";
import { AnimatedContent } from "@/components/motion/AnimatedContent";
import { SectionCard } from "@/components/ui/Surface";
import { ActivityDashboardClient } from "@/components/health/ActivityDashboardClient";
import { HEALTH_TABLE, userTimeZone } from "@/lib/health/store";
import type { HealthWorkoutRow } from "@/lib/health/types";
import {
  buildWeeklyCoachSnapshot,
  type CheckinLike,
  type DailyMetricRow,
  type FoodLogLike,
  type WeightLogLike,
  type WeeklyReviewRow,
  type WorkoutSetLike,
} from "@/lib/domain/weekly-coach";
import { computeReadinessAndLoad } from "@/lib/domain/readiness";
import type { WorkoutLike } from "@/lib/domain/health";

function isoDaysAgo(todayIso: string, days: number): string {
  const d = new Date(`${todayIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

function isMissingTableErr(err: { code?: string; message?: string } | null): boolean {
  return Boolean(err && (err.code === "42P01" || err.code === "PGRST205"));
}

export default async function ActividadPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const timeZone = userTimeZone();
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  const sinceIso = isoDaysAgo(todayIso, 90);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://tu-app.vercel.app";
  const hasIngestToken = Boolean(
    process.env.HEALTH_INGEST_TOKEN && process.env.HEALTH_INGEST_TOKEN.length >= 16
  );
  const hasGeminiKey = Boolean(process.env.GOOGLE_API_KEY);

  const [
    { data: healthData, error: healthErr },
    { data: dailyData, error: dailyErr },
    { data: reviewsData, error: reviewsErr },
    { data: profile },
    { data: target },
    { data: foodData },
    { data: weightData },
    { data: gymData },
    { data: latestCheckin },
  ] = await Promise.all([
    supabase
      .from(HEALTH_TABLE)
      .select(
        "id, external_id, tipo, tipo_original, fecha, inicio, fin, duracion_seg, kcal_activas, kcal_basales, distancia_km, pasos, fc_promedio, fc_min, fc_max, fuente, origen"
      )
      .eq("user_id", user.id)
      .order("inicio", { ascending: false })
      .limit(200),
    supabase
      .from("health_daily_metrics")
      .select("*")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso)
      .order("fecha", { ascending: false }),
    supabase
      .from("weekly_reviews")
      .select("*")
      .eq("user_id", user.id)
      .order("semana", { ascending: false })
      .limit(12),
    supabase
      .from("profile")
      .select("edad, objetivo, meta_medible, fecha_meta")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("nutrition_targets")
      .select("calorias, proteina_g")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("food_logs")
      .select("fecha, calorias, proteina_g, carbohidratos_g, grasa_g")
      .eq("user_id", user.id)
      .gte("fecha", sinceIso),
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
      .select("semana, peso_promedio, adherencia_dieta_pct, energia, sueno, notas")
      .eq("user_id", user.id)
      .order("semana", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const missingHealthTable = isMissingTableErr(healthErr);
  const otherDbError = healthErr && !missingHealthTable ? healthErr : null;
  const missingIntelligenceTables =
    isMissingTableErr(dailyErr) || isMissingTableErr(reviewsErr);

  const workouts: HealthWorkoutRow[] = (healthData ?? []).map((row) => ({
    ...row,
    kcal_activas: row.kcal_activas !== null ? Number(row.kcal_activas) : null,
    kcal_basales: row.kcal_basales !== null ? Number(row.kcal_basales) : null,
    distancia_km: row.distancia_km !== null ? Number(row.distancia_km) : null,
    fc_promedio: row.fc_promedio !== null ? Number(row.fc_promedio) : null,
    fc_min: row.fc_min !== null ? Number(row.fc_min) : null,
    fc_max: row.fc_max !== null ? Number(row.fc_max) : null,
    fc_muestras: null,
  }));

  const dailyMetrics: DailyMetricRow[] = (dailyData ?? []).map((m) => ({
    fecha: m.fecha,
    kcal_entreno: m.kcal_entreno !== null ? Number(m.kcal_entreno) : null,
    kcal_activas_dia: m.kcal_activas_dia !== null ? Number(m.kcal_activas_dia) : null,
    minutos_entreno: m.minutos_entreno !== null ? Number(m.minutos_entreno) : null,
    pasos: m.pasos !== null ? Number(m.pasos) : null,
    fc_entreno_promedio:
      m.fc_entreno_promedio !== null ? Number(m.fc_entreno_promedio) : null,
    fc_entreno_max: m.fc_entreno_max !== null ? Number(m.fc_entreno_max) : null,
    sueno_horas: m.sueno_horas !== null ? Number(m.sueno_horas) : null,
    sueno_score: m.sueno_score !== null ? Number(m.sueno_score) : null,
    sueno_profundo_min: m.sueno_profundo_min !== null ? Number(m.sueno_profundo_min) : null,
    sueno_rem_min: m.sueno_rem_min !== null ? Number(m.sueno_rem_min) : null,
    hrv_ms: m.hrv_ms !== null ? Number(m.hrv_ms) : null,
    fc_reposo: m.fc_reposo !== null ? Number(m.fc_reposo) : null,
    vo2_max: m.vo2_max !== null ? Number(m.vo2_max) : null,
    spo2_pct: m.spo2_pct !== null ? Number(m.spo2_pct) : null,
    readiness_score: m.readiness_score !== null ? Number(m.readiness_score) : null,
    fuente: m.fuente ?? null,
    notas: m.notas ?? null,
  }));

  const gymLogs = (gymData ?? []) as WorkoutSetLike[];
  const snapshot = buildWeeklyCoachSnapshot({
    todayIso,
    weeks: 12,
    workouts: workouts as WorkoutLike[],
    dailyMetrics,
    foodLogs: (foodData ?? []) as FoodLogLike[],
    weights: (weightData ?? []) as WeightLogLike[],
    workoutLogs: gymLogs,
  });

  const readiness = computeReadinessAndLoad({
    todayIso,
    edad: profile?.edad ? Number(profile.edad) : null,
    workouts: workouts as WorkoutLike[],
    dailyMetrics,
    workoutLogs: gymLogs,
    latestCheckin: (latestCheckin as CheckinLike | null) ?? null,
  });

  const reviews = (reviewsData ?? []) as WeeklyReviewRow[];

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] pb-28">
      <BottomNav />
      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-5">
        {missingHealthTable || otherDbError ? (
          <AnimatedContent>
            <SectionCard className="space-y-3">
              <h1 className="display-title text-xl text-white">
                {missingHealthTable
                  ? "Falta crear o recargar la tabla en Supabase"
                  : "Error al consultar health_workouts"}
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">
                {missingHealthTable ? (
                  <>
                    Ejecuta el script{" "}
                    <code className="text-white">
                      supabase/migrations/20261211_health_workouts.sql
                    </code>{" "}
                    en Supabase → SQL Editor y recarga esta pantalla.
                  </>
                ) : (
                  <>Revisa permisos RLS / GRANT en Supabase.</>
                )}
              </p>
              {healthErr && (
                <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 font-mono text-[11px] text-[var(--accent-warning)]">
                  [{healthErr.code || "ERR"}] {healthErr.message}
                </p>
              )}
            </SectionCard>
          </AnimatedContent>
        ) : (
          <AnimatedContent>
            <ActivityDashboardClient
              workouts={workouts}
              snapshot={snapshot}
              readiness={readiness}
              reviews={reviews}
              goal={
                profile
                  ? {
                      objetivo: profile.objetivo,
                      meta_medible: profile.meta_medible,
                      fecha_meta: profile.fecha_meta,
                    }
                  : null
              }
              targetCalories={target?.calorias ? Number(target.calorias) : null}
              targetProtein={target?.proteina_g ? Number(target.proteina_g) : null}
              hasGeminiKey={hasGeminiKey}
              missingIntelligenceTables={missingIntelligenceTables}
              todayIso={todayIso}
              timeZone={timeZone}
              appUrl={appUrl}
              hasIngestToken={hasIngestToken}
            />
          </AnimatedContent>
        )}
      </main>
    </div>
  );
}
