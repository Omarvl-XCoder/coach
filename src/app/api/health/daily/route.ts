import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import {
  DailyDashboardPatchSchema,
  type DailyMetricInput,
} from "@/lib/schemas/coach-review";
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
  const parsed = DailyDashboardPatchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const { peso_kg, kcal_comidas, proteina_g, ...metricFields } = parsed.data;
  const fecha = metricFields.fecha;

  const hasMetricField = (
    [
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
      "notas",
    ] as Array<keyof DailyMetricInput>
  ).some((k) => metricFields[k] !== undefined && metricFields[k] !== null);

  const touchedTraining =
    metricFields.kcal_entreno !== undefined ||
    metricFields.minutos_entreno !== undefined ||
    metricFields.fc_entreno_promedio !== undefined;

  try {
    let savedMetric = null;
    if (hasMetricField) {
      savedMetric = await upsertDailyMetricMerge(supabase, user.id, {
        ...metricFields,
        fuente: touchedTraining ? "Manual" : metricFields.fuente,
      });
    }

    let savedWeight = null;
    if (peso_kg !== undefined && peso_kg !== null) {
      const { data: weightRow, error: wErr } = await supabase
        .from("daily_weights")
        .upsert(
          {
            user_id: user.id,
            fecha,
            peso_kg,
          },
          { onConflict: "user_id,fecha" }
        )
        .select()
        .single();

      if (wErr) {
        return NextResponse.json({ error: wErr.message }, { status: 500 });
      }
      savedWeight = weightRow;
    }

    let savedFood: { calorias: number; proteina_g: number } | null = null;
    if (
      (kcal_comidas !== undefined && kcal_comidas !== null) ||
      (proteina_g !== undefined && proteina_g !== null)
    ) {
      const { data: existingFoods, error: fSelErr } = await supabase
        .from("food_logs")
        .select("calorias, proteina_g")
        .eq("user_id", user.id)
        .eq("fecha", fecha);

      if (fSelErr) {
        return NextResponse.json({ error: fSelErr.message }, { status: 500 });
      }

      const prevKcal = (existingFoods ?? []).reduce(
        (acc, f) => acc + (Number(f.calorias) || 0),
        0
      );
      const prevProt = (existingFoods ?? []).reduce(
        (acc, f) => acc + (Number(f.proteina_g) || 0),
        0
      );

      const finalKcal = Math.round(
        kcal_comidas !== undefined && kcal_comidas !== null ? kcal_comidas : prevKcal
      );
      const finalProt = Number(
        (proteina_g !== undefined && proteina_g !== null ? proteina_g : prevProt).toFixed(1)
      );

      const { error: delErr } = await supabase
        .from("food_logs")
        .delete()
        .eq("user_id", user.id)
        .eq("fecha", fecha);

      if (delErr) {
        return NextResponse.json({ error: delErr.message }, { status: 500 });
      }

      if (finalKcal > 0 || finalProt > 0) {
        const { error: insErr } = await supabase.from("food_logs").insert({
          user_id: user.id,
          fecha,
          alimento: "Ajuste manual del día",
          porcion: "1 día",
          calorias: finalKcal,
          proteina_g: finalProt,
          carbohidratos_g: 0,
          grasa_g: 0,
        });
        if (insErr) {
          return NextResponse.json({ error: insErr.message }, { status: 500 });
        }
      }

      savedFood = { calorias: finalKcal, proteina_g: finalProt };
    }

    return NextResponse.json({
      ok: true,
      fecha,
      metric: savedMetric,
      peso_kg: savedWeight ? Number(savedWeight.peso_kg) : null,
      comida: savedFood,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar métrica diaria" },
      { status: 500 }
    );
  }
}
