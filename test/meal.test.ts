import { describe, it, expect } from "vitest";
import {
  BASELINE_FATSECRET_MEAL_PLAN,
  validateMealPlanCalories,
} from "../src/lib/domain/baseline-meal";

describe("Validador de menú semanal (±5% en código)", () => {
  it("aprueba el plan base de FatSecret cuando el objetivo es 3,144 kcal", () => {
    const res = validateMealPlanCalories(BASELINE_FATSECRET_MEAL_PLAN, 3144);
    expect(res.valid).toBe(true);
    expect(res.issues).toHaveLength(0);
    expect(res.recalculatedPlan.dias[0].total_calorias).toBe(3144);
  });

  it("rechaza el menú si las calorías reales salen fuera de ±5% del objetivo", () => {
    const res = validateMealPlanCalories(BASELINE_FATSECRET_MEAL_PLAN, 2400);
    expect(res.valid).toBe(false);
    expect(res.issues.length).toBeGreaterThan(0);
  });
});