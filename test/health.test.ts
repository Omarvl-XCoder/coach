import { describe, it, expect } from "vitest";
import {
  parseAppleDate,
  parseWorkoutXml,
  parseHeartRateRecord,
  normalizeWorkoutKind,
  normalizeIngestPayload,
  XmlChunkScanner,
  HrWindowCollector,
  downsampleHr,
  computeHrZones,
  estimateMaxHr,
  weeklySummary,
  comparePeriods,
  activeWeekStreak,
  personalRecords,
  mergeWorkouts,
  formatDuration,
  paceMinPerKm,
  weekStartIso,
  normalizeDailyMetricsPayload,
  type WorkoutLike,
} from "../src/lib/domain/health";

const TZ = "America/Mexico_City";

const WORKOUT_XML = `<Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="52.5" durationUnit="min" sourceName="iPhone de Omar" sourceVersion="18.2" creationDate="2026-12-08 19:55:00 -0600" startDate="2026-12-08 19:00:00 -0600" endDate="2026-12-08 19:52:30 -0600">
  <MetadataEntry key="HKIndoorWorkout" value="1"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="2026-12-08 19:00:00 -0600" endDate="2026-12-08 19:52:30 -0600" sum="412.37" unit="Cal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierBasalEnergyBurned" startDate="2026-12-08 19:00:00 -0600" endDate="2026-12-08 19:52:30 -0600" sum="98.1" unit="Cal"/>
  <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" startDate="2026-12-08 19:00:00 -0600" endDate="2026-12-08 19:52:30 -0600" average="128.4" minimum="88" maximum="171" unit="count/min"/>
  <WorkoutActivity uuid="X" startDate="2026-12-08 19:00:00 -0600" endDate="2026-12-08 19:52:30 -0600" duration="52.5" durationUnit="min">
    <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="999" minimum="1" maximum="999" unit="count/min"/>
  </WorkoutActivity>
</Workout>`;

describe("Fechas de Apple", () => {
  it("convierte el formato de export.xml con zona horaria", () => {
    const d = parseAppleDate("2026-12-08 19:00:00 -0600");
    expect(d?.toISOString()).toBe("2026-12-09T01:00:00.000Z");
  });

  it("acepta formatos regionales de iOS Shortcuts (inglés con 'at' y español)", () => {
    const en = parseAppleDate("Dec 11, 2026 at 2:15\u202fPM", TZ);
    expect(en?.toISOString()).toBe("2026-12-11T20:15:00.000Z");
    const es = parseAppleDate("11 dic 2026, 2:15 p. m.", TZ);
    expect(es?.toISOString()).toBe("2026-12-11T20:15:00.000Z");
  });

  it("acepta ISO 8601 y epoch", () => {
    expect(parseAppleDate("2026-12-08T19:00:00-06:00")?.toISOString()).toBe(
      "2026-12-09T01:00:00.000Z"
    );
    expect(parseAppleDate(1_765_000_000)?.getTime()).toBe(1_765_000_000_000);
    expect(parseAppleDate("no es fecha")).toBeNull();
  });
});

describe("Tipo de entrenamiento", () => {
  it("normaliza nombres de HealthKit, Health Auto Export y en español", () => {
    expect(normalizeWorkoutKind("HKWorkoutActivityTypeTraditionalStrengthTraining")).toBe("fuerza");
    expect(normalizeWorkoutKind("HKWorkoutActivityTypeFunctionalStrengthTraining")).toBe("funcional");
    expect(normalizeWorkoutKind("Outdoor Walk")).toBe("caminata");
    expect(normalizeWorkoutKind("Indoor Run")).toBe("carrera");
    expect(normalizeWorkoutKind("High Intensity Interval Training")).toBe("hiit");
    expect(normalizeWorkoutKind("Caminata al aire libre")).toBe("caminata");
    expect(normalizeWorkoutKind("Entrenamiento de fuerza tradicional")).toBe("fuerza");
    expect(normalizeWorkoutKind("HKWorkoutActivityTypeCoreTraining")).toBe("core");
    expect(normalizeWorkoutKind("HKWorkoutActivityTypeCooldown")).toBe("movilidad");
    expect(normalizeWorkoutKind("Elliptical")).toBe("eliptica");
    expect(normalizeWorkoutKind(null)).toBe("otro");
  });
});

