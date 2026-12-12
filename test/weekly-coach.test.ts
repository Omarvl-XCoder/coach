import { describe, it, expect } from "vitest";
import {
  buildDailyTrackerRange,
  computeExerciseProgress,
  buildWeeklyCoachSnapshot,
  applyCalorieRecommendation,
  applyTrainingRecommendation,
} from "../src/lib/domain/weekly-coach";
import type { WorkoutPlanJson } from "../src/lib/schemas/workout";

const SAMPLE_PLAN: WorkoutPlanJson = {
  division: "Push / Pull / Legs",
  motivo_division: "Frecuencia equilibrada para hipertrofia.",
  calentamiento_general: "5 min caminata + movilidad articular completa.",
  regla_progresion: "Sube 2.5 kg cuando completes el rango superior en todas las series.",
  sustituciones_por_lesiones: "Sin restricciones activas.",
  dias: [
    {
      dia: "Lunes",
      enfoque: "Pecho y Tríceps",
      calentamiento: ["Rotación de hombros", "Series de aproximación"],
      ejercicios: [
        {
          grupo_muscular: "Pecho",
          ejercicio: "Press de banca con barra",
          series: 4,
          repeticiones: "6-8",
          descanso_seg: 120,
          rir_objetivo: "2",
          alternativa_equipo_ocupado: "Press con mancuernas",
        },
        {
          grupo_muscular: "Hombro",
          ejercicio: "Elevaciones laterales",
          series: 3,
          repeticiones: "12-15",
          descanso_seg: 60,
          rir_objetivo: "1",
          alternativa_equipo_ocupado: "Elevaciones en polea",
        },
      ],
    },
  ],
};

