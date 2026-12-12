/**
 * Dominio puro para el Centro de Mando Semanal:
 *  - Tracker diario combinando Apple Salud (AirPods Pro 3 / Amazfit Active 3),
 *    series del gym, comidas, peso diario y sueño/recuperación.
 *  - Progresión de fuerza por ejercicio.
 *  - Comparativa semanal (esta semana vs semana pasada vs promedio 4 semanas).
 *  - Aplicación segura de recomendaciones de calorías y rutina.
 */

import { weekStartIso, type WorkoutLike } from "./health";
import { reduceWorkoutVolume20Pct } from "./adjustments";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";
import type {
  CalorieRecommendation,
  TrainingRecommendation,
  WeeklyReviewAi,
} from "@/lib/schemas/coach-review";

export interface DailyMetricRow {
  fecha: string;
  kcal_entreno: number | null;
  kcal_activas_dia: number | null;
  minutos_entreno: number | null;
  pasos: number | null;
  fc_entreno_promedio: number | null;
  fc_entreno_max: number | null;
  sueno_horas: number | null;
  sueno_score: number | null;
  sueno_profundo_min: number | null;
  sueno_rem_min: number | null;
  hrv_ms: number | null;
  fc_reposo: number | null;
  vo2_max: number | null;
  spo2_pct: number | null;
  readiness_score: number | null;
  fuente: string | null;
  notas?: string | null;
}

