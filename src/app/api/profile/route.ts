import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ProfileSchema } from "@/lib/schemas/profile";
import {
  BASELINE_FATSECRET_TARGETS,
  calculateNutritionTargets,
} from "@/lib/domain/nutrition";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const [{ data: profile }, { data: target }] = await Promise.all([
    supabase.from("profile").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("nutrition_targets")
      .select("*")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return NextResponse.json({ profile, nutrition_target: target });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = ProfileSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" | "),
      },
      { status: 400 }
    );
  }

  const { usar_calculo_importado, ...profileData } = parsed.data;

  const { data: savedProfile, error: profileError } = await supabase
    .from("profile")
    .upsert(
      {
        user_id: user.id,
        ...profileData,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    )
    .select()
    .single();

  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }

  // Cálculo siempre en código (Mifflin-St Jeor)
  const calculated = calculateNutritionTargets({
    edad: profileData.edad,
    sexo: profileData.sexo,
    estatura_cm: profileData.estatura_cm,
    peso_kg: profileData.peso_inicial_kg,
    dias_por_semana: profileData.dias_por_semana,
    objetivo: profileData.objetivo,
  });

  const targetRow = usar_calculo_importado
    ? {
        user_id: user.id,
        calorias: BASELINE_FATSECRET_TARGETS.calorias,
        proteina_g: BASELINE_FATSECRET_TARGETS.proteina_g,
        grasa_g: BASELINE_FATSECRET_TARGETS.grasa_g,
        carbohidratos_g: BASELINE_FATSECRET_TARGETS.carbohidratos_g,
        formula_usada: BASELINE_FATSECRET_TARGETS.formula_usada,
      }
    : {
        user_id: user.id,
        calorias: calculated.calorias.valor,
        proteina_g: calculated.proteina_g.valor,
        grasa_g: calculated.grasa_g.valor,
        carbohidratos_g: calculated.carbohidratos_g.valor,
        formula_usada: calculated.formula_usada,
      };

  const { data: savedTarget, error: targetError } = await supabase
    .from("nutrition_targets")
    .insert(targetRow)
    .select()
    .single();

  if (targetError) {
    return NextResponse.json({ error: targetError.message }, { status: 500 });
  }

  return NextResponse.json({
    profile: savedProfile,
    nutrition_target: savedTarget,
    calculo_mifflin: calculated,
  });
}