describe("Exportación XML de Apple Salud", () => {
  it("parsea un Workout con WorkoutStatistics de nivel superior", () => {
    const w = parseWorkoutXml(WORKOUT_XML, TZ)!;
    expect(w).not.toBeNull();
    expect(w.tipo).toBe("fuerza");
    expect(w.fecha).toBe("2026-12-08"); // fecha local, no UTC
    expect(w.duracion_seg).toBe(3150);
    expect(w.kcal_activas).toBe(412.4);
    expect(w.kcal_basales).toBe(98.1);
    expect(w.fc_promedio).toBe(128.4);
    expect(w.fc_min).toBe(88);
    expect(w.fc_max).toBe(171); // ignora las estadísticas internas de WorkoutActivity
    expect(w.fuente).toBe("iPhone de Omar");
    expect(w.origen).toBe("xml");
    expect(w.external_id).toMatch(/^w-\d+$/);
  });

  it("soporta exportaciones antiguas con totalEnergyBurned y millas", () => {
    const xml = `<Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="30" durationUnit="min" totalDistance="1.5" totalDistanceUnit="mi" totalEnergyBurned="627.6" totalEnergyBurnedUnit="kJ" sourceName="Fitness" startDate="2022-03-01 07:00:00 -0600" endDate="2022-03-01 07:30:00 -0600"/>`;
    const w = parseWorkoutXml(xml, TZ)!;
    expect(w.tipo).toBe("caminata");
    expect(w.distancia_km).toBeCloseTo(2.414, 2);
    expect(w.kcal_activas).toBe(150);
    expect(w.fc_promedio).toBeNull();
  });

  it("lee registros de frecuencia cardiaca", () => {
    const r = parseHeartRateRecord(
      `<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="AirPods Pro" unit="count/min" startDate="2026-12-08 19:10:00 -0600" endDate="2026-12-08 19:10:00 -0600" value="135">`
    );
    expect(r?.bpm).toBe(135);
    expect(r?.time).toBe(Date.parse("2026-12-09T01:10:00Z"));
  });
});

describe("Escáner incremental de export.xml", () => {
  const doc = `<?xml version="1.0"?><HealthData>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="AirPods" unit="count/min" startDate="2026-12-08 19:10:00 -0600" endDate="2026-12-08 19:10:00 -0600" value="120"/>
<Record type="HKQuantityTypeIdentifierStepCount" value="10" startDate="2026-12-08 19:10:00 -0600"/>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="AirPods" unit="count/min" startDate="2026-12-08 19:20:00 -0600" endDate="2026-12-08 19:20:00 -0600" value="150"><MetadataEntry key="HKMetadataKeyHeartRateMotionContext" value="2"/></Record>
<Record type="HKQuantityTypeIdentifierHeartRate" sourceName="AirPods" unit="count/min" startDate="2026-12-08 22:00:00 -0600" endDate="2026-12-08 22:00:00 -0600" value="70"/>
${WORKOUT_XML}
<Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="20" durationUnit="min" startDate="2026-12-09 08:00:00 -0600" endDate="2026-12-09 08:20:00 -0600"/>
<ActivitySummary dateComponents="2026-12-08"/>
</HealthData>`;

  function scanInChunks(mode: "workout" | "hr", size: number): string[] {
    const scanner = new XmlChunkScanner(mode);
    const out: string[] = [];
    for (let i = 0; i < doc.length; i += size) out.push(...scanner.push(doc.slice(i, i + size)));
    return out;
  }

  it("encuentra los Workout aunque estén partidos entre trozos", () => {
    for (const size of [7, 64, 333, 100000]) {
      const found = scanInChunks("workout", size);
      expect(found).toHaveLength(2);
      expect(found[0].startsWith("<Workout ")).toBe(true);
      expect(found[0].endsWith("</Workout>")).toBe(true);
      expect(found[1].endsWith("/>")).toBe(true);
    }
  });

  it("encuentra solo los registros de FC y los asigna al entrenamiento", () => {
    const tags = scanInChunks("hr", 13);
    expect(tags).toHaveLength(3);

    const workouts = scanInChunks("workout", 50).map((b) => parseWorkoutXml(b, TZ)!);
    const collector = new HrWindowCollector(workouts);
    for (const t of tags) {
      const r = parseHeartRateRecord(t);
      if (r) collector.add(r.time, r.bpm);
    }
    const [strength, walk] = collector.apply(workouts);
    expect(strength.fc_muestras).toEqual([
      { t: 600, bpm: 120 },
      { t: 1200, bpm: 150 },
    ]);
    expect(strength.fc_promedio).toBe(128.4); // conserva el promedio oficial de Apple
    expect(walk.fc_muestras).toBeNull(); // el registro de las 22:00 no cae en ningún entreno
  });
});

