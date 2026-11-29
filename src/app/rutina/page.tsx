"use client";

import { useEffect, useState } from "react";
import { BottomNav } from "@/components/nav/BottomNav";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";

interface WorkoutPlanRecord {
  id: string;
  version: number;
  division: string;
  motivo_del_cambio: string;
  vigente_desde: string;
  json_plan: WorkoutPlanJson;
}

export default function RutinaPage() {
  const [plan, setPlan] = useState<WorkoutPlanRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyMode, setBusyMode] = useState<"baseline" | "gemini" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/workout/generate")
      .then((r) => r.json())
      .then((d) => setPlan(d.plan ?? null))
      .catch(() => setError("No se pudo cargar tu rutina."))
      .finally(() => setLoading(false));
  }, []);

  async function generatePlan(mode: "baseline" | "gemini") {
    setError(null);
    setBusyMode(mode);
    try {
      const res = await fetch("/api/workout/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo generar la rutina.");
        return;
      }
      setPlan(data.plan);
    } catch {
      setError("Error de red al generar la rutina.");
    } finally {
      setBusyMode(null);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Plan de entrenamiento
          </p>
          <h1 className="text-2xl font-semibold text-white">Mi Rutina</h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            onClick={() => generatePlan("baseline")}
            disabled={busyMode !== null}
            className="h-12 rounded-xl bg-white text-black font-medium text-sm px-4 disabled:opacity-50"
          >
            {busyMode === "baseline"
              ? "Cargando Excel..."
              : "Cargar mi rutina del Excel"}
          </button>
          <button
            onClick={() => generatePlan("gemini")}
            disabled={busyMode !== null}
            className="h-12 rounded-xl border border-neutral-700 bg-neutral-900 text-white font-medium text-sm px-4 disabled:opacity-50"
          >
            {busyMode === "gemini"
              ? "Generando con Gemini..."
              : "Generar nueva con Gemini"}
          </button>
        </div>

        {error && (
          <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3.5 py-2.5">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-sm text-neutral-400">Cargando plan...</p>
        ) : !plan ? (
          <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 text-sm text-neutral-400">
            Aún no tienes una rutina activa. Carga tu rutina base del Excel o
            genera una personalizada con Gemini.
          </div>
        ) : (
          <div className="space-y-4">
            <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-neutral-400">
                <span>Versión v{plan.version}</span>
                <span>Desde {plan.vigente_desde}</span>
              </div>
              <h2 className="text-lg font-semibold text-white">
                {plan.json_plan.division}
              </h2>
              <p className="text-sm text-neutral-300">
                {plan.json_plan.motivo_division}
              </p>
              <div className="text-xs text-neutral-400 space-y-1.5 pt-1 border-t border-neutral-800">
                <p>
                  <strong className="text-neutral-200">Calentamiento: </strong>
                  {plan.json_plan.calentamiento_general}
                </p>
                <p>
                  <strong className="text-neutral-200">Progresión: </strong>
                  {plan.json_plan.regla_progresion}
                </p>
                <p>
                  <strong className="text-neutral-200">Lesiones: </strong>
                  {plan.json_plan.sustituciones_por_lesiones}
                </p>
              </div>
            </section>

            {plan.json_plan.dias.map((d) => (
              <section
                key={d.dia}
                className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2.5"
              >
                <div>
                  <h3 className="font-semibold text-white">{d.dia}</h3>
                  <p className="text-xs text-neutral-400">{d.enfoque}</p>
                </div>
                <ul className="divide-y divide-neutral-800/80 text-sm">
                  {d.ejercicios.map((ex, i) => (
                    <li key={`${ex.ejercicio}-${i}`} className="py-2 space-y-0.5">
                      <div className="flex justify-between gap-2">
                        <span className="text-white font-medium">
                          {ex.ejercicio}
                        </span>
                        <span className="text-xs text-neutral-300 whitespace-nowrap">
                          {ex.series}×{ex.repeticiones}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400">
                        {ex.grupo_muscular} · Descanso {ex.descanso_seg}s · RIR{" "}
                        {ex.rir_objetivo} · Alt: {ex.alternativa_equipo_ocupado}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}