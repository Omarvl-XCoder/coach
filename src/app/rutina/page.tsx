"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { BottomNav } from "@/components/nav/BottomNav";
import type { WorkoutExercise, WorkoutPlanJson } from "@/lib/schemas/workout";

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
  const [busyMode, setBusyMode] = useState<"baseline" | "gemini" | "edit" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Estado de edición en línea: { dayIdx, exIdx }
  const [editing, setEditing] = useState<{ dayIdx: number; exIdx: number } | null>(
    null
  );
  const [draft, setDraft] = useState<WorkoutExercise | null>(null);

  useEffect(() => {
    fetch("/api/workout/generate")
      .then((r) => r.json())
      .then((d) => setPlan(d.plan ?? null))
      .catch(() => setError("No se pudo cargar tu rutina."))
      .finally(() => setLoading(false));
  }, []);

  async function generatePlan(mode: "baseline" | "gemini") {
    setError(null);
    setNotice(null);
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
      setEditing(null);
      setDraft(null);
    } catch {
      setError("Error de red al generar la rutina.");
    } finally {
      setBusyMode(null);
    }
  }

  async function saveUpdatedPlan(updatedJson: WorkoutPlanJson, motivo: string) {
    setError(null);
    setNotice(null);
    setBusyMode("edit");
    try {
      const res = await fetch("/api/workout/generate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: updatedJson, motivo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el cambio.");
        return;
      }
      setPlan(data.plan);
      setEditing(null);
      setDraft(null);
      setNotice(`Cambio guardado en versión v${data.plan.version}.`);
    } catch {
      setError("Error de red al guardar el cambio.");
    } finally {
      setBusyMode(null);
    }
  }

  function startEdit(dayIdx: number, exIdx: number, ex: WorkoutExercise) {
    setEditing({ dayIdx, exIdx });
    setDraft({ ...ex });
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditing(null);
    setDraft(null);
  }
  async function handleSwapLunesMartes() {
    if (!plan) return;
    const lunesIdx = plan.json_plan.dias.findIndex((d) => d.dia === "Lunes");
    const martesIdx = plan.json_plan.dias.findIndex((d) => d.dia === "Martes");
    if (lunesIdx < 0 || martesIdx < 0) return;

    const lunes = plan.json_plan.dias[lunesIdx];
    const martes = plan.json_plan.dias[martesIdx];


    

    const updated: WorkoutPlanJson = {
      ...plan.json_plan,
      dias: plan.json_plan.dias.map((d, idx) => {
        if (idx === lunesIdx) {
          return {
            ...d,
            enfoque: martes.enfoque,
            calentamiento: martes.calentamiento,
            ejercicios: martes.ejercicios,
          };
        }
        if (idx === martesIdx) {
          return {
            ...d,
            enfoque: lunes.enfoque,
            calentamiento: lunes.calentamiento,
            ejercicios: lunes.ejercicios,
          };
        }
        return d;
      }),
    };

    await saveUpdatedPlan(updated, "Intercambio de días: Lunes ↔ Martes");
  }

  async function handleSaveExercise() {
    if (!plan || !editing || !draft) return;
    const updated: WorkoutPlanJson = {
      ...plan.json_plan,
      dias: plan.json_plan.dias.map((d, dIdx) => {
        if (dIdx !== editing.dayIdx) return d;
        const ejercicios = [...d.ejercicios];
        if (editing.exIdx >= ejercicios.length) {
          ejercicios.push(draft);
        } else {
          ejercicios[editing.exIdx] = draft;
        }
        return { ...d, ejercicios };
      }),
    };
    await saveUpdatedPlan(
      updated,
      `Ajuste manual en ${plan.json_plan.dias[editing.dayIdx].dia}: ${draft.ejercicio}`
    );
  }

  async function handleDeleteExercise(dayIdx: number, exIdx: number) {
    if (!plan) return;
    const day = plan.json_plan.dias[dayIdx];
    if (day.ejercicios.length <= 1) {
      setError("Cada día debe conservar al menos 1 ejercicio.");
      return;
    }
    const removedName = day.ejercicios[exIdx].ejercicio;
    const updated: WorkoutPlanJson = {
      ...plan.json_plan,
      dias: plan.json_plan.dias.map((d, dIdx) =>
        dIdx !== dayIdx
          ? d
          : { ...d, ejercicios: d.ejercicios.filter((_, i) => i !== exIdx) }
      ),
    };
    await saveUpdatedPlan(
      updated,
      `Ejercicio eliminado en ${day.dia}: ${removedName}`
    );
  }

  function startAddExercise(dayIdx: number) {
    if (!plan) return;
    const nextIdx = plan.json_plan.dias[dayIdx].ejercicios.length;
    setEditing({ dayIdx, exIdx: nextIdx });
    setDraft({
      grupo_muscular: "Pecho",
      ejercicio: "",
      series: 3,
      repeticiones: "8-12",
      descanso_seg: 90,
      rir_objetivo: "1-2",
      alternativa_equipo_ocupado: "Variante en máquina o mancuernas",
    });
    setError(null);
    setNotice(null);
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

        {plan && (
          <button
            type="button"
            disabled={busyMode !== null}
            onClick={handleSwapLunesMartes}
            className="w-full h-11 px-4 rounded-xl border border-neutral-700 bg-neutral-900/70 text-neutral-200 text-xs font-medium hover:bg-neutral-800 disabled:opacity-50"
          >
            {busyMode === "edit"
              ? "Guardando..."
              : "Intercambiar Lunes ↔ Martes en mi rutina actual"}
          </button>
        )}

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

            {plan.json_plan.dias.map((d, dayIdx) => {
              const isAddingHere =
                editing?.dayIdx === dayIdx &&
                editing.exIdx === d.ejercicios.length;

              return (
                <section
                  key={d.dia}
                  className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-white">{d.dia}</h3>
                      <p className="text-xs text-neutral-400">{d.enfoque}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startAddExercise(dayIdx)}
                      disabled={busyMode !== null}
                      className="inline-flex items-center gap-1 text-xs text-neutral-200 border border-neutral-700 rounded-lg px-2.5 py-1.5 hover:border-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Agregar
                    </button>
                  </div>

                  <ul className="divide-y divide-neutral-800/80 text-sm">
                    {d.ejercicios.map((ex, exIdx) => {
                      const isEditing =
                        editing?.dayIdx === dayIdx && editing.exIdx === exIdx;

                      if (isEditing && draft) {
                        return (
                          <li key={`edit-${exIdx}`} className="py-3 space-y-2.5">
                            <input
                              type="text"
                              placeholder="Nombre del ejercicio"
                              value={draft.ejercicio}
                              onChange={(e) =>
                                setDraft({ ...draft, ejercicio: e.target.value })
                              }
                              className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-700 px-3 text-sm text-white"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder="Grupo muscular"
                                value={draft.grupo_muscular}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    grupo_muscular: e.target.value,
                                  })
                                }
                                className="h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-xs text-white"
                              />
                              <input
                                type="text"
                                placeholder="Reps (ej. 8-12)"
                                value={draft.repeticiones}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    repeticiones: e.target.value,
                                  })
                                }
                                className="h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-xs text-white"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <label className="text-[11px] text-neutral-400">
                                Series
                                <input
                                  type="number"
                                  min={1}
                                  max={10}
                                  value={draft.series}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      series: Number(e.target.value),
                                    })
                                  }
                                  className="w-full h-10 mt-0.5 rounded-xl bg-neutral-950 border border-neutral-800 px-2 text-xs text-white text-center"
                                />
                              </label>
                              <label className="text-[11px] text-neutral-400">
                                Descanso (s)
                                <input
                                  type="number"
                                  min={30}
                                  max={300}
                                  value={draft.descanso_seg}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      descanso_seg: Number(e.target.value),
                                    })
                                  }
                                  className="w-full h-10 mt-0.5 rounded-xl bg-neutral-950 border border-neutral-800 px-2 text-xs text-white text-center"
                                />
                              </label>
                              <label className="text-[11px] text-neutral-400">
                                RIR
                                <input
                                  type="text"
                                  value={draft.rir_objetivo}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      rir_objetivo: e.target.value,
                                    })
                                  }
                                  className="w-full h-10 mt-0.5 rounded-xl bg-neutral-950 border border-neutral-800 px-2 text-xs text-white text-center"
                                />
                              </label>
                            </div>
                            <input
                              type="text"
                              placeholder="Alternativa si equipo está ocupado"
                              value={draft.alternativa_equipo_ocupado}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  alternativa_equipo_ocupado: e.target.value,
                                })
                              }
                              className="w-full h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-xs text-white"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                disabled={busyMode !== null}
                                onClick={handleSaveExercise}
                                className="flex-1 h-10 rounded-xl bg-white text-black text-xs font-medium inline-flex items-center justify-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                                {busyMode === "edit" ? "Guardando..." : "Guardar"}
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="h-10 px-3 rounded-xl border border-neutral-700 text-neutral-300 text-xs inline-flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={busyMode !== null}
                                onClick={() => handleDeleteExercise(dayIdx, exIdx)}
                                className="h-10 px-3 rounded-xl border border-red-900 text-red-400 text-xs inline-flex items-center"
                                title="Eliminar ejercicio"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      }

                      return (
                        <li
                          key={`${ex.ejercicio}-${exIdx}`}
                          className="py-2.5 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-white font-medium">
                                {ex.ejercicio}
                              </span>
                              <span className="text-xs text-neutral-300 whitespace-nowrap">
                                {ex.series}×{ex.repeticiones}
                              </span>
                            </div>
                            <p className="text-xs text-neutral-400">
                              {ex.grupo_muscular} · Descanso {ex.descanso_seg}s ·
                              RIR {ex.rir_objetivo} · Alt:{" "}
                              {ex.alternativa_equipo_ocupado}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEdit(dayIdx, exIdx, ex)}
                            className="p-2 rounded-lg border border-neutral-800 text-neutral-400 hover:text-white hover:border-neutral-600 shrink-0"
                            title="Editar ejercicio"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      );
                    })}

                    {isAddingHere && draft && (
                      <li className="py-3 space-y-2.5">
                        <p className="text-xs text-neutral-400">Nuevo ejercicio</p>
                        <input
                          type="text"
                          placeholder="Nombre del ejercicio"
                          value={draft.ejercicio}
                          onChange={(e) =>
                            setDraft({ ...draft, ejercicio: e.target.value })
                          }
                          className="w-full h-11 rounded-xl bg-neutral-950 border border-neutral-700 px-3 text-sm text-white"
                        />
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder="Grupo"
                            value={draft.grupo_muscular}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                grupo_muscular: e.target.value,
                              })
                            }
                            className="h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-xs text-white"
                          />
                          <input
                            type="number"
                            min={1}
                            max={10}
                            placeholder="Series"
                            value={draft.series}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                series: Number(e.target.value),
                              })
                            }
                            className="h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-xs text-white text-center"
                          />
                          <input
                            type="text"
                            placeholder="Reps"
                            value={draft.repeticiones}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                repeticiones: e.target.value,
                              })
                            }
                            className="h-10 rounded-xl bg-neutral-950 border border-neutral-800 px-2.5 text-xs text-white text-center"
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyMode !== null || !draft.ejercicio.trim()}
                            onClick={handleSaveExercise}
                            className="flex-1 h-10 rounded-xl bg-white text-black text-xs font-medium disabled:opacity-50"
                          >
                            {busyMode === "edit" ? "Guardando..." : "Agregar ejercicio"}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="h-10 px-3 rounded-xl border border-neutral-700 text-neutral-300 text-xs"
                          >
                            Cancelar
                          </button>
                        </div>
                      </li>
                    )}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}