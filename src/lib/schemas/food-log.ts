import { z } from "zod";

export const FoodChatRequestSchema = z.object({
  message: z.string().trim().min(1, "Escribe lo que comiste o tu duda.").max(1000),
});

export const ParsedFoodItemSchema = z.object({
  alimento: z.string().min(2),
  porcion: z.string().default("1 porción"),
  calorias: z.number().min(0).max(5000),
  proteina_g: z.number().min(0).max(400),
  carbohidratos_g: z.number().min(0).max(800),
  grasa_g: z.number().min(0).max(300),
});

export const NutritionChatAiSchema = z.object({
  items_a_registrar: z.array(ParsedFoodItemSchema).default([]),
  respuesta: z.string().min(5),
});

export type ParsedFoodItem = z.infer<typeof ParsedFoodItemSchema>;
export type NutritionChatAiResponse = z.infer<typeof NutritionChatAiSchema>;