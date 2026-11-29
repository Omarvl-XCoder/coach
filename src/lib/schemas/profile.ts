import { z } from "zod";

export const ProfileSchema = z.object({
  edad: z.coerce.number().int().min(14, "Mínimo 14 años").max(100, "Máximo 100 años"),
  sexo: z.enum(["masculino", "femenino"]),
  estatura_cm: z.coerce.number().min(120, "Mínimo 120 cm").max(230, "Máximo 230 cm"),
  peso_inicial_kg: z.coerce.number().min(35, "Mínimo 35 kg").max(220, "Máximo 220 kg"),
  objetivo: z.enum(["masa", "grasa", "resistencia"]),
  meta_medible: z.string().min(3, "Describe tu meta medible").max(200),
  fecha_meta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Usa formato YYYY-MM-DD"),
  experiencia: z.enum(["principiante", "intermedio", "avanzado"]),
  dias_por_semana: z.coerce.number().int().min(1).max(7),
  minutos_por_sesion: z.coerce.number().int().min(20).max(180),
  lugar_entrenamiento: z.string().min(2).max(100),
  equipo: z.array(z.string()).default([]),
  lesiones: z.string().max(400).default(""),
  alimentos_habituales: z.array(z.string()).default([]),
  alimentos_excluidos: z.array(z.string()).default([]),
  veces_que_cocina_por_semana: z.coerce.number().int().min(1).max(14),
  usar_calculo_importado: z.boolean().default(false),
});

export type ProfileInput = z.infer<typeof ProfileSchema>;