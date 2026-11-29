import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { WorkoutLogInputSchema } from "@/lib/schemas/workout";

function getTodayMexico(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: process.env.USER_TIMEZONE || "America/Mexico_City",
  }).format(new Date());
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
  const parsed = WorkoutLogInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const fecha = parsed.data.fecha || getTodayMexico();

  const { data, error } = await supabase
    .from("workout_logs")
    .insert({
      user_id: user.id,
      fecha,
      ejercicio: parsed.data.ejercicio,
      serie: parsed.data.serie,
      peso_kg: parsed.data.peso_kg,
      unidad_carga: parsed.data.unidad_carga,
      repeticiones: parsed.data.repeticiones,
      rir: parsed.data.rir ?? null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ log: data });
}