describe("Health Auto Export / Atajos", () => {
  it("normaliza el formato v2 de Health Auto Export", () => {
    const payload = {
      data: {
        metrics: [],
        workouts: [
          {
            id: "ABC",
            name: "Traditional Strength Training",
            start: "2026-12-10 18:00:00 -0600",
            end: "2026-12-10 18:45:00 -0600",
            duration: 2700,
            activeEnergyBurned: { qty: 1255.2, units: "kJ" },
            heartRate: { min: { qty: 80 }, avg: { qty: 125 }, max: { qty: 165 } },
            heartRateData: [
              { date: "2026-12-10 18:05:00 -0600", Min: 100, Avg: 110, Max: 120, units: "count/min" },
              { date: "2026-12-10 18:10:00 -0600", Min: 130, Avg: 140, Max: 150, units: "count/min" },
            ],
          },
          { name: "Sin fechas" },
        ],
      },
    };
    const { workouts, skipped, origen } = normalizeIngestPayload(payload, TZ);
    expect(origen).toBe("auto_export");
    expect(skipped).toBe(1);
    expect(workouts).toHaveLength(1);
    const w = workouts[0];
    expect(w.tipo).toBe("fuerza");
    expect(w.duracion_seg).toBe(2700);
    expect(w.kcal_activas).toBe(300);
    expect(w.fc_promedio).toBe(125);
    expect(w.fc_max).toBe(165);
    expect(w.fc_muestras).toEqual([
      { t: 300, bpm: 110 },
      { t: 600, bpm: 140 },
    ]);
  });

  it("normaliza un Atajo con claves en español", () => {
    const { workouts, origen } = normalizeIngestPayload(
      {
        workouts: [
          {
            tipo: "Caminata al aire libre",
            inicio: "2026-12-11T07:00:00-06:00",
            duracion_min: 40,
            kcal: 210,
            distancia_km: 3.6,
            fc_promedio: 112,
          },
        ],
      },
      TZ
    );
    expect(origen).toBe("atajo");
    expect(workouts[0].tipo).toBe("caminata");
    expect(workouts[0].fin).toBe("2026-12-11T13:40:00.000Z");
    expect(workouts[0].distancia_km).toBe(3.6);
    expect(workouts[0].fc_promedio).toBe(112);
  });

  it("normaliza la salida directa de Atajos de iOS (listas separadas por saltos de línea sin inicio/fin)", () => {
    const { workouts, origen } = normalizeIngestPayload(
      {
        tipo: "Fuerza",
        fuente: "AirPods Pro 3",
        kcal: "45.5\n60.2\n54.3\n120",
        duracion_min: "1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1\n1",
        fc_valores: "110\n128\n145\n162\n130",
        fc_fechas:
          "2026-12-11T18:00:00-06:00\n2026-12-11T18:10:00-06:00\n2026-12-11T18:20:00-06:00\n2026-12-11T18:35:00-06:00\n2026-12-11T18:45:00-06:00",
      },
      TZ
    );
    expect(origen).toBe("atajo");
    expect(workouts).toHaveLength(1);
    const w = workouts[0];
    expect(w.tipo).toBe("fuerza");
    expect(w.fecha).toBe("2026-12-11");
    expect(w.duracion_seg).toBe(2700);
    expect(w.kcal_activas).toBe(280);
    expect(w.fc_min).toBe(110);
    expect(w.fc_max).toBe(162);
    expect(w.fc_promedio).toBe(135);
    expect(w.fc_muestras).toHaveLength(5);
    expect(w.fc_muestras?.[0]).toEqual({ t: 0, bpm: 110 });
    expect(w.fc_muestras?.[4]).toEqual({ t: 2700, bpm: 130 });
  });

  it("distribuye fc_valores si el Atajo no manda fc_fechas ISO y usa now - duración", () => {
    const now = new Date("2026-12-11T19:00:00-06:00");
    const { workouts } = normalizeIngestPayload(
      {
        tipo: "Fuerza",
        kcal: "320 kcal",
        duracion_min: "40",
        fc_valores: "100\n140\n160",
      },
      TZ,
      now
    );
    expect(workouts).toHaveLength(1);
    const w = workouts[0];
    expect(w.duracion_seg).toBe(2400);
    expect(w.inicio).toBe("2026-12-12T00:20:00.000Z");
    expect(w.fin).toBe("2026-12-12T01:00:00.000Z");
    expect(w.kcal_activas).toBe(320);
    expect(w.fc_muestras).toEqual([
      { t: 0, bpm: 100 },
      { t: 1200, bpm: 140 },
      { t: 2400, bpm: 160 },
    ]);
  });

  it("recorta automáticamente al último bloque de entrenamiento si el Atajo mandó 7 días de FC", () => {
    const { workouts } = normalizeIngestPayload(
      {
        tipo: "Fuerza",
        kcal: "350",
        fc_valores: "120\n130\n115\n142\n158",
        fc_fechas: [
          "Dec 5, 2026 at 6:00 PM",
          "Dec 5, 2026 at 6:30 PM",
          "Dec 11, 2026 at 1:00 PM",
          "Dec 11, 2026 at 1:25 PM",
          "Dec 11, 2026 at 1:50 PM",
        ].join("\n"),
      },
      TZ
    );
    expect(workouts).toHaveLength(1);
    const w = workouts[0];
    expect(w.fecha).toBe("2026-12-11");
    expect(w.duracion_seg).toBe(3000); // 50 min (1:00 PM a 1:50 PM), no 6 días
    expect(w.fc_muestras).toHaveLength(3);
    expect(w.fc_max).toBe(158);
  });

  it("acepta un envío de Atajo con solo kcal y fc_valores aunque falten fc_fechas y duración", () => {
    const now = new Date("2026-12-11T20:00:00Z");
    const { workouts } = normalizeIngestPayload(
      {
        tipo: "Fuerza",
        kcal: "290",
        fc_valores: "110\n135\n150",
      },
      TZ,
      now
    );
    expect(workouts).toHaveLength(1);
    expect(workouts[0].kcal_activas).toBe(290);
    expect(workouts[0].fc_promedio).toBe(131.7);
    expect(workouts[0].duracion_seg).toBeGreaterThan(0);
  });

  it("el mismo entreno desde XML y Health Auto Export genera el mismo id", () => {
    const xml = parseWorkoutXml(WORKOUT_XML, TZ)!;
    const { workouts } = normalizeIngestPayload(
      { data: { workouts: [{ name: "Strength", start: "2026-12-08 19:00:00 -0600", end: "2026-12-08 19:52:30 -0600" }] } },
      TZ
    );
    expect(workouts[0].external_id).toBe(xml.external_id);
  });

  it("al combinar no borra datos existentes con nulls", () => {
    const merged = mergeWorkouts(
      { fc_promedio: 120, kcal_activas: 300, fc_muestras: [{ t: 0, bpm: 100 }, { t: 5, bpm: 110 }] },
      { fc_promedio: null, kcal_activas: 310, fc_muestras: null }
    );
    expect(merged.fc_promedio).toBe(120);
    expect(merged.kcal_activas).toBe(310);
    expect(merged.fc_muestras).toHaveLength(2);
  });
});