describe("Tracker diario (buildDailyTrackerRange)", () => {
  it("cruza entrenos Apple Salud, métricas manuales, comidas, peso y series gym", () => {
    const days = buildDailyTrackerRange({
      startIso: "2026-12-07",
      endIso: "2026-12-09",
      workouts: [
        {
          tipo: "fuerza",
          fecha: "2026-12-07",
          duracion_seg: 3000,
          kcal_activas: 380,
          distancia_km: null,
          fc_promedio: 130,
          fc_max: 165,
        },
      ],
      dailyMetrics: [
        {
          fecha: "2026-12-07",
          kcal_entreno: null,
          kcal_activas_dia: 520,
          minutos_entreno: null,
          pasos: 7500,
          fc_entreno_promedio: null,
          fc_entreno_max: null,
          sueno_horas: 7.5,
          sueno_score: 82,
          sueno_profundo_min: 90,
          sueno_rem_min: 100,
          hrv_ms: 78,
          fc_reposo: 54,
          vo2_max: 49.5,
          spo2_pct: 98,
          readiness_score: 84,
          fuente: "Amazfit Active 3",
        },
        {
          fecha: "2026-12-08",
          kcal_entreno: 310,
          kcal_activas_dia: null,
          minutos_entreno: 45,
          pasos: null,
          fc_entreno_promedio: 126,
          fc_entreno_max: null,
          sueno_horas: 6.5,
          sueno_score: null,
          sueno_profundo_min: null,
          sueno_rem_min: null,
          hrv_ms: null,
          fc_reposo: null,
          vo2_max: null,
          spo2_pct: null,
          readiness_score: null,
          fuente: "Manual",
        },
      ],
      foodLogs: [
        { fecha: "2026-12-07", calorias: 2400, proteina_g: 160, carbohidratos_g: 260, grasa_g: 75 },
        { fecha: "2026-12-07", calorias: 450, proteina_g: 30, carbohidratos_g: 50, grasa_g: 14 },
      ],
      weights: [{ fecha: "2026-12-07", peso_kg: 76.4 }],
      workoutLogs: [
        { fecha: "2026-12-07", ejercicio: "Press de banca", peso_kg: 80, repeticiones: 8 },
        { fecha: "2026-12-07", ejercicio: "Press de banca", peso_kg: 80, repeticiones: 8 },
        { fecha: "2026-12-07", ejercicio: "Fondos", peso_kg: 10, repeticiones: 10 },
      ],
    });

    expect(days).toHaveLength(3);
    expect(days[0]).toMatchObject({
      fecha: "2026-12-07",
      dia_corto: "Lun",
      kcal_entreno: 380,
      minutos_entreno: 50,
      fc_promedio: 130,
      series_gym: 3,
      ejercicios_gym: 2,
      kcal_comidas: 2850,
      proteina_g: 190,
      peso_kg: 76.4,
      sueno_horas: 7.5,
      hrv_ms: 78,
      vo2_max: 49.5,
    });
    expect(days[1]).toMatchObject({
      fecha: "2026-12-08",
      kcal_entreno: 310,
      minutos_entreno: 45,
      sueno_horas: 6.5,
      fuente_dia: "Manual",
    });
    expect(days[2].kcal_entreno).toBeNull();
  });

  it("permite sobrescribir manualmente kcal, minutos, pulso e incluso anular a 0 sobre un workout de Apple Salud", () => {
    const days = buildDailyTrackerRange({
      startIso: "2026-12-10",
      endIso: "2026-12-11",
      workouts: [
        {
          tipo: "fuerza",
          fecha: "2026-12-10",
          duracion_seg: 3600,
          kcal_activas: 550,
          distancia_km: null,
          fc_promedio: 145,
          fc_max: 175,
        },
        {
          tipo: "caminata",
          fecha: "2026-12-11",
          duracion_seg: 1800,
          kcal_activas: 200,
          distancia_km: null,
          fc_promedio: 110,
          fc_max: 125,
        },
      ],
      dailyMetrics: [
        {
          fecha: "2026-12-10",
          kcal_entreno: 340,
          kcal_activas_dia: null,
          minutos_entreno: 45,
          pasos: null,
          fc_entreno_promedio: 128,
          fc_entreno_max: null,
          sueno_horas: null,
          sueno_score: null,
          sueno_profundo_min: null,
          sueno_rem_min: null,
          hrv_ms: null,
          fc_reposo: null,
          vo2_max: null,
          spo2_pct: null,
          readiness_score: null,
          fuente: "Manual",
        },
        {
          fecha: "2026-12-11",
          kcal_entreno: 0,
          kcal_activas_dia: null,
          minutos_entreno: 0,
          pasos: null,
          fc_entreno_promedio: null,
          fc_entreno_max: null,
          sueno_horas: null,
          sueno_score: null,
          sueno_profundo_min: null,
          sueno_rem_min: null,
          hrv_ms: null,
          fc_reposo: null,
          vo2_max: null,
          spo2_pct: null,
          readiness_score: null,
          fuente: "Manual",
        },
      ],
      foodLogs: [],
      weights: [],
      workoutLogs: [],
    });

    expect(days[0]).toMatchObject({
      kcal_entreno: 340,
      minutos_entreno: 45,
      fc_promedio: 128,
      sesiones_entreno: 1,
    });
    expect(days[1]).toMatchObject({
      kcal_entreno: 0,
      minutos_entreno: 0,
      sesiones_entreno: 0,
    });
  });
});

describe("Progresión de fuerza por ejercicio", () => {
  it("clasifica mejorando, estable y estancado correctamente", () => {
    const progress = computeExerciseProgress([
      // Mejorando
      { fecha: "2026-12-01", ejercicio: "Press banca", peso_kg: 75, repeticiones: 8 },
      { fecha: "2026-12-08", ejercicio: "Press banca", peso_kg: 77.5, repeticiones: 8 },
      // Estancado (3 sesiones idénticas)
      { fecha: "2026-11-24", ejercicio: "Curl bíceps", peso_kg: 15, repeticiones: 10 },
      { fecha: "2026-12-01", ejercicio: "Curl bíceps", peso_kg: 15, repeticiones: 10 },
      { fecha: "2026-12-08", ejercicio: "Curl bíceps", peso_kg: 15, repeticiones: 10 },
      // Estable (mejoró la anterior, mantuvo la última)
      { fecha: "2026-11-24", ejercicio: "Remo barra", peso_kg: 60, repeticiones: 8 },
      { fecha: "2026-12-01", ejercicio: "Remo barra", peso_kg: 65, repeticiones: 8 },
      { fecha: "2026-12-08", ejercicio: "Remo barra", peso_kg: 65, repeticiones: 8 },
    ]);

    const byName = new Map(progress.map((p) => [p.ejercicio, p]));
    expect(byName.get("Press banca")?.estado).toBe("mejorando");
    expect(byName.get("Press banca")?.delta_peso).toBe(2.5);
    expect(byName.get("Curl bíceps")?.estado).toBe("estancado");
    expect(byName.get("Remo barra")?.estado).toBe("estable");
  });
});

