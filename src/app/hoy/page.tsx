import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/nav/BottomNav";
import {
  TodayWorkoutClient,
  type WorkoutLogRow,
  type WorkoutSessionRow,
} from "@/components/workout/TodayWorkoutClient";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";
import { SectionCard } from "@/components/ui/Surface";
import { AnimatedContent } from "@/components/motion/AnimatedContent";
import { CountUp } from "@/components/motion/CountUp";
import { ChevronRight, Flame, HeartPulse, Timer } from "lucide-react";
import { formatDuration, workoutKindLabel, type WorkoutLike } from "@/lib/domain/health";
import { computeReadinessAndLoad } from "@/lib/domain/readiness";
import type { CheckinLike, DailyMetricRow, WorkoutSetLike } from "@/lib/domain/weekly-coach";
import { formatDateEs } from "@/lib/health/types";
import { DAILY_METRICS_TABLE, HEALTH_TABLE } from "@/lib/health/store";

const WEEKDAY_MAP: Record<string, string> = {
  monday: "Lunes",
  tuesday: "Martes",
  wednesday: "Miércoles",
  thursday: "Jueves",
  friday: "Viernes",
  saturday: "Sábado",
  sunday: "Domingo",
};

export default async function HoyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const tz = process.env.USER_TIMEZONE || "America/Mexico_City";
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(
    new Date()
  );
  const weekdayEn = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "long",
  })
    .format(new Date())
    .toLowerCase();
  const todayName = WEEKDAY_MAP[weekdayEn] || "Lunes";

  const since60Date = new Date(`${todayIso}T12:00:00Z`);
  since60Date.setUTCDate(since60Date.getUTCDate() - 65);
  const since60 = since60Date.toISOString().slice(0, 10);

  const [
    { data: profile },
    { data: target },
    { data: plan },
    { data: logs },
    { data: todaySession },
    { data: recentHealthWorkouts },
    { data: recentDailyMetrics },
    { data: latestCheckin },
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
      .from("workout_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .order("serie", { ascending: true })
      .limit(300),
    supabase
      .from("workout_sessions")
      .select("id, fecha, dia, duracion_seg, series_totales, ejercicios_completados")
      .eq("user_id", user.id)
      .eq("fecha", todayIso)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from(HEALTH_TABLE)
      .select("id, tipo, fecha, duracion_seg, kcal_activas, distancia_km, fc_promedio, fc_max")
      .eq("user_id", user.id)
      .gte("fecha", since60)
      .order("inicio", { ascending: false })
      .limit(120),
    supabase
      .from(DAILY_METRICS_TABLE)
      .select("*")
      .eq("user_id", user.id)
      .gte("fecha", since60)
      .order("fecha", { ascending: false }),
    supabase
      .from("weekly_checkins")
      .select("semana, peso_promedio, adherencia_dieta_pct, energia, sueno, notas")
      .eq("user_id", user.id)
      .order("semana", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const latestHealthWorkout = recentHealthWorkouts?.[0] ?? null;

  const readiness = computeReadinessAndLoad({
    todayIso,
    edad: profile?.edad ? Number(profile.edad) : null,
    workouts: (recentHealthWorkouts ?? []).map((w) => ({
      id: w.id,
      tipo: w.tipo,
      fecha: w.fecha,
      duracion_seg: Number(w.duracion_seg),
      kcal_activas: w.kcal_activas !== null ? Number(w.kcal_activas) : null,
      distancia_km: w.distancia_km !== null ? Number(w.distancia_km) : null,
      fc_promedio: w.fc_promedio !== null ? Number(w.fc_promedio) : null,
      fc_max: w.fc_max !== null ? Number(w.fc_max) : null,
    })) as WorkoutLike[],
    dailyMetrics: (recentDailyMetrics ?? []).map((m) => ({
      ...m,
      kcal_entreno: m.kcal_entreno !== null ? Number(m.kcal_entreno) : null,
      kcal_activas_dia: m.kcal_activas_dia !== null ? Number(m.kcal_activas_dia) : null,
      minutos_entreno: m.minutos_entreno !== null ? Number(m.minutos_entreno) : null,
      pasos: m.pasos !== null ? Number(m.pasos) : null,
      fc_entreno_promedio: m.fc_entreno_promedio !== null ? Number(m.fc_entreno_promedio) : null,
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
    })) as DailyMetricRow[],
    workoutLogs: (logs ?? []) as WorkoutSetLike[],
    latestCheckin: (latestCheckin as CheckinLike | null) ?? null,
  });

  const allLogs = (logs ?? []) as WorkoutLogRow[];
  const todayLogs = allLogs.filter((l) => l.fecha === todayIso);

  const lastSessionByExercise: Record<string, WorkoutLogRow[]> = {};
  for (const log of allLogs) {
    if (log.fecha === todayIso) continue;
    const existing = lastSessionByExercise[log.ejercicio];
    if (!existing) {
      lastSessionByExercise[log.ejercicio] = [log];
    } else if (existing[0].fecha === log.fecha) {
      existing.push(log);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] pb-28">
      <BottomNav />
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-5">
        {!profile ? (
          <AnimatedContent>
            <SectionCard className="space-y-4">
              <h1 className="display-title text-2xl text-white">
                Completa tu perfil inicial
              </h1>
              <Link
                href="/onboarding"
                className="tactile flex items-center justify-center w-full min-h-[48px] rounded-full bg-white text-black font-semibold text-sm"
              >
                Iniciar Onboarding
              </Link>
            </SectionCard>
          </AnimatedContent>
        ) : (
          <>
            {target && (
              <AnimatedContent>
                <SectionCard className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
                        Meta diaria · {profile.objetivo}
                      </p>
                      <div className="mt-1 flex items-baseline gap-1.5">
                        <CountUp
                          to={target.calorias}
                          className="display-title text-4xl text-white"
                        />
                        <span className="text-sm font-medium text-[var(--ink-secondary)]">
                          kcal
                        </span>
                      </div>
                    </div>
                    <Link
                      href="/onboarding"
                      className="tactile rounded-full bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-white"
                    >
                      Editar
                    </Link>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-[var(--surface-2)] px-3 py-2.5">
                      <p className="text-[11px] text-[var(--ink-secondary)]">Proteína</p>
                      <p className="mt-0.5 text-base font-bold text-[var(--accent-info)]">
                        <CountUp to={target.proteina_g} suffix="g" separator="" />
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[var(--surface-2)] px-3 py-2.5">
                      <p className="text-[11px] text-[var(--ink-secondary)]">Carbs</p>
                      <p className="mt-0.5 text-base font-bold text-[var(--accent-success)]">
                        <CountUp to={target.carbohidratos_g} suffix="g" separator="" />
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[var(--surface-2)] px-3 py-2.5">
                      <p className="text-[11px] text-[var(--ink-secondary)]">Grasa</p>
                      <p className="mt-0.5 text-base font-bold text-[var(--accent-warning)]">
                        <CountUp to={target.grasa_g} suffix="g" separator="" />
                      </p>
                    </div>
                  </div>
                </SectionCard>
              </AnimatedContent>
            )}

            <AnimatedContent delay={0.04}>
              <Link
                href="/actividad#readiness"
                className="tactile block rounded-3xl bg-[var(--surface-1)] hover:bg-[var(--surface-2)] px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                        <HeartPulse className="w-3.5 h-3.5 text-[var(--accent-danger)]" />
                        Readiness & Amazfit Active 3
                      </span>
                      {readiness.readiness_score !== null && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold metric-num ${
                            readiness.veredicto === "apretar"
                              ? "bg-[var(--accent-success)]/20 text-[var(--accent-success)]"
                              : readiness.veredicto === "moderar"
                                ? "bg-[var(--accent-warning)]/20 text-[var(--accent-warning)]"
                                : readiness.veredicto === "descansar"
                                  ? "bg-[var(--accent-danger)]/20 text-[var(--accent-danger)]"
                                  : "bg-[var(--accent-info)]/20 text-[var(--accent-info)]"
                          }`}
                        >
                          {readiness.readiness_score}/100 ·{" "}
                          {readiness.veredicto_label.split(" · ")[0]}
                        </span>
                      )}
                    </div>

                    {latestHealthWorkout ? (
                      <>
                        <p className="text-sm font-semibold text-white truncate">
                          Último: {workoutKindLabel(latestHealthWorkout.tipo)} ·{" "}
                          <span className="text-[var(--ink-secondary)] font-normal">
                            {formatDateEs(latestHealthWorkout.fecha)}
                          </span>
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-secondary)] metric-num">
                          <span className="inline-flex items-center gap-1">
                            <Timer className="w-3 h-3" />
                            {formatDuration(latestHealthWorkout.duracion_seg)}
                          </span>
                          {latestHealthWorkout.kcal_activas !== null && (
                            <span className="inline-flex items-center gap-1 text-[var(--accent-warning)]">
                              <Flame className="w-3 h-3" />
                              {Math.round(Number(latestHealthWorkout.kcal_activas))} kcal
                            </span>
                          )}
                          {latestHealthWorkout.fc_promedio !== null && (
                            <span className="inline-flex items-center gap-1 text-[var(--accent-danger)]">
                              <HeartPulse className="w-3 h-3" />
                              {Math.round(Number(latestHealthWorkout.fc_promedio))} lpm
                            </span>
                          )}
                          {readiness.forma_estado !== "sin_datos" && (
                            <span className="text-[var(--accent-info)]">
                              Forma TSB {readiness.tsb > 0 ? "+" : ""}
                              {readiness.tsb}
                            </span>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-[var(--ink-secondary)]">
                        {readiness.veredicto_label} · Toca para ver tu Briefing diario.
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0 text-[var(--ink-tertiary)]" />
                </div>
              </Link>
            </AnimatedContent>

            {!plan ? (
              <AnimatedContent delay={0.06}>
                <SectionCard className="space-y-3">
                  <h2 className="display-title text-xl text-white">
                    Activa tu rutina
                  </h2>
                  <Link
                    href="/rutina"
                    className="tactile flex items-center justify-center w-full min-h-[48px] rounded-full bg-white text-black font-semibold text-sm"
                  >
                    Ir a Rutina
                  </Link>
                </SectionCard>
              </AnimatedContent>
            ) : (
              <AnimatedContent delay={0.06}>
                <TodayWorkoutClient
                  plan={plan.json_plan as WorkoutPlanJson}
                  initialDayName={todayName}
                  todayIso={todayIso}
                  todayLogsInitial={todayLogs}
                  todaySessionInitial={
                    (todaySession as WorkoutSessionRow | null) ?? null
                  }
                  lastSessionByExercise={lastSessionByExercise}
                  pausaAumentosCarga={Boolean(profile.pausa_aumentos_carga)}
                />
              </AnimatedContent>
            )}
          </>
        )}
      </main>
    </div>
  );
}