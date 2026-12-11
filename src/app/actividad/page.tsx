import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/nav/BottomNav";
import { AnimatedContent } from "@/components/motion/AnimatedContent";
import { SectionCard } from "@/components/ui/Surface";
import { ActivityDashboardClient } from "@/components/health/ActivityDashboardClient";
import { HEALTH_TABLE, userTimeZone } from "@/lib/health/store";
import type { HealthWorkoutRow } from "@/lib/health/types";

export default async function ActividadPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const timeZone = userTimeZone();
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone }).format(
    new Date()
  );
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || "https://tu-app.vercel.app";
  const hasIngestToken = Boolean(
    process.env.HEALTH_INGEST_TOKEN && process.env.HEALTH_INGEST_TOKEN.length >= 16
  );

  const { data, error } = await supabase
    .from(HEALTH_TABLE)
    .select(
      "id, external_id, tipo, tipo_original, fecha, inicio, fin, duracion_seg, kcal_activas, kcal_basales, distancia_km, pasos, fc_promedio, fc_min, fc_max, fuente, origen"
    )
    .eq("user_id", user.id)
    .order("inicio", { ascending: false })
    .limit(200);

  const missingTable =
    error &&
    (error.code === "42P01" || error.code === "PGRST205");
  const otherDbError = error && !missingTable ? error : null;

  const workouts: HealthWorkoutRow[] = (data ?? []).map((row) => ({
    ...row,
    kcal_activas: row.kcal_activas !== null ? Number(row.kcal_activas) : null,
    kcal_basales: row.kcal_basales !== null ? Number(row.kcal_basales) : null,
    distancia_km: row.distancia_km !== null ? Number(row.distancia_km) : null,
    fc_promedio: row.fc_promedio !== null ? Number(row.fc_promedio) : null,
    fc_min: row.fc_min !== null ? Number(row.fc_min) : null,
    fc_max: row.fc_max !== null ? Number(row.fc_max) : null,
    fc_muestras: null,
  }));

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] pb-28">
      <BottomNav />
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-5">
        {missingTable || otherDbError ? (
          <AnimatedContent>
            <SectionCard className="space-y-3">
              <h1 className="display-title text-xl text-white">
                {missingTable
                  ? "Falta crear o recargar la tabla en Supabase"
                  : "Error al consultar health_workouts"}
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">
                {missingTable ? (
                  <>
                    Ejecuta el script{" "}
                    <code className="text-white">
                      supabase/migrations/20261211_health_workouts.sql
                    </code>{" "}
                    (o <code className="text-white">notify pgrst, &apos;reload schema&apos;;</code> si
                    ya la creaste) en Supabase → SQL Editor y recarga esta pantalla.
                  </>
                ) : (
                  <>Revisa permisos RLS / GRANT en Supabase.</>
                )}
              </p>
              {error && (
                <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 font-mono text-[11px] text-[var(--accent-warning)]">
                  [{error.code || "ERR"}] {error.message}
                </p>
              )}
            </SectionCard>
          </AnimatedContent>
        ) : (
          <AnimatedContent>
            <ActivityDashboardClient
              workouts={workouts}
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
