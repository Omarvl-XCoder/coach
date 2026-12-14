/**
 * Dominio de entrenamientos de Apple Salud / Fitness.
 *
 * Código puro (sin dependencias de servidor ni navegador) para:
 *  - Normalizar entrenamientos desde la exportación XML de Apple Salud,
 *    desde Health Auto Export (JSON) o desde un Atajo de iOS.
 *  - Calcular métricas de progreso: zonas de FC, resúmenes semanales,
 *    comparación de periodos, récords y rachas.
 */

export type HealthOrigin = "xml" | "auto_export" | "atajo";

export type WorkoutKind =
  | "fuerza"
  | "funcional"
  | "core"
  | "hiit"
  | "caminata"
  | "senderismo"
  | "carrera"
  | "ciclismo"
  | "eliptica"
  | "remo"
  | "escaladora"
  | "natacion"
  | "yoga"
  | "pilates"
  | "movilidad"
  | "cardio_mixto"
  | "baile"
  | "combate"
  | "deporte"
  | "otro";

export const WORKOUT_KIND_LABEL: Record<WorkoutKind, string> = {
  fuerza: "Fuerza",
  funcional: "Fuerza funcional",
  core: "Core",
  hiit: "HIIT",
  caminata: "Caminata",
  senderismo: "Senderismo",
  carrera: "Carrera",
  ciclismo: "Ciclismo",
  eliptica: "Elíptica",
  remo: "Remo",
  escaladora: "Escaladora",
  natacion: "Natación",
  yoga: "Yoga",
  pilates: "Pilates",
  movilidad: "Movilidad",
  cardio_mixto: "Cardio mixto",
  baile: "Baile",
  combate: "Box / combate",
  deporte: "Deporte",
  otro: "Otro",
};

export interface HrSample {
  /** segundos desde el inicio del entrenamiento */
  t: number;
  bpm: number;
}

export interface NormalizedWorkout {
  external_id: string;
  tipo: WorkoutKind;
  tipo_original: string | null;
  fecha: string;
  inicio: string;
  fin: string;
  duracion_seg: number;
  kcal_activas: number | null;
  kcal_basales: number | null;
  distancia_km: number | null;
  pasos: number | null;
  fc_promedio: number | null;
  fc_min: number | null;
  fc_max: number | null;
  fc_muestras: HrSample[] | null;
  fuente: string | null;
  origen: HealthOrigin;
}

/** Fila mínima que necesitan las métricas (compatible con la tabla health_workouts). */
export interface WorkoutLike {
  id?: string;
  tipo: string;
  fecha: string;
  inicio?: string;
  duracion_seg: number;
  kcal_activas: number | null;
  distancia_km: number | null;
  fc_promedio: number | null;
  fc_max: number | null;
}

export const MAX_HR_SAMPLES = 150;

// ---------------------------------------------------------------------------
// Utilidades generales
// ---------------------------------------------------------------------------

function round(value: number, decimals = 1): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Fecha local YYYY-MM-DD en la zona horaria indicada. */
export function toLocalDateIso(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(date);
}

const ES_MONTHS: Record<string, string> = {
  ene: "Jan",
  enero: "Jan",
  feb: "Feb",
  febrero: "Feb",
  mar: "Mar",
  marzo: "Mar",
  abr: "Apr",
  abril: "Apr",
  may: "May",
  mayo: "May",
  jun: "Jun",
  junio: "Jun",
  jul: "Jul",
  julio: "Jul",
  ago: "Aug",
  agosto: "Aug",
  sep: "Sep",
  sept: "Sep",
  septiembre: "Sep",
  oct: "Oct",
  octubre: "Oct",
  nov: "Nov",
  noviembre: "Nov",
  dic: "Dec",
  diciembre: "Dec",
};

/**
 * Convierte fechas de Apple ("2024-01-15 18:30:12 -0600"), ISO 8601,
 * formatos de iOS Shortcuts ("Dec 11, 2026 at 2:15 PM", "11 dic 2026, 2:15 p.m.")
 * o epoch (segundos / milisegundos) a Date.
 */