describe("Frecuencia cardiaca", () => {
  it("reduce series largas al máximo de puntos", () => {
    const samples = Array.from({ length: 3600 }, (_, i) => ({ t: i, bpm: 100 + (i % 20) }));
    const reduced = downsampleHr(samples, 120);
    expect(reduced.length).toBeLessThanOrEqual(120);
    expect(reduced[0].t).toBeLessThan(reduced[reduced.length - 1].t);
  });

  it("calcula tiempo por zona con FC máx de Tanaka", () => {
    expect(estimateMaxHr(30)).toBe(187);
    const zones = computeHrZones(
      [
        { t: 0, bpm: 100 }, // 53% → Z1
        { t: 60, bpm: 140 }, // 75% → Z3
        { t: 120, bpm: 160 }, // 86% → Z4
      ],
      187,
      180
    );
    expect(zones.map((z) => z.seg)).toEqual([60, 0, 60, 60, 0]);
    expect(zones[2].pct).toBe(33);
  });
});

describe("Métricas de progreso", () => {
  const w = (fecha: string, min: number, kcal: number, fc: number | null, tipo = "fuerza"): WorkoutLike => ({
    tipo,
    fecha,
    duracion_seg: min * 60,
    kcal_activas: kcal,
    distancia_km: null,
    fc_promedio: fc,
    fc_max: null,
  });

  const data = [
    w("2026-11-24", 50, 400, 130),
    w("2026-12-01", 45, 380, 128),
    w("2026-12-03", 60, 500, 126),
    w("2026-12-08", 55, 450, 124),
    w("2026-12-10", 40, 320, null),
  ];

  it("ubica el lunes de cada semana", () => {
    expect(weekStartIso("2026-12-11")).toBe("2026-12-07"); // viernes → lunes
    expect(weekStartIso("2026-12-07")).toBe("2026-12-07");
    expect(weekStartIso("2026-12-13")).toBe("2026-12-07"); // domingo
  });

  it("agrupa por semana con semanas vacías y FC ponderada por duración", () => {
    const weeks = weeklySummary(data, "2026-12-11", 4);
    expect(weeks.map((x) => x.semana)).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(weeks[0].sesiones).toBe(0);
    expect(weeks[2]).toMatchObject({ sesiones: 2, minutos: 105, kcal: 880 });
    expect(weeks[2].fc_promedio).toBe(127); // (128·45 + 126·60) / 105
    expect(weeks[3].fc_promedio).toBe(124); // ignora sesiones sin FC
  });

  it("compara los últimos 7 días contra los 7 previos", () => {
    const cmp = comparePeriods(data, "2026-12-11", 7);
    expect(cmp.actual).toMatchObject({ sesiones: 2, minutos: 95, kcal: 770 });
    expect(cmp.anterior).toMatchObject({ sesiones: 2, minutos: 105, kcal: 880 });
    expect(cmp.delta.sesiones).toBe(0);
    expect(cmp.delta.fc_promedio).toBe(-3);
  });

  it("cuenta semanas consecutivas activas", () => {
    expect(activeWeekStreak(data, "2026-12-11")).toBe(3);
    expect(activeWeekStreak(data, "2026-12-11", 2)).toBe(2);
  });

  it("detecta récords personales", () => {
    const recs = personalRecords(data);
    expect(recs.find((r) => r.clave === "duracion")).toMatchObject({ valor: 60, fecha: "2026-12-03" });
    expect(recs.find((r) => r.clave === "kcal")).toMatchObject({ valor: 500 });
    expect(recs.find((r) => r.clave === "distancia")).toBeUndefined();
  });

  it("formatea duración y ritmo", () => {
    expect(formatDuration(3150)).toBe("52m 30s");
    expect(formatDuration(3900)).toBe("1h 05m");
    expect(paceMinPerKm(1800, 3)).toBe("10:00 /km");
    expect(paceMinPerKm(1800, null)).toBeNull();
  });
});

