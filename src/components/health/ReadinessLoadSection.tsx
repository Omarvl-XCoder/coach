"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import {
  Activity,
  Dumbbell,
  Moon,
  Sparkles,
  Utensils,
} from "lucide-react";
import type {
  FormState,
  ReadinessReport,
  ReadinessVerdict,
} from "@/lib/domain/readiness";
import type { DailyBriefingAi } from "@/lib/schemas/coach-review";
import { MetricTile, PillButton, SectionCard } from "@/components/ui/Surface";

interface CachedBriefing {
  fecha: string;
  dia: string;
  rutina_hoy: string;
  briefing: DailyBriefingAi;
}

interface Props {
  readiness: ReadinessReport;
  hasGeminiKey: boolean;
  todayIso: string;
}

const VERDICT_STYLE: Record<
  ReadinessVerdict,
  { badge: string; score: string; bar: string }
> = {
  apretar: {
    badge: "bg-[var(--accent-success)]/20 text-[var(--accent-success)]",
    score: "text-[var(--accent-success)]",
    bar: "bg-[var(--accent-success)]",
  },
  normal: {
    badge: "bg-[var(--accent-info)]/20 text-[var(--accent-info)]",
    score: "text-white",
    bar: "bg-[var(--accent-info)]",
  },
  moderar: {
    badge: "bg-[var(--accent-warning)]/20 text-[var(--accent-warning)]",
    score: "text-[var(--accent-warning)]",
    bar: "bg-[var(--accent-warning)]",
  },
  descansar: {
    badge: "bg-[var(--accent-danger)]/20 text-[var(--accent-danger)]",
    score: "text-[var(--accent-danger)]",
    bar: "bg-[var(--accent-danger)]",
  },
};

const FORM_LABEL: Record<FormState, { label: string; accent: "default" | "success" | "warning" | "danger" | "info" }> = {
  fresco: { label: "Fresco", accent: "success" },
  optimo: { label: "Óptimo", accent: "info" },
  cargado: { label: "Cargado", accent: "warning" },
  sobrecarga: { label: "Sobrecarga", accent: "danger" },
  sin_datos: { label: "Sin datos", accent: "default" },
};

const BRIEFING_EVENT = "coach-briefing-updated";

