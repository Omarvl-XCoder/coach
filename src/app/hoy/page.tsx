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
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-4">
        {!profile ? (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
            <h1 className="text-xl font-semibold text-white">
              Completa tu perfil inicial
            </h1>
            <Link
              href="/onboarding"
              className="flex items-center justify-center w-full h-12 rounded-xl bg-white text-black font-medium"
            >
              Iniciar Onboarding
            </Link>
          </section>
        ) : (
          <>
            {target && (
              <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-wider text-neutral-400">
                    Metas de hoy ({profile.objetivo})
                  </span>
                  <Link
                    href="/onboarding"
                    className="text-xs text-neutral-300 underline"
                  >
                    Editar perfil
                  </Link>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                    <p className="text-[11px] text-neutral-400">Kcal</p>
                    <p className="text-sm font-semibold text-white">
                      {target.calorias}
                    </p>
                  </div>
                  <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                    <p className="text-[11px] text-neutral-400">Prot</p>
                    <p className="text-sm font-semibold text-white">
                      {target.proteina_g}g
                    </p>
                  </div>
                  <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                    <p className="text-[11px] text-neutral-400">Carbs</p>
                    <p className="text-sm font-semibold text-white">
                      {target.carbohidratos_g}g
                    </p>
                  </div>
                  <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                    <p className="text-[11px] text-neutral-400">Grasa</p>
                    <p className="text-sm font-semibold text-white">
                      {target.grasa_g}g
                    </p>
                  </div>
                </div>
              </section>
            )}

            {!plan ? (
              <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-3">
                <h2 className="text-lg font-semibold text-white">
                  Activa tu rutina
                </h2>
                <Link
                  href="/rutina"
                  className="flex items-center justify-center w-full h-12 rounded-xl bg-white text-black font-medium"
                >
                  Ir a Rutina
                </Link>
              </section>
            ) : (
              <TodayWorkoutClient
                plan={plan.json_plan as WorkoutPlanJson}
                initialDayName={todayName}
                todayIso={todayIso}
                todayLogsInitial={todayLogs}
                todaySessionInitial={(todaySession as WorkoutSessionRow | null) ?? null}
                lastSessionByExercise={lastSessionByExercise}
                pausaAumentosCarga={Boolean(profile.pausa_aumentos_carga)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}