describe("Métricas diarias de Amazfit Active 3 desde Atajos de iOS", () => {
  it("normaliza listas crudas de pasos, kcal, HRV, FC reposo, VO2 max y SpO2 en fracción", () => {
    const now = new Date("2026-12-14T15:00:00-06:00");
    const res = normalizeDailyMetricsPayload(
      {
        fuente: "Amazfit Active 3",
        pasos: "1200\n3400\n2850",
        kcal_activas_dia: "120\n210\n95",
        hrv_ms: "68\n74\n80",
        fc_reposo: "53\n55",
        vo2_max: "48.2\n49.1",
        spo2_pct: "0.97\n0.99",
      },
      TZ,
      now
    );

    expect(res).toMatchObject({
      fecha: "2026-12-14",
      fuente: "Amazfit Active 3",
      pasos: 7450,
      kcal_activas_dia: 425,
      hrv_ms: 74,
      fc_reposo: 54,
      vo2_max: 49.1,
      spo2_pct: 98,
    });
  });

  it("calcula sueño total, profundo y REM excluyendo Awake e In Bed", () => {
    const res = normalizeDailyMetricsPayload(
      {
        sueno_inicios: [
          "Dec 13, 2026 at 11:00 PM",
          "Dec 13, 2026 at 11:30 PM",
          "Dec 14, 2026 at 1:30 AM",
          "Dec 14, 2026 at 3:00 AM",
          "Dec 14, 2026 at 4:30 AM",
        ].join("\n"),
        sueno_fines: [
          "Dec 13, 2026 at 11:30 PM",
          "Dec 14, 2026 at 1:30 AM",
          "Dec 14, 2026 at 3:00 AM",
          "Dec 14, 2026 at 4:30 AM",
          "Dec 14, 2026 at 6:30 AM",
        ].join("\n"),
        sueno_fases: [
          "In Bed",
          "Asleep Core",
          "Asleep Deep",
          "Asleep REM",
          "Awake",
        ].join("\n"),
      },
      TZ
    );

    // Core (120m) + Deep (90m) + REM (90m) = 300m = 5h; In Bed y Awake se excluyen
    expect(res?.sueno_horas).toBe(5);
    expect(res?.sueno_profundo_min).toBe(90);
    expect(res?.sueno_rem_min).toBe(90);
  });

  it("devuelve null cuando solo viene un entrenamiento sin métricas diarias", () => {
    const res = normalizeDailyMetricsPayload(
      {
        tipo: "Fuerza",
        kcal: "350",
        fc_valores: "120\n140",
      },
      TZ
    );
    expect(res).toBeNull();
  });
});
