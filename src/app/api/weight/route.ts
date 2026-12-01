import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const DailyWeightSchema = z.object({
  type: z.literal("weight"),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  peso_kg: z.coerce.number().min(30).max(250),
});

const MeasurementSchema = z.object({
  type: z.literal("measurements"),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  cintura_cm: z.coerce.number().min(40).max(200).nullable().optional(),
  cadera_cm: z.coerce.number().min(50).max(200).nullable().optional(),
  brazo_cm: z.coerce.number().min(15).max(80).nullable().optional(),
});

const PayloadSchema = z.discriminatedUnion("type", [
  DailyWeightSchema,
  MeasurementSchema,
]);

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const [{ data: weights }, { data: measurements }] = await Promise.all([
    supabase
      .from("daily_weights")
      .select("id, fecha, peso_kg")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .limit(30),
    supabase
      .from("body_measurements")
      .select("id, fecha, cintura_cm, cadera_cm, brazo_cm")
      .eq("user_id", user.id)
      .order("fecha", { ascending: false })
      .limit(12),
  ]);

  const list = weights ?? [];
  const last7 = list.slice(0, 7);
  const avg7d =
    last7.length > 0
      ? Number(
          (
            last7.reduce((acc, w) => acc + Number(w.peso_kg), 0) / last7.length
          ).toFixed(2)
        )
      : null;

  return NextResponse.json({
    weights: list,
    avg7d,
    measurements: measurements ?? [],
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
  const parsed = PayloadSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  if (parsed.data.type === "weight") {
    const { data, error } = await supabase
      .from("daily_weights")
      .upsert(
        {
          user_id: user.id,
          fecha: parsed.data.fecha,
          peso_kg: parsed.data.peso_kg,
        },
        { onConflict: "user_id,fecha" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ weight: data });
  }

  const { data, error } = await supabase
    .from("body_measurements")
    .upsert(
      {
        user_id: user.id,
        fecha: parsed.data.fecha,
        cintura_cm: parsed.data.cintura_cm ?? null,
        cadera_cm: parsed.data.cadera_cm ?? null,
        brazo_cm: parsed.data.brazo_cm ?? null,
      },
      { onConflict: "user_id,fecha" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ measurement: data });
}