/**
 * Motor fisiológico de Carga, Fatiga, Forma y Readiness diario (código puro).
 *
 * Inspirado en modelos Banister (CTL / ATL / TSB), ACWR y baselines biométricas
 * de 14 días (HRV, FC en reposo y deuda de sueño), usando datos de Apple Salud
 * (Amazfit Active 3 / AirPods Pro 3), series de fuerza y check-ins.
 */

import { estimateMaxHr, type WorkoutLike } from "./health";
import type {
  CheckinLike,
  DailyMetricRow,
  WorkoutSetLike,
} from "./weekly-coach";

export type ReadinessVerdict = "apretar" | "normal" | "moderar" | "descansar";

export type FormState =
  | "fresco"
  | "optimo"
  | "cargado"
  | "sobrecarga"
  | "sin_datos";

export interface ReadinessFactor {
  clave: "sueno" | "hrv" | "fc_reposo" | "carga" | "checkin";
  label: string;
  score: number | null;
  detalle: string;
  disponible: boolean;
  peso: number;
}

export interface LoadDayPoint {
  fecha: string;
  etiqueta: string;
  carga: number;
  ctl: number;
  atl: number;
  tsb: number;
}

export interface ReadinessReport {
  fecha: string;
  readiness_score: number | null;
  veredicto: ReadinessVerdict;
  veredicto_label: string;
  ctl: number;
  atl: number;
  tsb: number;
  acwr: number | null;
  forma_estado: FormState;
  carga_7d: number;
  sueno_ultimo_h: number | null;
  sueno_prom_7d_h: number | null;
  deuda_sueno_7d_h: number | null;
  hrv_actual: number | null;
  hrv_baseline_14d: number | null;
  hrv_delta_pct: number | null;
  fc_reposo_actual: number | null;
  fc_reposo_baseline_14d: number | null;
  fc_reposo_delta_bpm: number | null;
  factores: ReadinessFactor[];
  serie_carga_28d: LoadDayPoint[];
}