export interface FoodLogLike {
  fecha: string;
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

export interface WeightLogLike {
  fecha: string;
  peso_kg: number;
}

export interface WorkoutSetLike {
  fecha: string;
  ejercicio: string;
  serie?: number;
  peso_kg: number;
  unidad_carga?: string;
  repeticiones: number;
  rir?: number | null;
}

export interface CheckinLike {
  semana: string;
  peso_promedio: number;
  adherencia_dieta_pct: number;
  energia: number;
  sueno: number;
  hambre?: number;
  notas?: string;
}

export interface DailyTrackerDay {
  fecha: string;
  dia_corto: string;
  etiqueta: string;
  kcal_entreno: number | null;
  kcal_activas_dia: number | null;
  minutos_entreno: number | null;
  sesiones_entreno: number;
  fc_promedio: number | null;
  fc_max: number | null;
  series_gym: number;
  ejercicios_gym: number;
  kcal_comidas: number | null;
  proteina_g: number | null;
  peso_kg: number | null;
  sueno_horas: number | null;
  sueno_score: number | null;
  hrv_ms: number | null;
  fc_reposo: number | null;
  vo2_max: number | null;
  pasos: number | null;
  readiness_score: number | null;
  fuente_dia: string | null;
}

export interface ExerciseProgressRow {
  ejercicio: string;
  ultima_fecha: string;
  peso_actual: number;
  reps_actual: number;
  unidad: string;
  peso_previo: number | null;
  reps_previo: number | null;
  delta_peso: number | null;
  sesiones_totales: number;
  estado: "mejorando" | "estable" | "estancado" | "nuevo";
}

export interface WeeklyKpiBlock {
  sesiones: number;
  minutos_entreno: number;
  kcal_entreno: number;
  series_gym: number;
  peso_promedio: number | null;
  kcal_comidas_prom: number | null;
  proteina_prom: number | null;
  sueno_horas_prom: number | null;
  hrv_prom: number | null;
  fc_reposo_prom: number | null;
  vo2_max_ultimo: number | null;
}

export interface WeeklyTrendPoint {
  semana: string;
  etiqueta: string;
  sesiones: number;
  minutos_entreno: number;
  kcal_entreno: number;
  series_gym: number;
  fc_promedio: number | null;
  peso_promedio: number | null;
  sueno_horas_prom: number | null;
}

export interface DataAvailabilityItem {
  metrica: string;
  fuente: string;
  estado: "activo" | "parcial" | "amazfit_ready";
  detalle: string;
}

export interface WeeklyCoachSnapshot {
  semana_actual: string;
  hoy: string;
  esta_semana: WeeklyKpiBlock;
  semana_pasada: WeeklyKpiBlock;
  promedio_4_semanas: WeeklyKpiBlock;
  semanas: WeeklyTrendPoint[];
  dias_semana_actual: DailyTrackerDay[];
  progresion_fuerza: ExerciseProgressRow[];
  disponibilidad: DataAvailabilityItem[];
}

export interface WeeklyReviewRow {
  id: string;
  semana: string;
  veredicto: WeeklyReviewAi["veredicto"];
  score_semana: number;
  resumen_ejecutivo: string;
  analisis_fuerza: string;
  analisis_nutricion: string;
  analisis_recuperacion: string;
  recomendacion_calorias: CalorieRecommendation;
  recomendacion_entrenamiento: TrainingRecommendation;
  datos_snapshot: WeeklyCoachSnapshot;
  aplicado_calorias: boolean;
  aplicado_rutina: boolean;
  created_at: string;
}

export interface NutritionTargetLike {
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

const DOW_SHORT = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function round(v: number, dec = 1): number {
  const f = 10 ** dec;
  return Math.round(v * f) / f;
}

function addDaysIso(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function avg(nums: Array<number | null | undefined>, dec = 1): number | null {
  const valid = nums.filter((n): n is number => n !== null && n !== undefined && Number.isFinite(n));
  if (valid.length === 0) return null;
  return round(valid.reduce((a, b) => a + b, 0) / valid.length, dec);
}

function shortDate(dateIso: string): string {
  const [, m, d] = dateIso.split("-");
  return `${Number(d)}/${Number(m)}`;
}

function dayShortEs(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  return DOW_SHORT[d.getUTCDay()] ?? "";
}

/**
 * Construye el tracker día por día desde `startIso` hasta `endIso` (inclusivos).
 */
export function buildDailyTrackerRange(params: {
  startIso: string;
  endIso: string;
  workouts: WorkoutLike[];
  dailyMetrics: DailyMetricRow[];
  foodLogs: FoodLogLike[];
  weights: WeightLogLike[];
  workoutLogs: WorkoutSetLike[];
}): DailyTrackerDay[] {
  const { startIso, endIso, workouts, dailyMetrics, foodLogs, weights, workoutLogs } = params;

  const workoutsByDay = new Map<string, WorkoutLike[]>();
  for (const w of workouts) {
    const list = workoutsByDay.get(w.fecha) ?? [];
    list.push(w);
    workoutsByDay.set(w.fecha, list);
  }

  const metricByDay = new Map<string, DailyMetricRow>();
  for (const m of dailyMetrics) metricByDay.set(m.fecha, m);

  const foodByDay = new Map<string, { kcal: number; prot: number }>();
  for (const f of foodLogs) {
    const cur = foodByDay.get(f.fecha) ?? { kcal: 0, prot: 0 };
    cur.kcal += Number(f.calorias) || 0;
    cur.prot += Number(f.proteina_g) || 0;
    foodByDay.set(f.fecha, cur);
  }

  const weightByDay = new Map<string, number>();
  for (const w of weights) {
    weightByDay.set(w.fecha, Number(w.peso_kg));
  }

  const gymByDay = new Map<string, { sets: number; exercises: Set<string> }>();
  for (const s of workoutLogs) {
    const cur = gymByDay.get(s.fecha) ?? { sets: 0, exercises: new Set() };
    cur.sets += 1;
    cur.exercises.add(s.ejercicio);
    gymByDay.set(s.fecha, cur);
  }

  const days: DailyTrackerDay[] = [];
  for (let cur = startIso; cur <= endIso; cur = addDaysIso(cur, 1)) {
    const ws = workoutsByDay.get(cur) ?? [];
    const m = metricByDay.get(cur);
    const food = foodByDay.get(cur);
    const gym = gymByDay.get(cur);
    const peso = weightByDay.get(cur) ?? null;

    const sumWorkoutKcal = ws.reduce((acc, w) => acc + (w.kcal_activas ?? 0), 0);
    const sumWorkoutMin = Math.round(ws.reduce((acc, w) => acc + w.duracion_seg / 60, 0));

    let hrW = 0;
    let hrSec = 0;
    let maxHr: number | null = null;
    for (const w of ws) {
      if (w.fc_promedio) {
        hrW += w.fc_promedio * w.duracion_seg;
        hrSec += w.duracion_seg;
      }
      if (w.fc_max && (maxHr === null || w.fc_max > maxHr)) maxHr = w.fc_max;
    }
    const workoutFcAvg = hrSec > 0 ? round(hrW / hrSec, 0) : null;

    const isManualOverride = m?.fuente === "Manual";
    const kcalEntreno =
      isManualOverride && m.kcal_entreno !== null
        ? m.kcal_entreno
        : sumWorkoutKcal > 0
          ? round(sumWorkoutKcal, 0)
          : (m?.kcal_entreno ?? null);

    const minutosEntreno =
      isManualOverride && m.minutos_entreno !== null
        ? m.minutos_entreno
        : sumWorkoutMin > 0
          ? sumWorkoutMin
          : (m?.minutos_entreno ?? null);

    const fcPromedio =
      isManualOverride && m.fc_entreno_promedio !== null
        ? m.fc_entreno_promedio
        : (workoutFcAvg ?? m?.fc_entreno_promedio ?? null);

    const sesionesEntreno =
      isManualOverride && kcalEntreno === 0 && minutosEntreno === 0
        ? 0
        : ws.length > 0
          ? ws.length
          : kcalEntreno || minutosEntreno
            ? 1
            : 0;

    days.push({
      fecha: cur,
      dia_corto: dayShortEs(cur),
      etiqueta: shortDate(cur),
      kcal_entreno: kcalEntreno,
      kcal_activas_dia: m?.kcal_activas_dia ?? null,
      minutos_entreno: minutosEntreno,
      sesiones_entreno: sesionesEntreno,
      fc_promedio: fcPromedio,
      fc_max: maxHr ?? m?.fc_entreno_max ?? null,
      series_gym: gym?.sets ?? 0,
      ejercicios_gym: gym?.exercises.size ?? 0,
      kcal_comidas: food ? Math.round(food.kcal) : null,
      proteina_g: food ? Math.round(food.prot) : null,
      peso_kg: peso,
      sueno_horas: m?.sueno_horas ?? null,
      sueno_score: m?.sueno_score ?? null,
      hrv_ms: m?.hrv_ms ?? null,
      fc_reposo: m?.fc_reposo ?? null,
      vo2_max: m?.vo2_max ?? null,
      pasos: m?.pasos ?? null,
      readiness_score: m?.readiness_score ?? null,
      fuente_dia: m?.fuente ?? (ws.length > 0 ? "Apple Salud" : null),
    });
  }

  return days;
}

/**
 * Clasifica la progresión de cada ejercicio comparando su mejor marca reciente contra sesiones previas.
 */
export function computeExerciseProgress(
  workoutLogs: WorkoutSetLike[],
  limit = 12
): ExerciseProgressRow[] {
  const byEx = new Map<
    string,
    Map<string, { peso: number; reps: number; unidad: string }>
  >();

  for (const log of workoutLogs) {
    if (!byEx.has(log.ejercicio)) byEx.set(log.ejercicio, new Map());
    const byDate = byEx.get(log.ejercicio)!;
    const prev = byDate.get(log.fecha);
    const peso = Number(log.peso_kg);
    const reps = Number(log.repeticiones);
    if (!prev || peso > prev.peso || (peso === prev.peso && reps > prev.reps)) {
      byDate.set(log.fecha, {
        peso,
        reps,
        unidad: log.unidad_carga || "kg",
      });
    }
  }

  const rows: ExerciseProgressRow[] = [];

  for (const [ejercicio, dateMap] of byEx.entries()) {
    const sessions = Array.from(dateMap.entries()).sort(([a], [b]) => a.localeCompare(b));
    if (sessions.length === 0) continue;

    const [ultimaFecha, cur] = sessions[sessions.length - 1];
    const prevEntry = sessions.length >= 2 ? sessions[sessions.length - 2] : null;
    const prev = prevEntry ? prevEntry[1] : null;

    let estado: ExerciseProgressRow["estado"] = "nuevo";
    if (prev) {
      const improvedLast =
        cur.peso > prev.peso || (cur.peso === prev.peso && cur.reps > prev.reps);

      if (improvedLast) {
        estado = "mejorando";
      } else if (sessions.length >= 3) {
        const s1 = sessions[sessions.length - 3][1];
        const improved12 =
          prev.peso > s1.peso || (prev.peso === s1.peso && prev.reps > s1.reps);
        estado = improved12 ? "estable" : "estancado";
      } else {
        estado = "estable";
      }
    }

    rows.push({
      ejercicio,
      ultima_fecha: ultimaFecha,
      peso_actual: cur.peso,
      reps_actual: cur.reps,
      unidad: cur.unidad,
      peso_previo: prev ? prev.peso : null,
      reps_previo: prev ? prev.reps : null,
      delta_peso: prev ? round(cur.peso - prev.peso, 1) : null,
      sesiones_totales: sessions.length,
      estado,
    });
  }

  return rows
    .sort((a, b) => b.ultima_fecha.localeCompare(a.ultima_fecha))
    .slice(0, limit);
}

function aggregateDaysToKpi(days: DailyTrackerDay[]): WeeklyKpiBlock {
  const sesiones = days.reduce((acc, d) => acc + (d.sesiones_entreno > 0 ? 1 : 0), 0);
  const minutos_entreno = days.reduce((acc, d) => acc + (d.minutos_entreno ?? 0), 0);
  const kcal_entreno = Math.round(days.reduce((acc, d) => acc + (d.kcal_entreno ?? 0), 0));
  const series_gym = days.reduce((acc, d) => acc + d.series_gym, 0);

  const vo2Values = days.map((d) => d.vo2_max).filter((v): v is number => v !== null);

  return {
    sesiones,
    minutos_entreno,
    kcal_entreno,
    series_gym,
    peso_promedio: avg(days.map((d) => d.peso_kg), 2),
    kcal_comidas_prom: avg(days.map((d) => d.kcal_comidas), 0),
    proteina_prom: avg(days.map((d) => d.proteina_g), 0),
    sueno_horas_prom: avg(days.map((d) => d.sueno_horas), 1),
    hrv_prom: avg(days.map((d) => d.hrv_ms), 0),
    fc_reposo_prom: avg(days.map((d) => d.fc_reposo), 0),
    vo2_max_ultimo: vo2Values.length > 0 ? vo2Values[vo2Values.length - 1] : null,
  };
}

function averageKpiBlocks(blocks: WeeklyKpiBlock[]): WeeklyKpiBlock {
  if (blocks.length === 0) {
    return {
      sesiones: 0,
      minutos_entreno: 0,
      kcal_entreno: 0,
      series_gym: 0,
      peso_promedio: null,
      kcal_comidas_prom: null,
      proteina_prom: null,
      sueno_horas_prom: null,
      hrv_prom: null,
      fc_reposo_prom: null,
      vo2_max_ultimo: null,
    };
  }
  const active = blocks.filter(
    (b) => b.sesiones > 0 || b.series_gym > 0 || b.kcal_entreno > 0 || b.peso_promedio !== null
  );
  const pool = active.length > 0 ? active : blocks;
  const vo2s = pool.map((b) => b.vo2_max_ultimo).filter((v): v is number => v !== null);

  return {
    sesiones: round(pool.reduce((a, b) => a + b.sesiones, 0) / pool.length, 1),
    minutos_entreno: Math.round(pool.reduce((a, b) => a + b.minutos_entreno, 0) / pool.length),
    kcal_entreno: Math.round(pool.reduce((a, b) => a + b.kcal_entreno, 0) / pool.length),
    series_gym: Math.round(pool.reduce((a, b) => a + b.series_gym, 0) / pool.length),
    peso_promedio: avg(pool.map((b) => b.peso_promedio), 2),
    kcal_comidas_prom: avg(pool.map((b) => b.kcal_comidas_prom), 0),
    proteina_prom: avg(pool.map((b) => b.proteina_prom), 0),
    sueno_horas_prom: avg(pool.map((b) => b.sueno_horas_prom), 1),
    hrv_prom: avg(pool.map((b) => b.hrv_prom), 0),
    fc_reposo_prom: avg(pool.map((b) => b.fc_reposo_prom), 0),
    vo2_max_ultimo: vo2s.length > 0 ? vo2s[vo2s.length - 1] : null,
  };
}

/**
 * Construye el resumen integral de 12 semanas para el dashboard y para la evaluación de Gemini.
 */
export function buildWeeklyCoachSnapshot(params: {
  todayIso: string;
  weeks?: number;
  workouts: WorkoutLike[];
  dailyMetrics: DailyMetricRow[];
  foodLogs: FoodLogLike[];
  weights: WeightLogLike[];
  workoutLogs: WorkoutSetLike[];
}): WeeklyCoachSnapshot {
  const weeksCount = params.weeks ?? 12;
  const currentWeekStart = weekStartIso(params.todayIso);
  const firstWeekStart = addDaysIso(currentWeekStart, -7 * (weeksCount - 1));
  const currentWeekEnd = addDaysIso(currentWeekStart, 6);

  const allDays = buildDailyTrackerRange({
    startIso: firstWeekStart,
    endIso: currentWeekEnd > params.todayIso ? currentWeekEnd : params.todayIso,
    workouts: params.workouts,
    dailyMetrics: params.dailyMetrics,
    foodLogs: params.foodLogs,
    weights: params.weights,
    workoutLogs: params.workoutLogs,
  });

  const byWeek = new Map<string, DailyTrackerDay[]>();
  for (let i = 0; i < weeksCount; i++) {
    byWeek.set(addDaysIso(firstWeekStart, 7 * i), []);
  }
  for (const d of allDays) {
    const wk = weekStartIso(d.fecha);
    const list = byWeek.get(wk);
    if (list) list.push(d);
  }

  const orderedWeeks = Array.from(byWeek.keys()).sort();
  const semanas: WeeklyTrendPoint[] = orderedWeeks.map((wk) => {
    const days = byWeek.get(wk) ?? [];
    const kpi = aggregateDaysToKpi(days);
    return {
      semana: wk,
      etiqueta: shortDate(wk),
      sesiones: kpi.sesiones,
      minutos_entreno: kpi.minutos_entreno,
      kcal_entreno: kpi.kcal_entreno,
      series_gym: kpi.series_gym,
      fc_promedio: avg(days.map((d) => d.fc_promedio), 0),
      peso_promedio: kpi.peso_promedio,
      sueno_horas_prom: kpi.sueno_horas_prom,
    };
  });

  const diasSemanaActual = (byWeek.get(currentWeekStart) ?? []).slice(0, 7);
  const estaSemana = aggregateDaysToKpi(
    diasSemanaActual.filter((d) => d.fecha <= params.todayIso)
  );
  const prevWeekStart = addDaysIso(currentWeekStart, -7);
  const semanaPasada = aggregateDaysToKpi(byWeek.get(prevWeekStart) ?? []);

  const prev4Blocks = [1, 2, 3, 4].map((offset) =>
    aggregateDaysToKpi(byWeek.get(addDaysIso(currentWeekStart, -7 * offset)) ?? [])
  );
  const promedio4Semanas = averageKpiBlocks(prev4Blocks);

  const progresionFuerza = computeExerciseProgress(params.workoutLogs);

  const hasWorkouts = params.workouts.length > 0 || params.dailyMetrics.some((m) => m.kcal_entreno != null);
  const hasGym = params.workoutLogs.length > 0;
  const hasFood = params.foodLogs.length > 0;
  const hasWeight = params.weights.length > 0;
  const hasSleep = params.dailyMetrics.some((m) => m.sueno_horas != null);
  const hasWatchMetrics = params.dailyMetrics.some(
    (m) => m.hrv_ms != null || m.fc_reposo != null || m.vo2_max != null
  );

  const disponibilidad: DataAvailabilityItem[] = [
    {
      metrica: "Entrenos, kcal y pulso",
      fuente: "AirPods Pro 3 / Apple Salud",
      estado: hasWorkouts ? "activo" : "parcial",
      detalle: hasWorkouts
        ? "Sincronizado en sesiones y tracker diario"
        : "Listo: registra hoy o sincroniza tu Atajo",
    },
    {
      metrica: "Series, cargas y progresión",
      fuente: "Coach Gym (manual)",
      estado: hasGym ? "activo" : "parcial",
      detalle: hasGym ? `${progresionFuerza.length} ejercicios rastreados` : "Registra series en Hoy",
    },
    {
      metrica: "Calorías y macros reales",
      fuente: "Coach Menú / Chat",
      estado: hasFood ? "activo" : "parcial",
      detalle: hasFood ? "Comidas registradas por día" : "Registra tus comidas en Menú",
    },
    {
      metrica: "Peso diario y adherencia",
      fuente: "Coach Check-in",
      estado: hasWeight ? "activo" : "parcial",
      detalle: hasWeight ? "Tendencia semanal activa" : "Registra peso en Check-in",
    },
    {
      metrica: "Sueño diario",
      fuente: hasSleep ? "Manual / Apple Salud" : "Listo para Amazfit Active 3",
      estado: hasSleep ? "activo" : "amazfit_ready",
      detalle: hasSleep
        ? "Horas registradas manualmente o desde Salud"
        : "Captura manual hoy; automático con Amazfit",
    },
    {
      metrica: "HRV, FC reposo, VO2 max y SpO2",
      fuente: "Amazfit Active 3 (Zepp → Apple Salud)",
      estado: hasWatchMetrics ? "activo" : "amazfit_ready",
      detalle: hasWatchMetrics
        ? "Métricas biométricas activas"
        : "Columnas y webhook listos para cuando conectes tu reloj",
    },
  ];

  return {
    semana_actual: currentWeekStart,
    hoy: params.todayIso,
    esta_semana: estaSemana,
    semana_pasada: semanaPasada,
    promedio_4_semanas: promedio4Semanas,
    semanas,
    dias_semana_actual: diasSemanaActual,
    progresion_fuerza: progresionFuerza,
    disponibilidad,
  };
}

/**
 * Calcula las nuevas metas nutricionales aplicando una recomendación de Gemini dentro de límites seguros.
 */
export function applyCalorieRecommendation(
  current: NutritionTargetLike,
  rec: CalorieRecommendation
): NutritionTargetLike & { formula_usada: string } {
  if (rec.accion === "mantener" || rec.delta_kcal === 0) {
    return {
      ...current,
      formula_usada: `Revisión semanal Gemini (sin cambio sobre ${current.calorias} kcal)`,
    };
  }

  const clampedDelta = Math.max(-300, Math.min(300, Math.round(rec.delta_kcal)));
  const calorias = Math.max(1500, current.calorias + clampedDelta);
  const actualDelta = calorias - current.calorias;

  let proteina_g = current.proteina_g;
  let carbohidratos_g = current.carbohidratos_g;
  let grasa_g = current.grasa_g;

  if (rec.macro_objetivo === "proteina") {
    proteina_g = Math.max(80, current.proteina_g + Math.round(actualDelta / 4));
  } else if (rec.macro_objetivo === "grasas") {
    grasa_g = Math.max(40, current.grasa_g + Math.round(actualDelta / 9));
  } else {
    carbohidratos_g = Math.max(50, current.carbohidratos_g + Math.round(actualDelta / 4));
  }

  const sign = actualDelta > 0 ? "+" : "";
  return {
    calorias,
    proteina_g,
    carbohidratos_g,
    grasa_g,
    formula_usada: `Revisión semanal Gemini (${sign}${actualDelta} kcal en ${rec.macro_objetivo} sobre ${current.calorias})`,
  };
}

/**
 * Aplica la recomendación de entrenamiento de Gemini sobre el plan actual de rutina.
 */
export function applyTrainingRecommendation(
  plan: WorkoutPlanJson,
  rec: TrainingRecommendation
): { plan: WorkoutPlanJson; motivo: string } {
  if (rec.accion === "descargar") {
    return {
      plan: reduceWorkoutVolume20Pct(plan),
      motivo: `Descarga del 20% en series según evaluación semanal: ${rec.detalle}`,
    };
  }

  if (rec.accion === "mantener") {
    return {
      plan,
      motivo: `Mantenimiento de rutina actual: ${rec.detalle}`,
    };
  }

  const targetByName = new Map(
    rec.ejercicios_ajustar.map((item) => [item.ejercicio.trim().toLowerCase(), item])
  );

  let matchedCount = 0;

  let updated: WorkoutPlanJson = {
    ...plan,
    dias: plan.dias.map((day) => ({
      ...day,
      ejercicios: day.ejercicios.map((ex) => {
        const adj = targetByName.get(ex.ejercicio.trim().toLowerCase());
        if (!adj) return ex;
        matchedCount++;

        if (rec.accion === "cambiar_ejercicio" && adj.ejercicio_nuevo) {
          return {
            ...ex,
            ejercicio: adj.ejercicio_nuevo,
            nota_lesion: adj.cambio,
          };
        }

        if (rec.accion === "subir_serie") {
          const inc = adj.delta_series && adj.delta_series !== 0 ? adj.delta_series : 1;
          return {
            ...ex,
            series: Math.max(1, Math.min(6, ex.series + inc)),
            referencia_inicial: `${adj.cambio}${ex.referencia_inicial ? ` · ${ex.referencia_inicial}` : ""}`,
          };
        }

        return {
          ...ex,
          referencia_inicial: `${adj.cambio}${ex.referencia_inicial ? ` · ${ex.referencia_inicial}` : ""}`,
        };
      }),
    })),
  };

  // Si pidió subir_serie pero los nombres no coincidieron exactamente, agregamos +1 serie al primer ejercicio del día 1
  if (rec.accion === "subir_serie" && matchedCount === 0 && updated.dias.length > 0) {
    updated = {
      ...updated,
      dias: updated.dias.map((day, dIdx) =>
        dIdx === 0
          ? {
              ...day,
              ejercicios: day.ejercicios.map((ex, eIdx) =>
                eIdx === 0 ? { ...ex, series: Math.min(6, ex.series + 1) } : ex
              ),
            }
          : day
      ),
    };
  }

  return {
    plan: updated,
    motivo: `Evaluación semanal Gemini (${rec.accion}): ${rec.detalle}`,
  };
}
