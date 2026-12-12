import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOwnerUserId } from "@/lib/supabase/owner";
import { normalizeIngestPayload, toLocalDateIso } from "@/lib/domain/health";
import { NormalizedWorkoutSchema } from "@/lib/schemas/health";
import { DailyMetricInputSchema } from "@/lib/schemas/coach-review";
import { HEALTH_TABLE, upsertHealthWorkouts, userTimeZone } from "@/lib/health/store";
import { upsertDailyMetricMerge } from "@/app/api/health/daily/route";

/**
 * Webhook para sincronización automática desde el iPhone:
 *  - App «Health Auto Export» (REST API automation, formato JSON v1/v2)
 *  - Atajo de iOS («Obtener contenido de URL» con método POST)
 *
 * Autenticación: header `Authorization: Bearer <HEALTH_INGEST_TOKEN>`
 * o `x-coach-token: <HEALTH_INGEST_TOKEN>`.
 */

function isAuthorized(request: Request): boolean {
  const expected = process.env.HEALTH_INGEST_TOKEN;
  if (!expected || expected.length < 16) return false;

  const auth = request.headers.get("authorization");
  const provided =
    (auth?.startsWith("Bearer ") ? auth.slice(7).trim() : null) ??
    request.headers.get("x-coach-token")?.trim() ??
    "";

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function extractDailyPayload(payload: unknown, timeZone: string) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const p = payload as Record<string, unknown>;
  const raw =
    p.daily && typeof p.daily === "object"
      ? (p.daily as Record<string, unknown>)
      : p;

  const hasDailyKeys = [
    "sueno_horas",
    "sueno_score",
    "sueno_profundo_min",
    "sueno_rem_min",
    "hrv_ms",
    "fc_reposo",
    "vo2_max",
    "spo2_pct",
    "readiness_score",
    "kcal_activas_dia",
    "pasos",
  ].some((k) => raw[k] !== undefined && raw[k] !== null);

  if (!hasDailyKeys) return null;

  const fecha =
    typeof raw.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.fecha)
      ? raw.fecha
      : toLocalDateIso(new Date(), timeZone);

  const parsed = DailyMetricInputSchema.safeParse({
    ...raw,
    fecha,
    fuente: typeof raw.fuente === "string" ? raw.fuente : "Apple Salud",
  });
  return parsed.success ? parsed.data : null;
}

export async function GET(request: Request) {
  // Permite probar la conexión desde el Atajo o desde Health Auto Export
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, mensaje: "Conexión con Coach lista" });
}

export async function POST(request: Request) {
  if (!process.env.HEALTH_INGEST_TOKEN) {
    return NextResponse.json(
      { error: "Configura HEALTH_INGEST_TOKEN en las variables de entorno." },
      { status: 500 }
    );
  }

  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null);
  if (!payload) {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const tz = userTimeZone();
  const { workouts, skipped } = normalizeIngestPayload(payload, tz);
  const dailyInput = extractDailyPayload(payload, tz);

  const valid = [];
  const validationErrors: string[] = [];
  for (const w of workouts) {
    const res = NormalizedWorkoutSchema.safeParse(w);
    if (res.success) {
      valid.push(res.data);
    } else if (validationErrors.length < 3) {
      validationErrors.push(
        res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
      );
    }
  }
  const invalid = workouts.length - valid.length;

  if (valid.length === 0 && !dailyInput) {
    const obj =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? (payload as Record<string, unknown>)
        : {};
    const preview = (v: unknown) =>
      typeof v === "string" ? v.slice(0, 80) : v ?? null;
    const first = workouts[0];
    return NextResponse.json({
      ok: true,
      nuevos: 0,
      actualizados: 0,
      total: 0,
      omitidos: skipped + invalid,
      mensaje: "No se encontraron entrenamientos válidos en el envío.",
      diagnostico: {
        claves_recibidas: Object.keys(obj),
        errores: validationErrors,
        calculado: first
          ? {
              kcal_activas: first.kcal_activas,
              duracion_seg: first.duracion_seg,
              fc_promedio: first.fc_promedio,
              fc_puntos: first.fc_muestras?.length ?? 0,
            }
          : null,
        kcal_recibido: preview(obj.kcal),
      },
    });
  }

  try {
    const admin = createAdminClient();
    const userId = await getOwnerUserId(admin);
    if (!userId) {
      return NextResponse.json(
        { error: "No se encontró el usuario de ALLOWED_USER_EMAIL." },
        { status: 404 }
      );
    }

    let nuevos = 0;
    let actualizados = 0;
    for (let i = 0; i < valid.length; i += 200) {
      const r = await upsertHealthWorkouts(admin, userId, valid.slice(i, i + 200));
      nuevos += r.nuevos;
      actualizados += r.actualizados;
    }

    // Sincronización best-effort del resumen diario en health_daily_metrics
    let dailySaved = false;
    try {
      if (dailyInput) {
        await upsertDailyMetricMerge(admin, userId, dailyInput);
        dailySaved = true;
      }

      const touchedDates = Array.from(new Set(valid.map((w) => w.fecha)));
      for (const fecha of touchedDates) {
        const { data: dayWorkouts } = await admin
          .from(HEALTH_TABLE)
          .select("kcal_activas, duracion_seg, fc_promedio, fc_max, fuente")
          .eq("user_id", userId)
          .eq("fecha", fecha);

        if (dayWorkouts && dayWorkouts.length > 0) {
          const sumKcal = dayWorkouts.reduce((a, w) => a + (Number(w.kcal_activas) || 0), 0);
          const sumMin = Math.round(
            dayWorkouts.reduce((a, w) => a + (Number(w.duracion_seg) || 0) / 60, 0)
          );
          const fcs = dayWorkouts
            .map((w) => (w.fc_promedio !== null ? Number(w.fc_promedio) : null))
            .filter((n): n is number => n !== null);
          const fcMaxes = dayWorkouts
            .map((w) => (w.fc_max !== null ? Number(w.fc_max) : null))
            .filter((n): n is number => n !== null);

          await upsertDailyMetricMerge(admin, userId, {
            fecha,
            kcal_entreno: sumKcal > 0 ? Math.round(sumKcal) : undefined,
            minutos_entreno: sumMin > 0 ? sumMin : undefined,
            fc_entreno_promedio:
              fcs.length > 0
                ? Math.round((fcs.reduce((a, b) => a + b, 0) / fcs.length) * 10) / 10
                : undefined,
            fc_entreno_max: fcMaxes.length > 0 ? Math.max(...fcMaxes) : undefined,
            fuente: (dayWorkouts[0].fuente as string | null) ?? "Apple Salud",
          });
          dailySaved = true;
        }
      }
    } catch {
      // Si aún no existe la tabla health_daily_metrics, no bloquea el guardado de workouts
    }

    return NextResponse.json({
      ok: true,
      nuevos,
      actualizados,
      total: nuevos + actualizados,
      omitidos: skipped + invalid,
      daily_saved: dailySaved,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Error al guardar" },
      { status: 500 }
    );
  }
}
