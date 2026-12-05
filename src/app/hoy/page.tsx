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

  const [
    { data: profile },
    { data: target },
    { data: plan },
    { data: logs },
    { data: todaySession },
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
  ]);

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