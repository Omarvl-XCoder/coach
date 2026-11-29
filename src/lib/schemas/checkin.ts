import { z } from "zod";

export const WeeklyCheckinInputSchema = z.object({
  semana: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa formato YYYY-MM-DD"),
  peso_promedio: z.coerce.number().min(30).max(250),
  cintura_cm: z.coerce.number().min(40).max(200).nullable().optional(),
  cadera_cm: z.coerce.number().min(50).max(200).nullable().optional(),
  brazo_cm: z.coerce.number().min(15).max(80).nullable().optional(),
  adherencia_dieta_pct: z.coerce.number().int().min(0).max(100),
  energia: z.coerce.number().int().min(1).max(10),
  sueno: z.coerce.number().int().min(1).max(10),
  hambre: z.coerce.number().int().min(1).max(10),
  notas: z.string().max(1000).default(""),
});

export type WeeklyCheckinInput = z.infer<typeof WeeklyCheckinInputSchema>;

export const AdjustmentAiResponseSchema = z.object({
  explicacion_general: z.string().min(10),
  reemplazo_ejercicio: z
    .object({
      ejercicio_anterior: z.string(),
      ejercicio_nuevo: z.string(),
      series: z.number().int().min(1).max(8),
      repeticiones: z.string(),
      motivo: z.string(),
    })
    .nullable()
    .optional(),
});

export type AdjustmentAiResponse = z.infer<typeof AdjustmentAiResponseSchema>;