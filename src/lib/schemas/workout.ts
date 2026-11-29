import { z } from "zod";

export const WorkoutExerciseSchema = z.object({
  grupo_muscular: z.string().min(2),
  ejercicio: z.string().min(2),
  series: z.number().int().min(1).max(10),
  repeticiones: z.string().min(1),
  descanso_seg: z.number().int().min(30).max(300),
  rir_objetivo: z.string().min(1),
  alternativa_equipo_ocupado: z.string().min(2),
  nota_lesion: z.string().optional(),
  referencia_inicial: z.string().optional(),
});

export const WorkoutDaySchema = z.object({
  dia: z.enum([
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
    "Domingo",
  ]),
  enfoque: z.string().min(2),
  calentamiento: z.array(z.string().min(3)).min(2).max(6),
  ejercicios: z.array(WorkoutExerciseSchema).min(1),
});

export const WorkoutPlanJsonSchema = z.object({
  division: z.string().min(3),
  motivo_division: z.string().min(10),
  calentamiento_general: z.string().min(10),
  regla_progresion: z.string().min(15),
  sustituciones_por_lesiones: z.string().default("Sin restricciones activas."),
  dias: z.array(WorkoutDaySchema).min(1).max(7),
});

export type WorkoutPlanJson = z.infer<typeof WorkoutPlanJsonSchema>;
export type WorkoutDay = z.infer<typeof WorkoutDaySchema>;
export type WorkoutExercise = z.infer<typeof WorkoutExerciseSchema>;

export const WorkoutLogInputSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  ejercicio: z.string().min(2),
  serie: z.coerce.number().int().min(1).max(20),
  peso_kg: z.coerce.number().min(0).max(1000),
  unidad_carga: z.enum(["kg", "lb", "placas", "discos"]).default("kg"),
  repeticiones: z.coerce.number().int().min(1).max(100),
  rir: z.coerce.number().min(0).max(10).nullable().optional(),
});

export type WorkoutLogInput = z.infer<typeof WorkoutLogInputSchema>;