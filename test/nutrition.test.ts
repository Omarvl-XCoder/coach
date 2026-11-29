import { describe, it, expect } from "vitest";
import {
  calculateNutritionTargets,
  getActivityFactor,
  isWithinCalorieTolerance,
} from "../src/lib/domain/nutrition";

describe("Fórmulas nutricionales (Mifflin-St Jeor)", () => {
  it("asigna el factor de actividad correcto según días de entrenamiento", () => {
    expect(getActivityFactor(2)).toBe(1.375);
    expect(getActivityFactor(4)).toBe(1.55);
    expect(getActivityFactor(5)).toBe(1.725);
    expect(getActivityFactor(7)).toBe(1.9);
  });

  it("calcula correctamente volumen (masa) para perfil masculino", () => {
    const res = calculateNutritionTargets({
      edad: 22,
      sexo: "masculino",
      estatura_cm: 175,
      peso_kg: 74,
      dias_por_semana: 5,
      objetivo: "masa",
    });

    // TMB = 10*74 + 6.25*175 - 5*22 + 5 = 740 + 1093.75 - 110 + 5 = 1729
    expect(res.tmb.valor).toBe(1729);
    // TDEE = 1729 * 1.725 = 2983
    expect(res.tdee.valor).toBe(2983);
    // Masa (+8%) = 3222
    expect(res.calorias.valor).toBe(3222);
    // Proteína 2.0 g/kg = 148g, Grasa 0.9 g/kg = 67g
    expect(res.proteina_g.valor).toBe(148);
    expect(res.grasa_g.valor).toBe(67);
    expect(res.carbohidratos_g.valor).toBeGreaterThan(400);
  });

  it("aplica déficit moderado (15-20%) en objetivo grasa sin caer bajo el TMB", () => {
    const res = calculateNutritionTargets({
      edad: 25,
      sexo: "femenino",
      estatura_cm: 165,
      peso_kg: 62,
      dias_por_semana: 4,
      objetivo: "grasa",
    });

    expect(res.calorias.valor).toBeLessThan(res.tdee.valor);
    expect(res.calorias.valor).toBeGreaterThanOrEqual(res.tmb.valor);
  });

  it("mantiene calorías en objetivo resistencia", () => {
    const res = calculateNutritionTargets({
      edad: 22,
      sexo: "masculino",
      estatura_cm: 175,
      peso_kg: 74,
      dias_por_semana: 5,
      objetivo: "resistencia",
    });

    expect(res.calorias.valor).toBe(res.tdee.valor);
  });

  it("valida tolerancia de ±5% en calorías diarias", () => {
    expect(isWithinCalorieTolerance(3144, 3144)).toBe(true);
    expect(isWithinCalorieTolerance(3290, 3144)).toBe(true);
    expect(isWithinCalorieTolerance(2800, 3144)).toBe(false);
  });
});