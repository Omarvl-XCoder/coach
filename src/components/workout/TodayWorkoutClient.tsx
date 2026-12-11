"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Play,
  Plus,
  RefreshCw,
  Square,
} from "lucide-react";
import type { WorkoutPlanJson } from "@/lib/schemas/workout";

export interface WorkoutLogRow {
  id: string;
  fecha: string;
  ejercicio: string;
  serie: number;
  peso_kg: number;
  unidad_carga: "kg" | "lb" | "placas" | "discos";
  repeticiones: number;
  rir: number | null;
}

export interface WorkoutSessionRow {
  id: string;
  fecha: string;
  dia: string;
  duracion_seg: number;
  series_totales: number;
  ejercicios_completados: number;
}

interface Props {
  plan: WorkoutPlanJson;
  initialDayName: string;
  todayIso: string;
  todayLogsInitial: WorkoutLogRow[];
  todaySessionInitial: WorkoutSessionRow | null;
  lastSessionByExercise: Record<string, WorkoutLogRow[]>;
  pausaAumentosCarga: boolean;
}

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0
    ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export function TodayWorkoutClient({
  plan,
  initialDayName,
  todayIso,
  todayLogsInitial,
  todaySessionInitial,
  lastSessionByExercise,
  pausaAumentosCarga,
}: Props) {
  const storageKey = `coach_session_start_${todayIso}`;
  const dayStorageKey = `coach_selected_day_${todayIso}`;

  const defaultIndex = Math.max(
    0,
    plan.dias.findIndex((d) => d.dia === initialDayName)
  );
  const [selectedDayIdx, setSelectedDayIdx] = useState(defaultIndex);
  function handleSelectDay(idx: number) {
    setSelectedDayIdx(idx);
    window.localStorage.setItem(dayStorageKey, String(idx));
  }
  const [todayLogs, setTodayLogs] = useState<WorkoutLogRow[]>(todayLogsInitial);
  const [finishedSession, setFinishedSession] =
    useState<WorkoutSessionRow | null>(todaySessionInitial);

  // Estado del entrenamiento en curso
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const [savingExercise, setSavingExercise] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showAlt, setShowAlt] = useState<Record<string, boolean>>({});
  const [formState, setFormState] = useState<
    Record<
      string,
      {
        peso: string;
        unidad: "kg" | "lb" | "placas" | "discos";
        reps: string;
        rir: string;
      }
    >
  >({});

  useEffect(() => {
    const savedDay = window.localStorage.getItem(dayStorageKey);
    if (savedDay === null) return;
    const idx = Number(savedDay);
    if (!Number.isNaN(idx) && idx >= 0 && idx < plan.dias.length) {
      const timer = window.setTimeout(() => setSelectedDayIdx(idx), 0);
      return () => window.clearTimeout(timer);
    }
  }, [dayStorageKey, plan.dias.length]);

  // Retoma automáticamente el temporizador si el usuario recarga o bloquea el celular
  
  useEffect(() => {
    if (finishedSession) return;
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return;
    const ts = Number(saved);
    if (Number.isNaN(ts) || ts <= 0) return;

    const timer = window.setTimeout(() => {
      setStartedAtMs(ts);
      setElapsedSec(Math.max(0, Math.floor((Date.now() - ts) / 1000)));
    }, 0);

    return () => window.clearTimeout(timer);
  }, [storageKey, finishedSession]);
  // Tick local cada segundo (0 datos móviles)
  useEffect(() => {
    if (!startedAtMs) return;
    const interval = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAtMs) / 1000)));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [startedAtMs]);

  const currentDay = plan.dias[selectedDayIdx];
  const finishedForCurrentDay =
    finishedSession && finishedSession.dia === currentDay.dia
      ? finishedSession
      : null;
  
  const isWorkoutActive = startedAtMs !== null;

  const totalPlannedSets = currentDay.ejercicios.reduce(
    (acc, ex) => acc + ex.series,
    0
  );

  

  function handleStartWorkout() {
    const now = Date.now();
    window.localStorage.setItem(storageKey, String(now));
    setStartedAtMs(now);
    setElapsedSec(0);
    setFinishedSession(null);
    setStatusMsg(null);
  }

  async function handleFinishWorkout() {
    if (!startedAtMs) return;
    setFinishing(true);
    setStatusMsg(null);

    const duracionSeg = Math.max(1, Math.floor((Date.now() - startedAtMs) / 1000));
    const ejerciciosUnicos = new Set(todayLogs.map((l) => l.ejercicio)).size;

    try {
      const res = await fetch("/api/workout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dia: currentDay.dia,
          iniciado_en: new Date(startedAtMs).toISOString(),
          duracion_seg: duracionSeg,
          series_totales: todayLogs.length,
          ejercicios_completados: ejerciciosUnicos,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "No se pudo finalizar el entrenamiento.");
        return;
      }

      window.localStorage.removeItem(storageKey);
      setStartedAtMs(null);
      setFinishedSession(data.session);
      setStatusMsg(null);
    } catch {
      setStatusMsg("Error de red al guardar el cierre de sesión.");
    } finally {
      setFinishing(false);
    }
  }

  function getForm(ejercicio: string) {
    if (formState[ejercicio]) return formState[ejercicio];
    const last = lastSessionByExercise[ejercicio]?.[0];
    return {
      peso: last ? String(last.peso_kg) : "",
      unidad: last?.unidad_carga ?? "kg",
      reps: last ? String(last.repeticiones) : "",
      rir: last?.rir != null ? String(last.rir) : "2",
    };
  }

  function updateForm(
    ejercicio: string,
    patch: Partial<{
      peso: string;
      unidad: "kg" | "lb" | "placas" | "discos";
      reps: string;
      rir: string;
    }>
  ) {
    const current = getForm(ejercicio);
    setFormState((prev) => ({
      ...prev,
      [ejercicio]: { ...current, ...patch },
    }));
  }

  async function handleAddSet(ejercicio: string) {
    const f = getForm(ejercicio);
    if (!f.peso || !f.reps) {
      setStatusMsg("Ingresa carga y repeticiones antes de guardar.");
      return;
    }

    const doneToday = todayLogs.filter((l) => l.ejercicio === ejercicio);
    const nextSerie = doneToday.length + 1;

    setSavingExercise(ejercicio);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/workout/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ejercicio,
          serie: nextSerie,
          peso_kg: Number(f.peso),
          unidad_carga: f.unidad,
          repeticiones: Number(f.reps),
          rir: f.rir === "" ? null : Number(f.rir),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "No se pudo guardar la serie.");
        return;
      }

      setTodayLogs((prev) => [...prev, data.log]);
      setStatusMsg(`Serie ${nextSerie} guardada en ${ejercicio}.`);
    } catch {
      setStatusMsg("Error de red al guardar serie.");
    } finally {
      setSavingExercise(null);
    }
  }

  return (
    <div className="space-y-4">
      {pausaAumentosCarga && (
        <div className="rounded-2xl border border-amber-700 bg-amber-950/50 p-4 text-sm text-amber-200">
          <strong>Aumentos de carga pausados:</strong> reportaste una alerta
          médica o dolor agudo. Mantén cargas suaves y consulta a un médico.
        </div>
      )}

      {/* Selector de día (bloqueado mientras hay sesión en curso) */}
      {!isWorkoutActive && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {plan.dias.map((d, idx) => (
            <button
              key={d.dia}
              type="button"
              onClick={() => handleSelectDay(idx)}
              className={`px-4 h-11 rounded-xl text-sm whitespace-nowrap border transition ${
                idx === selectedDayIdx
                  ? "bg-white text-black border-white font-medium"
                  : "bg-neutral-900 text-neutral-300 border-neutral-800"
              }`}
            >
              {d.dia}
            </button>
          ))}
        </div>
      )}

     {/* Resumen si ya terminó el entrenamiento del día seleccionado */}
      {finishedForCurrentDay && !isWorkoutActive && (
        <section className="rounded-2xl border border-neutral-700 bg-neutral-900/80 p-5 space-y-3">
          <div className="flex items-center gap-2 text-white font-semibold">
            <CheckCircle2 className="w-5 h-5" />
            Entrenamiento finalizado ({finishedForCurrentDay.dia})
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2.5">
              <p className="text-[11px] text-neutral-400">Duración</p>
              <p className="text-sm font-semibold text-white">
                {formatDuration(finishedForCurrentDay.duracion_seg)}
              </p>
            </div>
            <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2.5">
              <p className="text-[11px] text-neutral-400">Series</p>
              <p className="text-sm font-semibold text-white">
                {finishedForCurrentDay.series_totales}
              </p>
            </div>
            <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2.5">
              <p className="text-[11px] text-neutral-400">Ejercicios</p>
              <p className="text-sm font-semibold text-white">
                {finishedForCurrentDay.ejercicios_completados}
              </p>
            </div>
          </div>
          <p className="text-xs text-neutral-400">
            Todas tus series y la duración ya quedaron guardadas en Supabase.
          </p>
          <button
            type="button"
            onClick={handleStartWorkout}
            className="w-full h-11 rounded-xl border border-neutral-700 text-neutral-200 text-sm font-medium"
          >
            Iniciar otra sesión / agregar series
          </button>
        </section>
      )}

      {/* Pantalla previa: botón Iniciar entrenamiento */}
      {!isWorkoutActive && !finishedForCurrentDay && (
        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-wider text-neutral-400">
              {currentDay.dia} · {currentDay.ejercicios.length} ejercicios ·{" "}
              {totalPlannedSets} series
            </p>
            <h2 className="text-lg font-semibold text-white">
              {currentDay.enfoque}
            </h2>
          </div>

          <div className="text-xs text-neutral-400 space-y-1">
            <p className="font-medium text-neutral-300">
              Calentamiento (5–10 min):
            </p>
            <ul className="list-disc pl-4 space-y-0.5">
              {currentDay.calentamiento.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={handleStartWorkout}
            className="w-full h-14 rounded-xl bg-white text-black font-semibold text-base flex items-center justify-center gap-2 active:scale-[0.99] transition"
          >
            <Play className="w-5 h-5 fill-black" />
            Iniciar entrenamiento
          </button>
        </section>
      )}

      {/* Entrenamiento activo: barra con cronómetro en vivo + ejercicios + Finalizar */}
      {isWorkoutActive && (
        <>
          <section className="sticky top-14 z-10 rounded-2xl border border-neutral-700 bg-neutral-950/95 backdrop-blur p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Clock className="w-5 h-5 text-white shrink-0" />
              <div>
                <p className="text-[11px] uppercase tracking-wider text-neutral-400">
                  {currentDay.dia} · {todayLogs.length}/{totalPlannedSets} series
                </p>
                <p className="text-xl font-mono font-semibold text-white leading-tight">
                  {formatDuration(elapsedSec)}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={finishing}
              onClick={handleFinishWorkout}
              className="h-11 px-4 rounded-xl bg-white text-black font-semibold text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Square className="w-3.5 h-3.5 fill-black" />
              {finishing ? "Guardando..." : "Finalizar"}
            </button>
          </section>

          {statusMsg && (
            <p className="text-xs text-neutral-200 bg-neutral-900 border border-neutral-700 rounded-xl px-3.5 py-2.5">
              {statusMsg}
            </p>
          )}

          <div className="space-y-3">
            {currentDay.ejercicios.map((ex, idx) => {
              const doneToday = todayLogs.filter(
                (l) => l.ejercicio === ex.ejercicio
              );
              const lastLogs = lastSessionByExercise[ex.ejercicio] || [];
              const f = getForm(ex.ejercicio);
              const completed = doneToday.length >= ex.series;

              return (
                <article
                  key={`${ex.ejercicio}-${idx}`}
                  className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-neutral-400">
                        {ex.grupo_muscular}
                      </p>
                      <h3 className="font-semibold text-white text-base">
                        {ex.ejercicio}
                      </h3>
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {ex.series} series × {ex.repeticiones} reps · Descanso{" "}
                        {ex.descanso_seg}s · RIR {ex.rir_objetivo}
                      </p>
                    </div>
                    <span
                      className={`text-xs px-2.5 py-1 rounded-full border ${
                        completed
                          ? "bg-white text-black border-white font-medium"
                          : "bg-neutral-950 text-neutral-300 border-neutral-700"
                      }`}
                    >
                      {doneToday.length}/{ex.series}
                    </span>
                  </div>

                  <div className="rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-xs text-neutral-300">
                    <span className="text-neutral-400">Última vez: </span>
                    {lastLogs.length > 0 ? (
                      <span>
                        {lastLogs
                          .map(
                            (l) =>
                              `${l.peso_kg} ${l.unidad_carga}×${l.repeticiones}${
                                l.rir != null ? ` (RIR ${l.rir})` : ""
                              }`
                          )
                          .join(" · ")}
                      </span>
                    ) : ex.referencia_inicial ? (
                      <span>{ex.referencia_inicial} (Excel base)</span>
                    ) : (
                      <span>Sin registro previo</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowAlt((prev) => ({
                        ...prev,
                        [ex.ejercicio]: !prev[ex.ejercicio],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {showAlt[ex.ejercicio]
                      ? `Alternativa: ${ex.alternativa_equipo_ocupado}`
                      : "¿Equipo ocupado? Ver alternativa"}
                  </button>

                  {ex.nota_lesion && (
                    <p className="text-xs text-amber-300">{ex.nota_lesion}</p>
                  )}

                  {doneToday.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {doneToday.map((l) => (
                        <span
                          key={l.id}
                          className="inline-flex items-center gap-1 text-xs bg-neutral-800 text-neutral-100 px-2.5 py-1 rounded-lg"
                        >
                          <Check className="w-3 h-3" />S{l.serie}: {l.peso_kg}{" "}
                          {l.unidad_carga}×{l.repeticiones}
                          {l.rir != null ? ` RIR ${l.rir}` : ""}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      step="0.5"
                      placeholder="Carga"
                      value={f.peso}
                      onChange={(e) =>
                        updateForm(ex.ejercicio, { peso: e.target.value })
                      }
                      className="h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-sm text-white text-center"
                    />
                    <select
                      value={f.unidad}
                      onChange={(e) =>
                        updateForm(ex.ejercicio, {
                          unidad: e.target.value as
                            | "kg"
                            | "lb"
                            | "placas"
                            | "discos",
                        })
                      }
                      className="h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-1.5 text-xs text-white"
                    >
                      <option value="kg">kg</option>
                      <option value="lb">lb</option>
                      <option value="placas">placas</option>
                      <option value="discos">discos</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Reps"
                      value={f.reps}
                      onChange={(e) =>
                        updateForm(ex.ejercicio, { reps: e.target.value })
                      }
                      className="h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-sm text-white text-center"
                    />
                    <input
                      type="number"
                      step="0.5"
                      placeholder="RIR"
                      value={f.rir}
                      onChange={(e) =>
                        updateForm(ex.ejercicio, { rir: e.target.value })
                      }
                      className="h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-sm text-white text-center"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={savingExercise === ex.ejercicio}
                    onClick={() => handleAddSet(ex.ejercicio)}
                    className="w-full h-12 rounded-xl bg-white text-black font-medium flex items-center justify-center gap-2 active:scale-[0.99] transition disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" />
                    {savingExercise === ex.ejercicio
                      ? "Guardando..."
                      : `Registrar serie ${doneToday.length + 1}`}
                  </button>
                </article>
              );
            })}
          </div>

          {/* Botón grande de Finalizar también al final de la lista */}
          <button
            type="button"
            disabled={finishing}
            onClick={handleFinishWorkout}
            className="w-full h-14 rounded-xl bg-white text-black font-semibold text-base flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Square className="w-4 h-4 fill-black" />
            {finishing
              ? "Guardando entrenamiento..."
              : `Finalizar entrenamiento (${formatDuration(elapsedSec)})`}
          </button>
        </>
      )}
    </div>
  );
}