function round(v: number, dec = 1): number {
  const f = 10 ** dec;
  return Math.round(v * f) / f;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function addDaysIso(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function shortDate(dateIso: string): string {
  const [, m, d] = dateIso.split("-");
  return `${Number(d)}/${Number(m)}`;
}

function lerpPiecewise(x: number, points: Array<[number, number]>): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      const t = (x - x0) / (x1 - x0 || 1);
      return y0 + t * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

/**
 * Carga de entrenamiento diaria (TSS / TRIMP equivalente simplificado):
 *  - Con FC + duración: TRIMP escalado según reserva cardiaca.
 *  - Sin FC pero con kcal_entreno: kcal / 6.
 *  - Con minutos sin kcal/FC: minutos * 1.1.
 *  - Si solo hay series del gym registradas en Coach: series * 3.2.
 */
export function computeDailyTrainingLoad(params: {
  workouts: WorkoutLike[];
  metric?: DailyMetricRow;
  seriesGym: number;
  maxHr: number;
  restHr: number;
}): number {
  const { workouts, metric, seriesGym, maxHr, restHr } = params;
  const isManualZero =
    metric?.fuente === "Manual" &&
    metric.kcal_entreno === 0 &&
    metric.minutos_entreno === 0;
  if (isManualZero) return 0;

  let load = 0;

  if (metric?.fuente === "Manual" && (metric.kcal_entreno || metric.minutos_entreno)) {
    if (metric.fc_entreno_promedio && metric.minutos_entreno) {
      const hrr = clamp(
        (metric.fc_entreno_promedio - restHr) / Math.max(40, maxHr - restHr),
        0.1,
        1.05
      );
      load += metric.minutos_entreno * (0.6 + 1.4 * hrr);
    } else if (metric.kcal_entreno && metric.kcal_entreno > 0) {
      load += metric.kcal_entreno / 6;
    } else if (metric.minutos_entreno && metric.minutos_entreno > 0) {
      load += metric.minutos_entreno * 1.1;
    }
  } else if (workouts.length > 0) {
    for (const w of workouts) {
      const mins = w.duracion_seg / 60;
      if (w.fc_promedio && mins >= 1) {
        const hrr = clamp(
          (w.fc_promedio - restHr) / Math.max(40, maxHr - restHr),
          0.1,
          1.05
        );
        load += mins * (0.6 + 1.4 * hrr);
      } else if (w.kcal_activas && w.kcal_activas > 0) {
        load += w.kcal_activas / 6;
      } else if (mins > 0) {
        load += mins * 1.1;
      }
    }
  } else if (metric) {
    if (metric.fc_entreno_promedio && metric.minutos_entreno) {
      const hrr = clamp(
        (metric.fc_entreno_promedio - restHr) / Math.max(40, maxHr - restHr),
        0.1,
        1.05
      );
      load += metric.minutos_entreno * (0.6 + 1.4 * hrr);
    } else if (metric.kcal_entreno && metric.kcal_entreno > 0) {
      load += metric.kcal_entreno / 6;
    } else if (metric.minutos_entreno && metric.minutos_entreno > 0) {
      load += metric.minutos_entreno * 1.1;
    }
  }

  // Si no hubo registro del reloj/AirPods ese día pero sí registró series de fuerza
  if (load === 0 && seriesGym > 0) {
    load += seriesGym * 3.2;
  }

  return round(load, 1);
}

/**
 * Calcula Readiness diario (0-100), Fitness (CTL 42d), Fatiga (ATL 7d),
 * Forma (TSB), ACWR, deuda de sueño y baselines de HRV / FC en reposo.
 */
export function computeReadinessAndLoad(params: {
  todayIso: string;
  edad?: number | null;
  workouts: WorkoutLike[];
  dailyMetrics: DailyMetricRow[];
  workoutLogs: WorkoutSetLike[];
  latestCheckin?: CheckinLike | null;
}): ReadinessReport {
  const { todayIso, edad, workouts, dailyMetrics, workoutLogs, latestCheckin } = params;
  const maxHr = estimateMaxHr(edad);

  const metricByDay = new Map<string, DailyMetricRow>();
  for (const m of dailyMetrics) metricByDay.set(m.fecha, m);

  const workoutsByDay = new Map<string, WorkoutLike[]>();
  for (const w of workouts) {
    const list = workoutsByDay.get(w.fecha) ?? [];
    list.push(w);
    workoutsByDay.set(w.fecha, list);
  }

  const setsByDay = new Map<string, number>();
  for (const s of workoutLogs) {
    setsByDay.set(s.fecha, (setsByDay.get(s.fecha) ?? 0) + 1);
  }

  // Baselines de 14 días (HRV y FC en reposo)
  const baselineStart = addDaysIso(todayIso, -14);
  const yesterdayIso = addDaysIso(todayIso, -1);

  const recentRestingList = dailyMetrics
    .filter((m) => m.fecha >= baselineStart && m.fecha <= todayIso && m.fc_reposo != null)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const fcReposoActual =
    metricByDay.get(todayIso)?.fc_reposo ??
    metricByDay.get(yesterdayIso)?.fc_reposo ??
    null;

  const fcBasePool = recentRestingList.filter((m) => m.fecha < todayIso);
  const fcReposoBaseline =
    fcBasePool.length >= 2
      ? round(
          fcBasePool.reduce((acc, m) => acc + Number(m.fc_reposo), 0) /
            fcBasePool.length,
          1
        )
      : null;
  const fcReposoDelta =
    fcReposoActual !== null && fcReposoBaseline !== null
      ? round(fcReposoActual - fcReposoBaseline, 1)
      : null;

  const restHrForLoad = fcReposoBaseline ?? fcReposoActual ?? 60;

  // Ventana de 60 días para estabilizar EWMA de CTL (42d) y ATL (7d)
  const start60 = addDaysIso(todayIso, -59);
  let ctl = 0;
  let atl = 0;
  const allPoints: LoadDayPoint[] = [];

  for (let d = start60; d <= todayIso; d = addDaysIso(d, 1)) {
    const carga = computeDailyTrainingLoad({
      workouts: workoutsByDay.get(d) ?? [],
      metric: metricByDay.get(d),
      seriesGym: setsByDay.get(d) ?? 0,
      maxHr,
      restHr: restHrForLoad,
    });

    ctl = ctl + (carga - ctl) / 42;
    atl = atl + (carga - atl) / 7;
    const tsb = ctl - atl;

    allPoints.push({
      fecha: d,
      etiqueta: shortDate(d),
      carga,
      ctl: round(ctl, 1),
      atl: round(atl, 1),
      tsb: round(tsb, 1),
    });
  }

  const todayPoint = allPoints[allPoints.length - 1];
  const serieCarga28d = allPoints.slice(-28);
  const carga7d = round(
    allPoints.slice(-7).reduce((acc, p) => acc + p.carga, 0),
    0
  );

  const acwr =
    todayPoint.ctl >= 5 ? round(todayPoint.atl / todayPoint.ctl, 2) : null;

  let formaEstado: FormState = "sin_datos";
  if (todayPoint.ctl > 0.5 || todayPoint.atl > 0.5) {
    if ((acwr !== null && acwr > 1.5) || todayPoint.tsb < -22) {
      formaEstado = "sobrecarga";
    } else if (todayPoint.tsb < -8) {
      formaEstado = "cargado";
    } else if (todayPoint.tsb <= 12) {
      formaEstado = "optimo";
    } else {
      formaEstado = "fresco";
    }
  }

  // HRV actual y baseline 14d
  const recentHrvList = dailyMetrics
    .filter((m) => m.fecha >= baselineStart && m.fecha <= todayIso && m.hrv_ms != null)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const hrvActual =
    metricByDay.get(todayIso)?.hrv_ms ?? metricByDay.get(yesterdayIso)?.hrv_ms ?? null;
  const hrvBasePool = recentHrvList.filter((m) => m.fecha < todayIso);
  const hrvBaseline =
    hrvBasePool.length >= 2
      ? round(
          hrvBasePool.reduce((acc, m) => acc + Number(m.hrv_ms), 0) /
            hrvBasePool.length,
          1
        )
      : null;
  const hrvDeltaPct =
    hrvActual !== null && hrvBaseline !== null && hrvBaseline > 0
      ? round(((hrvActual - hrvBaseline) / hrvBaseline) * 100, 1)
      : null;

  // Sueño actual, promedio 7d y deuda de sueño 7d (meta 7.5 h/noche)
  const sleepStart7 = addDaysIso(todayIso, -6);
  const sleep7List = dailyMetrics.filter(
    (m) => m.fecha >= sleepStart7 && m.fecha <= todayIso && m.sueno_horas != null
  );
  const suenoHoyMetric = metricByDay.get(todayIso);
  const suenoAyerMetric = metricByDay.get(yesterdayIso);
  const suenoUltimo =
    suenoHoyMetric?.sueno_horas ?? suenoAyerMetric?.sueno_horas ?? null;
  const suenoScoreUltimo =
    suenoHoyMetric?.sueno_score ?? suenoAyerMetric?.sueno_score ?? null;

  const suenoProm7d =
    sleep7List.length > 0
      ? round(
          sleep7List.reduce((acc, m) => acc + Number(m.sueno_horas), 0) /
            sleep7List.length,
          1
        )
      : null;

  const deudaSueno7d =
    sleep7List.length > 0
      ? round(
          sleep7List.reduce(
            (acc, m) => acc + Math.max(0, 7.5 - Number(m.sueno_horas)),
            0
          ),
          1
        )
      : null;

  // Cálculo de los 5 factores del Readiness Score
  const factores: ReadinessFactor[] = [];

  // 1. Sueño (peso 30)
  if (suenoUltimo !== null) {
    const hoursScore = lerpPiecewise(suenoUltimo, [
      [4, 25],
      [5, 42],
      [6, 64],
      [7, 82],
      [7.5, 90],
      [8, 98],
    ]);
    const finalSleepScore =
      suenoScoreUltimo !== null
        ? Math.round((hoursScore + suenoScoreUltimo) / 2)
        : Math.round(hoursScore);
    factores.push({
      clave: "sueno",
      label: "Sueño",
      score: clamp(finalSleepScore, 10, 100),
      detalle: `${suenoUltimo}h${deudaSueno7d !== null ? ` · deuda 7d: ${deudaSueno7d}h` : ""}`,
      disponible: true,
      peso: 30,
    });
  } else {
    factores.push({
      clave: "sueno",
      label: "Sueño",
      score: null,
      detalle: "Sin registro reciente",
      disponible: false,
      peso: 30,
    });
  }

  // 2. HRV vs baseline 14d (peso 25)
  if (hrvActual !== null) {
    const hrvScore =
      hrvDeltaPct !== null
        ? Math.round(
            lerpPiecewise(hrvDeltaPct, [
              [-20, 40],
              [-10, 66],
              [0, 85],
              [5, 96],
            ])
          )
        : 80;
    factores.push({
      clave: "hrv",
      label: "HRV",
      score: clamp(hrvScore, 15, 100),
      detalle:
        hrvBaseline !== null && hrvDeltaPct !== null
          ? `${Math.round(hrvActual)} ms (${hrvDeltaPct > 0 ? "+" : ""}${hrvDeltaPct}% vs base)`
          : `${Math.round(hrvActual)} ms (armando base 14d)`,
      disponible: true,
      peso: 25,
    });
  } else {
    factores.push({
      clave: "hrv",
      label: "HRV",
      score: null,
      detalle: "Esperando lecturas del reloj",
      disponible: false,
      peso: 25,
    });
  }

  // 3. FC en reposo vs baseline 14d (peso 15)
  if (fcReposoActual !== null) {
    const rhrScore =
      fcReposoDelta !== null
        ? Math.round(
            lerpPiecewise(fcReposoDelta, [
              [-2, 95],
              [0, 90],
              [2, 78],
              [4, 62],
              [7, 40],
            ])
          )
        : 82;
    factores.push({
      clave: "fc_reposo",
      label: "FC reposo",
      score: clamp(rhrScore, 15, 100),
      detalle:
        fcReposoBaseline !== null && fcReposoDelta !== null
          ? `${fcReposoActual} lpm (${fcReposoDelta > 0 ? "+" : ""}${fcReposoDelta} vs base)`
          : `${fcReposoActual} lpm (armando base 14d)`,
      disponible: true,
      peso: 15,
    });
  } else {
    factores.push({
      clave: "fc_reposo",
      label: "FC reposo",
      score: null,
      detalle: "Esperando lecturas del reloj",
      disponible: false,
      peso: 15,
    });
  }

  // 4. Carga / Forma TSB y ACWR (peso 20)
  if (formaEstado !== "sin_datos") {
    let loadScore = 88;
    if (formaEstado === "sobrecarga") loadScore = 42;
    else if (formaEstado === "cargado") loadScore = 68;
    else if (formaEstado === "fresco") loadScore = 94;

    factores.push({
      clave: "carga",
      label: "Carga / Forma",
      score: loadScore,
      detalle: `TSB ${todayPoint.tsb > 0 ? "+" : ""}${todayPoint.tsb}${acwr !== null ? ` · ACWR ${acwr}` : ""}`,
      disponible: true,
      peso: 20,
    });
  } else {
    factores.push({
      clave: "carga",
      label: "Carga / Forma",
      score: null,
      detalle: "Sin sesiones en los últimos 60d",
      disponible: false,
      peso: 20,
    });
  }

  // 5. Check-in de energía y descanso (peso 10)
  const checkinCutoff = addDaysIso(todayIso, -10);
  if (latestCheckin && latestCheckin.semana >= checkinCutoff) {
    const chkScore = Math.round(((latestCheckin.energia + latestCheckin.sueno) / 2) * 10);
    factores.push({
      clave: "checkin",
      label: "Sensaciones",
      score: clamp(chkScore, 10, 100),
      detalle: `Energía ${latestCheckin.energia}/10 · Sueño ${latestCheckin.sueno}/10`,
      disponible: true,
      peso: 10,
    });
  } else {
    factores.push({
      clave: "checkin",
      label: "Sensaciones",
      score: null,
      detalle: "Sin check-in reciente",
      disponible: false,
      peso: 10,
    });
  }

  const activeFactors = factores.filter((f) => f.disponible && f.score !== null);
  let readinessScore: number | null = null;
  let veredicto: ReadinessVerdict = "normal";
  let veredictoLabel = "Registra sueño o entrenos para calcular Readiness";

  if (activeFactors.length > 0) {
    const weightedSum = activeFactors.reduce(
      (acc, f) => acc + (f.score ?? 0) * f.peso,
      0
    );
    const totalWeight = activeFactors.reduce((acc, f) => acc + f.peso, 0);
    readinessScore = Math.round(weightedSum / totalWeight);

    if (readinessScore >= 80) {
      veredicto = "apretar";
      veredictoLabel = "Luz verde · Día para apretar";
    } else if (readinessScore >= 60) {
      veredicto = "normal";
      veredictoLabel = "Entrena normal · Progresión controlada";
    } else if (readinessScore >= 45) {
      veredicto = "moderar";
      veredictoLabel = "Modera intensidad · Cuida recuperación";
    } else {
      veredicto = "descansar";
      veredictoLabel = "Prioriza descanso o movilidad";
    }
  }

  return {
    fecha: todayIso,
    readiness_score: readinessScore,
    veredicto,
    veredicto_label: veredictoLabel,
    ctl: todayPoint.ctl,
    atl: todayPoint.atl,
    tsb: todayPoint.tsb,
    acwr,
    forma_estado: formaEstado,
    carga_7d: carga7d,
    sueno_ultimo_h: suenoUltimo,
    sueno_prom_7d_h: suenoProm7d,
    deuda_sueno_7d_h: deudaSueno7d,
    hrv_actual: hrvActual,
    hrv_baseline_14d: hrvBaseline,
    hrv_delta_pct: hrvDeltaPct,
    fc_reposo_actual: fcReposoActual,
    fc_reposo_baseline_14d: fcReposoBaseline,
    fc_reposo_delta_bpm: fcReposoDelta,
    factores,
    serie_carga_28d: serieCarga28d,
  };
}