export function parseAppleDate(value: unknown, defaultTimeZone?: string): Date | null {
  if (value === null || value === undefined || value === "") return null;

  if (typeof value === "number") {
    const ms = value < 1e12 ? value * 1000 : value;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const raw = String(value).replace(/[\u202f\u00a0]/g, " ").trim();
  if (!raw) return null;

  const apple = raw.match(
    /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*([+-])(\d{2}):?(\d{2})$/
  );
  if (apple) {
    const [, d, t, sign, hh, mm] = apple;
    const time = t.length === 5 ? `${t}:00` : t;
    const parsed = new Date(`${d}T${time}${sign}${hh}:${mm}`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  // Normaliza conectores y meses en español de iOS Shortcuts ("at", "a las", "p. m.", "dic")
  const normalized = raw
    .replace(/\s+(?:at|a\s+las?)\s+/i, " ")
    .replace(/\ba\.?\s*m\.?/gi, "AM")
    .replace(/\bp\.?\s*m\.?/gi, "PM")
    .replace(/\bde\s+/gi, "")
    .replace(/\b([a-záéíóú]+)\.?\b/gi, (word) => {
      const k = word
        .toLowerCase()
        .replace(/\.$/, "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return ES_MONTHS[k] ?? word;
    })
    .replace(/\s+/g, " ")
    .trim();

  const hasExplicitTz = /(?:Z|[+-]\d{2}:?\d{2}|GMT|UTC)$/i.test(normalized);
  if (!hasExplicitTz && defaultTimeZone) {
    // Interpreta la fecha sin zona horaria como hora local en `defaultTimeZone`
    const asUtc = new Date(`${normalized} UTC`);
    if (!Number.isNaN(asUtc.getTime())) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: defaultTimeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(asUtc);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
      const zonedAsUtc = Date.UTC(
        get("year"),
        get("month") - 1,
        get("day"),
        get("hour") === 24 ? 0 : get("hour"),
        get("minute"),
        get("second")
      );
      const offsetMs = zonedAsUtc - asUtc.getTime();
      return new Date(asUtc.getTime() - offsetMs);
    }
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function energyToKcal(value: number | null, unit?: string | null): number | null {
  if (value === null) return null;
  const u = (unit || "kcal").toLowerCase();
  if (u === "kj") return round(value / 4.184, 1);
  if (u === "j") return round(value / 4184, 1);
  return round(value, 1); // kcal, Cal, cal (Apple usa "Cal" = kcal)
}

export function distanceToKm(value: number | null, unit?: string | null): number | null {
  if (value === null) return null;
  const u = (unit || "km").toLowerCase();
  if (u === "mi") return round(value * 1.609344, 3);
  if (u === "m") return round(value / 1000, 3);
  if (u === "yd") return round(value * 0.0009144, 3);
  if (u === "ft") return round(value * 0.0003048, 3);
  return round(value, 3);
}

function durationToSeconds(value: number | null, unit?: string | null): number | null {
  if (value === null) return null;
  const u = (unit || "s").toLowerCase();
  if (u === "min") return Math.round(value * 60);
  if (u === "hr" || u === "h") return Math.round(value * 3600);
  return Math.round(value);
}

/** Id estable por minuto de inicio: deduplica entre XML, Health Auto Export y Atajos. */
export function workoutExternalId(start: Date): string {
  return `w-${Math.floor(start.getTime() / 60000)}`;
}

// ---------------------------------------------------------------------------
// Tipo de actividad
// ---------------------------------------------------------------------------

const KIND_RULES: Array<[RegExp, WorkoutKind]> = [
  [/functionalstrength|fuerzafuncional|funcional/, "funcional"],
  [/strength|fuerza|pesas|weight/, "fuerza"],
  [/core/, "core"],
  [/highintensity|hiit|intervalos|altaintensidad/, "hiit"],
  [/hik|senderismo/, "senderismo"],
  [/walk|caminata|caminar/, "caminata"],
  [/run|carrera|correr|trote/, "carrera"],
  [/cycl|bike|biking|ciclismo|bici/, "ciclismo"],
  [/elliptical|eliptica/, "eliptica"],
  [/rowing|remo/, "remo"],
  [/stair|steptraining|escaladora|escaleras/, "escaladora"],
  [/swim|natacion/, "natacion"],
  [/yoga/, "yoga"],
  [/pilates/, "pilates"],
  [
    /flexibility|cooldown|mindandbody|preparationandrecovery|flexibilidad|enfriamiento|estiramiento|movilidad/,
    "movilidad",
  ],
  [/mixedcardio|crosstraining|cardiomixto|cardio/, "cardio_mixto"],
  [/dance|baile/, "baile"],
  [/boxing|kickboxing|martialarts|box|artesmarciales/, "combate"],
  [
    /soccer|basketball|tennis|volleyball|baseball|padel|pickleball|futbol|basquetbol|tenis|voleibol|squash|racquetball|golf/,
    "deporte",
  ],
];

export function normalizeWorkoutKind(raw: string | null | undefined): WorkoutKind {
  if (!raw) return "otro";
  const key = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^hkworkoutactivitytype/, "")
    .replace(/[^a-z]/g, "");
  for (const [re, kind] of KIND_RULES) {
    if (re.test(key)) return kind;
  }
  return "otro";
}

export function workoutKindLabel(kind: string): string {
  return WORKOUT_KIND_LABEL[kind as WorkoutKind] ?? kind;
}

// ---------------------------------------------------------------------------
// Frecuencia cardiaca
// ---------------------------------------------------------------------------

/** Reduce la serie a `max` puntos promediando por cubetas de tiempo. */
export function downsampleHr(samples: HrSample[], max = MAX_HR_SAMPLES): HrSample[] {
  const clean = samples
    .filter((s) => Number.isFinite(s.t) && Number.isFinite(s.bpm) && s.bpm > 25 && s.bpm < 250)
    .sort((a, b) => a.t - b.t);
  if (clean.length <= max) {
    return clean.map((s) => ({ t: Math.round(s.t), bpm: Math.round(s.bpm) }));
  }

  const first = clean[0].t;
  const last = clean[clean.length - 1].t;
  const span = Math.max(1, last - first);
  const bucketSize = span / max;
  const buckets: Array<{ tSum: number; bpmSum: number; n: number }> = [];

  for (const s of clean) {
    const idx = Math.min(max - 1, Math.floor((s.t - first) / bucketSize));
    const b = (buckets[idx] ||= { tSum: 0, bpmSum: 0, n: 0 });
    b.tSum += s.t;
    b.bpmSum += s.bpm;
    b.n += 1;
  }

  return buckets
    .filter(Boolean)
    .map((b) => ({ t: Math.round(b.tSum / b.n), bpm: Math.round(b.bpmSum / b.n) }));
}

function hrStats(samples: HrSample[]): { avg: number; min: number; max: number } | null {
  if (samples.length === 0) return null;
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const s of samples) {
    sum += s.bpm;
    min = Math.min(min, s.bpm);
    max = Math.max(max, s.bpm);
  }
  return { avg: round(sum / samples.length, 1), min, max };
}

/** FC máxima estimada (fórmula de Tanaka: 208 − 0.7 × edad). */
export function estimateMaxHr(edad: number | null | undefined): number {
  const age = edad && edad > 0 ? edad : 30;
  return Math.round(208 - 0.7 * age);
}

export interface HrZone {
  zona: 1 | 2 | 3 | 4 | 5;
  label: string;
  rango: string;
  seg: number;
  pct: number;
}

const ZONES: Array<{ zona: HrZone["zona"]; label: string; from: number; to: number }> = [
  { zona: 1, label: "Recuperación", from: 0, to: 0.6 },
  { zona: 2, label: "Base aeróbica", from: 0.6, to: 0.7 },
  { zona: 3, label: "Aeróbico", from: 0.7, to: 0.8 },
  { zona: 4, label: "Umbral", from: 0.8, to: 0.9 },
  { zona: 5, label: "Máximo", from: 0.9, to: Infinity },
];

/**
 * Tiempo en cada zona de FC (% de FC máx). Cada muestra cuenta hasta la siguiente
 * (máx. 60 s por muestra para no inflar huecos sin lectura).
 */
export function computeHrZones(
  samples: HrSample[],
  maxHr: number,
  durationSec?: number
): HrZone[] {
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const totals = [0, 0, 0, 0, 0];

  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i];
    const nextT =
      i < sorted.length - 1 ? sorted[i + 1].t : Math.max(cur.t, durationSec ?? cur.t + 5);
    const dt = Math.min(60, Math.max(0, nextT - cur.t)) || (i === sorted.length - 1 ? 5 : 0);
    const ratio = cur.bpm / maxHr;
    const zIdx = ZONES.findIndex((z) => ratio >= z.from && ratio < z.to);
    totals[zIdx === -1 ? 0 : zIdx] += dt;
  }

  const total = totals.reduce((a, b) => a + b, 0);
  return ZONES.map((z, i) => ({
    zona: z.zona,
    label: z.label,
    rango:
      z.to === Infinity
        ? `> ${Math.round(maxHr * z.from)} lpm`
        : z.from === 0
          ? `< ${Math.round(maxHr * z.to)} lpm`
          : `${Math.round(maxHr * z.from)}–${Math.round(maxHr * z.to)} lpm`,
    seg: Math.round(totals[i]),
    pct: total > 0 ? round((totals[i] / total) * 100, 0) : 0,
  }));
}

// ---------------------------------------------------------------------------
// Exportación XML de Apple Salud (export.xml)
// ---------------------------------------------------------------------------

function decodeXmlEntities(s: string): string {
  if (!s.includes("&")) return s;
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function parseXmlAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_:][\w:.-]*)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) {
    attrs[m[1]] = decodeXmlEntities(m[2]);
  }
  return attrs;
}

