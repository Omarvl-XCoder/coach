import { describe, it, expect } from "vitest";
import {
  evaluateWeeklyCheckin,
  findStalledExercises,
  reduceWorkoutVolume20Pct,
} from "../src/lib/domain/adjustments";
import { detectMedicalAlert } from "../src/lib/domain/safety";
import { BASELINE_EXCEL_WORKOUT } from "../src/lib/domain/baseline-workout";

describe("Reglas automáticas de ajuste y seguridad", () => {
  it("detecta dolor agudo o mareo y pausa aumentos de carga", () => {
    const alert = detectMedicalAlert("Tuve dolor agudo en el hombro y algo de mareo");
    expect(alert.hasAlert).toBe(true);
    expect(alert.message).toContain("médico");
  });

  it("sube +150 kcal en objetivo masa tras 2 semanas sin subir peso con adherencia >= 80%", () => {
    const res = evaluateWeeklyCheckin({
      objetivo: "masa",
      historyAsc: [
        { semana: "2026-11-08", peso_promedio: 74.2, adherencia_dieta_pct: 90, energia: 8, sueno: 8, notas: "" },
        { semana: "2026-11-15", peso_promedio: 74.1, adherencia_dieta_pct: 85, energia: 8, sueno: 7, notas: "" },
        { semana: "2026-11-22", peso_promedio: 74.0, adherencia_dieta_pct: 88, energia: 7, sueno: 7, notas: "" },
      ],
      workoutLogs: [],
    });

    const calAdj = res.ajustes.find((a) => a.tipo === "calorias");
    expect(calAdj).toBeDefined();
    expect(calAdj?.delta_calorias).toBe(150);
    expect(res.delta_semana_anterior_kg).toBe(-0.1);
    expect(res.tendencia_4_semanas_kg).toBe(-0.2);
  });

  it("no ajusta calorías si la adherencia es menor a 80%", () => {
    const res = evaluateWeeklyCheckin({
      objetivo: "grasa",
      historyAsc: [
        { semana: "2026-11-08", peso_promedio: 80.0, adherencia_dieta_pct: 70, energia: 8, sueno: 8, notas: "" },
        { semana: "2026-11-15", peso_promedio: 80.2, adherencia_dieta_pct: 65, energia: 8, sueno: 8, notas: "" },
        { semana: "2026-11-22", peso_promedio: 80.3, adherencia_dieta_pct: 75, energia: 8, sueno: 8, notas: "" },
      ],
      workoutLogs: [],
    });

    expect(res.ajustes.find((a) => a.tipo === "calorias")).toBeUndefined();
  });

  it("reduce volumen 20% cuando energía o sueño promedian menos de 5", () => {
    const res = evaluateWeeklyCheckin({
      objetivo: "masa",
      historyAsc: [
        { semana: "2026-11-15", peso_promedio: 74.0, adherencia_dieta_pct: 90, energia: 4, sueno: 4, notas: "" },
        { semana: "2026-11-22", peso_promedio: 74.3, adherencia_dieta_pct: 90, energia: 4, sueno: 5, notas: "" },
      ],
      workoutLogs: [],
    });

    expect(res.ajustes.find((a) => a.tipo === "volumen")?.factor_volumen).toBe(0.8);

    const reduced = reduceWorkoutVolume20Pct(BASELINE_EXCEL_WORKOUT);
    // Un ejercicio de 4 series (ahora Lunes: Torso A) pasa a round(4 * 0.8) = 3 series
    const cable = reduced.dias[0].ejercicios.find((e) => e.ejercicio === "Elevación de cable");
    expect(cable?.series).toBe(3);
  });

  it("detecta un ejercicio estancado durante 3 sesiones sin mejorar carga ni reps", () => {
    const stalled = findStalledExercises([
      { fecha: "2026-11-01", ejercicio: "Press de pecho plano con barra", peso_kg: 60, repeticiones: 10 },
      { fecha: "2026-11-08", ejercicio: "Press de pecho plano con barra", peso_kg: 60, repeticiones: 10 },
      { fecha: "2026-11-15", ejercicio: "Press de pecho plano con barra", peso_kg: 60, repeticiones: 9 },
    ]);

    expect(stalled).toContain("Press de pecho plano con barra");
  });
});