describe("Snapshot semanal y disponibilidad", () => {
  it("compara esta semana vs semana pasada vs promedio 4 semanas", () => {
    const snap = buildWeeklyCoachSnapshot({
      todayIso: "2026-12-11",
      weeks: 6,
      workouts: [
        { tipo: "fuerza", fecha: "2026-12-08", duracion_seg: 3000, kcal_activas: 400, distancia_km: null, fc_promedio: 132, fc_max: 165 },
        { tipo: "fuerza", fecha: "2026-12-02", duracion_seg: 2400, kcal_activas: 320, distancia_km: null, fc_promedio: 128, fc_max: 160 },
        { tipo: "fuerza", fecha: "2026-11-25", duracion_seg: 2400, kcal_activas: 300, distancia_km: null, fc_promedio: 125, fc_max: 155 },
      ],
      dailyMetrics: [],
      foodLogs: [],
      weights: [{ fecha: "2026-12-08", peso_kg: 76.2 }],
      workoutLogs: [{ fecha: "2026-12-08", ejercicio: "Sentadilla", peso_kg: 100, repeticiones: 6 }],
    });

    expect(snap.semana_actual).toBe("2026-12-07");
    expect(snap.esta_semana.kcal_entreno).toBe(400);
    expect(snap.esta_semana.series_gym).toBe(1);
    expect(snap.semana_pasada.kcal_entreno).toBe(320);
    expect(snap.promedio_4_semanas.kcal_entreno).toBe(310);
    expect(snap.disponibilidad.find((d) => d.metrica.includes("HRV"))?.estado).toBe("amazfit_ready");
  });
});

describe("Aplicación segura de recomendaciones Gemini", () => {
  it("ajusta calorías y macro objetivo respetando límites seguros", () => {
    const res = applyCalorieRecommendation(
      { calorias: 2800, proteina_g: 180, carbohidratos_g: 320, grasa_g: 85 },
      {
        accion: "subir",
        delta_kcal: 160,
        macro_objetivo: "carbohidratos",
        delta_gramos: 40,
        motivo: "Peso estable con gasto alto.",
      }
    );
    expect(res.calorias).toBe(2960);
    expect(res.carbohidratos_g).toBe(360);
    expect(res.proteina_g).toBe(180);

    const floor = applyCalorieRecommendation(
      { calorias: 1600, proteina_g: 140, carbohidratos_g: 120, grasa_g: 55 },
      {
        accion: "bajar",
        delta_kcal: -250,
        macro_objetivo: "grasas",
        delta_gramos: -28,
        motivo: "Ajuste déficit.",
      }
    );
    expect(floor.calorias).toBe(1500);
  });

  it("aplica subir_serie, descargar y cambiar_ejercicio al plan", () => {
    const added = applyTrainingRecommendation(SAMPLE_PLAN, {
      accion: "subir_serie",
      detalle: "Añadir volumen en pecho.",
      ejercicios_ajustar: [
        {
          ejercicio: "Press de banca con barra",
          cambio: "+1 serie (4 → 5)",
          delta_series: 1,
          motivo: "Buena recuperación y RIR alto",
        },
      ],
    });
    expect(added.plan.dias[0].ejercicios[0].series).toBe(5);

    const deload = applyTrainingRecommendation(SAMPLE_PLAN, {
      accion: "descargar",
      detalle: "Fatiga acumulada.",
      ejercicios_ajustar: [],
    });
    expect(deload.plan.dias[0].ejercicios[0].series).toBe(3);

    const swapped = applyTrainingRecommendation(SAMPLE_PLAN, {
      accion: "cambiar_ejercicio",
      detalle: "Rotar variante.",
      ejercicios_ajustar: [
        {
          ejercicio: "Elevaciones laterales",
          cambio: "Cambiar a polea",
          ejercicio_nuevo: "Elevaciones laterales en polea",
          motivo: "Estancado 3 sesiones",
        },
      ],
    });
    expect(swapped.plan.dias[0].ejercicios[1].ejercicio).toBe("Elevaciones laterales en polea");
  });
});
