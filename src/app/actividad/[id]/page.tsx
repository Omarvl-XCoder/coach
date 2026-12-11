import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/nav/BottomNav";
import { AnimatedContent } from "@/components/motion/AnimatedContent";
import { WorkoutDetailClient } from "@/components/health/WorkoutDetailClient";
import { HEALTH_TABLE, userTimeZone } from "@/lib/health/store";
import type { HealthWorkoutRow } from "@/lib/health/types";
import type { WorkoutLogRow } from "@/components/workout/TodayWorkoutClient";
import type { HrSample } from "@/lib/domain/health";

export default async function ActividadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: row }, { data: profile }] = await Promise.all([
    supabase
      .from(HEALTH_TABLE)
      .select(
        "id, external_id, tipo, tipo_original, fecha, inicio, fin, duracion_seg, kcal_activas, kcal_basales, distancia_km, pasos, fc_promedio, fc_min, fc_max, fc_muestras, fuente, origen"
      )
      .eq("user_id", user.id)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("profile")
      .select("edad")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (!row) {
    notFound();
  }

  const { data: sameDayLogs } = await supabase
    .from("workout_logs")
    .select("id, fecha, ejercicio, serie, peso_kg, unidad_carga, repeticiones, rir")
    .eq("user_id", user.id)
    .eq("fecha", row.fecha)
    .order("ejercicio", { ascending: true })
    .order("serie", { ascending: true });

  const workout: HealthWorkoutRow = {
    ...row,
    kcal_activas: row.kcal_activas !== null ? Number(row.kcal_activas) : null,
    kcal_basales: row.kcal_basales !== null ? Number(row.kcal_basales) : null,
    distancia_km: row.distancia_km !== null ? Number(row.distancia_km) : null,
    fc_promedio: row.fc_promedio !== null ? Number(row.fc_promedio) : null,
    fc_min: row.fc_min !== null ? Number(row.fc_min) : null,
    fc_max: row.fc_max !== null ? Number(row.fc_max) : null,
    fc_muestras: Array.isArray(row.fc_muestras)
      ? (row.fc_muestras as HrSample[])
      : null,
  };

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] pb-28">
      <BottomNav />
      <main className="max-w-lg mx-auto px-4 pt-4">
        <AnimatedContent>
          <WorkoutDetailClient
            workout={workout}
            sameDayLogs={(sameDayLogs ?? []) as WorkoutLogRow[]}
            userAge={profile?.edad ? Number(profile.edad) : null}
            timeZone={userTimeZone()}
          />
        </AnimatedContent>
      </main>
    </div>
  );
}
