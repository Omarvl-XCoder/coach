import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import { DailyMetricInputSchema, type DailyMetricInput } from "@/lib/schemas/coach-review";

export const DAILY_METRICS_TABLE = "health_daily_metrics";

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

export async function GET(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from(DAILY_METRICS_TABLE)
    .select("*")
    .eq("user_id", user.id)
    .order("fecha", { ascending: false })
    .limit(45);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ metrics: data ?? [] });
}

export async function POST(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = DailyMetricInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  try {
    const metric = await upsertDailyMetricMerge(supabase, user.id, {
      ...parsed.data,
      fuente: parsed.data.fuente ?? "Manual",
    });
    return NextResponse.json({ ok: true, metric });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar métrica diaria" },
      { status: 500 }
    );
  }
}
