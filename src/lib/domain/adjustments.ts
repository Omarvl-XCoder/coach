import type { Objetivo } from "./nutrition";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";
import { detectMedicalAlert, type MedicalAlertResult } from "./safety";

export interface CheckinRecord {
  semana: string;
  peso_promedio: number;
  adherencia_dieta_pct: number;
  energia: number;
  sueno: number;
  notas: string;
}

export interface SimpleWorkoutLog {
  fecha: string;
  ejercicio: string;
  peso_kg: number;
  repeticiones: number;
}

export interface TriggeredAdjustment {
  tipo: "calorias" | "volumen" | "ejercicio";
  detalle: string;
  dato_que_lo_motivo: string;
  delta_calorias?: number;
  factor_volumen?: number;
  ejercicio_estancado?: string;
}

export interface CheckinEvaluation {
  delta_semana_anterior_kg: number | null;
  tendencia_4_semanas_kg: number | null;
  alerta_medica: MedicalAlertResult;
  pausar_aumentos_carga: boolean;
  ajustes: TriggeredAdjustment[];
}

/**
 * Revisa si algún ejercicio no mejoró en peso ni en repeticiones durante 3 sesiones distintas seguidas.
 */
export function findStalledExercises(logs: SimpleWorkoutLog[]): string[] {
  const byExercise = new Map<string, Map<string, { maxPeso: number; maxRepsAtMax: number }>>();

  for (const log of logs) {
    if (!byExercise.has(log.ejercicio)) {
      byExercise.set(log.ejercicio, new Map());
    }
    const byDate = byExercise.get(log.ejercicio)!;
    const prev = byDate.get(log.fecha);
    if (
      !prev ||
      log.peso_kg > prev.maxPeso ||
      (log.peso_kg === prev.maxPeso && log.repeticiones > prev.maxRepsAtMax)
    ) {
      byDate.set(log.fecha, {
        maxPeso: log.peso_kg,
        maxRepsAtMax: log.repeticiones,
      });
    }
  }

  const stalled: string[] = [];

  for (const [ejercicio, dateMap] of byExercise.entries()) {
    const sessions = Array.from(dateMap.entries())
      .sort(([a], [b]) => a.localeCompare(b)) // cronológico ascendente
      .slice(-3);

    if (sessions.length < 3) continue;

    const [, s1] = sessions[0];
    const [, s2] = sessions[1];
    const [, s3] = sessions[2];

    const improved12 =
      s2.maxPeso > s1.maxPeso ||
      (s2.maxPeso === s1.maxPeso && s2.maxRepsAtMax > s1.maxRepsAtMax);
    const improved23 =
      s3.maxPeso > s2.maxPeso ||
      (s3.maxPeso === s2.maxPeso && s3.maxRepsAtMax > s2.maxRepsAtMax);

    if (!improved12 && !improved23) {
      stalled.push(ejercicio);
    }
  }

  return stalled;
}

/**
 * Evalúa el check-in actual junto con el historial previo (ordenado del más antiguo al más reciente).
 */
