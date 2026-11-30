import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const FinishSessionSchema = z.object({
  dia: z.string().min(2),
  iniciado_en: z.string().min(10),
  duracion_seg: z.coerce.number().int().min(0).max(86400),
  series_totales: z.coerce.number().int().min(0).max(500),
  ejercicios_completados: z.coerce.number().int().min(0).max(100),
});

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

  const body = await request.json().catch(() => ({}));
  const parsed = FinishSessionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(" | ") },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      fecha: getTodayMexico(),
      dia: parsed.data.dia,
      iniciado_en: parsed.data.iniciado_en,
      finalizado_en: new Date().toISOString(),
      duracion_seg: parsed.data.duracion_seg,
      series_totales: parsed.data.series_totales,
      ejercicios_completados: parsed.data.ejercicios_completados,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ session: data });
}