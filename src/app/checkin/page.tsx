"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Ruler, Scale, ClipboardCheck } from "lucide-react";
import { BottomNav } from "@/components/nav/BottomNav";

interface DailyWeight {
  id: string;
  fecha: string;
  peso_kg: number;
}

interface BodyMeasurement {
  id: string;
  fecha: string;
  cintura_cm: number | null;
  cadera_cm: number | null;
  brazo_cm: number | null;
}

interface CheckinResponse {
  evaluation: {
    delta_semana_anterior_kg: number | null;
    tendencia_4_semanas_kg: number | null;
    alerta_medica: { hasAlert: boolean; message: string | null };
    ajustes: { tipo: string; detalle: string; dato_que_lo_motivo: string }[];
  };
  explicacion_ai: string | null;
}

export default function CheckinPage() {
  const today = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<"diario" | "semanal" | "medidas">("diario");

  // Peso diario
  const [fechaPeso, setFechaPeso] = useState(today);
  const [pesoHoy, setPesoHoy] = useState("");
  const [weights, setWeights] = useState<DailyWeight[]>([]);
  const [avg7d, setAvg7d] = useState<number | null>(null);

  // Medidas mensuales (manual)
  const [fechaMedidas, setFechaMedidas] = useState(today);
  const [cintura, setCintura] = useState("");
  const [cadera, setCadera] = useState("");
  const [brazo, setBrazo] = useState("");
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);

  // Check-in semanal (ajustes)
  const [semana, setSemana] = useState(today);
  const [pesoPromedio, setPesoPromedio] = useState("");
  const [adherencia, setAdherencia] = useState(85);
  const [energia, setEnergia] = useState(7);
  const [sueno, setSueno] = useState(7);
  const [hambre, setHambre] = useState(5);
  const [notas, setNotas] = useState("");
  const [weeklyResult, setWeeklyResult] = useState<CheckinResponse | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadLogs() {
    try {
      const res = await fetch("/api/weight");
      if (!res.ok) return;
      const data = await res.json();
      setWeights(data.weights ?? []);
      setAvg7d(data.avg7d ?? null);
      setMeasurements(data.measurements ?? []);
      if (data.avg7d != null) {
        setPesoPromedio((prev) => prev || String(data.avg7d));
      }
    } catch {
      // silencioso
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/weight")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setWeights(data.weights ?? []);
        setAvg7d(data.avg7d ?? null);
        setMeasurements(data.measurements ?? []);
        if (data.avg7d != null) {
          setPesoPromedio((prev) => prev || String(data.avg7d));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveDailyWeight(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "weight",
          fecha: fechaPeso,
          peso_kg: Number(pesoHoy),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el peso.");
        return;
      }
      setNotice(`Peso guardado: ${data.weight.peso_kg} kg (${data.weight.fecha}).`);
      setPesoHoy("");
      await loadLogs();
    } catch {
      setError("Error de red al guardar peso.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveMeasurements(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!cintura && !cadera && !brazo) {
      setError("Ingresa al menos una medida antes de guardar.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/weight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "measurements",
          fecha: fechaMedidas,
          cintura_cm: cintura ? Number(cintura) : null,
          cadera_cm: cadera ? Number(cadera) : null,
          brazo_cm: brazo ? Number(brazo) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudieron guardar las medidas.");
        return;
      }
      setNotice(`Medidas guardadas (${data.measurement.fecha}).`);
      setCintura("");
      setCadera("");
      setBrazo("");
      await loadLogs();
    } catch {
      setError("Error de red al guardar medidas.");
    } finally {
      setSaving(false);
    }
  }

  async function handleWeeklySubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          semana,
          peso_promedio: Number(pesoPromedio),
          cintura_cm: null,
          cadera_cm: null,
          brazo_cm: null,
          adherencia_dieta_pct: adherencia,
          energia,
          sueno,
          hambre,
          notas,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el check-in semanal.");
        return;
      }
      setWeeklyResult(data);
    } catch {
      setError("Error de red al guardar check-in.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Seguimiento
          </p>
          <h1 className="text-2xl font-semibold text-white">Check-in</h1>
        </div>

        {/* 3 pestañas: Peso diario / Semanal / Medidas */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("diario");
              setError(null);
              setNotice(null);
            }}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "diario"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <Scale className="w-4 h-4" />
            Peso diario
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("semanal");
              setError(null);
              setNotice(null);
              if (avg7d != null) setPesoPromedio(String(avg7d));
            }}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "semanal"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" />
            Semanal
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("medidas");
              setError(null);
              setNotice(null);
            }}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "medidas"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <Ruler className="w-4 h-4" />
            Medidas
          </button>
        </div>

        {error && (
          <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        {notice && (
          <p className="text-sm text-neutral-200 bg-neutral-900 border border-neutral-700 rounded-xl px-3.5 py-2.5">
            {notice}
          </p>
        )}

        {/* TAB 1: PESO DIARIO */}
        {tab === "diario" && (
          <div className="space-y-4">
            <form
              onSubmit={handleSaveDailyWeight}
              className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-medium text-white">Peso de hoy</h2>
                {avg7d != null && (
                  <span className="text-xs text-neutral-300 bg-neutral-950 border border-neutral-800 px-2.5 py-1 rounded-lg">
                    Promedio 7d: <strong className="text-white">{avg7d} kg</strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-neutral-300">
                  Fecha
                  <input
                    type="date"
                    required
                    value={fechaPeso}
                    onChange={(e) => setFechaPeso(e.target.value)}
                    className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white"
                  />
                </label>
                <label className="space-y-1 text-xs text-neutral-300">
                  Peso (kg)
                  <input
                    type="number"
                    step="0.1"
                    required
                    placeholder="Ej. 74.2"
                    value={pesoHoy}
                    onChange={(e) => setPesoHoy(e.target.value)}
                    className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-12 rounded-xl bg-white text-black font-medium disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar peso del día"}
              </button>
            </form>

            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-white">
                Últimos registros diarios
              </h3>
              {weights.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Aún no registras tu peso diario.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-800/80 text-sm">
                  {weights.slice(0, 10).map((w) => (
                    <li
                      key={w.id}
                      className="py-2 flex items-center justify-between"
                    >
                      <span className="text-neutral-400 text-xs">{w.fecha}</span>
                      <span className="text-white font-medium">
                        {Number(w.peso_kg).toFixed(1)} kg
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: CHECK-IN SEMANAL (AJUSTES) */}
        {tab === "semanal" && (
          <div className="space-y-4">
            {weeklyResult && (
              <section className="space-y-3">
                {weeklyResult.evaluation.alerta_medica.hasAlert && (
                  <div className="rounded-2xl border border-amber-600 bg-amber-950/60 p-4 flex gap-3 text-sm text-amber-100">
                    <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                    <p>{weeklyResult.evaluation.alerta_medica.message}</p>
                  </div>
                )}

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-3">
                  <div className="flex items-center gap-2 text-white font-medium">
                    <CheckCircle2 className="w-5 h-5" />
                    Check-in semanal guardado
                  </div>

                  {weeklyResult.explicacion_ai && (
                    <p className="text-sm text-neutral-300 bg-neutral-950 border border-neutral-800 rounded-xl p-3">
                      {weeklyResult.explicacion_ai}
                    </p>
                  )}

                  {weeklyResult.evaluation.ajustes.length === 0 ? (
                    <p className="text-xs text-neutral-400">
                      Sin ajustes necesarios esta semana. Sigue con el plan actual.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {weeklyResult.evaluation.ajustes.map((a, i) => (
                        <div
                          key={i}
                          className="rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-xs space-y-1"
                        >
                          <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-200">
                            {a.tipo}
                          </span>
                          <p className="text-white font-medium">{a.detalle}</p>
                          <p className="text-neutral-400">{a.dato_que_lo_motivo}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Link
                      href="/actividad#evaluacion-semanal"
                      className="flex items-center justify-center w-full h-11 rounded-xl bg-white text-black font-medium text-sm"
                    >
                      Evaluar semana con Gemini →
                    </Link>
                    <Link
                      href="/progreso"
                      className="flex items-center justify-center w-full h-11 rounded-xl bg-neutral-800 text-white font-medium text-sm"
                    >
                      Ver gráficas en Progreso
                    </Link>
                  </div>
                </div>
              </section>
            )}

            <form
              onSubmit={handleWeeklySubmit}
              className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4"
            >
              <p className="text-xs text-neutral-400">
                Haz este cierre una vez por semana (domingo) para que Coach
                evalúe si toca ajustar calorías, volumen o ejercicios.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-neutral-300">
                  Semana
                  <input
                    type="date"
                    required
                    value={semana}
                    onChange={(e) => setSemana(e.target.value)}
                    className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white"
                  />
                </label>

                <label className="space-y-1 text-xs text-neutral-300">
                  Peso promedio (kg)
                  <input
                    type="number"
                    step="0.1"
                    required
                    placeholder="Auto 7 días"
                    value={pesoPromedio}
                    onChange={(e) => setPesoPromedio(e.target.value)}
                    className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-sm text-neutral-300">
                Adherencia a la dieta:{" "}
                <strong className="text-white">{adherencia}%</strong>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={adherencia}
                  onChange={(e) => setAdherencia(Number(e.target.value))}
                  className="w-full accent-white"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1 text-xs text-neutral-300">
                  Energía (1–10)
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={energia}
                    onChange={(e) => setEnergia(Number(e.target.value))}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white text-center"
                  />
                </label>
                <label className="space-y-1 text-xs text-neutral-300">
                  Sueño (1–10)
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={sueno}
                    onChange={(e) => setSueno(Number(e.target.value))}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white text-center"
                  />
                </label>
                <label className="space-y-1 text-xs text-neutral-300">
                  Hambre (1–10)
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={hambre}
                    onChange={(e) => setHambre(Number(e.target.value))}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white text-center"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-sm text-neutral-300">
                Notas (dolor agudo, mareo o sensaciones)
                <textarea
                  rows={3}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-sm text-white"
                />
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-12 rounded-xl bg-white text-black font-medium disabled:opacity-50"
              >
                {saving ? "Analizando..." : "Guardar cierre semanal"}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: MEDIDAS CORPORALES (MANUAL / MENSUAL) */}
        {tab === "medidas" && (
          <div className="space-y-4">
            <form
              onSubmit={handleSaveMeasurements}
              className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4"
            >
              <p className="text-xs text-neutral-400">
                Registra tus medidas corporales cuando tú decidas (por ejemplo,
                una vez al mes).
              </p>

              <label className="block space-y-1 text-xs text-neutral-300">
                Fecha
                <input
                  type="date"
                  required
                  value={fechaMedidas}
                  onChange={(e) => setFechaMedidas(e.target.value)}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1 text-xs text-neutral-300">
                  Cintura (cm)
                  <input
                    type="number"
                    step="0.5"
                    value={cintura}
                    onChange={(e) => setCintura(e.target.value)}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white"
                  />
                </label>
                <label className="space-y-1 text-xs text-neutral-300">
                  Cadera (cm)
                  <input
                    type="number"
                    step="0.5"
                    value={cadera}
                    onChange={(e) => setCadera(e.target.value)}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white"
                  />
                </label>
                <label className="space-y-1 text-xs text-neutral-300">
                  Brazo (cm)
                  <input
                    type="number"
                    step="0.5"
                    value={brazo}
                    onChange={(e) => setBrazo(e.target.value)}
                    className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-white"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full h-12 rounded-xl bg-white text-black font-medium disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar medidas"}
              </button>
            </form>

            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2.5">
              <h3 className="text-sm font-semibold text-white">
                Historial de medidas
              </h3>
              {measurements.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  Aún no guardas medidas corporales.
                </p>
              ) : (
                <ul className="divide-y divide-neutral-800/80 text-xs">
                  {measurements.map((m) => (
                    <li
                      key={m.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-neutral-400">{m.fecha}</span>
                      <span className="text-white">
                        {m.cintura_cm != null ? `Cintura ${m.cintura_cm} ` : ""}
                        {m.cadera_cm != null ? `· Cadera ${m.cadera_cm} ` : ""}
                        {m.brazo_cm != null ? `· Brazo ${m.brazo_cm}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}