import type { HealthOrigin, HrSample, WorkoutKind } from "@/lib/domain/health";

export interface HealthWorkoutRow {
  id: string;
  external_id: string;
  tipo: WorkoutKind | string;
  tipo_original: string | null;
  fecha: string; // YYYY-MM-DD
  inicio: string; // ISO
  fin: string; // ISO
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

const MONTHS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/** Formatea YYYY-MM-DD de forma determinista ("11 dic 2026") sin diferencias SSR/cliente. */
export function formatDateEs(dateIso: string, includeYear = false): string {
  const parts = dateIso.split("-");
  if (parts.length !== 3) return dateIso;
  const [y, m, d] = parts;
  const month = MONTHS_ES[Number(m) - 1] ?? m;
  return includeYear ? `${Number(d)} ${month} ${y}` : `${Number(d)} ${month}`;
}

/** Formatea hora local HH:mm en la zona horaria dada. */
export function formatTimeLocal(iso: string, timeZone: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("es-MX", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function originLabel(origen: string): string {
  if (origen === "auto_export") return "Auto Export";
  if (origen === "atajo") return "Atajo iOS";
  return "Apple Salud";
}
