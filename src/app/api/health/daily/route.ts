import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import { DailyMetricInputSchema } from "@/lib/schemas/coach-review";
import { DAILY_METRICS_TABLE, upsertDailyMetricMerge } from "@/lib/health/store";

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
