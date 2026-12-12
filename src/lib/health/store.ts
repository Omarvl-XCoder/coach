import type { SupabaseClient } from "@supabase/supabase-js";
import { mergeWorkouts, type NormalizedWorkout } from "@/lib/domain/health";
import type { DailyMetricInput } from "@/lib/schemas/coach-review";

export const HEALTH_TABLE = "health_workouts";
export const DAILY_METRICS_TABLE = "health_daily_metrics";
export const REVIEWS_TABLE = "weekly_reviews";

export interface UpsertResult {
  nuevos: number;
  actualizados: number;
  total: number;
}

/**
 * Inserta o actualiza entrenamientos de Apple Salud sin duplicar
 * (clave única user_id + external_id) y sin borrar datos ya guardados.
 */
export async function upsertHealthWorkouts(
  supabase: SupabaseClient,
  userId: string,
  workouts: NormalizedWorkout[]
): Promise<UpsertResult> {
  if (workouts.length === 0) return { nuevos: 0, actualizados: 0, total: 0 };

  // Dedup dentro del mismo lote (por si llega el mismo entreno dos veces)
  const unique = new Map<string, NormalizedWorkout>();
  for (const w of workouts) unique.set(w.external_id, mergeWorkouts(unique.get(w.external_id), w));
  const ids = Array.from(unique.keys());

  const { data: existing, error: selErr } = await supabase
    .from(HEALTH_TABLE)
    .select(
      "external_id, tipo, tipo_original, fecha, inicio, fin, duracion_seg, kcal_activas, kcal_basales, distancia_km, pasos, fc_promedio, fc_min, fc_max, fc_muestras, fuente, origen"
    )
    .eq("user_id", userId)
    .in("external_id", ids);

  if (selErr) throw new Error(selErr.message);

  const existingMap = new Map(
    (existing ?? []).map((row) => [row.external_id as string, row as unknown as NormalizedWorkout])
  );

  const now = new Date().toISOString();
  const rows = ids.map((id) => {
    const merged = mergeWorkouts(existingMap.get(id), unique.get(id)!);
    return { ...merged, user_id: userId, updated_at: now };
  });

  const { error } = await supabase
    .from(HEALTH_TABLE)
    .upsert(rows, { onConflict: "user_id,external_id" });

  if (error) throw new Error(error.message);

  const actualizados = ids.filter((id) => existingMap.has(id)).length;
  return { nuevos: ids.length - actualizados, actualizados, total: ids.length };
}

export async function upsertDailyMetricMerge(
  supabase: SupabaseClient,
  userId: string,
  input: DailyMetricInput
) {
  const { data: existing, error: selErr } = await supabase
    .from(DAILY_METRICS_TABLE)
    .select("*")
    .eq("user_id", userId)
    .eq("fecha", input.fecha)
    .maybeSingle();

  if (selErr) throw new Error(selErr.message);

  const merged: Record<string, unknown> = {
    user_id: userId,
    fecha: input.fecha,
    updated_at: new Date().toISOString(),
  };

  const fields: Array<keyof DailyMetricInput> = [
    "kcal_entreno",
    "kcal_activas_dia",
    "minutos_entreno",
    "pasos",
    "fc_entreno_promedio",
    "fc_entreno_max",
    "sueno_horas",
    "sueno_score",
    "sueno_profundo_min",
    "sueno_rem_min",
    "hrv_ms",
    "fc_reposo",
    "vo2_max",
    "spo2_pct",
    "readiness_score",
    "fuente",
    "notas",
  ];

  for (const key of fields) {
    const incoming = input[key];
    if (incoming !== undefined && incoming !== null) {
      merged[key] = incoming;
    } else if (existing && existing[key] !== undefined && existing[key] !== null) {
      merged[key] = existing[key];
    }
  }

  const { data, error } = await supabase
    .from(DAILY_METRICS_TABLE)
    .upsert(merged, { onConflict: "user_id,fecha" })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export function userTimeZone(): string {
  return process.env.USER_TIMEZONE || "America/Mexico_City";
}
