import { z } from "zod";

export const MealIngredientSchema = z.object({
  alimento: z.string().min(2),
  gramos: z.number().min(1),
  calorias: z.number().min(0),
  proteina_g: z.number().min(0),
  grasa_g: z.number().min(0),
  carbohidratos_g: z.number().min(0),
});

export const MealSwapSchema = z.object({
  opcion: z.string().min(3),
  nota_macros: z.string().min(3),
});

export const MealEntrySchema = z.object({
  nombre: z.string().min(2),
  ingredientes: z.array(MealIngredientSchema).min(1),
  calorias: z.number().min(0),
  proteina_g: z.number().min(0),
  grasa_g: z.number().min(0),
  carbohidratos_g: z.number().min(0),
  reemplazos: z.array(MealSwapSchema).min(1),
});

export const MealDaySchema = z.object({
  dia: z.string().min(2),
  comidas: z.array(MealEntrySchema).min(2),
  total_calorias: z.number().min(0),
  total_proteina_g: z.number().min(0),
  total_grasa_g: z.number().min(0),
  total_carbohidratos_g: z.number().min(0),
});

export const ShoppingSectionSchema = z.object({
  seccion: z.string().min(2),
  items: z.array(z.string().min(2)).min(1),
});

export const MealPlanJsonSchema = z.object({
  modo_batch_cooking: z.boolean(),
  guia_preparacion_lotes: z.array(z.string()).optional(),
  dias: z.array(MealDaySchema).min(1).max(7),
  lista_compras: z.array(ShoppingSectionSchema).min(1),
});

export type MealPlanJson = z.infer<typeof MealPlanJsonSchema>;
export type ShoppingSection = z.infer<typeof ShoppingSectionSchema>;