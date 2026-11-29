import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateStructuredJson } from "@/lib/ai/gemini";
import { MealPlanJsonSchema, type MealPlanJson } from "@/lib/schemas/meal";
import {
  BASELINE_FATSECRET_MEAL_PLAN,
  validateMealPlanCalories,
} from "@/lib/domain/baseline-meal";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const [{ data: plan }, { data: target }] = await Promise.all([
    supabase
      .from("meal_plans")
      .select("*")
      .eq("user_id", user.id)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("nutrition_targets")
      .select("*")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return NextResponse.json({ plan, nutrition_target: target });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const mode = body.mode === "baseline" ? "baseline" : "gemini";

  const [{ data: profile }, { data: target }, { data: latestPlan }] =
    await Promise.all([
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
        .from("meal_plans")
        .select("version")
        .eq("user_id", user.id)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  if (!profile || !target) {
    return NextResponse.json(
      { error: "Primero completa tu perfil y objetivos en /onboarding." },
      { status: 400 }
    );
  }

  const nextVersion = (latestPlan?.version ?? 0) + 1;
  const batchCooking = Number(profile.veces_que_cocina_por_semana) <= 3;

  try {
    let finalPlan: MealPlanJson;

    if (mode === "baseline") {
      const checked = validateMealPlanCalories(
        BASELINE_FATSECRET_MEAL_PLAN,
        target.calorias
      );
      finalPlan = {
        ...checked.recalculatedPlan,
        modo_batch_cooking: batchCooking,
      };
    } else {
      let lastIssues: string[] = [];
      let validatedPlan: MealPlanJson | null = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        const retryNote =
          lastIssues.length > 0
            ? `\nCORRECCIÓN OBLIGATORIA (intento ${attempt}): el intento anterior falló la suma real de calorías (±5% de ${target.calorias} kcal):\n- ${lastIssues.join("\n- ")}\nAjusta los gramos y calorías de los ingredientes para que la suma exacta de cada día esté entre ${Math.round(target.calorias * 0.95)} y ${Math.round(target.calorias * 1.05)} kcal.`
            : "";

        const prompt = `
Diseña un menú semanal de 7 días (Lunes a Domingo) en español usando PRINCIPALMENTE estos alimentos habituales:
${JSON.stringify(profile.alimentos_habituales)}

EXCLUYE estrictamente estos alimentos:
${JSON.stringify(profile.alimentos_excluidos)}

Objetivos diarios obligatorios:
- Calorías: ${target.calorias} kcal (la suma REAL de todos los ingredientes de cada día DEBE estar dentro de ±5%, entre ${Math.round(target.calorias * 0.95)} y ${Math.round(target.calorias * 1.05)} kcal)
- Proteína: ~${target.proteina_g} g
- Grasa: ~${target.grasa_g} g
- Carbohidratos: ~${target.carbohidratos_g} g
- Veces que cocina por semana: ${profile.veces_que_cocina_por_semana} ${
          batchCooking
            ? "(IMPORTANTE: organiza el menú en preparaciones por lote / batch cooking, repite bases cocinadas y llena guia_preparacion_lotes con 3-4 pasos concretos)"
            : "(puede variar preparaciones diarias)"
        }
${retryNote}

Devuelve ÚNICAMENTE un JSON con esta forma exacta:
{
  "modo_batch_cooking": ${batchCooking},
  "guia_preparacion_lotes": ["string"],
  "dias": [
    {
      "dia": "Lunes",
      "comidas": [
        {
          "nombre": "Desayuno",
          "ingredientes": [
            {
              "alimento": "string",
              "gramos": 100,
              "calorias": 200,
              "proteina_g": 15,
              "grasa_g": 5,
              "carbohidratos_g": 25
            }
          ],
          "calorias": 200,
          "proteina_g": 15,
          "grasa_g": 5,
          "carbohidratos_g": 25,
          "reemplazos": [
            { "opcion": "string", "nota_macros": "string" }
          ]
        }
      ],
      "total_calorias": ${target.calorias},
      "total_proteina_g": ${target.proteina_g},
      "total_grasa_g": ${target.grasa_g},
      "total_carbohidratos_g": ${target.carbohidratos_g}
    }
  ],
  "lista_compras": [
    { "seccion": "Frutas y verduras", "items": ["string"] },
    { "seccion": "Proteínas", "items": ["string"] },
    { "seccion": "Abarrotes", "items": ["string"] },
    { "seccion": "Lácteos", "items": ["string"] }
  ]
}
`.trim();

        const candidate = await generateStructuredJson(
          prompt,
          MealPlanJsonSchema
        );
        const check = validateMealPlanCalories(candidate, target.calorias);
        if (check.valid) {
          validatedPlan = check.recalculatedPlan;
          break;
        }
        lastIssues = check.issues;
      }

      if (!validatedPlan) {
        return NextResponse.json(
          {
            error: `Gemini no logró cuadrar las calorías dentro de ±5% tras 3 intentos (${lastIssues[0] || "desviación calórica"}). Intenta de nuevo.`,
          },
          { status: 422 }
        );
      }

      finalPlan = validatedPlan;
    }

    const { data: saved, error } = await supabase
      .from("meal_plans")
      .insert({
        user_id: user.id,
        version: nextVersion,
        json_menu: finalPlan,
        lista_compras: finalPlan.lista_compras,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ plan: saved, nutrition_target: target });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error generando menú.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}