function openingTag(block: string): string {
  const end = block.indexOf(">");
  return end === -1 ? block : block.slice(0, end + 1);
}

/**
 * Convierte un elemento `<Workout ...>...</Workout>` de export.xml en un entrenamiento normalizado.
 * Usa `WorkoutStatistics` (iOS 16+) para FC, energía, distancia y pasos.
 */
export function parseWorkoutXml(block: string, timeZone: string): NormalizedWorkout | null {
  const attrs = parseXmlAttributes(openingTag(block));
  const start = parseAppleDate(attrs.startDate);
  const end = parseAppleDate(attrs.endDate);
  if (!start || !end) return null;

  // Las estadísticas de nivel superior van fuera de <WorkoutActivity>; si no hay, usamos las internas.
  const topLevel = block.replace(/<WorkoutActivity[\s\S]*?<\/WorkoutActivity>/g, "");
  const statsFrom = (src: string) => {
    const map = new Map<string, Record<string, string>>();
    const re = /<WorkoutStatistics\b[^>]*>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      const a = parseXmlAttributes(m[0]);
      if (a.type && !map.has(a.type)) map.set(a.type, a);
    }
    return map;
  };
  const stats = statsFrom(topLevel);
  if (stats.size === 0) {
    for (const [k, v] of statsFrom(block)) stats.set(k, v);
  }

  const metadata: Record<string, string> = {};
  const metaRe = /<MetadataEntry\b[^>]*>/g;
  let mm: RegExpExecArray | null;
  while ((mm = metaRe.exec(topLevel))) {
    const a = parseXmlAttributes(mm[0]);
    if (a.key) metadata[a.key] = a.value ?? "";
  }

  const hr = stats.get("HKQuantityTypeIdentifierHeartRate");
  const active = stats.get("HKQuantityTypeIdentifierActiveEnergyBurned");
  const basal = stats.get("HKQuantityTypeIdentifierBasalEnergyBurned");
  const steps = stats.get("HKQuantityTypeIdentifierStepCount");
  const distStat = [
    "HKQuantityTypeIdentifierDistanceWalkingRunning",
    "HKQuantityTypeIdentifierDistanceCycling",
    "HKQuantityTypeIdentifierDistanceSwimming",
    "HKQuantityTypeIdentifierDistanceRowing",
  ]
    .map((k) => stats.get(k))
    .find(Boolean);

  const durationSec =
    durationToSeconds(toNumber(attrs.duration), attrs.durationUnit) ??
    Math.round((end.getTime() - start.getTime()) / 1000);

  const kcalActive =
    energyToKcal(toNumber(active?.sum), active?.unit) ??
    energyToKcal(toNumber(attrs.totalEnergyBurned), attrs.totalEnergyBurnedUnit);

  const distance =
    distanceToKm(toNumber(distStat?.sum), distStat?.unit) ??
    distanceToKm(toNumber(attrs.totalDistance), attrs.totalDistanceUnit);

  const rawType = attrs.workoutActivityType || null;

  return {
    external_id: workoutExternalId(start),
    tipo: normalizeWorkoutKind(rawType),
    tipo_original: rawType,
    fecha: toLocalDateIso(start, timeZone),
    inicio: start.toISOString(),
    fin: end.toISOString(),
    duracion_seg: Math.max(0, durationSec),
    kcal_activas: kcalActive && kcalActive > 0 ? kcalActive : null,
    kcal_basales: energyToKcal(toNumber(basal?.sum), basal?.unit),
    distancia_km: distance && distance > 0 ? distance : null,
    pasos: toNumber(steps?.sum) !== null ? Math.round(toNumber(steps?.sum)!) : null,
    fc_promedio: hr && toNumber(hr.average) !== null ? round(toNumber(hr.average)!, 1) : null,
    fc_min: hr ? toNumber(hr.minimum) : null,
    fc_max: hr ? toNumber(hr.maximum) : null,
    fc_muestras: null,
    fuente: attrs.sourceName || null,
    origen: "xml",
  };
}

/** Lee el valor y la fecha de un `<Record type="HKQuantityTypeIdentifierHeartRate" ...>`. */
export function parseHeartRateRecord(tag: string): { time: number; bpm: number } | null {
  const start = tag.match(/startDate="([^"]+)"/);
  const value = tag.match(/value="([^"]+)"/);
  if (!start || !value) return null;
  const d = parseAppleDate(start[1]);
  const bpm = Number(value[1]);
  if (!d || !Number.isFinite(bpm)) return null;
  return { time: d.getTime(), bpm };
}

export const XML_WORKOUT_START = "<Workout ";
export const XML_HR_RECORD_START = '<Record type="HKQuantityTypeIdentifierHeartRate"';

/**
 * Escáner incremental para export.xml (puede pesar >1 GB): recibe trozos de texto
 * y devuelve solo los elementos completos que interesan, sin cargar todo en memoria.
 *
 * - mode "workout": elementos `<Workout ...>...</Workout>` (o autocerrados).
 * - mode "hr": solo la etiqueta de apertura de cada registro de FC.
 */
export class XmlChunkScanner {
  private buffer = "";
  private readonly startToken: string;

  constructor(private readonly mode: "workout" | "hr") {
    this.startToken = mode === "workout" ? XML_WORKOUT_START : XML_HR_RECORD_START;
  }

  push(chunk: string): string[] {
    this.buffer += chunk;
    const out: string[] = [];
    let pos = 0;

    while (true) {
      const idx = this.buffer.indexOf(this.startToken, pos);
      if (idx === -1) {
        // Conserva una cola por si el token quedó partido entre trozos
        const keep = this.startToken.length - 1;
        this.buffer = this.buffer.slice(Math.max(pos, this.buffer.length - keep));
        return out;
      }

      const gt = this.buffer.indexOf(">", idx);
      if (gt === -1) break;

      if (this.mode === "hr") {
        out.push(this.buffer.slice(idx, gt + 1));
        pos = gt + 1;
        continue;
      }

      if (this.buffer[gt - 1] === "/") {
        out.push(this.buffer.slice(idx, gt + 1));
        pos = gt + 1;
        continue;
      }

      const close = this.buffer.indexOf("</Workout>", gt);
      if (close === -1) break;
      const endIdx = close + "</Workout>".length;
      out.push(this.buffer.slice(idx, endIdx));
      pos = endIdx;
    }

    // Elemento incompleto: conserva desde su inicio
    const idx = this.buffer.indexOf(this.startToken, pos);
    this.buffer = idx === -1 ? "" : this.buffer.slice(idx);
    return out;
  }
}

