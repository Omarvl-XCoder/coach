"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  Dumbbell,
  Flame,
  HeartPulse,
  Moon,
  Plus,
  Scale,
  Timer,
  Utensils,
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
  const [showForm, setShowForm] = useState(false);

  const selectedDay =
    days.find((d) => d.fecha === selectedFecha) ?? days[days.length - 1];

  const [formFecha, setFormFecha] = useState(selectedFecha);
  const [kcalEntreno, setKcalEntreno] = useState(
    selectedDay?.kcal_entreno != null ? String(selectedDay.kcal_entreno) : ""
  );
  const [minEntreno, setMinEntreno] = useState(
    selectedDay?.minutos_entreno != null ? String(selectedDay.minutos_entreno) : ""
  );
  const [fcProm, setFcProm] = useState(
    selectedDay?.fc_promedio != null ? String(selectedDay.fc_promedio) : ""
  );
  const [suenoHoras, setSuenoHoras] = useState(
    selectedDay?.sueno_horas != null ? String(selectedDay.sueno_horas) : ""
  );
  const [pasos, setPasos] = useState(
    selectedDay?.pasos != null ? String(selectedDay.pasos) : ""
  );

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleSelectDay(fecha: string) {
    setSelectedFecha(fecha);
    const d = days.find((x) => x.fecha === fecha);
    setFormFecha(fecha);
    setKcalEntreno(d?.kcal_entreno != null ? String(d.kcal_entreno) : "");
    setMinEntreno(d?.minutos_entreno != null ? String(d.minutos_entreno) : "");
    setFcProm(d?.fc_promedio != null ? String(d.fc_promedio) : "");
    setSuenoHoras(d?.sueno_horas != null ? String(d.sueno_horas) : "");
    setPasos(d?.pasos != null ? String(d.pasos) : "");
  }

  async function handleSaveDay(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    const payload: Record<string, unknown> = {
      fecha: formFecha,
      fuente: "Manual",
    };
    if (kcalEntreno !== "") payload.kcal_entreno = Number(kcalEntreno);
    if (minEntreno !== "") payload.minutos_entreno = Number(minEntreno);
    if (fcProm !== "") payload.fc_entreno_promedio = Number(fcProm);
    if (suenoHoras !== "") payload.sueno_horas = Number(suenoHoras);
    if (pasos !== "") payload.pasos = Number(pasos);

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
      setSavedMsg(`Guardado para el ${formatDateEs(formFecha)}`);
      setShowForm(false);
      router.refresh();
    } catch {
      setError("Error de red al guardar el día.");
    } finally {
      setSaving(false);
    }
  }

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
          variant={showForm ? "secondary" : "primary"}
          disabled={missingDailyTable}
          onClick={() => {
            setSavedMsg(null);
            setShowForm((v) => !v);
          }}
          className="px-4 text-xs shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          {showForm ? "Cerrar" : "Registrar día"}
        </PillButton>
      </div>

      {/* Tira Lunes - Domingo */}
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const active = d.fecha === selectedFecha;
          const isToday = d.fecha === todayIso;
          const isFuture = d.fecha > todayIso;
          const hasActivity =
            (d.kcal_entreno ?? 0) > 0 || d.series_gym > 0 || (d.minutos_entreno ?? 0) > 0;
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

      {/* Detalle del día seleccionado */}
      {selectedDay && (
        <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white">
              {selectedDay.dia_corto} {formatDateEs(selectedDay.fecha, true)}
              {selectedDay.fecha === todayIso ? " · Hoy" : ""}
            </p>
            <span className="text-[11px] text-[var(--ink-tertiary)]">
              {selectedDay.fuente_dia ?? "Sin captura aún"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Flame className="w-3 h-3 text-[var(--accent-warning)]" />
                Kcal entreno
              </div>
              <p className="metric-num text-sm font-bold text-white">
                {selectedDay.kcal_entreno != null
                  ? `${Math.round(selectedDay.kcal_entreno)} kcal`
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Timer className="w-3 h-3 text-[var(--accent-success)]" />
                Tiempo / Pulso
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
            </div>

            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Dumbbell className="w-3 h-3 text-[var(--accent-info)]" />
                Gym Coach
              </div>
              <p className="metric-num text-sm font-bold text-white">
                {selectedDay.series_gym > 0
                  ? `${selectedDay.series_gym} series (${selectedDay.ejercicios_gym} ej.)`
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Utensils className="w-3 h-3 text-[var(--accent-info)]" />
                Comida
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
            </div>

            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Scale className="w-3 h-3 text-white" />
                Peso
              </div>
              <p className="metric-num text-sm font-bold text-white">
                {selectedDay.peso_kg != null
                  ? `${selectedDay.peso_kg.toFixed(1)} kg`
                  : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-black/40 px-3 py-2 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                <Moon className="w-3 h-3 text-[var(--accent-info)]" />
                Sueño / HRV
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
            </div>
          </div>

          {(selectedDay.pasos != null ||
            selectedDay.fc_reposo != null ||
            selectedDay.vo2_max != null) && (
            <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[var(--ink-secondary)] metric-num">
              {selectedDay.pasos != null && (
                <span>Pasos: {selectedDay.pasos.toLocaleString("es-MX")}</span>
              )}
              {selectedDay.fc_reposo != null && (
                <span className="inline-flex items-center gap-1">
                  <HeartPulse className="w-3 h-3 text-[var(--accent-danger)]" />
                  FC reposo: {selectedDay.fc_reposo} lpm
                </span>
              )}
              {selectedDay.vo2_max != null && (
                <span>VO2 máx: {selectedDay.vo2_max}</span>
              )}
            </div>
          )}
        </div>
      )}

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-[var(--accent-success)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-success)]">
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Formulario rápido de registro diario */}
      {showForm && (
        <form
          onSubmit={handleSaveDay}
          className="rounded-2xl bg-[var(--surface-2)] p-4 space-y-3"
        >
          <p className="text-xs text-[var(--ink-secondary)]">
            Guarda aquí las calorías que marcaron tus{" "}
            <strong className="text-white">AirPods Pro 3</strong> (o tu sueño del día) para
            que el tracker diario y Gemini los tomen en cuenta.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              Fecha
              <input
                type="date"
                required
                value={formFecha}
                onChange={(e) => setFormFecha(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              Kcal entreno
              <input
                type="number"
                step="1"
                min="0"
                max="5000"
                placeholder="Ej. 380"
                value={kcalEntreno}
                onChange={(e) => setKcalEntreno(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white metric-num"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              Minutos entreno
              <input
                type="number"
                min="0"
                max="600"
                placeholder="Ej. 50"
                value={minEntreno}
                onChange={(e) => setMinEntreno(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white metric-num"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              FC promedio (lpm)
              <input
                type="number"
                step="1"
                min="30"
                max="230"
                placeholder="Ej. 132"
                value={fcProm}
                onChange={(e) => setFcProm(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white metric-num"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              Sueño (horas)
              <input
                type="number"
                step="0.1"
                min="0"
                max="24"
                placeholder="Ej. 7.5"
                value={suenoHoras}
                onChange={(e) => setSuenoHoras(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white metric-num"
              />
            </label>

            <label className="space-y-1 text-[11px] text-[var(--ink-secondary)]">
              Pasos (opcional)
              <input
                type="number"
                min="0"
                max="150000"
                placeholder="Ej. 8500"
                value={pasos}
                onChange={(e) => setPasos(e.target.value)}
                className="w-full h-11 rounded-xl bg-black/60 px-3 text-xs text-white metric-num"
              />
            </label>
          </div>

          {error && (
            <p className="text-xs text-[var(--accent-danger)]">{error}</p>
          )}

          <PillButton type="submit" disabled={saving} className="w-full">
            {saving ? "Guardando…" : "Guardar métricas del día"}
          </PillButton>
        </form>
      )}
    </SectionCard>
  );
}
