"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ChevronRight,
  Dumbbell,
  Flame,
  HeartPulse,
  RefreshCw,
  Target,
  Timer,
  TrendingDown,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  activeWeekStreak,
  formatDuration,
  personalRecords,
  workoutKindLabel,
} from "@/lib/domain/health";
import type {
  WeeklyCoachSnapshot,
  WeeklyReviewRow,
} from "@/lib/domain/weekly-coach";
import type { ReadinessReport } from "@/lib/domain/readiness";
import { ReadinessLoadSection } from "@/components/health/ReadinessLoadSection";
import {
  formatDateEs,
  formatTimeLocal,
  originLabel,
  type HealthWorkoutRow,
} from "@/lib/health/types";
import { WorkoutKindIcon } from "@/components/health/WorkoutKindIcon";
import { HealthSyncPanel } from "@/components/health/HealthSyncPanel";
import { DailyTrackerSection } from "@/components/health/DailyTrackerSection";
import { WeeklyCoachReviewSection } from "@/components/health/WeeklyCoachReviewSection";
import { HealthReadinessSection } from "@/components/health/HealthReadinessSection";
import { MetricTile, PillButton, SectionCard } from "@/components/ui/Surface";

interface GoalInfo {
  objetivo: string;
  meta_medible: string;
  fecha_meta: string;
}

interface Props {
  workouts: HealthWorkoutRow[];
  snapshot: WeeklyCoachSnapshot;
  readiness: ReadinessReport;
  reviews: WeeklyReviewRow[];
  goal: GoalInfo | null;
  targetCalories: number | null;
  targetProtein: number | null;
  hasGeminiKey: boolean;
  missingIntelligenceTables: boolean;
  todayIso: string;
  timeZone: string;
  appUrl: string;
  hasIngestToken: boolean;
}

type ChartMetric = "kcal_entreno" | "minutos_entreno" | "series_gym" | "fc_promedio";
type RangeWeeks = 4 | 8 | 12;

const PROGRESS_BADGE: Record<
  "mejorando" | "estable" | "estancado" | "nuevo",
  { label: string; cls: string }
> = {
  mejorando: {
    label: "Mejorando",
    cls: "bg-[var(--accent-success)]/20 text-[var(--accent-success)]",
  },
  estable: {
    label: "Estable",
    cls: "bg-[var(--accent-info)]/20 text-[var(--accent-info)]",
  },
  estancado: {
    label: "Estancado",
    cls: "bg-[var(--accent-warning)]/20 text-[var(--accent-warning)]",
  },
  nuevo: {
    label: "Nuevo",
    cls: "bg-[var(--surface-3)] text-[var(--ink-secondary)]",
  },
};

function daysBetweenIso(fromIso: string, toIso: string): number {
  return Math.round(
    (Date.parse(`${toIso}T12:00:00Z`) - Date.parse(`${fromIso}T12:00:00Z`)) / 86400000
  );
}