/**
 * Asigna registros de FC a los entrenamientos cuyo intervalo los contiene.
 * `workouts` debe venir ordenado por inicio.
 */
export class HrWindowCollector {
  private readonly windows: Array<{ start: number; end: number; samples: HrSample[] }>;

  constructor(workouts: Array<Pick<NormalizedWorkout, "inicio" | "fin">>) {
    this.windows = workouts
      .map((w) => ({
        start: new Date(w.inicio).getTime(),
        end: new Date(w.fin).getTime(),
        samples: [] as HrSample[],
      }))
      .sort((a, b) => a.start - b.start);
  }

  add(time: number, bpm: number): void {
    // Búsqueda binaria del último entrenamiento que inicia antes de `time`
    let lo = 0;
    let hi = this.windows.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.windows[mid].start <= time) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (found === -1) return;
    const w = this.windows[found];
    if (time <= w.end) w.samples.push({ t: (time - w.start) / 1000, bpm });
  }

  /** Devuelve las muestras por índice de entrenamiento (mismo orden que el arreglo ordenado). */
  apply<T extends Pick<NormalizedWorkout, "inicio" | "fin" | "fc_muestras" | "fc_promedio" | "fc_min" | "fc_max">>(
    workouts: T[]
  ): T[] {
    const byStart = new Map(this.windows.map((w) => [w.start, w]));
    return workouts.map((w) => {
      const win = byStart.get(new Date(w.inicio).getTime());
      if (!win || win.samples.length === 0) return w;
      const samples = downsampleHr(win.samples);
      const stats = hrStats(win.samples.map((s) => ({ t: s.t, bpm: s.bpm })));
      return {
        ...w,
        fc_muestras: samples,
        fc_promedio: w.fc_promedio ?? stats?.avg ?? null,
        fc_min: w.fc_min ?? stats?.min ?? null,
        fc_max: w.fc_max ?? stats?.max ?? null,
      };
    });
  }
}

// ---------------------------------------------------------------------------
// Health Auto Export / Atajos de iOS (JSON)
// ---------------------------------------------------------------------------

type Loose = Record<string, unknown>;

function pick(obj: Loose, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== "") return obj[k];
  }
  return undefined;
}

function parseNumericString(raw: string): { qty: number | null; units: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { qty: null, units: null };
  const plain = toNumber(trimmed);
  if (plain !== null) return { qty: plain, units: null };
  // Acepta valores con unidad pegada como "380 kcal", "4.2 km", "135 lpm"
  const m = trimmed.match(/^(-?\d+(?:[.,]\d+)?)\s*([a-zA-Z/%]+)?/);
  if (m) return { qty: toNumber(m[1]), units: m[2] ?? null };
  // Evita confundir fechas con números; acepta etiquetas tipo "Active Energy: 45 kcal"
  if (!/\d{4}|\d{1,2}:\d{2}/.test(trimmed)) {
    const embedded = trimmed.match(/(-?\d+(?:[.,]\d+)?)\s*([a-zA-Z/%]+)?/);
    if (embedded) return { qty: toNumber(embedded[1]), units: embedded[2] ?? null };
  }
  return { qty: null, units: null };
}

