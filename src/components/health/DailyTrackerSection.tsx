"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Calendar,
  Check,
  Dumbbell,
  Flame,
  HeartPulse,
  Moon,
  Pencil,
  Scale,
  Timer,
  Utensils,
  X,
} from "lucide-react";
import type { DailyTrackerDay } from "@/lib/domain/weekly-coach";
import { formatDateEs } from "@/lib/health/types";
import { PillButton, SectionCard } from "@/components/ui/Surface";

interface Props {
  days: DailyTrackerDay[];
  todayIso: string;
  targetCalories: number | null;
  targetProtein: number | null;
  missingDailyTable?: boolean;
}

type EditableCard =
  | "kcal_entreno"
  | "tiempo_pulso"
  | "comida"
  | "peso"
  | "sueno_hrv"
  | "extra";

const ALL_CARDS: EditableCard[] = [
  "kcal_entreno",
  "tiempo_pulso",
  "comida",
  "peso",
  "sueno_hrv",
  "extra",
];

function strVal(n: number | null | undefined): string {
  return n !== null && n !== undefined ? String(n) : "";
}

export function DailyTrackerSection({
  days,
  todayIso,
  targetCalories,
  targetProtein,
  missingDailyTable = false,
}: Props) {
  const router = useRouter();
  const defaultDay =
    days.find((d) => d.fecha === todayIso)?.fecha ??
    days[days.length - 1]?.fecha ??
    todayIso;

  const [selectedFecha, setSelectedFecha] = useState(defaultDay);
  const selectedDay =
    days.find((d) => d.fecha === selectedFecha) ?? days[days.length - 1];

  const [editingFields, setEditingFields] = useState<Set<EditableCard>>(
    () => new Set()
  );

  const [kcalEntreno, setKcalEntreno] = useState(() =>
    strVal(selectedDay?.kcal_entreno)
  );
  const [minEntreno, setMinEntreno] = useState(() =>
    strVal(selectedDay?.minutos_entreno)
  );
  const [fcProm, setFcProm] = useState(() => strVal(selectedDay?.fc_promedio));
  const [kcalComidas, setKcalComidas] = useState(() =>
    strVal(selectedDay?.kcal_comidas)
  );
  const [proteinaG, setProteinaG] = useState(() =>
    strVal(selectedDay?.proteina_g)
  );
  const [pesoKg, setPesoKg] = useState(() => strVal(selectedDay?.peso_kg));
  const [suenoHoras, setSuenoHoras] = useState(() =>
    strVal(selectedDay?.sueno_horas)
  );
  const [hrvMs, setHrvMs] = useState(() => strVal(selectedDay?.hrv_ms));
  const [pasos, setPasos] = useState(() => strVal(selectedDay?.pasos));
  const [fcReposo, setFcReposo] = useState(() => strVal(selectedDay?.fc_reposo));

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadInputsFromDay(d: DailyTrackerDay | undefined) {
    setKcalEntreno(strVal(d?.kcal_entreno));
    setMinEntreno(strVal(d?.minutos_entreno));
    setFcProm(strVal(d?.fc_promedio));
    setKcalComidas(strVal(d?.kcal_comidas));
    setProteinaG(strVal(d?.proteina_g));
    setPesoKg(strVal(d?.peso_kg));
    setSuenoHoras(strVal(d?.sueno_horas));
    setHrvMs(strVal(d?.hrv_ms));
    setPasos(strVal(d?.pasos));
    setFcReposo(strVal(d?.fc_reposo));
  }

  function handleSelectDay(fecha: string) {
    setSelectedFecha(fecha);
    const d = days.find((x) => x.fecha === fecha);
    loadInputsFromDay(d);
    setEditingFields(new Set());
    setSavedMsg(null);
    setError(null);
  }

  function openCard(card: EditableCard) {
    if (missingDailyTable) return;
    setSavedMsg(null);
    setError(null);
    if (!editingFields.has(card)) {
      // Precarga desde el día actual solo para la tarjeta que se acaba de abrir
      if (card === "kcal_entreno") setKcalEntreno(strVal(selectedDay?.kcal_entreno));
      if (card === "tiempo_pulso") {
        setMinEntreno(strVal(selectedDay?.minutos_entreno));
        setFcProm(strVal(selectedDay?.fc_promedio));
      }
      if (card === "comida") {
        setKcalComidas(strVal(selectedDay?.kcal_comidas));
        setProteinaG(strVal(selectedDay?.proteina_g));
      }
      if (card === "peso") setPesoKg(strVal(selectedDay?.peso_kg));
      if (card === "sueno_hrv") {
        setSuenoHoras(strVal(selectedDay?.sueno_horas));
        setHrvMs(strVal(selectedDay?.hrv_ms));
      }
      if (card === "extra") {
        setPasos(strVal(selectedDay?.pasos));
        setFcReposo(strVal(selectedDay?.fc_reposo));
      }
    }
    setEditingFields((prev) => {
      const next = new Set(prev);
      next.add(card);
      return next;
    });
  }

  function toggleEditAll() {
    if (missingDailyTable) return;
    setSavedMsg(null);
    setError(null);
    if (editingFields.size > 0) {
      setEditingFields(new Set());
      loadInputsFromDay(selectedDay);
    } else {
      loadInputsFromDay(selectedDay);
      setEditingFields(new Set(ALL_CARDS));
    }
  }

  function cancelEditing() {
    setEditingFields(new Set());
    loadInputsFromDay(selectedDay);
    setError(null);
  }

  async function handleSaveDay(e: React.FormEvent) {
    e.preventDefault();
    if (editingFields.size === 0) return;

    const payload: Record<string, unknown> = { fecha: selectedFecha };
    let fieldCount = 0;

    if (editingFields.has("kcal_entreno") && kcalEntreno.trim() !== "") {
      payload.kcal_entreno = Number(kcalEntreno);
      fieldCount++;
    }
    if (editingFields.has("tiempo_pulso")) {
      if (minEntreno.trim() !== "") {
        payload.minutos_entreno = Number(minEntreno);
        fieldCount++;
      }
      if (fcProm.trim() !== "") {
        payload.fc_entreno_promedio = Number(fcProm);
        fieldCount++;
      }
    }
    if (editingFields.has("comida")) {
      if (kcalComidas.trim() !== "") {
        payload.kcal_comidas = Number(kcalComidas);
        fieldCount++;
      }
      if (proteinaG.trim() !== "") {
        payload.proteina_g = Number(proteinaG);
        fieldCount++;
      }
    }
    if (editingFields.has("peso") && pesoKg.trim() !== "") {
      payload.peso_kg = Number(pesoKg);
      fieldCount++;
    }
    if (editingFields.has("sueno_hrv")) {
      if (suenoHoras.trim() !== "") {
        payload.sueno_horas = Number(suenoHoras);
        fieldCount++;
      }
      if (hrvMs.trim() !== "") {
        payload.hrv_ms = Number(hrvMs);
        fieldCount++;
      }
    }
    if (editingFields.has("extra")) {
      if (pasos.trim() !== "") {
        payload.pasos = Number(pasos);
        fieldCount++;
      }
      if (fcReposo.trim() !== "") {
        payload.fc_reposo = Number(fcReposo);
        fieldCount++;
      }
    }

    if (fieldCount === 0) {
      setError("Escribe al menos un valor antes de registrar.");
      return;
    }

    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const res = await fetch("/api/health/daily", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el registro del día.");
        return;
      }
      setEditingFields(new Set());
      setSavedMsg(`Cambios registrados para el ${formatDateEs(selectedFecha)}`);
      router.refresh();
    } catch {
      setError("Error de red al guardar el día.");
    } finally {
      setSaving(false);
    }
  }

  const isEditingAny = editingFields.size > 0;

  return (
    <SectionCard className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            <Calendar className="w-3.5 h-3.5 text-[var(--accent-info)]" />
            Tracker diario · Semana actual
          </div>
          <h2 className="display-title text-xl text-white">
            Día a día (Entreno, Comida y Sueño)
          </h2>
        </div>

        <PillButton
          type="button"
          variant="secondary"
          disabled={missingDailyTable}
          onClick={toggleEditAll}
          className="px-4 text-xs shrink-0"
        >
          {isEditingAny ? (
            <>
              <X className="w-3.5 h-3.5" />
              Cancelar
            </>
          ) : (
            <>
              <Pencil className="w-3.5 h-3.5" />
              Editar día
            </>
          )}
        </PillButton>
      </div>

      {/* Tira Lunes - Domingo */}
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const active = d.fecha === selectedFecha;
          const isToday = d.fecha === todayIso;
          const isFuture = d.fecha > todayIso;
          const hasActivity =
            (d.kcal_entreno ?? 0) > 0 ||
            d.series_gym > 0 ||
            (d.minutos_entreno ?? 0) > 0;
          const hasFood = (d.kcal_comidas ?? 0) > 0;

          return (
            <button
              key={d.fecha}
              type="button"
              onClick={() => handleSelectDay(d.fecha)}
              className={`tactile flex flex-col items-center justify-between rounded-2xl py-2.5 px-1 min-h-[76px] ${
                active
                  ? "bg-white text-black"
                  : isFuture
                    ? "bg-[var(--surface-2)]/50 text-[var(--ink-tertiary)]"
                    : "bg-[var(--surface-2)] text-white hover:bg-[var(--surface-3)]"
              }`}
            >
              <span
                className={`text-[10px] font-semibold uppercase ${
                  active ? "text-black/70" : "text-[var(--ink-secondary)]"
                }`}
              >
                {d.dia_corto}
              </span>
              <span className="metric-num text-xs font-bold leading-none">
                {d.fecha.slice(8)}
              </span>

              <span className="metric-num text-[10px] font-medium leading-none">
                {d.kcal_entreno != null ? `${Math.round(d.kcal_entreno)}` : "—"}
              </span>

              <div className="flex items-center gap-1">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasActivity
                      ? active
                        ? "bg-black"
                        : "bg-[var(--accent-success)]"
                      : "bg-transparent"
                  }`}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasFood
                      ? active
                        ? "bg-black/60"
                        : "bg-[var(--accent-info)]"
                      : "bg-transparent"
                  }`}
                />
                {isToday && !active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-warning)]" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Tablero interactivo del día seleccionado (pulsa cualquier tarjeta para editar) */}
      {selectedDay && (
        <form
          onSubmit={handleSaveDay}
          className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white">
              {selectedDay.dia_corto} {formatDateEs(selectedDay.fecha, true)}
              {selectedDay.fecha === todayIso ? " · Hoy" : ""}
            </p>
            <span className="text-[11px] text-[var(--ink-tertiary)]">
              {isEditingAny
                ? "Edita y toca Registrar"
                : `${selectedDay.fuente_dia ?? "Sin captura"} · Toca un cuadro para editar`}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            {/* 1. Kcal entreno */}
            {editingFields.has("kcal_entreno") ? (
              <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--accent-warning)]">
                  <Flame className="w-3 h-3" />
                  Kcal entreno
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="1"
                    min="0"
                    max="5000"
                    placeholder="0"
                    value={kcalEntreno}
                    onChange={(e) => setKcalEntreno(e.target.value)}
                    className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-sm font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                  />
                  <span className="text-[11px] text-[var(--ink-secondary)] shrink-0">
                    kcal
                  </span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={missingDailyTable}
                onClick={() => openCard("kcal_entreno")}
                className="tactile text-left rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[var(--accent-warning)]" />
                    Kcal entreno
                  </span>
                  <Pencil className="w-2.5 h-2.5 text-[var(--ink-tertiary)] group-hover:text-white" />
                </div>
                <p className="metric-num text-sm font-bold text-white">
                  {selectedDay.kcal_entreno != null
                    ? `${Math.round(selectedDay.kcal_entreno)} kcal`
                    : "—"}
                </p>
              </button>
            )}

            {/* 2. Tiempo / Pulso */}
            {editingFields.has("tiempo_pulso") ? (
              <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--accent-success)]">
                  <Timer className="w-3 h-3" />
                  Tiempo / Pulso
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="600"
                      placeholder="min"
                      value={minEntreno}
                      onChange={(e) => setMinEntreno(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                    <span className="text-[10px] text-[var(--ink-tertiary)]">m</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="25"
                      max="240"
                      placeholder="lpm"
                      value={fcProm}
                      onChange={(e) => setFcProm(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                    <span className="text-[10px] text-[var(--ink-tertiary)]">lpm</span>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={missingDailyTable}
                onClick={() => openCard("tiempo_pulso")}
                className="tactile text-left rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="w-3 h-3 text-[var(--accent-success)]" />
                    Tiempo / Pulso
                  </span>
                  <Pencil className="w-2.5 h-2.5 text-[var(--ink-tertiary)] group-hover:text-white" />
                </div>
                <p className="metric-num text-sm font-bold text-white">
                  {selectedDay.minutos_entreno != null
                    ? `${selectedDay.minutos_entreno} min`
                    : "—"}
                  {selectedDay.fc_promedio != null ? (
                    <span className="text-xs font-normal text-[var(--accent-danger)]">
                      {" "}
                      · {Math.round(selectedDay.fc_promedio)} lpm
                    </span>
                  ) : null}
                </p>
              </button>
            )}

            {/* 3. Gym Coach (enlace a /hoy para series detalladas) */}
            <Link
              href="/hoy"
              className="tactile rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
            >
              <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-1">
                  <Dumbbell className="w-3 h-3 text-[var(--accent-info)]" />
                  Gym Coach
                </span>
                <ArrowUpRight className="w-3 h-3 text-[var(--ink-tertiary)] group-hover:text-white" />
              </div>
              <p className="metric-num text-sm font-bold text-white">
                {selectedDay.series_gym > 0
                  ? `${selectedDay.series_gym} series (${selectedDay.ejercicios_gym} ej.)`
                  : "Ir a Hoy →"}
              </p>
            </Link>

            {/* 4. Comida (kcal + proteína) */}
            {editingFields.has("comida") ? (
              <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--accent-info)]">
                  <Utensils className="w-3 h-3" />
                  Comida (kcal / prot)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="0"
                      max="10000"
                      placeholder="kcal"
                      value={kcalComidas}
                      onChange={(e) => setKcalComidas(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="1"
                      min="0"
                      max="500"
                      placeholder="g prot"
                      value={proteinaG}
                      onChange={(e) => setProteinaG(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                    <span className="text-[10px] text-[var(--ink-tertiary)]">g</span>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={missingDailyTable}
                onClick={() => openCard("comida")}
                className="tactile text-left rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Utensils className="w-3 h-3 text-[var(--accent-info)]" />
                    Comida
                  </span>
                  <Pencil className="w-2.5 h-2.5 text-[var(--ink-tertiary)] group-hover:text-white" />
                </div>
                <p className="metric-num text-sm font-bold text-white">
                  {selectedDay.kcal_comidas != null
                    ? `${selectedDay.kcal_comidas} kcal`
                    : "—"}
                  {targetCalories ? (
                    <span className="text-[11px] font-normal text-[var(--ink-tertiary)]">
                      {" "}
                      / {targetCalories}
                    </span>
                  ) : null}
                </p>
                {selectedDay.proteina_g != null && (
                  <p className="metric-num text-[10px] text-[var(--ink-secondary)]">
                    Prot: {selectedDay.proteina_g}g
                    {targetProtein ? ` / ${targetProtein}g` : ""}
                  </p>
                )}
              </button>
            )}

            {/* 5. Peso */}
            {editingFields.has("peso") ? (
              <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-white">
                  <Scale className="w-3 h-3" />
                  Peso
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="30"
                    max="250"
                    placeholder="76.5"
                    value={pesoKg}
                    onChange={(e) => setPesoKg(e.target.value)}
                    className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-sm font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                  />
                  <span className="text-[11px] text-[var(--ink-secondary)]">kg</span>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={missingDailyTable}
                onClick={() => openCard("peso")}
                className="tactile text-left rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Scale className="w-3 h-3 text-white" />
                    Peso
                  </span>
                  <Pencil className="w-2.5 h-2.5 text-[var(--ink-tertiary)] group-hover:text-white" />
                </div>
                <p className="metric-num text-sm font-bold text-white">
                  {selectedDay.peso_kg != null
                    ? `${selectedDay.peso_kg.toFixed(1)} kg`
                    : "—"}
                </p>
              </button>
            )}

            {/* 6. Sueño / HRV */}
            {editingFields.has("sueno_hrv") ? (
              <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--accent-info)]">
                  <Moon className="w-3 h-3" />
                  Sueño / HRV
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0"
                      max="24"
                      placeholder="hrs"
                      value={suenoHoras}
                      onChange={(e) => setSuenoHoras(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                    <span className="text-[10px] text-[var(--ink-tertiary)]">h</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max="300"
                      placeholder="HRV"
                      value={hrvMs}
                      onChange={(e) => setHrvMs(e.target.value)}
                      className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                    />
                    <span className="text-[10px] text-[var(--ink-tertiary)]">ms</span>
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={missingDailyTable}
                onClick={() => openCard("sueno_hrv")}
                className="tactile text-left rounded-xl bg-black/40 hover:bg-black/60 px-3 py-2 space-y-0.5 group"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1">
                    <Moon className="w-3 h-3 text-[var(--accent-info)]" />
                    Sueño / HRV
                  </span>
                  <Pencil className="w-2.5 h-2.5 text-[var(--ink-tertiary)] group-hover:text-white" />
                </div>
                <p className="metric-num text-sm font-bold text-white">
                  {selectedDay.sueno_horas != null
                    ? `${selectedDay.sueno_horas} h`
                    : "—"}
                  {selectedDay.hrv_ms != null ? (
                    <span className="text-[11px] font-normal text-[var(--accent-success)]">
                      {" "}
                      · {Math.round(selectedDay.hrv_ms)} ms
                    </span>
                  ) : null}
                </p>
              </button>
            )}
          </div>

          {/* Fila compacta extra: Pasos y FC reposo (Amazfit / manual) */}
          {editingFields.has("extra") ? (
            <div className="rounded-xl bg-black/60 ring-1 ring-white/25 px-3 py-2.5 grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                Pasos
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  max="200000"
                  placeholder="Ej. 8500"
                  value={pasos}
                  onChange={(e) => setPasos(e.target.value)}
                  className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                />
              </label>
              <label className="space-y-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                FC reposo (lpm)
                <input
                  type="number"
                  inputMode="numeric"
                  min="25"
                  max="160"
                  placeholder="Ej. 54"
                  value={fcReposo}
                  onChange={(e) => setFcReposo(e.target.value)}
                  className="w-full h-8 rounded-lg bg-[var(--surface-2)] px-2 text-xs font-bold text-white metric-num focus:outline-none focus:ring-1 focus:ring-white/40"
                />
              </label>
            </div>
          ) : (
            <button
              type="button"
              disabled={missingDailyTable}
              onClick={() => openCard("extra")}
              className="tactile w-full flex items-center justify-between gap-2 rounded-xl bg-black/30 hover:bg-black/50 px-3 py-2 text-[11px] text-[var(--ink-secondary)] metric-num group"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  Pasos:{" "}
                  <strong className="text-white">
                    {selectedDay.pasos != null
                      ? selectedDay.pasos.toLocaleString("es-MX")
                      : "—"}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <HeartPulse className="w-3 h-3 text-[var(--accent-danger)]" />
                  FC reposo:{" "}
                  <strong className="text-white">
                    {selectedDay.fc_reposo != null
                      ? `${selectedDay.fc_reposo} lpm`
                      : "—"}
                  </strong>
                </span>
                {selectedDay.vo2_max != null && (
                  <span>
                    VO2 máx:{" "}
                    <strong className="text-white">{selectedDay.vo2_max}</strong>
                  </span>
                )}
              </div>
              <Pencil className="w-3 h-3 text-[var(--ink-tertiary)] group-hover:text-white shrink-0" />
            </button>
          )}

          {error && (
            <p className="text-xs text-[var(--accent-danger)]">{error}</p>
          )}

          {isEditingAny && (
            <div className="flex items-center gap-2 pt-1">
              <PillButton
                type="submit"
                disabled={saving}
                className="flex-1 text-xs"
              >
                <Check className="w-3.5 h-3.5" />
                {saving ? "Registrando…" : "Registrar"}
              </PillButton>
              <PillButton
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={cancelEditing}
                className="px-4 text-xs"
              >
                Cancelar
              </PillButton>
            </div>
          )}
        </form>
      )}

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-[var(--accent-success)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-success)]">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}
    </SectionCard>
  );
}