export function evaluateWeeklyCheckin(params: {
  objetivo: Objetivo;
  historyAsc: CheckinRecord[]; // incluye el check-in actual al final
  workoutLogs: SimpleWorkoutLog[];
}): CheckinEvaluation {
  const { objetivo, historyAsc, workoutLogs } = params;
  const current = historyAsc[historyAsc.length - 1];
  const prev1 = historyAsc.length >= 2 ? historyAsc[historyAsc.length - 2] : null;
  const prev2 = historyAsc.length >= 3 ? historyAsc[historyAsc.length - 3] : null;
  const recent4 = historyAsc.slice(-4);

  const deltaPrev = prev1
    ? Number((current.peso_promedio - prev1.peso_promedio).toFixed(2))
    : null;

  const trend4 =
    recent4.length >= 2
      ? Number(
          (
            recent4[recent4.length - 1].peso_promedio - recent4[0].peso_promedio
          ).toFixed(2)
        )
      : null;

  const alertaMedica = detectMedicalAlert(current.notas);
  const ajustes: TriggeredAdjustment[] = [];

  // Regla 1: peso sin moverse en la dirección esperada 2 semanas seguidas con adherencia >= 80%
  if (prev1 && prev2) {
    const adherenceOk =
      current.adherencia_dieta_pct >= 80 && prev1.adherencia_dieta_pct >= 80;

    const d1 = Number((prev1.peso_promedio - prev2.peso_promedio).toFixed(2));
    const d2 = Number((current.peso_promedio - prev1.peso_promedio).toFixed(2));

    if (adherenceOk) {
      if (objetivo === "masa" && d1 <= 0 && d2 <= 0) {
        ajustes.push({
          tipo: "calorias",
          delta_calorias: 150,
          detalle: "Aumentar +150 kcal diarias (carbohidratos) para retomar ganancia de masa.",
          dato_que_lo_motivo: `Peso sin subir 2 semanas seguidas (${prev2.peso_promedio} → ${prev1.peso_promedio} → ${current.peso_promedio} kg) con adherencia ${prev1.adherencia_dieta_pct}% y ${current.adherencia_dieta_pct}%.`,
        });
      } else if (objetivo === "grasa" && d1 >= 0 && d2 >= 0) {
        ajustes.push({
          tipo: "calorias",
          delta_calorias: -150,
          detalle: "Reducir -150 kcal diarias de forma moderada para retomar pérdida de grasa.",
          dato_que_lo_motivo: `Peso sin bajar 2 semanas seguidas (${prev2.peso_promedio} → ${prev1.peso_promedio} → ${current.peso_promedio} kg) con adherencia ${prev1.adherencia_dieta_pct}% y ${current.adherencia_dieta_pct}%.`,
        });
      }
    }
  }

  // Regla 2: energía o sueño promedian menos de 5 -> reducir volumen semanal 20%
  const recentRecovery = historyAsc.slice(-2);
  const avgEnergia =
    recentRecovery.reduce((acc, c) => acc + c.energia, 0) / recentRecovery.length;
  const avgSueno =
    recentRecovery.reduce((acc, c) => acc + c.sueno, 0) / recentRecovery.length;

  if (avgEnergia < 5 || avgSueno < 5) {
    ajustes.push({
      tipo: "volumen",
      factor_volumen: 0.8,
      detalle: "Reducir 20% el volumen semanal de series para favorecer recuperación.",
      dato_que_lo_motivo: `Promedio bajo de recuperación: energía ${avgEnergia.toFixed(1)}/10 y sueño ${avgSueno.toFixed(1)}/10 (< 5).`,
    });
  }

  // Regla 3: ejercicio principal sin mejora durante 3 sesiones seguidas
  if (!alertaMedica.hasAlert) {
    const stalled = findStalledExercises(workoutLogs);
    if (stalled.length > 0) {
      const targetEx = stalled[0];
      ajustes.push({
        tipo: "ejercicio",
        ejercicio_estancado: targetEx,
        detalle: `Cambiar esquema o variante de "${targetEx}" para romper estancamiento.`,
        dato_que_lo_motivo: `"${targetEx}" acumuló 3 sesiones consecutivas sin mejorar carga ni repeticiones.`,
      });
    }
  }

  return {
    delta_semana_anterior_kg: deltaPrev,
    tendencia_4_semanas_kg: trend4,
    alerta_medica: alertaMedica,
    pausar_aumentos_carga: alertaMedica.hasAlert,
    ajustes,
  };
}

/**
 * Aplica reducción del 20% de series sobre el plan de entrenamiento actual.
 */
export function reduceWorkoutVolume20Pct(plan: WorkoutPlanJson): WorkoutPlanJson {
  return {
    ...plan,
    dias: plan.dias.map((d) => ({
      ...d,
      ejercicios: d.ejercicios.map((ex) => ({
        ...ex,
        series: Math.max(1, Math.round(ex.series * 0.8)),
      })),
    })),
  };
}