function splitList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    return value
      .split(/[\r\n;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Acepta 123, "123", "12.5\n14.2" (lista de Atajos iOS), { qty: 123, units: "kcal" }
 * o un arreglo de muestras [{ qty }]. Cuando recibe varias muestras, las suma.
 */
function quantity(value: unknown): { qty: number | null; units: string | null } {
  if (value === undefined || value === null) return { qty: null, units: null };
  if (typeof value === "string") {
    const parts = splitList(value);
    if (parts.length === 0) return { qty: null, units: null };
    if (parts.length === 1) return parseNumericString(String(parts[0]));
    let sum = 0;
    let units: string | null = null;
    let any = false;
    for (const p of parts) {
      const q = parseNumericString(String(p));
      if (q.qty !== null) {
        sum += q.qty;
        any = true;
        units ||= q.units;
      }
    }
    return { qty: any ? sum : null, units };
  }
  if (Array.isArray(value)) {
    let sum = 0;
    let units: string | null = null;
    let any = false;
    for (const v of value) {
      const q = quantity(v);
      if (q.qty !== null) {
        sum += q.qty;
        any = true;
        units ||= q.units;
      }
    }
    return { qty: any ? sum : null, units };
  }
  if (typeof value === "object") {
    const o = value as Loose;
    return {
      qty: toNumber(o.qty ?? o.value ?? o.Avg ?? o.avg),
      units: (o.units ?? o.unit ?? null) as string | null,
    };
  }
  return { qty: toNumber(value), units: null };
}

/**
 * Normaliza un entrenamiento "flexible" (Health Auto Export v1/v2 o Atajo de iOS).
 * En Atajos de iOS permite omitir `inicio`/`fin` si se envían `fc_fechas` o `duracion_min`,
 * y acepta listas separadas por saltos de línea (salida directa de «Buscar muestras de Salud»).
 */
export function normalizeLooseWorkout(
  raw: Loose,
  origen: HealthOrigin,
  timeZone: string,
  now: Date = new Date()
): NormalizedWorkout | null {
  let start = parseAppleDate(pick(raw, ["start", "inicio", "startDate", "start_date"]), timeZone);
  let end = parseAppleDate(pick(raw, ["end", "fin", "endDate", "end_date"]), timeZone);

  // Listas crudas desde Atajos de iOS (Buscar muestras de Salud → Frecuencia cardiaca)
  const rawHrVals = splitList(pick(raw, ["fc_valores", "heartRateValues", "fc_lista"]));
  const hrValues = rawHrVals
    .map((v) => (typeof v === "string" ? parseNumericString(v).qty : quantity(v).qty))
    .filter((n): n is number => n !== null && n > 25 && n < 250);
  const rawHrDates = splitList(pick(raw, ["fc_fechas", "heartRateDates", "fc_horas"]));
  const hrDates = rawHrDates.map((d) => parseAppleDate(d, timeZone));
  let validHrDates = hrDates
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());

  // Si el Atajo mandó un rango amplio (ej. "last 7 days" o "last 24 hours"),
  // recortamos al bloque del entrenamiento más reciente (hueco máximo de 45 min entre lecturas).
  if (!start && validHrDates.length >= 2) {
    const spanMs =
      validHrDates[validHrDates.length - 1].getTime() - validHrDates[0].getTime();
    if (spanMs > 6 * 3600 * 1000) {
      let cutIdx = validHrDates.length - 1;
      while (
        cutIdx > 0 &&
        validHrDates[cutIdx].getTime() - validHrDates[cutIdx - 1].getTime() <= 45 * 60 * 1000
      ) {
        cutIdx--;
      }
      const cluster = validHrDates.slice(cutIdx);
      if (cluster.length >= 2) {
        validHrDates = cluster;
      } else {
        const lastMs = validHrDates[validHrDates.length - 1].getTime();
        validHrDates = validHrDates.filter((d) => lastMs - d.getTime() <= 2 * 3600 * 1000);
      }
    }
  }

  let durationSec: number | null = null;
  const durMin = quantity(pick(raw, ["duracion_min", "durationMinutes", "minutos"])).qty;
  const durSec = quantity(pick(raw, ["duration", "duracion_seg", "durationSeconds"]));
  if (durMin !== null && durMin > 0) durationSec = Math.round(durMin * 60);
  else if (durSec.qty !== null && durSec.qty > 0) {
    durationSec = durationToSeconds(durSec.qty, durSec.units);
  }

  const energy = quantity(
    pick(raw, ["activeEnergyBurned", "activeEnergy", "kcal", "kcal_activas", "calorias", "calories"])
  );

  // Si el Atajo no mandó inicio/fin explícitos, los inferimos desde fc_fechas o desde ahora - duración
  if (!start && validHrDates.length >= 2) {
    start = validHrDates[0];
    if (!end) end = validHrDates[validHrDates.length - 1];
  } else if (!start && validHrDates.length === 1) {
    end = end ?? validHrDates[0];
    durationSec = durationSec ?? Math.max(60, hrValues.length * 60);
    start = new Date(end.getTime() - durationSec * 1000);
  } else if (!start && end && durationSec !== null) {
    start = new Date(end.getTime() - durationSec * 1000);
  } else if (!start && durationSec !== null) {
    end = end ?? now;
    start = new Date(end.getTime() - durationSec * 1000);
  } else if (!start && (hrValues.length > 0 || (energy.qty !== null && energy.qty > 0))) {
    end = end ?? now;
    durationSec =
      hrValues.length > 1
        ? Math.min(7200, Math.max(300, hrValues.length * 30))
        : 1800;
    start = new Date(end.getTime() - durationSec * 1000);
  }

  if (!start) return null;
  if (!end && durationSec !== null) end = new Date(start.getTime() + durationSec * 1000);
  if (!end) return null;
  if (durationSec === null) durationSec = Math.round((end.getTime() - start.getTime()) / 1000);
  if (durationSec <= 0) durationSec = Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000));
  if (durationSec > 86400) {
    // Seguridad: nunca exceder 24h en un solo entrenamiento
    durationSec = 86400;
    start = new Date(end.getTime() - durationSec * 1000);
  }

  const rawType = (pick(raw, ["name", "tipo", "type", "workoutActivityType", "activityType"]) ??
    null) as string | null;

  const basal = quantity(pick(raw, ["basalEnergyBurned", "basalEnergy", "kcal_basales"]));
  const dist = quantity(pick(raw, ["distance", "distancia_km", "distancia"]));
  const steps = quantity(pick(raw, ["stepCount", "steps", "pasos"]));

  // Frecuencia cardiaca agregada
  let fcAvg: number | null = null;
  let fcMin: number | null = null;
  let fcMax: number | null = null;
  const hrAgg = raw.heartRate as Loose | undefined;
  if (hrAgg && typeof hrAgg === "object" && !Array.isArray(hrAgg)) {
    fcAvg = quantity(hrAgg.avg ?? hrAgg.Avg).qty;
    fcMin = quantity(hrAgg.min ?? hrAgg.Min).qty;
    fcMax = quantity(hrAgg.max ?? hrAgg.Max).qty;
  }
  fcAvg ??= quantity(pick(raw, ["avgHeartRate", "fc_promedio", "averageHeartRate"])).qty;
  fcMax ??= quantity(pick(raw, ["maxHeartRate", "fc_max", "maximumHeartRate"])).qty;
  fcMin ??= quantity(pick(raw, ["minHeartRate", "fc_min", "minimumHeartRate"])).qty;

  // Serie de FC (Health Auto Export o listas crudas de Atajos)
  let samples: HrSample[] = [];
  const series = pick(raw, ["heartRateData", "fc_muestras", "heartRateSamples"]);
  if (Array.isArray(series)) {
    for (const item of series) {
      if (!item || typeof item !== "object") continue;
      const it = item as Loose;
      const bpm = toNumber(it.Avg ?? it.avg ?? it.qty ?? it.bpm ?? it.value);
      if (bpm === null) continue;
      if (typeof it.t === "number") {
        samples.push({ t: it.t, bpm });
        continue;
      }
      const d = parseAppleDate(it.date ?? it.fecha ?? it.startDate);
      if (d) samples.push({ t: (d.getTime() - start.getTime()) / 1000, bpm });
    }
  } else if (hrValues.length > 0) {
    const pairedValid =
      hrDates.length === rawHrVals.length && validHrDates.length >= Math.ceil(hrValues.length / 2);
    if (pairedValid) {
      for (let i = 0; i < rawHrVals.length; i++) {
        const bpm =
          typeof rawHrVals[i] === "string"
            ? parseNumericString(rawHrVals[i] as string).qty
            : quantity(rawHrVals[i]).qty;
        const d = hrDates[i];
        if (bpm !== null && bpm > 25 && bpm < 250 && d) {
          samples.push({ t: (d.getTime() - start.getTime()) / 1000, bpm });
        }
      }
    } else {
      // Si el Atajo no mandó fechas ISO, distribuimos las lecturas a lo largo de la sesión
      const n = hrValues.length;
      const span = Math.max(1, durationSec);
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? span / 2 : (i / (n - 1)) * span;
        samples.push({ t, bpm: hrValues[i] });
      }
    }
  }
  samples = downsampleHr(samples.filter((s) => s.t >= -60 && s.t <= durationSec! + 60));
  const stats = hrStats(samples);

  const kcal = energyToKcal(energy.qty, energy.units);
  const km = distanceToKm(dist.qty, dist.units ?? (raw.distancia_km !== undefined ? "km" : null));

  return {
    external_id: workoutExternalId(start),
    tipo: normalizeWorkoutKind(rawType),
    tipo_original: rawType,
    fecha: toLocalDateIso(start, timeZone),
    inicio: start.toISOString(),
    fin: end.toISOString(),
    duracion_seg: Math.max(0, durationSec),
    kcal_activas: kcal && kcal > 0 ? kcal : null,
    kcal_basales: energyToKcal(basal.qty, basal.units),
    distancia_km: km && km > 0 ? km : null,
    pasos: steps.qty !== null ? Math.round(steps.qty) : null,
    fc_promedio: fcAvg !== null ? round(fcAvg, 1) : (stats?.avg ?? null),
    fc_min: fcMin ?? stats?.min ?? null,
    fc_max: fcMax ?? stats?.max ?? null,
    fc_muestras: samples.length > 0 ? samples : null,
    fuente: (pick(raw, ["source", "fuente", "sourceName"]) as string | undefined) ?? null,
    origen,
  };
}

