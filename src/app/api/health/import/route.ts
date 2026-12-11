import { NextResponse } from "next/server";
import { getApiSupabase } from "@/lib/supabase/api-auth";
import { HealthImportBatchSchema } from "@/lib/schemas/health";
import { upsertHealthWorkouts } from "@/lib/health/store";

/**
 * Recibe lotes de entrenamientos ya normalizados en el navegador
 * (importación del export.zip / export.xml de Apple Salud).
 * Autenticación: sesión de Supabase (cookies) o Bearer token de Coach Mobile.
 */
export async function POST(request: Request) {
  const { supabase, user } = await getApiSupabase(request);

  if (!user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = HealthImportBatchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join(" | "),
      },
      { status: 400 }
    );
  }

  try {
    const result = await upsertHealthWorkouts(supabase, user.id, parsed.data.workouts);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar" },
      { status: 500 }
    );
  }
}
