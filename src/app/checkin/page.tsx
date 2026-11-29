"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { BottomNav } from "@/components/nav/BottomNav";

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

  const [semana, setSemana] = useState(today);
  const [peso, setPeso] = useState("");
  const [cintura, setCintura] = useState("");
  const [cadera, setCadera] = useState("");
  const [brazo, setBrazo] = useState("");
  const [adherencia, setAdherencia] = useState(85);
  const [energia, setEnergia] = useState(7);
  const [sueno, setSueno] = useState(7);
  const [hambre, setHambre] = useState(5);
  const [notas, setNotas] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckinResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          semana,
          peso_promedio: Number(peso),
          cintura_cm: cintura ? Number(cintura) : null,
          cadera_cm: cadera ? Number(cadera) : null,
          brazo_cm: brazo ? Number(brazo) : null,
          adherencia_dieta_pct: adherencia,
          energia,
          sueno,
          hambre,
          notas,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el check-in.");
        return;
      }

      setResult(data);
    } catch {
      setError("Error de red al guardar el check-in.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Registro semanal
          </p>
          <h1 className="text-2xl font-semibold text-white">Check-in</h1>
        </div>

        {result && (
          <section className="space-y-3">
            {result.evaluation.alerta_medica.hasAlert && (
              <div className="rounded-2xl border border-amber-600 bg-amber-950/60 p-4 flex gap-3 text-sm text-amber-100">
                <AlertTriangle className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
                <p>{result.evaluation.alerta_medica.message}</p>
              </div>
            )}

            <div className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-3">
              <div className="flex items-center gap-2 text-white font-medium">
                <CheckCircle2 className="w-5 h-5" />
                Check-in guardado
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-neutral-950 border border-neutral-800 p-3">
                  <p className="text-neutral-400">Vs. semana anterior</p>
                  <p className="text-base font-semibold text-white">
                    {result.evaluation.delta_semana_anterior_kg != null
                      ? `${result.evaluation.delta_semana_anterior_kg > 0 ? "+" : ""}${result.evaluation.delta_semana_anterior_kg} kg`
                      : "Primera semana"}
                  </p>
                </div>
                <div className="rounded-xl bg-neutral-950 border border-neutral-800 p-3">
                  <p className="text-neutral-400">Tendencia 4 semanas</p>
                  <p className="text-base font-semibold text-white">
                    {result.evaluation.tendencia_4_semanas_kg != null
                      ? `${result.evaluation.tendencia_4_semanas_kg > 0 ? "+" : ""}${result.evaluation.tendencia_4_semanas_kg} kg`
                      : "Acumulando datos"}
                  </p>
                </div>
              </div>

              {result.explicacion_ai && (
                <p className="text-sm text-neutral-300 bg-neutral-950 border border-neutral-800 rounded-xl p-3">
                  {result.explicacion_ai}
                </p>
              )}

              {result.evaluation.ajustes.length === 0 ? (
                <p className="text-xs text-neutral-400">
                  No se requirieron ajustes esta semana. Sigue con el plan actual.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-wider text-neutral-400">
                    Ajustes aplicados automáticamente
                  </p>
                  {result.evaluation.ajustes.map((a, i) => (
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

              <Link
                href="/progreso"
                className="flex items-center justify-center w-full h-11 rounded-xl bg-white text-black font-medium text-sm"
              >
                Ver gráficas en Progreso
              </Link>
            </div>
          </section>
        )}

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-sm text-neutral-300">
              Semana (fecha)
              <input
                type="date"
                required
                value={semana}
                onChange={(e) => setSemana(e.target.value)}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <label className="space-y-1 text-sm text-neutral-300">
              Peso promedio (kg)
              <input
                type="number"
                step="0.1"
                required
                placeholder="Ej. 74.5"
                value={peso}
                onChange={(e) => setPeso(e.target.value)}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>
          </div>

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

          <label className="block space-y-1 text-sm text-neutral-300">
            Adherencia a la dieta: <strong className="text-white">{adherencia}%</strong>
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
            Notas (si sientes dolor agudo, mareo o molestia, escríbelo aquí)
            <textarea
              rows={3}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Buena semana de entrenos, energía estable..."
              className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-sm text-white"
            />
          </label>

          {error && (
            <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full h-12 rounded-xl bg-white text-black font-medium disabled:opacity-50"
          >
            {saving ? "Analizando progreso..." : "Guardar check-in y evaluar ajustes"}
          </button>
        </form>
      </main>
    </div>
  );
}