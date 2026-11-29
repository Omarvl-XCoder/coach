export type Sexo = "masculino" | "femenino";
export type Objetivo = "masa" | "grasa" | "resistencia";

export interface NutritionInput {
  edad: number;
  sexo: Sexo;
  estatura_cm: number;
  peso_kg: number;
  dias_por_semana: number;
  objetivo: Objetivo;
}

export interface NutritionMetric {
  valor: number;
  unidad: string;
  formula: string;
  explicacion: string;
}

export interface NutritionResult {
  tmb: NutritionMetric;
  factor_actividad: number;
  tdee: NutritionMetric;
  calorias: NutritionMetric;
  proteina_g: NutritionMetric;
  grasa_g: NutritionMetric;
  carbohidratos_g: NutritionMetric;
  formula_usada: string;
}

// Datos reales extraídos de tu Diario de Comidas (FatSecret)
export const BASELINE_FATSECRET_TARGETS = {
  calorias: 3144,
  proteina_g: 149,
  grasa_g: 78,
  carbohidratos_g: 485,
  formula_usada: "Plan actual importado (FatSecret: 3,144 kcal | 149P / 78G / 485C)",
};

export const BASELINE_FOODS = [
  "Tortillas de maíz",
  "Frijoles cocidos",
  "Bistec de res",
  "Atún en agua",
  "Huevo",
  "Proteína vegetal Falcon chocolate",
  "Leche",
  "Avena",
  "Papa cocida",
  "Plátano",
  "Manzana roja",
  "Fresas",
  "Aguacate",
  "Verduras al vapor",
  "Jitomate",
  "Cebolla",
  "Lechuga",
  "Mayonesa",
  "Galletas Marías",
  "Aceite de oliva en aerosol",
];

export function getActivityFactor(diasPorSemana: number): number {
  if (diasPorSemana <= 2) return 1.375;
  if (diasPorSemana <= 4) return 1.55;
  if (diasPorSemana <= 6) return 1.725;
  return 1.9;
}

export function calculateNutritionTargets(input: NutritionInput): NutritionResult {
  const { edad, sexo, estatura_cm, peso_kg, dias_por_semana, objetivo } = input;

  // 1. TMB con Mifflin-St Jeor
  const baseTmb = 10 * peso_kg + 6.25 * estatura_cm - 5 * edad;
  const tmbVal = Math.round(sexo === "masculino" ? baseTmb + 5 : baseTmb - 161);
  const tmbFormula =
    sexo === "masculino"
      ? `10×${peso_kg} + 6.25×${estatura_cm} - 5×${edad} + 5`
      : `10×${peso_kg} + 6.25×${estatura_cm} - 5×${edad} - 161`;

  // 2. Gasto energético total (TDEE)
  const factor = getActivityFactor(dias_por_semana);
  const tdeeVal = Math.round(tmbVal * factor);

  // 3. Calorías objetivo (sin déficits extremos)
  let ajustePct = 0;
  let ajusteTexto = "Mantenimiento (0%)";
  if (objetivo === "grasa") {
    ajustePct = -0.175; // dentro de 15-20% de déficit
    ajusteTexto = "Déficit de 17.5%";
  } else if (objetivo === "masa") {
    ajustePct = 0.08; // dentro de 5-10% de superávit
    ajusteTexto = "Superávit de 8%";
  }

  // Piso de seguridad: nunca bajar por debajo del TMB
  const caloriasVal = Math.max(tmbVal, Math.round(tdeeVal * (1 + ajustePct)));

  // 4. Macros: proteína 2.0 g/kg (1.8-2.2), grasa 0.9 g/kg (0.8-1.0), carbos el resto
  const proteinaVal = Math.round(peso_kg * 2.0);
  const grasaVal = Math.round(peso_kg * 0.9);
  const caloriasRestantes = Math.max(0, caloriasVal - proteinaVal * 4 - grasaVal * 9);
  const carbosVal = Math.round(caloriasRestantes / 4);

  return {
    tmb: {
      valor: tmbVal,
      unidad: "kcal",
      formula: tmbFormula,
      explicacion: "Energía mínima que quema tu cuerpo en reposo absoluto (Mifflin-St Jeor).",
    },
    factor_actividad: factor,
    tdee: {
      valor: tdeeVal,
      unidad: "kcal",
      formula: `${tmbVal} × ${factor} (${dias_por_semana} días/sem)`,
      explicacion: "Gasto energético diario estimado sumando tu actividad y entrenamientos.",
    },
    calorias: {
      valor: caloriasVal,
      unidad: "kcal",
      formula: `${tdeeVal} × ${(1 + ajustePct).toFixed(3)} (${ajusteTexto})`,
      explicacion:
        objetivo === "masa"
          ? "Superávit controlado para ganar músculo minimizando grasa."
          : objetivo === "grasa"
            ? "Déficit moderado y sostenible para perder grasa protegiendo tu músculo."
            : "Calorías de mantenimiento para sostener rendimiento y recuperación.",
    },
    proteina_g: {
      valor: proteinaVal,
      unidad: "g",
      formula: `${peso_kg} kg × 2.0 g/kg`,
      explicacion: "Aporte óptimo (rango 1.8–2.2 g/kg) para reparar y construir músculo.",
    },
    grasa_g: {
      valor: grasaVal,
      unidad: "g",
      formula: `${peso_kg} kg × 0.9 g/kg`,
      explicacion: "Grasa esencial (rango 0.8–1.0 g/kg) para salud hormonal y energía.",
    },
    carbohidratos_g: {
      valor: carbosVal,
      unidad: "g",
      formula: `(${caloriasVal} - ${proteinaVal}×4 - ${grasaVal}×9) ÷ 4`,
      explicacion: "Combustible principal para rendir fuerte en tus sesiones de gimnasio.",
    },
    formula_usada: `Mifflin-St Jeor × ${factor} (${ajusteTexto})`,
  };
}

export function isWithinCalorieTolerance(
  actualCalories: number,
  targetCalories: number,
  tolerancePct = 0.05
): boolean {
  if (targetCalories <= 0) return false;
  const diff = Math.abs(actualCalories - targetCalories) / targetCalories;
  return diff <= tolerancePct;
}