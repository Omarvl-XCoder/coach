import type { MealPlanJson } from "@/lib/schemas/meal";
import { isWithinCalorieTolerance } from "./nutrition";

export interface MealValidationResult {
  valid: boolean;
  issues: string[];
  recalculatedPlan: MealPlanJson;
}

/**
 * Recalcula los totales reales sumando cada ingrediente en código
 * (sin confiar en la suma que reporte la IA) y verifica el ±5%.
 */
export function validateMealPlanCalories(
  plan: MealPlanJson,
  targetCalories: number
): MealValidationResult {
  const issues: string[] = [];

  const recalculatedDays = plan.dias.map((day) => {
    const recalculatedMeals = day.comidas.map((meal) => {
      const cals = Math.round(
        meal.ingredientes.reduce((acc, i) => acc + i.calorias, 0)
      );
      const prot = Math.round(
        meal.ingredientes.reduce((acc, i) => acc + i.proteina_g, 0)
      );
      const grasa = Math.round(
        meal.ingredientes.reduce((acc, i) => acc + i.grasa_g, 0)
      );
      const carbs = Math.round(
        meal.ingredientes.reduce((acc, i) => acc + i.carbohidratos_g, 0)
      );

      return {
        ...meal,
        calorias: cals,
        proteina_g: prot,
        grasa_g: grasa,
        carbohidratos_g: carbs,
      };
    });

    const totalCalorias = recalculatedMeals.reduce((acc, m) => acc + m.calorias, 0);
    const totalProteina = recalculatedMeals.reduce((acc, m) => acc + m.proteina_g, 0);
    const totalGrasa = recalculatedMeals.reduce((acc, m) => acc + m.grasa_g, 0);
    const totalCarbs = recalculatedMeals.reduce((acc, m) => acc + m.carbohidratos_g, 0);

    if (!isWithinCalorieTolerance(totalCalorias, targetCalories, 0.05)) {
      const diffPct = Math.round(
        ((totalCalorias - targetCalories) / targetCalories) * 100
      );
      issues.push(
        `${day.dia}: suma real ${totalCalorias} kcal (${diffPct > 0 ? "+" : ""}${diffPct}% vs objetivo ${targetCalories} kcal)`
      );
    }

    return {
      ...day,
      comidas: recalculatedMeals,
      total_calorias: totalCalorias,
      total_proteina_g: totalProteina,
      total_grasa_g: totalGrasa,
      total_carbohidratos_g: totalCarbs,
    };
  });

  return {
    valid: issues.length === 0,
    issues,
    recalculatedPlan: {
      ...plan,
      dias: recalculatedDays,
    },
  };
}