/**
 * Extrae los entrenamientos de un payload de Health Auto Export
 * (`{ data: { workouts: [...] } }`) o de un Atajo (`{ workouts: [...] }` o un solo objeto).
 */
export function normalizeIngestPayload(
  payload: unknown,
  timeZone: string,
  now: Date = new Date()
): { workouts: NormalizedWorkout[]; skipped: number; origen: HealthOrigin } {
  if (!payload || typeof payload !== "object") return { workouts: [], skipped: 0, origen: "atajo" };
  const p = payload as Loose;
  const data = (p.data && typeof p.data === "object" ? p.data : p) as Loose;

  let list: unknown[] = [];
  let origen: HealthOrigin = "atajo";
  if (Array.isArray(data.workouts)) {
    list = data.workouts;
    origen = p.data ? "auto_export" : "atajo";
  } else if (Array.isArray(payload)) {
    list = payload as unknown[];
  } else if (
    pick(data, [
      "start",
      "inicio",
      "startDate",
      "duracion_min",
      "minutos",
      "fc_valores",
      "fc_fechas",
      "kcal",
    ])
  ) {
    list = [data];
  }
  if (typeof p.origen === "string" && ["xml", "auto_export", "atajo"].includes(p.origen)) {
    origen = p.origen as HealthOrigin;
  }

  const workouts: NormalizedWorkout[] = [];
  let skipped = 0;
  for (const item of list) {
    const w =
      item && typeof item === "object"
        ? normalizeLooseWorkout(item as Loose, origen, timeZone, now)
        : null;
    if (w) workouts.push(w);
    else skipped++;
  }
  return { workouts, skipped, origen };
}

/** Combina un entrenamiento existente con uno nuevo sin perder datos ya guardados. */
export function mergeWorkouts<T extends Partial<NormalizedWorkout>>(existing: T | undefined, incoming: T): T {
  if (!existing) return incoming;
  const merged = { ...existing } as Record<string, unknown>;
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== null && v !== undefined) merged[k] = v;
  }
  // Conserva la serie de FC más completa
  const a = existing.fc_muestras?.length ?? 0;
  const b = incoming.fc_muestras?.length ?? 0;
  merged.fc_muestras = b >= a ? (incoming.fc_muestras ?? existing.fc_muestras ?? null) : existing.fc_muestras;
  return merged as T;
}

// ---------------------------------------------------------------------------
// Métricas de progreso
// ---------------------------------------------------------------------------

export function kcalPerMinute(w: Pick<WorkoutLike, "kcal_activas" | "duracion_seg">): number | null {
  if (!w.kcal_activas || w.duracion_seg < 60) return null;
  return round(w.kcal_activas / (w.duracion_seg / 60), 1);
}

