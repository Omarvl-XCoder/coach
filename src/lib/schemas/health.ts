import { z } from "zod";
import { WORKOUT_KIND_LABEL, type WorkoutKind } from "@/lib/domain/health";

const kinds = Object.keys(WORKOUT_KIND_LABEL) as [WorkoutKind, ...WorkoutKind[]];

const nullableNumber = (min: number, max: number) =>
  z.number().min(min).max(max).nullable();

export const HrSampleSchema = z.object({
  t: z.number().min(-120).max(86400),
  bpm: z.number().min(20).max(260),
});

export const NormalizedWorkoutSchema = z.object({
  external_id: z.string().min(3).max(80),
  tipo: z.enum(kinds),
  tipo_original: z.string().max(120).nullable(),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  inicio: z.iso.datetime({ offset: true }),
  fin: z.iso.datetime({ offset: true }),
  duracion_seg: z.number().int().min(0).max(86400),
  kcal_activas: nullableNumber(0, 10000),
  kcal_basales: nullableNumber(0, 10000),
  distancia_km: nullableNumber(0, 1000),
  pasos: z.number().int().min(0).max(500000).nullable(),
  fc_promedio: nullableNumber(20, 260),
  fc_min: nullableNumber(20, 260),
  fc_max: nullableNumber(20, 260),
  fc_muestras: z.array(HrSampleSchema).max(400).nullable(),
  fuente: z.string().max(120).nullable(),
  origen: z.enum(["xml", "auto_export", "atajo"]),
});

export const HealthImportBatchSchema = z.object({
  workouts: z.array(NormalizedWorkoutSchema).min(1).max(200),
});

export type HealthImportBatch = z.infer<typeof HealthImportBatchSchema>;
