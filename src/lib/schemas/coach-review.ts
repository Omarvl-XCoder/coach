import { z } from "zod";

const nullableOptNumber = (min: number, max: number) =>
  z.coerce.number().min(min).max(max).nullable().optional();

const nullableOptInt = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max).nullable().optional();

export const DailyMetricInputSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD"),
  kcal_entreno: nullableOptNumber(0, 5000),
  kcal_activas_dia: nullableOptNumber(0, 8000),
  minutos_entreno: nullableOptInt(0, 1440),
  pasos: nullableOptInt(0, 200000),
  fc_entreno_promedio: nullableOptNumber(25, 240),
  fc_entreno_max: nullableOptNumber(25, 250),

  sueno_horas: nullableOptNumber(0, 24),
  sueno_score: nullableOptInt(0, 100),
  sueno_profundo_min: nullableOptInt(0, 720),
  sueno_rem_min: nullableOptInt(0, 720),
  hrv_ms: nullableOptNumber(1, 300),
  fc_reposo: nullableOptNumber(25, 160),
  vo2_max: nullableOptNumber(10, 95),
  spo2_pct: nullableOptNumber(50, 100),
  readiness_score: nullableOptInt(0, 100),

  fuente: z.string().max(120).nullable().optional(),
  notas: z.string().max(400).nullable().optional(),
});

export type DailyMetricInput = z.infer<typeof DailyMetricInputSchema>;

export const DailyDashboardPatchSchema = DailyMetricInputSchema.extend({
  peso_kg: nullableOptNumber(30, 250),
  kcal_comidas: nullableOptNumber(0, 10000),
  proteina_g: nullableOptNumber(0, 500),
});

export type DailyDashboardPatchInput = z.infer<typeof DailyDashboardPatchSchema>;

export const CalorieRecommendationSchema = z.object({
  accion: z.enum(["subir", "bajar", "mantener"]),
  delta_kcal: z.number().int().min(-300).max(300),
  macro_objetivo: z.enum(["carbohidratos", "grasas", "proteina", "ninguno"]),
  delta_gramos: z.number().int().min(-100).max(100),
  motivo: z.string().min(5).max(400),
});

export const ExerciseAdjustmentItemSchema = z.object({
  ejercicio: z.string().min(1).max(120),
  cambio: z.string().min(2).max(200),
  delta_series: z.number().int().min(-2).max(2).optional(),
  ejercicio_nuevo: z.string().max(120).nullable().optional(),
  motivo: z.string().min(3).max(300),
});

export const TrainingRecommendationSchema = z.object({
  accion: z.enum([
    "subir_serie",
    "subir_carga",
    "mantener",
    "descargar",
    "cambiar_ejercicio",
  ]),
  detalle: z.string().min(5).max(500),
  ejercicios_ajustar: z.array(ExerciseAdjustmentItemSchema).max(6),
});

export const WeeklyReviewAiSchema = z.object({
  veredicto: z.enum(["progresando", "estable", "fatiga", "estancado"]),
  score_semana: z.number().int().min(0).max(100),
  resumen_ejecutivo: z.string().min(10).max(800),
  analisis_fuerza: z.string().min(10).max(800),
  analisis_nutricion: z.string().min(10).max(800),
  analisis_recuperacion: z.string().min(10).max(800),
  recomendacion_calorias: CalorieRecommendationSchema,
  recomendacion_entrenamiento: TrainingRecommendationSchema,
});

export type WeeklyReviewAi = z.infer<typeof WeeklyReviewAiSchema>;
export type CalorieRecommendation = z.infer<typeof CalorieRecommendationSchema>;
export type TrainingRecommendation = z.infer<typeof TrainingRecommendationSchema>;

export const ApplyReviewActionSchema = z.object({
  review_id: z.string().uuid(),
  aplicar: z.enum(["calorias", "rutina"]),
});

export const DailyBriefingAiSchema = z.object({
  titular: z.string().min(6).max(160),
  veredicto: z.enum(["apretar", "normal", "moderar", "descansar"]),
  recomendacion_entreno: z.string().min(10).max(500),
  recomendacion_nutricion: z.string().min(10).max(400),
  recomendacion_recuperacion: z.string().min(10).max(400),
  senales_clave: z.array(z.string().min(3).max(160)).min(2).max(4),
});

export type DailyBriefingAi = z.infer<typeof DailyBriefingAiSchema>;