/** Lunes (YYYY-MM-DD) de la semana de una fecha YYYY-MM-DD. */
export function weekStartIso(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = lunes
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

function addDaysIso(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export interface WeekBucket {
  semana: string;
  etiqueta: string;
  sesiones: number;
  minutos: number;
  kcal: number;
  fc_promedio: number | null;
}

/** Resumen por semana (lunes a domingo), incluyendo semanas vacías. */
export function weeklySummary(workouts: WorkoutLike[], todayIso: string, weeks = 12): WeekBucket[] {
  const current = weekStartIso(todayIso);
  const buckets = new Map<string, { s: number; sec: number; kcal: number; hrW: number; hrSec: number }>();
  const order: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const wk = addDaysIso(current, -7 * i);
    order.push(wk);
    buckets.set(wk, { s: 0, sec: 0, kcal: 0, hrW: 0, hrSec: 0 });
  }

  for (const w of workouts) {
    const b = buckets.get(weekStartIso(w.fecha));
    if (!b) continue;
    b.s += 1;
    b.sec += w.duracion_seg;
    b.kcal += w.kcal_activas ?? 0;
    if (w.fc_promedio) {
      b.hrW += w.fc_promedio * w.duracion_seg;
      b.hrSec += w.duracion_seg;
    }
  }

  return order.map((wk) => {
    const b = buckets.get(wk)!;
    const [, m, d] = wk.split("-");
    return {
      semana: wk,
      etiqueta: `${Number(d)}/${Number(m)}`,
      sesiones: b.s,
      minutos: Math.round(b.sec / 60),
      kcal: Math.round(b.kcal),
      fc_promedio: b.hrSec > 0 ? round(b.hrW / b.hrSec, 0) : null,
    };
  });
}

export interface PeriodStats {
  sesiones: number;
  minutos: number;
  kcal: number;
  fc_promedio: number | null;
}

export interface PeriodComparison {
  actual: PeriodStats;
  anterior: PeriodStats;
  delta: { sesiones: number; minutos: number; kcal: number; fc_promedio: number | null };
}

function periodStats(list: WorkoutLike[]): PeriodStats {
  let sec = 0;
  let kcal = 0;
  let hrW = 0;
  let hrSec = 0;
  for (const w of list) {
    sec += w.duracion_seg;
    kcal += w.kcal_activas ?? 0;
    if (w.fc_promedio) {
      hrW += w.fc_promedio * w.duracion_seg;
      hrSec += w.duracion_seg;
    }
  }
  return {
    sesiones: list.length,
    minutos: Math.round(sec / 60),
    kcal: Math.round(kcal),
    fc_promedio: hrSec > 0 ? round(hrW / hrSec, 0) : null,
  };
}

/** Compara los últimos `days` días (incluido hoy) con los `days` previos. */
export function comparePeriods(workouts: WorkoutLike[], todayIso: string, days = 7): PeriodComparison {
  const startCur = addDaysIso(todayIso, -(days - 1));
  const startPrev = addDaysIso(startCur, -days);
  const cur = workouts.filter((w) => w.fecha >= startCur && w.fecha <= todayIso);
  const prev = workouts.filter((w) => w.fecha >= startPrev && w.fecha < startCur);
  const actual = periodStats(cur);
  const anterior = periodStats(prev);
  return {
    actual,
    anterior,
    delta: {
      sesiones: actual.sesiones - anterior.sesiones,
      minutos: actual.minutos - anterior.minutos,
      kcal: actual.kcal - anterior.kcal,
      fc_promedio:
        actual.fc_promedio !== null && anterior.fc_promedio !== null
          ? actual.fc_promedio - anterior.fc_promedio
          : null,
    },
  };
}

/** Semanas consecutivas (hasta la actual o la anterior) con al menos `minSessions` entrenos. */
export function activeWeekStreak(workouts: WorkoutLike[], todayIso: string, minSessions = 1): number {
  const counts = new Map<string, number>();
  for (const w of workouts) {
    const wk = weekStartIso(w.fecha);
    counts.set(wk, (counts.get(wk) ?? 0) + 1);
  }
  let wk = weekStartIso(todayIso);
  // Si la semana actual aún no cumple, la racha cuenta desde la anterior
  if ((counts.get(wk) ?? 0) < minSessions) wk = addDaysIso(wk, -7);
  let streak = 0;
  while ((counts.get(wk) ?? 0) >= minSessions) {
    streak++;
    wk = addDaysIso(wk, -7);
  }
  return streak;
}

export interface PersonalRecord {
  clave: "duracion" | "kcal" | "distancia" | "kcal_min";
  label: string;
  valor: number;
  unidad: string;
  fecha: string;
  id?: string;
  tipo: string;
}

export function personalRecords(workouts: WorkoutLike[]): PersonalRecord[] {
  const best = <K extends PersonalRecord["clave"]>(
    clave: K,
    label: string,
    unidad: string,
    value: (w: WorkoutLike) => number | null
  ): PersonalRecord | null => {
    let top: WorkoutLike | null = null;
    let topVal = -Infinity;
    for (const w of workouts) {
      const v = value(w);
      if (v !== null && v > topVal) {
        top = w;
        topVal = v;
      }
    }
    return top
      ? { clave, label, valor: topVal, unidad, fecha: top.fecha, id: top.id, tipo: top.tipo }
      : null;
  };

  return [
    best("duracion", "Sesión más larga", "min", (w) => Math.round(w.duracion_seg / 60)),
    best("kcal", "Más calorías", "kcal", (w) => (w.kcal_activas ? Math.round(w.kcal_activas) : null)),
    best("kcal_min", "Mayor intensidad", "kcal/min", (w) => kcalPerMinute(w)),
    best("distancia", "Mayor distancia", "km", (w) => (w.distancia_km ? round(w.distancia_km, 2) : null)),
  ].filter((r): r is PersonalRecord => r !== null);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m}m ${String(sec).padStart(2, "0")}s`;
}

/** Ritmo (min/km) para caminata o carrera. */
export function paceMinPerKm(durationSec: number, km: number | null): string | null {
  if (!km || km < 0.2) return null;
  const secPerKm = durationSec / km;
  const m = Math.floor(secPerKm / 60);
  const s = Math.round(secPerKm % 60);
  return `${m}:${String(s === 60 ? 0 : s).padStart(2, "0")} /km`;
}

// ---------------------------------------------------------------------------
// Métricas diarias (Amazfit Active 3 / Zepp → Apple Salud → Atajos iOS)
// ---------------------------------------------------------------------------

export interface NormalizedDailyMetrics {
  fecha: string;
  kcal_activas_dia?: number;
  pasos?: number;
  sueno_horas?: number;
  sueno_score?: number;
  sueno_profundo_min?: number;
  sueno_rem_min?: number;
  hrv_ms?: number;
  fc_reposo?: number;
  vo2_max?: number;
  spo2_pct?: number;
  readiness_score?: number;
  fuente?: string;
}

function extractNumericItems(value: unknown): Array<{ num: number; unit: string | null }> {
  if (value === undefined || value === null || value === "") return [];
  const items = Array.isArray(value) ? value : splitList(value);
  if (items.length === 0 && typeof value === "number" && Number.isFinite(value)) {
    return [{ num: value, unit: null }];
  }
  const out: Array<{ num: number; unit: string | null }> = [];
  for (const item of items) {
    if (typeof item === "number" && Number.isFinite(item)) {
      out.push({ num: item, unit: null });
    } else if (typeof item === "string") {
      const parsed = parseNumericString(item);
      if (parsed.qty !== null) out.push({ num: parsed.qty, unit: parsed.units });
    } else if (item && typeof item === "object") {
      const q = quantity(item);
      if (q.qty !== null) out.push({ num: q.qty, unit: q.units });
    }
  }
  return out;
}

function avgNumericList(
  value: unknown,
  min: number,
  max: number,
  decimals = 1
): number | undefined {
  const items = extractNumericItems(value).filter((x) => x.num >= min && x.num <= max);
  if (items.length === 0) return undefined;
  const sum = items.reduce((a, b) => a + b.num, 0);
  return round(sum / items.length, decimals);
}

function lastNumericList(value: unknown, min: number, max: number): number | undefined {
  const items = extractNumericItems(value).filter((x) => x.num >= min && x.num <= max);
  if (items.length === 0) return undefined;
  return round(items[items.length - 1].num, 1);
}

function parseDurationTextMinutes(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw > 600 ? raw / 60 : raw; // si >600 asumimos segundos
  }
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  const hrMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:hr|hrs|hora|horas|h)\b/);
  const minMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:min|mins|minuto|minutos|m)\b/);
  if (hrMatch || minMatch) {
    const hrs = hrMatch ? Number(hrMatch[1].replace(",", ".")) : 0;
    const mins = minMatch ? Number(minMatch[1].replace(",", ".")) : 0;
    return hrs * 60 + mins;
  }
  const plain = toNumber(s);
  return plain !== null ? (plain > 600 ? plain / 60 : plain) : null;
}

function parseSleepFromRaw(
  raw: Loose,
  timeZone: string
): { sueno_horas?: number; sueno_profundo_min?: number; sueno_rem_min?: number } {
  const directHours = quantity(pick(raw, ["sueno_horas", "sleep_hours", "sleepHours"])).qty;
  if (directHours !== null && directHours >= 0 && directHours <= 24) {
    const deep = quantity(pick(raw, ["sueno_profundo_min", "deep_sleep_min", "sleepDeepMin"])).qty;
    const rem = quantity(pick(raw, ["sueno_rem_min", "rem_sleep_min", "sleepRemMin"])).qty;
    return {
      sueno_horas: round(directHours, 2),
      ...(deep !== null ? { sueno_profundo_min: Math.round(deep) } : {}),
      ...(rem !== null ? { sueno_rem_min: Math.round(rem) } : {}),
    };
  }

  const starts = splitList(pick(raw, ["sueno_inicios", "sleep_starts", "sleepStarts"]));
  const ends = splitList(pick(raw, ["sueno_fines", "sleep_ends", "sleepEnds"]));
  const stages = splitList(pick(raw, ["sueno_fases", "sleep_stages", "sleepStages"]));

  if (starts.length > 0 && starts.length === ends.length) {
    let totalAsleepMin = 0;
    let deepMin = 0;
    let remMin = 0;
    let validSegments = 0;

    for (let i = 0; i < starts.length; i++) {
      const s = parseAppleDate(starts[i], timeZone);
      const e = parseAppleDate(ends[i], timeZone);
      if (!s || !e) continue;
      const mins = (e.getTime() - s.getTime()) / 60000;
      if (mins <= 0 || mins > 960) continue;

      const stage = String(stages[i] ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      if (/awake|despierto|in\s*bed|en\s*cama/.test(stage)) continue;

      validSegments++;
      totalAsleepMin += mins;
      if (/deep|profundo/.test(stage)) deepMin += mins;
      else if (/rem|mor/.test(stage)) remMin += mins;
    }

    if (validSegments > 0 && totalAsleepMin > 0) {
      return {
        sueno_horas: round(totalAsleepMin / 60, 2),
        ...(deepMin > 0 ? { sueno_profundo_min: Math.round(deepMin) } : {}),
        ...(remMin > 0 ? { sueno_rem_min: Math.round(remMin) } : {}),
      };
    }
  }

  const durations = splitList(
    pick(raw, ["sueno_duraciones", "sleep_durations", "sleepDurations"])
  );
  if (durations.length > 0) {
    let totalMin = 0;
    let deepMin = 0;
    let remMin = 0;

    for (let i = 0; i < durations.length; i++) {
      const mins = parseDurationTextMinutes(durations[i]);
      if (mins === null || mins <= 0 || mins > 960) continue;
      const stage = String(stages[i] ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      if (/awake|despierto|in\s*bed|en\s*cama/.test(stage)) continue;
      totalMin += mins;
      if (/deep|profundo/.test(stage)) deepMin += mins;
      else if (/rem|mor/.test(stage)) remMin += mins;
    }

    if (totalMin > 0) {
      return {
        sueno_horas: round(totalMin / 60, 2),
        ...(deepMin > 0 ? { sueno_profundo_min: Math.round(deepMin) } : {}),
        ...(remMin > 0 ? { sueno_rem_min: Math.round(remMin) } : {}),
      };
    }
  }

  return {};
}

/**
 * Extrae y normaliza métricas diarias de salud (sueño, HRV, FC en reposo, VO2 max,
 * SpO2, pasos, kcal activas del día) desde Atajos de iOS o JSON estructurado.
 * Devuelve `null` si el payload no contiene métricas diarias.
 */
export function normalizeDailyMetricsPayload(
  payload: unknown,
  timeZone: string,
  now: Date = new Date()
): NormalizedDailyMetrics | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const p = payload as Loose;
  const raw = (p.daily && typeof p.daily === "object" ? p.daily : p) as Loose;

  const pasosRaw = quantity(pick(raw, ["pasos", "steps", "stepCount"]));
  const kcalDiaRaw = quantity(
    pick(raw, ["kcal_activas_dia", "active_energy_day", "activeEnergyDay"])
  );
  const kcalActivasDia = energyToKcal(kcalDiaRaw.qty, kcalDiaRaw.units);

  const hrv = avgNumericList(pick(raw, ["hrv_ms", "hrv", "heartRateVariability"]), 1, 300);
  const fcReposo = avgNumericList(
    pick(raw, ["fc_reposo", "resting_hr", "restingHeartRate"]),
    25,
    160
  );
  const vo2 = lastNumericList(pick(raw, ["vo2_max", "vo2max", "vo2Max"]), 10, 95);

  let spo2 = avgNumericList(
    pick(raw, ["spo2_pct", "spo2", "oxygenSaturation", "bloodOxygen"]),
    0.5,
    100,
    4
  );
  if (spo2 !== undefined) {
    spo2 = spo2 <= 1 ? round(spo2 * 100, 1) : round(spo2, 1);
  }

  const sleep = parseSleepFromRaw(raw, timeZone);
  const suenoScore = quantity(pick(raw, ["sueno_score", "sleep_score", "sleepScore"])).qty;
  const readiness = quantity(pick(raw, ["readiness_score", "readiness", "readinessScore"])).qty;

  const hasAny =
    pasosRaw.qty !== null ||
    kcalActivasDia !== null ||
    hrv !== undefined ||
    fcReposo !== undefined ||
    vo2 !== undefined ||
    spo2 !== undefined ||
    sleep.sueno_horas !== undefined ||
    suenoScore !== null ||
    readiness !== null;

  if (!hasAny) return null;

  const fechaRaw = pick(raw, ["fecha", "date"]);
  const fechaParsed = typeof fechaRaw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fechaRaw.trim())
    ? fechaRaw.trim()
    : toLocalDateIso(
        parseAppleDate(fechaRaw, timeZone) ?? now,
        timeZone
      );

  const fuenteRaw = pick(raw, ["fuente", "source", "sourceName"]);

  return {
    fecha: fechaParsed,
    ...(pasosRaw.qty !== null && pasosRaw.qty >= 0 && pasosRaw.qty <= 200000
      ? { pasos: Math.round(pasosRaw.qty) }
      : {}),
    ...(kcalActivasDia !== null && kcalActivasDia >= 0 && kcalActivasDia <= 8000
      ? { kcal_activas_dia: kcalActivasDia }
      : {}),
    ...sleep,
    ...(suenoScore !== null && suenoScore >= 0 && suenoScore <= 100
      ? { sueno_score: Math.round(suenoScore) }
      : {}),
    ...(hrv !== undefined ? { hrv_ms: hrv } : {}),
    ...(fcReposo !== undefined ? { fc_reposo: fcReposo } : {}),
    ...(vo2 !== undefined ? { vo2_max: vo2 } : {}),
    ...(spo2 !== undefined && spo2 >= 50 && spo2 <= 100 ? { spo2_pct: spo2 } : {}),
    ...(readiness !== null && readiness >= 0 && readiness <= 100
      ? { readiness_score: Math.round(readiness) }
      : {}),
    fuente: typeof fuenteRaw === "string" && fuenteRaw.trim() ? fuenteRaw.trim() : "Apple Salud",
  };
}
