import { describe, it, expect } from "vitest";
import { computeReadinessAndLoad } from "../src/lib/domain/readiness";
import type { DailyMetricRow } from "../src/lib/domain/weekly-coach";
import type { WorkoutLike } from "../src/lib/domain/health";

function makeMetric(
  fecha: string,
  overrides: Partial<DailyMetricRow> = {}
): DailyMetricRow {
  return {
    fecha,
    kcal_entreno: null,
    kcal_activas_dia: null,
    minutos_entreno: null,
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
    fuente: "Amazfit Active 3",
    ...overrides,
  };
}

function addDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

describe("Motor fisiológico Readiness y Carga (CTL/ATL/TSB)", () => {
  it("calcula CTL, ATL, TSB y detecta sobrecarga ante un pico agudo de entrenamiento", () => {
    const today = "2026-12-14";
    const workouts: WorkoutLike[] = [];

    // 25 días moderados previos, luego 4 días muy intensos seguidos
    for (let i = -30; i <= -5; i += 2) {
      workouts.push({
        tipo: "fuerza",
        fecha: addDays(today, i),
        duracion_seg: 2400,
        kcal_activas: 260,
        distancia_km: null,
        fc_promedio: 122,
        fc_max: 150,
      });
    }
    for (let i = -3; i <= 0; i++) {
      workouts.push({
        tipo: "hiit",
        fecha: addDays(today, i),
        duracion_seg: 5400,
        kcal_activas: 780,
        distancia_km: null,
        fc_promedio: 162,
        fc_max: 185,
      });
    }

    const report = computeReadinessAndLoad({
      todayIso: today,
      edad: 28,
      workouts,
      dailyMetrics: [],
      workoutLogs: [],
    });

    expect(report.atl).toBeGreaterThan(report.ctl);
    expect(report.tsb).toBeLessThan(0);
    expect(report.acwr).not.toBeNull();
    expect(report.forma_estado).toBe("sobrecarga");
    expect(report.serie_carga_28d).toHaveLength(28);
  });

  it("calcula baseline de HRV/FC reposo a 14d, deuda de sueño y baja el Readiness con mal sueño + caída de HRV", () => {
    const today = "2026-12-14";
    const dailyMetrics: DailyMetricRow[] = [];

    // 10 días previos con buen descanso (8h), HRV ~80ms y FC reposo ~54 lpm
    for (let i = -10; i <= -2; i++) {
      dailyMetrics.push(
        makeMetric(addDays(today, i), {
          sueno_horas: 8,
          hrv_ms: 80,
          fc_reposo: 54,
        })
      );
    }

    // Hoy: durmió 4.5h, HRV cayó a 58ms (-27.5%), FC reposo subió a 62 lpm (+8)
    dailyMetrics.push(
      makeMetric(today, {
        sueno_horas: 4.5,
        hrv_ms: 58,
        fc_reposo: 62,
      })
    );

    const report = computeReadinessAndLoad({
      todayIso: today,
      edad: 28,
      workouts: [],
      dailyMetrics,
      workoutLogs: [],
    });

    expect(report.hrv_baseline_14d).toBe(80);
    expect(report.hrv_delta_pct).toBeCloseTo(-27.5, 1);
    expect(report.fc_reposo_baseline_14d).toBe(54);
    expect(report.fc_reposo_delta_bpm).toBe(8);
    expect(report.deuda_sueno_7d_h).toBe(3); // 7.5 - 4.5 = 3h
    expect(report.readiness_score).not.toBeNull();
    expect(report.readiness_score!).toBeLessThan(45);
    expect(report.veredicto).toBe("descansar");
  });

  it("estima carga desde series del gym cuando no hay workout de reloj ese día", () => {
    const today = "2026-12-14";
    const report = computeReadinessAndLoad({
      todayIso: today,
      workouts: [],
      dailyMetrics: [makeMetric(today, { sueno_horas: 8.2 })],
      workoutLogs: Array.from({ length: 15 }, (_, idx) => ({
        fecha: today,
        ejercicio: "Press banca",
        serie: idx + 1,
        peso_kg: 80,
        repeticiones: 8,
      })),
    });

    const todayPoint = report.serie_carga_28d[report.serie_carga_28d.length - 1];
    expect(todayPoint.carga).toBeCloseTo(48, 1); // 15 * 3.2
    expect(report.readiness_score).toBeGreaterThanOrEqual(80);
    expect(report.veredicto).toBe("apretar");
  });

  it("maneja estado sin datos sin fallar", () => {
    const report = computeReadinessAndLoad({
      todayIso: "2026-12-14",
      workouts: [],
      dailyMetrics: [],
      workoutLogs: [],
    });

    expect(report.readiness_score).toBeNull();
    expect(report.forma_estado).toBe("sin_datos");
    expect(report.factores.every((f) => !f.disponible)).toBe(true);
  });
});
