import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import {
  ApplyReviewActionSchema,
  type CalorieRecommendation,
  type TrainingRecommendation,
} from "@/lib/schemas/coach-review";
import {
  applyCalorieRecommendation,
  applyTrainingRecommendation,
} from "@/lib/domain/weekly-coach";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";
import { REVIEWS_TABLE } from "@/lib/health/store";

export async function POST(request: Request) {
  const { supabase, user } = await getApiSupabase(request);
  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = ApplyReviewActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const { data: review, error: revErr } = await supabase
    .from(REVIEWS_TABLE)
    .select("*")
    .eq("user_id", user.id)
    .eq("id", parsed.data.review_id)
    .maybeSingle();

  if (revErr || !review) {
    return NextResponse.json(
      { error: revErr?.message || "Evaluación semanal no encontrada." },
      { status: 404 }
    );
  }

  if (parsed.data.aplicar === "calorias") {
    if (review.aplicado_calorias) {
      return NextResponse.json({ ok: true, review, mensaje: "Ya se había aplicado." });
    }

    const { data: latestTarget } = await supabase
      .from("nutrition_targets")
      .select("*")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latestTarget) {
      return NextResponse.json(
        { error: "No tienes una meta nutricional activa en Onboarding." },
        { status: 400 }
      );
    }

    const rec = review.recomendacion_calorias as CalorieRecommendation;
    const nextTarget = applyCalorieRecommendation(
      {
        calorias: Number(latestTarget.calorias),
        proteina_g: Number(latestTarget.proteina_g),
        carbohidratos_g: Number(latestTarget.carbohidratos_g),
        grasa_g: Number(latestTarget.grasa_g),
      },
      rec
    );

    if (rec.accion !== "mantener" && rec.delta_kcal !== 0) {
      const { error: insErr } = await supabase.from("nutrition_targets").insert({
        user_id: user.id,
        calorias: nextTarget.calorias,
        proteina_g: nextTarget.proteina_g,
        carbohidratos_g: nextTarget.carbohidratos_g,
        grasa_g: nextTarget.grasa_g,
        formula_usada: nextTarget.formula_usada,
      });
      if (insErr) {
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }

      await supabase.from("adjustments").insert({
        user_id: user.id,
        tipo: "calorias",
        detalle: `Meta ajustada a ${nextTarget.calorias} kcal (${rec.accion} ${rec.delta_kcal} kcal en ${rec.macro_objetivo}).`,
        dato_que_lo_motivo: rec.motivo,
      });
    }

    const { data: updatedReview } = await supabase
      .from(REVIEWS_TABLE)
      .update({ aplicado_calorias: true, updated_at: new Date().toISOString() })
      .eq("id", review.id)
      .eq("user_id", user.id)
      .select()
      .single();

    return NextResponse.json({ ok: true, review: updatedReview, target: nextTarget });
  }

  // Aplicar ajuste de rutina
  if (review.aplicado_rutina) {
    return NextResponse.json({ ok: true, review, mensaje: "Ya se había aplicado." });
  }

  const { data: latestPlan } = await supabase
    .from("workout_plans")
    .select("*")
    .eq("user_id", user.id)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latestPlan) {
    return NextResponse.json(
      { error: "No tienes una rutina activa para actualizar." },
      { status: 400 }
    );
  }

  const rec = review.recomendacion_entrenamiento as TrainingRecommendation;
  const { plan: updatedPlan, motivo } = applyTrainingRecommendation(
    latestPlan.json_plan as WorkoutPlanJson,
    rec
  );

  if (rec.accion !== "mantener") {
    const { error: planErr } = await supabase.from("workout_plans").insert({
      user_id: user.id,
      version: Number(latestPlan.version) + 1,
      division: updatedPlan.division,
      json_plan: updatedPlan,
      motivo_del_cambio: motivo,
    });
    if (planErr) {
      return NextResponse.json({ error: planErr.message }, { status: 500 });
    }

    await supabase.from("adjustments").insert({
      user_id: user.id,
      tipo: rec.accion === "cambiar_ejercicio" ? "ejercicio" : "volumen",
      detalle: rec.detalle,
      dato_que_lo_motivo: `Evaluación semanal Gemini (${review.semana})`,
    });
  }

  const { data: updatedReview } = await supabase
    .from(REVIEWS_TABLE)
    .update({ aplicado_rutina: true, updated_at: new Date().toISOString() })
    .eq("id", review.id)
    .eq("user_id", user.id)
    .select()
    .single();

  return NextResponse.json({ ok: true, review: updatedReview });
}