function subscribeBriefing(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(BRIEFING_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(BRIEFING_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function factorBarColor(score: number | null): string {
  if (score === null) return "bg-[var(--surface-3)]";
  if (score >= 80) return "bg-[var(--accent-success)]";
  if (score >= 60) return "bg-[var(--accent-info)]";
  if (score >= 45) return "bg-[var(--accent-warning)]";
  return "bg-[var(--accent-danger)]";
}

export function ReadinessLoadSection({
  readiness,
  hasGeminiKey,
  todayIso,
}: Props) {
  const storageKey = `coach_daily_briefing_${todayIso}`;
  const rawCached = useSyncExternalStore(
    subscribeBriefing,
    () =>
      typeof window !== "undefined" ? window.localStorage.getItem(storageKey) : null,
    () => null
  );

  const cached = useMemo<CachedBriefing | null>(() => {
    if (!rawCached) return null;
    try {
      return JSON.parse(rawCached) as CachedBriefing;
    } catch {
      return null;
    }
  }, [rawCached]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerateBriefing() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/coach/daily-briefing", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo generar el briefing de hoy.");
        return;
      }
      const next: CachedBriefing = {
        fecha: data.fecha,
        dia: data.dia,
        rutina_hoy: data.rutina_hoy,
        briefing: data.briefing,
      };
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
        window.dispatchEvent(new Event(BRIEFING_EVENT));
      }
    } catch {
      setError("Error de red al consultar Gemini.");
    } finally {
      setLoading(false);
    }
  }

  const vStyle = VERDICT_STYLE[readiness.veredicto];
  const formMeta = FORM_LABEL[readiness.forma_estado];
  const hasLoadChart = readiness.serie_carga_28d.some((p) => p.carga > 0 || p.ctl > 0);

  const tooltipStyle = {
    backgroundColor: "#1c1c1e",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: "12px",
    fontSize: "12px",
    color: "#ffffff",
  };

  return (
    <section id="readiness">
      <SectionCard className="space-y-4">
        {/* Cabecera + Score + Botón Briefing */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              <Activity className="w-3.5 h-3.5 text-[var(--accent-success)]" />
              Readiness & Carga Fisiológica
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span
                className={`metric-num text-4xl font-bold leading-none ${vStyle.score}`}
              >
                {readiness.readiness_score !== null
                  ? readiness.readiness_score
                  : "—"}
              </span>
              {readiness.readiness_score !== null && (
                <span className="text-sm text-[var(--ink-tertiary)] metric-num">
                  / 100
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${vStyle.badge}`}
              >
                {readiness.veredicto_label}
              </span>
            </div>
          </div>

          <PillButton
            type="button"
            disabled={loading || !hasGeminiKey}
            onClick={handleGenerateBriefing}
            className="px-4 text-xs shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading
              ? "Analizando hoy…"
              : cached
                ? "Actualizar briefing"
                : "Briefing de hoy"}
          </PillButton>
        </div>

        {error && (
          <p className="rounded-2xl bg-[var(--accent-danger)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
            {error}
          </p>
        )}

        {/* Briefing de hoy con Gemini */}
        {cached && (
          <div className="rounded-2xl bg-[var(--surface-2)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--accent-warning)]">
                Briefing · {cached.dia} ({cached.rutina_hoy})
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  VERDICT_STYLE[cached.briefing.veredicto].badge
                }`}
              >
                {cached.briefing.veredicto.toUpperCase()}
              </span>
            </div>

            <p className="text-sm font-bold text-white leading-snug">
              {cached.briefing.titular}
            </p>

            <div className="flex flex-wrap gap-1.5">
              {cached.briefing.senales_clave.map((sig, i) => (
                <span
                  key={i}
                  className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] text-[var(--ink-secondary)]"
                >
                  {sig}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-xs">
              <div className="rounded-xl bg-black/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Dumbbell className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                  Entreno hoy
                </div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">
                  {cached.briefing.recomendacion_entreno}
                </p>
              </div>
              <div className="rounded-xl bg-black/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Utensils className="w-3.5 h-3.5 text-[var(--accent-warning)]" />
                  Nutrición hoy
                </div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">
                  {cached.briefing.recomendacion_nutricion}
                </p>
              </div>
              <div className="rounded-xl bg-black/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-white">
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-success)]" />
                  Recuperación
                </div>
                <p className="text-[var(--ink-secondary)] leading-relaxed">
                  {cached.briefing.recomendacion_recuperacion}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Factores de Readiness */}
        <div className="space-y-2.5">
          {readiness.factores.map((f) => (
            <div key={f.clave} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-medium text-white shrink-0">{f.label}</span>
                  <span className="truncate text-[11px] text-[var(--ink-secondary)] metric-num">
                    {f.detalle}
                  </span>
                </div>
                <span className="metric-num font-semibold text-white shrink-0">
                  {f.score !== null ? `${f.score}` : "—"}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div
                  className={`h-full rounded-full ${factorBarColor(f.score)}`}
                  style={{ width: `${f.score ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* 4 Tiles de Carga Fisiológica */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <MetricTile
            label="Fitness (CTL)"
            value={readiness.ctl}
            sublabel="Base 42 días"
            accent="info"
          />
          <MetricTile
            label="Fatiga (ATL)"
            value={readiness.atl}
            sublabel={`Carga 7d: ${readiness.carga_7d}`}
            accent="warning"
          />
          <MetricTile
            label="Forma (TSB)"
            value={`${readiness.tsb > 0 ? "+" : ""}${readiness.tsb}`}
            sublabel={`${formMeta.label}${
              readiness.acwr !== null ? ` · ACWR ${readiness.acwr}` : ""
            }`}
            accent={formMeta.accent}
          />
          <MetricTile
            label="Deuda sueño 7d"
            value={
              readiness.deuda_sueno_7d_h !== null
                ? `${readiness.deuda_sueno_7d_h} h`
                : "—"
            }
            sublabel={
              readiness.sueno_prom_7d_h !== null
                ? `Prom: ${readiness.sueno_prom_7d_h}h / meta 7.5h`
                : "Meta 7.5h/noche"
            }
            accent={
              readiness.deuda_sueno_7d_h !== null && readiness.deuda_sueno_7d_h > 4
                ? "danger"
                : "success"
            }
          />
        </div>

        {/* Gráfica Fitness / Fatiga / Forma (28 días) */}
        {hasLoadChart && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                Fitness (CTL) vs Fatiga (ATL) vs Forma (TSB)
              </span>
              <span className="text-[11px] text-[var(--ink-tertiary)]">
                Últimos 28 días
              </span>
            </div>

            <div className="w-full h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={readiness.serie_carga_28d}>
                  <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="etiqueta" stroke="#a1a1a6" fontSize={10} minTickGap={16} />
                  <YAxis stroke="#a1a1a6" fontSize={10} width={32} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <ReferenceLine y={0} stroke="rgba(255,255,255,0.2)" strokeDasharray="3 3" />
                  <Line
                    type="monotone"
                    dataKey="ctl"
                    name="Fitness (CTL)"
                    stroke="#0a84ff"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="atl"
                    name="Fatiga (ATL)"
                    stroke="#ffd60a"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="tsb"
                    name="Forma (TSB)"
                    stroke="#30d158"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </SectionCard>
    </section>
  );
}
