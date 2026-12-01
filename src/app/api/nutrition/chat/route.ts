import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateStructuredJson } from "@/lib/ai/gemini";
import {
  FoodChatRequestSchema,
  NutritionChatAiSchema,
} from "@/lib/schemas/food-log";

function getTodayMexico(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.USER_TIMEZONE || "America/Mexico_City",
  }).format(new Date());
}

interface FoodLogRow {
  id: string;
  fecha: string;
  alimento: string;
  porcion: string;
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

function summarizeTotals(logs: FoodLogRow[]) {
  return {
    calorias: Math.round(logs.reduce((a, l) => a + Number(l.calorias), 0)),
    proteina_g: Math.round(logs.reduce((a, l) => a + Number(l.proteina_g), 0)),
    carbohidratos_g: Math.round(
      logs.reduce((a, l) => a + Number(l.carbohidratos_g), 0)
    ),
    grasa_g: Math.round(logs.reduce((a, l) => a + Number(l.grasa_g), 0)),
  };
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const today = getTodayMexico();

  const [{ data: logs }, { data: target }] = await Promise.all([
    supabase
      .from("food_logs")
      .select("id, fecha, alimento, porcion, calorias, proteina_g, carbohidratos_g, grasa_g")
      .eq("user_id", user.id)
      .eq("fecha", today)
      .order("created_at", { ascending: true }),
    supabase
      .from("nutrition_targets")
      .select("calorias, proteina_g, carbohidratos_g, grasa_g")
      .eq("user_id", user.id)
      .order("vigente_desde", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const list = (logs ?? []) as FoodLogRow[];

  return NextResponse.json({
    fecha: today,
    logs: list,
    totals: summarizeTotals(list),
    target: target ?? null,
  });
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
  const parsed = FoodChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const today = getTodayMexico();

  const [{ data: profile }, { data: target }, { data: existingLogs }] =
    await Promise.all([
      supabase
        .from("profile")
        .select("objetivo, alimentos_habituales, alimentos_excluidos")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("nutrition_targets")
        .select("calorias, proteina_g, carbohidratos_g, grasa_g")
        .eq("user_id", user.id)
        .order("vigente_desde", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("food_logs")
        .select("id, fecha, alimento, porcion, calorias, proteina_g, carbohidratos_g, grasa_g")
        .eq("user_id", user.id)
        .eq("fecha", today)
        .order("created_at", { ascending: true }),
    ]);

  const currentLogs = (existingLogs ?? []) as FoodLogRow[];
  const currentTotals = summarizeTotals(currentLogs);

  try {
    const prompt = `
Eres el asistente nutricional personal del usuario dentro de su app "Coach".
Contexto real de HOY (${today}):
- Objetivo del usuario: ${profile?.objetivo ?? "masa"}
- Metas diarias: ${
      target
        ? `${target.calorias} kcal | Proteína ${target.proteina_g}g | Carbohidratos ${target.carbohidratos_g}g | Grasa ${target.grasa_g}g`
        : "Sin meta registrada aún"
    }
- Consumido ANTES de este mensaje: ${currentTotals.calorias} kcal | ${currentTotals.proteina_g}g P | ${currentTotals.carbohidratos_g}g C | ${currentTotals.grasa_g}g G
- Comidas ya registradas hoy: ${
      currentLogs.length > 0
        ? currentLogs.map((l) => `${l.alimento} (${l.porcion})`).join(", ")
        : "Ninguna"
    }
- Alimentos habituales del usuario: ${JSON.stringify(profile?.alimentos_habituales ?? [])}
- Alimentos excluidos: ${JSON.stringify(profile?.alimentos_excluidos ?? [])}

Mensaje del usuario:
"${parsed.data.message}"

Instrucciones:
1. Si el usuario reporta que YA comió o tomó alimentos/bebidas, extrae CADA alimento en "items_a_registrar" con su porción y un estimado realista de calorías, proteina_g, carbohidratos_g y grasa_g (usa porciones mexicanas estándar y los datos habituales de FatSecret cuando aplique).
2. Si el usuario SOLO hace una pregunta (ej. "¿qué ceno?" o "¿cómo voy?") y NO reporta comida nueva, devuelve "items_a_registrar": [].
3. En "respuesta" (máximo 4-5 líneas, tono claro y directo):
   - Resume qué agregaste (si aplica) y cuánto lleva acumulado contando lo nuevo.
   - Dile exactamente qué le falta o en qué macro ya se pasó respecto a su meta diaria.
   - Si pide recomendación o le faltan macros, sugiérele opciones concretas usando sus alimentos habituales (sin usar excluidos).

Devuelve ÚNICAMENTE un JSON con esta forma exacta:
{
  "items_a_registrar": [
    {
      "alimento": "string",
      "porcion": "string",
      "calorias": 200,
      "proteina_g": 15,
      "carbohidratos_g": 20,
      "grasa_g": 5
    }
  ],
  "respuesta": "string"
}
`.trim();

    const aiResult = await generateStructuredJson(
      prompt,
      NutritionChatAiSchema
    );

    let insertedLogs: FoodLogRow[] = [];

    if (aiResult.items_a_registrar.length > 0) {
      const rows = aiResult.items_a_registrar.map((item) => ({
        user_id: user.id,
        fecha: today,
        alimento: item.alimento,
        porcion: item.porcion,
        calorias: Math.round(item.calorias),
        proteina_g: Number(item.proteina_g.toFixed(1)),
        carbohidratos_g: Number(item.carbohidratos_g.toFixed(1)),
        grasa_g: Number(item.grasa_g.toFixed(1)),
      }));

      const { data: saved, error: insertErr } = await supabase
        .from("food_logs")
        .insert(rows)
        .select("id, fecha, alimento, porcion, calorias, proteina_g, carbohidratos_g, grasa_g");

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
      insertedLogs = (saved ?? []) as FoodLogRow[];
    }

    const updatedLogs = [...currentLogs, ...insertedLogs];

    return NextResponse.json({
      reply: aiResult.respuesta,
      added: insertedLogs,
      logs: updatedLogs,
      totals: summarizeTotals(updatedLogs),
      target: target ?? null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Error procesando tu mensaje.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Falta el id del registro." }, { status: 400 });
  }

  const { error } = await supabase
    .from("food_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}