export function ActivityDashboardClient({
  workouts,
  snapshot,
  readiness,
  reviews,
  goal,
  targetCalories,
  targetProtein,
  hasGeminiKey,
  missingIntelligenceTables,
  todayIso,
  timeZone,
  appUrl,
  hasIngestToken,
}: Props) {
  const [showSync, setShowSync] = useState(false);
  const [selectedKind, setSelectedKind] = useState<string>("todos");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("kcal_entreno");
  const [rangeWeeks, setRangeWeeks] = useState<RangeWeeks>(8);

  const kinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of workouts) {
      counts.set(w.tipo, (counts.get(w.tipo) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tipo, count]) => ({ tipo, count }));
  }, [workouts]);

  const filteredWorkouts = useMemo(
    () =>
      selectedKind === "todos"
        ? workouts
        : workouts.filter((w) => w.tipo === selectedKind),
    [workouts, selectedKind]
  );

  const streak = useMemo(
    () => activeWeekStreak(workouts, todayIso, 1),
    [workouts, todayIso]
  );

  const visibleWeeks = useMemo(
    () => snapshot.semanas.slice(-rangeWeeks),
    [snapshot.semanas, rangeWeeks]
  );

  const records = useMemo(() => personalRecords(filteredWorkouts), [filteredWorkouts]);

  const daysToGoal = goal?.fecha_meta ? daysBetweenIso(todayIso, goal.fecha_meta) : null;

  const tooltipStyle = {
    backgroundColor: "#1c1c1e",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: "12px",
    fontSize: "12px",
    color: "#ffffff",
  };

  const wNow = snapshot.esta_semana;
  const wPrev = snapshot.semana_pasada;
  const wAvg4 = snapshot.promedio_4_semanas;

  return (
    <div className="space-y-5">
      {/* Cabecera con Meta medible */}
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            Coach Intelligence · Amazfit Active 3 · Apple Salud
          </p>
          <h1 className="display-title text-3xl text-white">Actividad</h1>
        </div>

        <PillButton
          type="button"
          variant={showSync ? "secondary" : "primary"}
          onClick={() => setShowSync((s) => !s)}
          className="px-4 text-xs shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {showSync ? "Ocultar sync" : "Sincronizar"}
        </PillButton>
      </div>

      {missingIntelligenceTables && (
        <SectionCard className="space-y-2 border border-[var(--accent-warning)]/40">
          <p className="text-xs font-semibold text-[var(--accent-warning)]">
            Activa el tracker diario y las evaluaciones con Gemini en Supabase
          </p>
          <p className="text-xs text-[var(--ink-secondary)]">
            Ejecuta el script{" "}
            <code className="text-white">
              supabase/migrations/20261211_coach_intelligence.sql
            </code>{" "}
            en Supabase → SQL Editor para habilitar el guardado diario y las revisiones
            semanales.
          </p>
        </SectionCard>
      )}

      {goal && (
        <SectionCard className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Target className="w-4 h-4 text-[var(--accent-success)]" />
              Meta ({goal.objetivo}): {goal.meta_medible}
            </span>
            {daysToGoal !== null && (
              <span className="metric-num text-[11px] text-[var(--ink-secondary)]">
                {daysToGoal > 0
                  ? `Faltan ${daysToGoal} días`
                  : daysToGoal === 0
                    ? "¡Hoy es tu fecha meta!"
                    : `Fecha meta: ${formatDateEs(goal.fecha_meta, true)}`}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-secondary)] metric-num">
            {targetCalories && <span>Meta actual: {targetCalories} kcal</span>}
            {targetProtein && <span>Proteína: {targetProtein}g</span>}
            {streak > 0 && (
              <span className="text-[var(--accent-success)] font-medium">
                Racha: {streak} {streak === 1 ? "semana" : "semanas"} activas
              </span>
            )}
          </div>
        </SectionCard>
      )}

      {showSync && (
        <HealthSyncPanel
          timeZone={timeZone}
          appUrl={appUrl}
          hasIngestToken={hasIngestToken}
          onImported={() => setShowSync(false)}
        />
      )}

      {/* 0. Readiness y Carga fisiológica (CTL/ATL/TSB + Briefing diario) */}
      <ReadinessLoadSection
        readiness={readiness}
        hasGeminiKey={hasGeminiKey}
        todayIso={todayIso}
      />

      {/* 1. Tracker diario Lunes - Domingo + Registro 1 toque */}
      <DailyTrackerSection
        days={snapshot.dias_semana_actual}
        todayIso={todayIso}
        targetCalories={targetCalories}
        targetProtein={targetProtein}
        missingDailyTable={missingIntelligenceTables}
      />

      {/* 2. Evaluación semanal con Gemini */}
      <WeeklyCoachReviewSection
        reviews={reviews}
        hasGeminiKey={hasGeminiKey}
        missingTable={missingIntelligenceTables}
      />

      {/* 3. Comparativa semanal: Esta semana vs pasada vs promedio 4 semanas */}
      <SectionCard className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Comparativa semanal
          </h2>
          <span className="text-[11px] text-[var(--ink-tertiary)]">
            Sem. {formatDateEs(snapshot.semana_actual)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <MetricTile
            label="Kcal entreno"
            value={wNow.kcal_entreno.toLocaleString("es-MX")}
            sublabel={`Ant: ${wPrev.kcal_entreno} · 4s: ${wAvg4.kcal_entreno}`}
            accent="warning"
          />
          <MetricTile
            label="Min activos"
            value={`${wNow.minutos_entreno}m`}
            sublabel={`Ant: ${wPrev.minutos_entreno}m · 4s: ${wAvg4.minutos_entreno}m`}
            accent="success"
          />
          <MetricTile
            label="Series gym"
            value={wNow.series_gym}
            sublabel={`Ant: ${wPrev.series_gym} · 4s: ${wAvg4.series_gym}`}
            accent="info"
          />
          <MetricTile
            label="Peso prom."
            value={wNow.peso_promedio !== null ? `${wNow.peso_promedio} kg` : "—"}
            sublabel={
              wPrev.peso_promedio !== null
                ? `Ant: ${wPrev.peso_promedio} kg`
                : "Registra en Check-in"
            }
          />
        </div>

        {/* Gráfica de tendencias con selector de rango */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-0.5">
              {(
                [
                  ["kcal_entreno", "Kcal"],
                  ["minutos_entreno", "Min"],
                  ["series_gym", "Series"],
                  ["fc_promedio", "FC"],
                ] as Array<[ChartMetric, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setChartMetric(key)}
                  className={`tactile rounded-full px-2.5 py-1 text-[11px] font-medium ${
                    chartMetric === key
                      ? "bg-white text-black font-semibold"
                      : "text-[var(--ink-secondary)] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-0.5">
              {([4, 8, 12] as RangeWeeks[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRangeWeeks(r)}
                  className={`tactile rounded-full px-2.5 py-1 text-[11px] font-medium metric-num ${
                    rangeWeeks === r
                      ? "bg-[var(--surface-3)] text-white font-semibold"
                      : "text-[var(--ink-secondary)] hover:text-white"
                  }`}
                >
                  {r}s
                </button>
              ))}
            </div>
          </div>

          <div className="w-full h-[210px]">
            <ResponsiveContainer width="100%" height="100%">
              {chartMetric === "fc_promedio" ? (
                <LineChart data={visibleWeeks}>
                  <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="etiqueta" stroke="#a1a1a6" fontSize={11} />
                  <YAxis
                    stroke="#a1a1a6"
                    fontSize={11}
                    domain={["auto", "auto"]}
                    width={34}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line
                    type="monotone"
                    dataKey="fc_promedio"
                    name="FC promedio (lpm)"
                    stroke="#ff453a"
                    strokeWidth={2.5}
                    dot={{ fill: "#ff453a", r: 3 }}
                    connectNulls
                  />
                </LineChart>
              ) : (
                <BarChart data={visibleWeeks}>
                  <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="etiqueta" stroke="#a1a1a6" fontSize={11} />
                  <YAxis stroke="#a1a1a6" fontSize={11} width={38} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey={chartMetric}
                    name={
                      chartMetric === "kcal_entreno"
                        ? "Kcal entreno"
                        : chartMetric === "minutos_entreno"
                          ? "Minutos"
                          : "Series gym"
                    }
                    fill={
                      chartMetric === "kcal_entreno"
                        ? "#ffd60a"
                        : chartMetric === "minutos_entreno"
                          ? "#30d158"
                          : "#0a84ff"
                    }
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </SectionCard>

      {/* 4. Progresión de fuerza por ejercicio */}
      <SectionCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[var(--accent-info)]" />
            <h2 className="text-sm font-semibold text-white">
              Progresión de fuerza (tus pesos)
            </h2>
          </div>
          <Link
            href="/hoy"
            className="text-[11px] text-[var(--ink-secondary)] hover:text-white"
          >
            Registrar en Hoy →
          </Link>
        </div>

        {snapshot.progresion_fuerza.length === 0 ? (
          <p className="text-xs text-[var(--ink-secondary)]">
            Registra tus series en <strong className="text-white">Hoy</strong> para ver
            automáticamente qué ejercicios van subiendo o cuáles están estancados.
          </p>
        ) : (
          <div className="divide-y divide-white/5">
            {snapshot.progresion_fuerza.map((row) => {
              const badge = PROGRESS_BADGE[row.estado];
              return (
                <div
                  key={row.ejercicio}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate font-semibold text-white">
                      {row.ejercicio}
                    </p>
                    <p className="text-[11px] text-[var(--ink-tertiary)] metric-num">
                      {formatDateEs(row.ultima_fecha)} · {row.sesiones_totales}{" "}
                      {row.sesiones_totales === 1 ? "sesión" : "sesiones"}
                      {row.peso_previo !== null
                        ? ` · Ant: ${row.peso_previo} ${row.unidad}×${row.reps_previo}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right metric-num">
                      <p className="font-bold text-white">
                        {row.peso_actual} {row.unidad} × {row.reps_actual}
                      </p>
                      {row.delta_peso !== null && row.delta_peso !== 0 && (
                        <p
                          className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${
                            row.delta_peso > 0
                              ? "text-[var(--accent-success)]"
                              : "text-[var(--accent-danger)]"
                          }`}
                        >
                          {row.delta_peso > 0 ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          {row.delta_peso > 0 ? "+" : ""}
                          {row.delta_peso} {row.unidad}
                        </p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* 5. Salud, recuperación y disponibilidad (Amazfit Active 3 Ready) */}
      <HealthReadinessSection
        estaSemana={wNow}
        diasSemana={snapshot.dias_semana_actual}
        disponibilidad={snapshot.disponibilidad}
      />

      {/* 6. Récords e Historial de Apple Salud */}
      {records.length > 0 && (
        <SectionCard className="space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[var(--accent-warning)]" />
            <h2 className="text-sm font-semibold text-white">
              Mejores marcas (Apple Salud)
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {records.map((rec) => {
              const content = (
                <div className="rounded-2xl bg-[var(--surface-2)] px-3.5 py-3 space-y-1 hover:bg-[var(--surface-3)] transition-colors">
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {rec.label}
                  </p>
                  <p className="metric-num text-xl font-bold text-white leading-tight">
                    {rec.valor}{" "}
                    <span className="text-xs font-medium text-[var(--ink-secondary)]">
                      {rec.unidad}
                    </span>
                  </p>
                  <p className="text-[11px] text-[var(--ink-tertiary)]">
                    {formatDateEs(rec.fecha)} · {workoutKindLabel(rec.tipo)}
                  </p>
                </div>
              );
              return rec.id ? (
                <Link key={rec.clave} href={`/actividad/${rec.id}`} className="tactile block">
                  {content}
                </Link>
              ) : (
                <div key={rec.clave}>{content}</div>
              );
            })}
          </div>
        </SectionCard>
      )}

      <SectionCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Sesiones registradas ({filteredWorkouts.length})
          </h2>
          {filteredWorkouts.length > 0 && (
            <span className="text-[11px] text-[var(--ink-tertiary)]">
              Toca uno para ver FC y zonas
            </span>
          )}
        </div>

        {kinds.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedKind("todos")}
              className={`tactile shrink-0 rounded-full px-3.5 min-h-[34px] text-xs font-medium ${
                selectedKind === "todos"
                  ? "bg-white text-black font-semibold"
                  : "bg-[var(--surface-2)] text-[var(--ink-secondary)] hover:text-white"
              }`}
            >
              Todos ({workouts.length})
            </button>
            {kinds.map(({ tipo, count }) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setSelectedKind(tipo)}
                className={`tactile shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 min-h-[34px] text-xs font-medium ${
                  selectedKind === tipo
                    ? "bg-white text-black font-semibold"
                    : "bg-[var(--surface-2)] text-[var(--ink-secondary)] hover:text-white"
                }`}
              >
                <WorkoutKindIcon tipo={tipo} className="w-3.5 h-3.5" />
                {workoutKindLabel(tipo)} ({count})
              </button>
            ))}
          </div>
        )}

        {filteredWorkouts.length === 0 ? (
          <div className="py-4 text-center space-y-1.5">
            <HeartPulse className="w-6 h-6 text-[var(--accent-danger)] mx-auto" />
            <p className="text-xs text-[var(--ink-secondary)]">
              Aún no hay sesiones sincronizadas desde Apple Salud. Usa{" "}
              <strong className="text-white">Registrar día</strong> arriba o toca{" "}
              <strong className="text-white">Sincronizar</strong>.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredWorkouts.map((w) => (
              <Link
                key={w.id}
                href={`/actividad/${w.id}`}
                className="tactile flex items-center gap-3 rounded-2xl bg-[var(--surface-2)] hover:bg-[var(--surface-3)] px-3.5 py-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/50 text-[var(--accent-success)]">
                  <WorkoutKindIcon tipo={w.tipo} className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-white">
                      {workoutKindLabel(w.tipo)}
                    </p>
                    <span className="shrink-0 text-[11px] text-[var(--ink-secondary)]">
                      {formatDateEs(w.fecha)} · {formatTimeLocal(w.inicio, timeZone)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-secondary)] metric-num">
                    <span className="inline-flex items-center gap-1">
                      <Timer className="w-3 h-3 text-[var(--ink-tertiary)]" />
                      {formatDuration(w.duracion_seg)}
                    </span>
                    {w.kcal_activas !== null && (
                      <span className="inline-flex items-center gap-1 text-[var(--accent-warning)]">
                        <Flame className="w-3 h-3" />
                        {Math.round(w.kcal_activas)} kcal
                      </span>
                    )}
                    {w.fc_promedio !== null && (
                      <span className="inline-flex items-center gap-1 text-[var(--accent-danger)]">
                        <HeartPulse className="w-3 h-3" />
                        {Math.round(w.fc_promedio)} lpm
                      </span>
                    )}
                    {w.distancia_km !== null && (
                      <span>{w.distancia_km.toFixed(2)} km</span>
                    )}
                  </div>

                  <p className="text-[10px] text-[var(--ink-tertiary)] truncate">
                    {w.fuente ? `${w.fuente} · ` : ""}
                    {originLabel(w.origen)}
                  </p>
                </div>

                <ChevronRight className="w-4 h-4 shrink-0 text-[var(--ink-tertiary)]" />
              </Link>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
