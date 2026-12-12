"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Brain, Check, Dumbbell, Moon, Sparkles, Utensils } from "lucide-react";
import type { WeeklyReviewRow } from "@/lib/domain/weekly-coach";
import { formatDateEs } from "@/lib/health/types";
import { PillButton, SectionCard } from "@/components/ui/Surface";

interface Props {
  reviews: WeeklyReviewRow[];
  hasGeminiKey: boolean;
  missingTable?: boolean;
}

const VEREDICTO_STYLE: Record<
  WeeklyReviewRow["veredicto"],
  { label: string; badgeClass: string }
> = {
  progresando: {
    label: "Progresando",
    badgeClass: "bg-[var(--accent-success)]/20 text-[var(--accent-success)]",
  },
  estable: {
    label: "Estable",
    badgeClass: "bg-[var(--accent-info)]/20 text-[var(--accent-info)]",
  },
  fatiga: {
    label: "Fatiga acumulada",
    badgeClass: "bg-[var(--accent-warning)]/20 text-[var(--accent-warning)]",
  },
  estancado: {
    label: "Estancado",
    badgeClass: "bg-[var(--accent-danger)]/20 text-[var(--accent-danger)]",
  },
};

export function WeeklyCoachReviewSection({
  reviews: initialReviews,
  hasGeminiKey,
  missingTable = false,
}: Props) {
  const router = useRouter();
  const [reviews, setReviews] = useState<WeeklyReviewRow[]>(initialReviews);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState<"calorias" | "rutina" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const active = reviews[selectedIdx] ?? null;

  async function handleGenerateReview() {
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/coach/weekly-review", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo generar la evaluación semanal.");
        return;
      }
      const created = data.review as WeeklyReviewRow;
      setReviews((prev) => {
        const filtered = prev.filter((r) => r.semana !== created.semana);
        return [created, ...filtered].sort((a, b) =>
          b.semana.localeCompare(a.semana)
        );
      });
      setSelectedIdx(0);
      setNotice("Evaluación semanal actualizada con tus datos más recientes.");
      router.refresh();
    } catch {
      setError("Error de red al consultar Gemini.");
    } finally {
      setLoading(false);
    }
  }

  async function handleApply(aplicar: "calorias" | "rutina") {
    if (!active) return;
    setApplying(aplicar);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/coach/weekly-review/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ review_id: active.id, aplicar }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo aplicar el ajuste.");
        return;
      }
      const updated = data.review as WeeklyReviewRow;
      setReviews((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setNotice(
        aplicar === "calorias"
          ? "Meta nutricional actualizada en Hoy y Menú."
          : "Nueva versión de tu rutina guardada con el ajuste."
      );
      router.refresh();
    } catch {
      setError("Error de red al aplicar el cambio.");
    } finally {
      setApplying(null);
    }
  }

  const cal = active?.recomendacion_calorias;
  const train = active?.recomendacion_entrenamiento;

  return (
    <section id="evaluacion-semanal">
      <SectionCard className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-warning)]" />
              Coach Gemini · Cierre semanal
            </div>
            <h2 className="display-title text-xl text-white">
              Evaluación inteligente de la semana
            </h2>
          </div>

          <PillButton
            type="button"
            disabled={loading || missingTable || !hasGeminiKey}
            onClick={handleGenerateReview}
            className="px-4 text-xs shrink-0"
          >
            <Brain className="w-3.5 h-3.5" />
            {loading
              ? "Analizando semana…"
              : active
                ? "Re-evaluar semana"
                : "Evaluar semana con Gemini"}
          </PillButton>
        </div>

        {!hasGeminiKey && (
          <p className="rounded-2xl bg-[var(--accent-warning)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-warning)]">
            Configura <code className="font-mono text-white">GOOGLE_API_KEY</code> para
            activar el análisis semanal con Gemini.
          </p>
        )}

        {reviews.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {reviews.map((rev, idx) => (
              <button
                key={rev.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`tactile shrink-0 rounded-full px-3 min-h-[34px] text-xs font-medium ${
                  idx === selectedIdx
                    ? "bg-white text-black font-semibold"
                    : "bg-[var(--surface-2)] text-[var(--ink-secondary)] hover:text-white"
                }`}
              >
                Sem. {formatDateEs(rev.semana)}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="rounded-2xl bg-[var(--accent-danger)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-danger)]">
            {error}
          </p>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-2xl bg-[var(--accent-success)]/15 px-3.5 py-2.5 text-xs text-[var(--accent-success)]">
            <Check className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        {!active ? (
          <div className="rounded-2xl bg-[var(--surface-2)] p-4 space-y-2 text-xs text-[var(--ink-secondary)]">
            <p className="text-white font-medium">
              Aún no has generado una evaluación semanal.
            </p>
            <p>
              Al tocar <strong className="text-white">Evaluar semana con Gemini</strong>,
              Coach cruza tus entrenos de Apple Salud, tus pesos y series del gym, tus
              comidas registradas, tu peso diario y tu sueño para decidir si subir/bajar
              calorías (y de qué macro) o ajustar series de tu rutina.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Encabezado de veredicto + score */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-2)] p-4">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      VEREDICTO_STYLE[active.veredicto].badgeClass
                    }`}
                  >
                    {VEREDICTO_STYLE[active.veredicto].label}
                  </span>
                  <span className="text-[11px] text-[var(--ink-tertiary)]">
                    Semana del {formatDateEs(active.semana, true)}
                  </span>
                </div>
                <p className="text-sm text-white leading-relaxed">
                  {active.resumen_ejecutivo}
                </p>
              </div>

              <div className="shrink-0 text-center rounded-2xl bg-black/50 px-3.5 py-2.5">
                <p className="text-[10px] uppercase tracking-wider text-[var(--ink-secondary)]">
                  Score
                </p>
                <p className="metric-num text-2xl font-bold text-white leading-tight">
                  {active.score_semana}
                </p>
              </div>
            </div>

            {/* 3 pilares de análisis */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Dumbbell className="w-3.5 h-3.5 text-[var(--accent-info)]" />
                  Fuerza y volumen
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {active.analisis_fuerza}
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Utensils className="w-3.5 h-3.5 text-[var(--accent-warning)]" />
                  Nutrición vs gasto
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {active.analisis_nutricion}
                </p>
              </div>

              <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-success)]" />
                  Sueño y recuperación
                </div>
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {active.analisis_recuperacion}
                </p>
              </div>
            </div>

            {/* Decisiones accionables: Calorías y Rutina */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cal && (
                <div className="rounded-2xl bg-[var(--surface-2)] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-secondary)]">
                      Decisión nutricional
                    </p>
                    <p className="text-base font-bold text-white metric-num">
                      {cal.accion === "mantener" || cal.delta_kcal === 0
                        ? "Mantener calorías actuales"
                        : `${cal.delta_kcal > 0 ? "+" : ""}${cal.delta_kcal} kcal (${
                            cal.delta_gramos > 0 ? "+" : ""
                          }${cal.delta_gramos}g ${cal.macro_objetivo})`}
                    </p>
                    <p className="text-xs text-[var(--ink-secondary)]">{cal.motivo}</p>
                  </div>

                  {cal.accion !== "mantener" && cal.delta_kcal !== 0 && (
                    <PillButton
                      type="button"
                      variant={active.aplicado_calorias ? "secondary" : "primary"}
                      disabled={active.aplicado_calorias || applying === "calorias"}
                      onClick={() => handleApply("calorias")}
                      className="w-full text-xs"
                    >
                      {active.aplicado_calorias ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--accent-success)]" />
                          Aplicado a tu meta
                        </>
                      ) : applying === "calorias" ? (
                        "Aplicando…"
                      ) : (
                        "Aplicar ajuste a mi meta"
                      )}
                    </PillButton>
                  )}
                </div>
              )}

              {train && (
                <div className="rounded-2xl bg-[var(--surface-2)] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ink-secondary)]">
                      Decisión de rutina
                    </p>
                    <p className="text-sm font-bold text-white">{train.detalle}</p>
                    {train.ejercicios_ajustar.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {train.ejercicios_ajustar.map((item, idx) => (
                          <li
                            key={idx}
                            className="rounded-xl bg-black/45 px-2.5 py-2 text-xs space-y-0.5"
                          >
                            <p className="font-semibold text-white">
                              {item.ejercicio} ·{" "}
                              <span className="text-[var(--accent-success)]">
                                {item.cambio}
                              </span>
                            </p>
                            <p className="text-[11px] text-[var(--ink-secondary)]">
                              {item.motivo}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {train.accion !== "mantener" && (
                    <PillButton
                      type="button"
                      variant={active.aplicado_rutina ? "secondary" : "primary"}
                      disabled={active.aplicado_rutina || applying === "rutina"}
                      onClick={() => handleApply("rutina")}
                      className="w-full text-xs"
                    >
                      {active.aplicado_rutina ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--accent-success)]" />
                          Aplicado a tu rutina
                        </>
                      ) : applying === "rutina" ? (
                        "Aplicando…"
                      ) : (
                        "Aplicar ajuste a mi rutina"
                      )}
                    </PillButton>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </SectionCard>
    </section>
  );
}
