import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BottomNav } from "@/components/nav/BottomNav";
import {
  ProgressCharts,
  type WeightPoint,
  type MeasurementPoint,
  type ExerciseLoadPoint,
} from "@/components/progress/ProgressCharts";

export default async function ProgresoPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: dailyWeights },
    { data: checkins },
    { data: measurements },
    { data: logs },
    { data: adjustments },
  ] = await Promise.all([
    supabase
      .from("daily_weights")
      .select("fecha, peso_kg")
      .eq("user_id", user.id)
      .order("fecha", { ascending: true })
      .limit(90),
    supabase
      .from("weekly_checkins")
      .select("semana, peso_promedio, cintura_cm, cadera_cm, brazo_cm")
      .eq("user_id", user.id)
      .order("semana", { ascending: true })
      .limit(24),
    supabase
      .from("body_measurements")
      .select("fecha, cintura_cm, cadera_cm, brazo_cm")
      .eq("user_id", user.id)
      .order("fecha", { ascending: true })
      .limit(24),
    supabase
      .from("workout_logs")
      .select("fecha, ejercicio, peso_kg, unidad_carga")
      .eq("user_id", user.id)
      .order("fecha", { ascending: true })
      .limit(500),
    supabase
      .from("adjustments")
      .select("*")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  // Usa pesos diarios si existen; si no, cae al peso promedio semanal
  const weightSeries: WeightPoint[] =
    dailyWeights && dailyWeights.length > 0
      ? dailyWeights.map((w) => ({ fecha: w.fecha, peso_kg: Number(w.peso_kg) }))
      : (checkins ?? []).map((c) => ({
          fecha: c.semana,
          peso_kg: Number(c.peso_promedio),
        }));

  // Usa medidas manuales si existen; si no, las previas de weekly_checkins
  const measurementSeries: MeasurementPoint[] =
    measurements && measurements.length > 0
      ? (measurements as MeasurementPoint[])
      : (checkins ?? [])
          .filter(
            (c) =>
              c.cintura_cm != null || c.cadera_cm != null || c.brazo_cm != null
          )
          .map((c) => ({
            fecha: c.semana,
            cintura_cm: c.cintura_cm,
            cadera_cm: c.cadera_cm,
            brazo_cm: c.brazo_cm,
          }));

  const maxMap = new Map<string, ExerciseLoadPoint>();
  for (const l of logs ?? []) {
    const key = `${l.ejercicio}__${l.fecha}`;
    const existing = maxMap.get(key);
    const val = Number(l.peso_kg);
    if (!existing || val > existing.carga_max) {
      maxMap.set(key, {
        fecha: l.fecha,
        ejercicio: l.ejercicio,
        carga_max: val,
        unidad: l.unidad_carga || "kg",
      });
    }
  }

  const exerciseLoads = Array.from(maxMap.values()).sort((a, b) =>
    a.fecha.localeCompare(b.fecha)
  );

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Tendencias y decisiones
          </p>
          <h1 className="text-2xl font-semibold text-white">Progreso</h1>
        </div>

        <ProgressCharts
          weights={weightSeries}
          measurements={measurementSeries}
          exerciseLoads={exerciseLoads}
        />

        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">
            Historial de ajustes
          </h2>
          {!adjustments || adjustments.length === 0 ? (
            <p className="text-xs text-neutral-400">
              Aún no se han disparado ajustes automáticos. Aparecerán aquí cada
              vez que tus datos activen una regla en el check-in.
            </p>
          ) : (
            <div className="space-y-2.5">
              {adjustments.map((adj) => (
                <article
                  key={adj.id}
                  className="rounded-xl bg-neutral-950 border border-neutral-800 p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-200">
                      {adj.tipo}
                    </span>
                    <span className="text-neutral-500">{adj.fecha}</span>
                  </div>
                  <p className="text-white font-medium">{adj.detalle}</p>
                  <p className="text-neutral-400">{adj.dato_que_lo_motivo}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}