"use client";

/**
 * Lectura en el navegador de la exportación de Apple Salud
 * (Salud → tu foto → «Exportar todos los datos de salud»).
 *
 * Acepta `export.zip` o `export.xml`. Se procesa en streaming (sin cargar el
 * archivo completo en memoria) en dos pasadas:
 *   1. Entrenamientos (<Workout>) con sus estadísticas.
 *   2. Registros de frecuencia cardiaca que caen dentro de cada entrenamiento
 *      (los AirPods Pro 3 / Apple Watch los escriben como <Record> separados).
 */

import {
  HrWindowCollector,
  XmlChunkScanner,
  parseHeartRateRecord,
  parseWorkoutXml,
  type NormalizedWorkout,
} from "@/lib/domain/health";

export type ImportPhase = "entrenos" | "fc";

export interface ExportReadOptions {
  /** Solo entrenamientos desde esta fecha (YYYY-MM-DD); null = todo el historial */
  desde: string | null;
  incluirFc: boolean;
  timeZone: string;
}

export type ProgressFn = (phase: ImportPhase, fraction: number, found: number) => void;

function isZipFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".zip") || file.type.includes("zip");
}

async function streamFileText(
  file: File,
  onText: (text: string) => void,
  onProgress: (fraction: number) => void
): Promise<void> {
  const reader = file.stream().getReader();
  const decoder = new TextDecoder("utf-8");
  let read = 0;

  if (!isZipFile(file)) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.byteLength;
      onText(decoder.decode(value, { stream: true }));
      onProgress(read / file.size);
    }
    onText(decoder.decode());
    return;
  }

  const { Unzip, UnzipInflate, UnzipPassThrough } = await import("fflate");
  const state: { found: boolean; error: Error | null } = { found: false, error: null };
  const unzip = new Unzip();
  unzip.register(UnzipPassThrough);
  unzip.register(UnzipInflate);
  unzip.onfile = (entry) => {
    // apple_health_export/export.xml (ignora export_cda.xml y rutas GPX)
    if (!/(^|\/)export\.xml$/i.test(entry.name)) return;
    state.found = true;
    entry.ondata = (err, data, final) => {
      if (err) {
        state.error = err;
        return;
      }
      onText(decoder.decode(data, { stream: !final }));
    };
    entry.start();
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      unzip.push(new Uint8Array(0), true);
      break;
    }
    read += value.byteLength;
    unzip.push(value);
    if (state.error) throw state.error;
    onProgress(read / file.size);
  }

  if (state.error) throw state.error;
  if (!state.found) {
    throw new Error(
      "No encontré export.xml dentro del .zip. Descomprímelo en la app Archivos y sube el archivo export.xml."
    );
  }
}

export async function readAppleHealthExport(
  file: File,
  options: ExportReadOptions,
  onProgress: ProgressFn
): Promise<NormalizedWorkout[]> {
  // Pasada 1: entrenamientos
  let workouts: NormalizedWorkout[] = [];
  const workoutScanner = new XmlChunkScanner("workout");

  await streamFileText(
    file,
    (text) => {
      for (const block of workoutScanner.push(text)) {
        const w = parseWorkoutXml(block, options.timeZone);
        if (w && (!options.desde || w.fecha >= options.desde)) workouts.push(w);
      }
    },
    (f) => onProgress("entrenos", f, workouts.length)
  );

  workouts.sort((a, b) => a.inicio.localeCompare(b.inicio));
  if (!options.incluirFc || workouts.length === 0) return workouts;

  // Pasada 2: frecuencia cardiaca dentro de cada entrenamiento
  const collector = new HrWindowCollector(workouts);
  const hrScanner = new XmlChunkScanner("hr");
  const minDay = workouts[0].fecha.slice(0, 7); // filtro barato por mes antes de parsear fechas
  let hrCount = 0;

  await streamFileText(
    file,
    (text) => {
      for (const tag of hrScanner.push(text)) {
        const sd = tag.indexOf('startDate="');
        if (sd !== -1 && tag.slice(sd + 11, sd + 18) < minDay) continue;
        const r = parseHeartRateRecord(tag);
        if (r) {
          collector.add(r.time, r.bpm);
          hrCount++;
        }
      }
    },
    (f) => onProgress("fc", f, hrCount)
  );

  workouts = collector.apply(workouts);
  return workouts;
}