// Tu día base real extraído de Diario de Comidas (FatSecret: 3,144 kcal)
const BASE_COMIDAS = [
  {
    nombre: "Desayuno",
    ingredientes: [
      { alimento: "Tortillas de maíz (4 pzas)", gramos: 120, calorias: 209, proteina_g: 5.5, grasa_g: 2.7, carbohidratos_g: 42.9 },
      { alimento: "Frijoles cocidos", gramos: 220, calorias: 332, proteina_g: 12.2, grasa_g: 11.3, carbohidratos_g: 47.1 },
      { alimento: "Bistec de res", gramos: 80, calorias: 108, proteina_g: 17.5, grasa_g: 3.7, carbohidratos_g: 0 },
      { alimento: "Galletas Marías", gramos: 60, calorias: 245, proteina_g: 4.0, grasa_g: 4.4, carbohidratos_g: 47.5 },
      { alimento: "Plátano", gramos: 118, calorias: 105, proteina_g: 1.3, grasa_g: 0.4, carbohidratos_g: 27.0 },
      { alimento: "Aguacate", gramos: 100, calorias: 80, proteina_g: 1.0, grasa_g: 7.3, carbohidratos_g: 4.3 },
      { alimento: "Jitomate y lechuga", gramos: 80, calorias: 13, proteina_g: 0.7, grasa_g: 0.1, carbohidratos_g: 2.9 },
    ],
    calorias: 1092,
    proteina_g: 42,
    grasa_g: 30,
    carbohidratos_g: 172,
    reemplazos: [
      {
        opcion: "80 g pechuga de pollo a la plancha + 200 g arroz cocido + 1/2 aguacate + 2 tortillas",
        nota_macros: "Mantiene ~42 g proteína y carbohidratos complejos equivalentes.",
      },
    ],
  },
  {
    nombre: "Almuerzo",
    ingredientes: [
      { alimento: "Papa cocida", gramos: 350, calorias: 281, proteina_g: 7.6, grasa_g: 0.4, carbohidratos_g: 63.8 },
      { alimento: "Atún en agua (Dolores)", gramos: 80, calorias: 64, proteina_g: 16.0, grasa_g: 0, carbohidratos_g: 0 },
      { alimento: "Verduras al vapor", gramos: 150, calorias: 120, proteina_g: 4.1, grasa_g: 3.1, carbohidratos_g: 19.0 },
      { alimento: "Mayonesa", gramos: 20, calorias: 78, proteina_g: 0.2, grasa_g: 6.7, carbohidratos_g: 4.8 },
      { alimento: "Plátano", gramos: 118, calorias: 105, proteina_g: 1.3, grasa_g: 0.4, carbohidratos_g: 27.0 },
      { alimento: "Manzana roja", gramos: 150, calorias: 73, proteina_g: 0.4, grasa_g: 0.2, carbohidratos_g: 19.3 },
    ],
    calorias: 721,
    proteina_g: 30,
    grasa_g: 11,
    carbohidratos_g: 134,
    reemplazos: [
      {
        opcion: "250 g pasta cocida + 90 g pollo deshebrado + verduras al vapor + 1 manzana",
        nota_macros: "Calorías y proteína equivalentes (~720 kcal, ~30 g P).",
      },
    ],
  },
  {
    nombre: "Cena",
    ingredientes: [
      { alimento: "Huevo entero (4 medianos)", gramos: 200, calorias: 259, proteina_g: 22.1, grasa_g: 17.5, carbohidratos_g: 1.4 },
      { alimento: "Tortillas de maíz (2 pzas)", gramos: 60, calorias: 105, proteina_g: 2.7, grasa_g: 1.4, carbohidratos_g: 21.4 },
      { alimento: "Plátano", gramos: 118, calorias: 105, proteina_g: 1.3, grasa_g: 0.4, carbohidratos_g: 27.0 },
      { alimento: "Jitomate y cebolla", gramos: 130, calorias: 26, proteina_g: 1.2, grasa_g: 0.2, carbohidratos_g: 5.7 },
      { alimento: "Aceite de oliva en aerosol", gramos: 2, calorias: 14, proteina_g: 0, grasa_g: 1.5, carbohidratos_g: 0 },
    ],
    calorias: 509,
    proteina_g: 27,
    grasa_g: 21,
    carbohidratos_g: 56,
    reemplazos: [
      {
        opcion: "3 huevos + 100 g queso panela + 2 tortillas + pico de gallo",
        nota_macros: "Mantiene ~27 g proteína y grasas saludables similares.",
      },
    ],
  },
  {
    nombre: "Colación / Licuado",
    ingredientes: [
      { alimento: "Avena", gramos: 120, calorias: 467, proteina_g: 20.3, grasa_g: 8.3, carbohidratos_g: 79.5 },
      { alimento: "Proteína vegetal Falcon chocolate", gramos: 30, calorias: 110, proteina_g: 22.0, grasa_g: 1.0, carbohidratos_g: 3.0 },
      { alimento: "Leche Lala (188 ml)", gramos: 188, calorias: 116, proteina_g: 5.9, grasa_g: 6.2, carbohidratos_g: 9.0 },
      { alimento: "Plátano", gramos: 118, calorias: 105, proteina_g: 1.3, grasa_g: 0.4, carbohidratos_g: 27.0 },
      { alimento: "Fresas", gramos: 75, calorias: 24, proteina_g: 0.5, grasa_g: 0.2, carbohidratos_g: 5.8 },
    ],
    calorias: 822,
    proteina_g: 50,
    grasa_g: 16,
    carbohidratos_g: 124,
    reemplazos: [
      {
        opcion: "200 g yogur griego + 100 g avena + 1 scoop proteína + 1 plátano",
        nota_macros: "Mantiene ~50 g proteína y energía post-entreno.",
      },
    ],
  },
];

const DIAS_SEMANA = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

export const BASELINE_FATSECRET_MEAL_PLAN: MealPlanJson = {
  modo_batch_cooking: true,
  guia_preparacion_lotes: [
    "Domingo (45 min): cuece 1.5 kg de frijoles y 2.5 kg de papa en cubos para toda la semana.",
    "Domingo y Miércoles (20 min): asa tus porciones de bistec de res (80 g por porción) y cuece verduras al vapor para 3–4 días.",
    "Diario (5 min): licuado de avena con proteína Falcon, leche, plátano y fresas + huevos al gusto en la cena.",
  ],
  dias: DIAS_SEMANA.map((dia) => ({
    dia,
    comidas: BASE_COMIDAS,
    total_calorias: 3144,
    total_proteina_g: 149,
    total_grasa_g: 78,
    total_carbohidratos_g: 486,
  })),
  lista_compras: [
    {
      seccion: "Frutas y verduras",
      items: [
        "Plátano (4 kg / ~28 piezas)",
        "Papa blanca (2.5 kg)",
        "Manzana roja (7 piezas)",
        "Fresas (500 g)",
        "Aguacate (4 piezas)",
        "Jitomate (1.2 kg)",
        "Verduras para vapor (1 kg)",
        "Lechuga (1 pieza) y cebolla (2 piezas)",
      ],
    },
    {
      seccion: "Proteínas",
      items: [
        "Bistec de res magro (600 g)",
        "Atún en agua Dolores (7 latas de 80 g drenado)",
        "Huevo (1 cartera de 30 piezas)",
        "Proteína vegetal Falcon chocolate (1 bote)",
      ],
    },
    {
      seccion: "Abarrotes",
      items: [
        "Avena en hojuelas (1 kg)",
        "Frijoles (1.5 kg cocidos o 600 g crudos)",
        "Tortillas de maíz (1.3 kg)",
        "Galletas Marías (3 paquetes)",
        "Mayonesa (1 frasco chico)",
        "Aceite de oliva en aerosol PAM",
      ],
    },
    {
      seccion: "Lácteos",
      items: ["Leche Lala (2 litros)"],
    },
  ],
};