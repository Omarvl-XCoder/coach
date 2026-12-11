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
  Flame,
  HeartPulse,
  RefreshCw,
  Timer,
  Trophy,
} from "lucide-react";
import {
  activeWeekStreak,
  comparePeriods,
  formatDuration,
  personalRecords,
  weeklySummary,
  workoutKindLabel,
} from "@/lib/domain/health";
import {
  formatDateEs,
  formatTimeLocal,
  originLabel,
  type HealthWorkoutRow,
} from "@/lib/health/types";
import { WorkoutKindIcon } from "@/components/health/WorkoutKindIcon";
import { HealthSyncPanel } from "@/components/health/HealthSyncPanel";
import { MetricTile, PillButton, SectionCard } from "@/components/ui/Surface";

interface Props {
  workouts: HealthWorkoutRow[];
  todayIso: string;
  timeZone: string;
  appUrl: string;
  hasIngestToken: boolean;
}

type ChartMetric = "minutos" | "kcal" | "fc_promedio";

function formatDelta(val: number | null, suffix = ""): string | undefined {
  if (val === null || val === 0) return "Igual que la semana pasada";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val}${suffix} vs 7d previos`;
}

export function ActivityDashboardClient({
  workouts,
  todayIso,
  timeZone,
  appUrl,
  hasIngestToken,
}: Props) {
  const [showSync, setShowSync] = useState(workouts.length === 0);
  const [selectedKind, setSelectedKind] = useState<string>("todos");
  const [chartMetric, setChartMetric] = useState<ChartMetric>("minutos");

  const kinds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of workouts) {
      counts.set(w.tipo, (counts.get(w.tipo) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tipo, count]) => ({ tipo, count }));
  }, [workouts]);

  const filtered = useMemo(
    () =>
      selectedKind === "todos"
        ? workouts
        : workouts.filter((w) => w.tipo === selectedKind),
    [workouts, selectedKind]
  );

  const cmp = useMemo(
    () => comparePeriods(filtered, todayIso, 7),
    [filtered, todayIso]
  );
  const streak = useMemo(
    () => activeWeekStreak(workouts, todayIso, 1),
    [workouts, todayIso]
  );
  const weeks = useMemo(
    () => weeklySummary(filtered, todayIso, 10),
    [filtered, todayIso]
  );
  const records = useMemo(() => personalRecords(filtered), [filtered]);

  const tooltipStyle = {
    backgroundColor: "#1c1c1e",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: "12px",
    fontSize: "12px",
    color: "#ffffff",
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            Apple Fitness · AirPods Pro 3
          </p>
          <h1 className="display-title text-3xl text-white">Actividad</h1>
        </div>

        <PillButton
          type="button"
          variant={showSync ? "secondary" : "primary"}
          onClick={() => setShowSync((s) => !s)}
          className="px-4 text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {showSync ? "Ocultar sync" : "Sincronizar"}
        </PillButton>
      </div>

      {showSync && (
        <HealthSyncPanel
          timeZone={timeZone}
          appUrl={appUrl}
          hasIngestToken={hasIngestToken}
          onImported={() => setShowSync(false)}
        />
      )}

      {workouts.length === 0 ? (
        <SectionCard className="space-y-2 text-center py-8">
          <HeartPulse className="w-8 h-8 text-[var(--accent-danger)] mx-auto" />
          <h2 className="text-base font-semibold text-white">
            Aún no hay entrenamientos de Apple Salud
          </h2>
          <p className="text-xs text-[var(--ink-secondary)] max-w-xs mx-auto">
            Importa tu archivo <code className="text-white">export.zip</code> arriba o
            configura el webhook para ver aquí tus sesiones, zonas de pulso y evolución.
          </p>
        </SectionCard>
      ) : (
        <>
          {/* Filtros por tipo de actividad */}
          {kinds.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              <button
                type="button"
                onClick={() => setSelectedKind("todos")}
                className={`tactile shrink-0 rounded-full px-3.5 min-h-[36px] text-xs font-medium ${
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
                  className={`tactile shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 min-h-[36px] text-xs font-medium ${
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

          {/* Resumen de últimos 7 días */}
          <SectionCard className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Últimos 7 días</h2>
              {streak > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-success)]">
                  <Flame className="w-3 h-3" />
                  Racha: {streak} {streak === 1 ? "semana" : "semanas"}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <MetricTile
                label="Sesiones"
                value={cmp.actual.sesiones}
                sublabel={formatDelta(cmp.delta.sesiones)}
              />
              <MetricTile
                label="Minutos activos"
                value={`${cmp.actual.minutos} min`}
                sublabel={formatDelta(cmp.delta.minutos, "m")}
                accent="success"
              />
              <MetricTile
                label="Calorías activas"
                value={cmp.actual.kcal.toLocaleString("es-MX")}
                sublabel={formatDelta(cmp.delta.kcal, " kcal")}
                accent="warning"
              />
              <MetricTile
                label="FC promedio"
                value={
                  cmp.actual.fc_promedio !== null
                    ? `${cmp.actual.fc_promedio} lpm`
                    : "—"
                }
                sublabel={
                  cmp.delta.fc_promedio !== null
                    ? formatDelta(cmp.delta.fc_promedio, " lpm")
                    : "Sin lecturas previas"
                }
                accent="danger"
              />
            </div>
          </SectionCard>

          {/* Gráfica semanal */}
          <SectionCard className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">
                Tendencia semanal
              </h2>
              <div className="flex items-center gap-1 rounded-full bg-[var(--surface-2)] p-0.5">
                {(
                  [
                    ["minutos", "Min"],
                    ["kcal", "Kcal"],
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
            </div>

            <div className="w-full h-[210px]">
              <ResponsiveContainer width="100%" height="100%">
                {chartMetric === "fc_promedio" ? (
                  <LineChart data={weeks}>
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
                  <BarChart data={weeks}>
                    <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="etiqueta" stroke="#a1a1a6" fontSize={11} />
                    <YAxis stroke="#a1a1a6" fontSize={11} width={38} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey={chartMetric}
                      name={chartMetric === "minutos" ? "Minutos" : "Kcal activas"}
                      fill={chartMetric === "minutos" ? "#30d158" : "#ffd60a"}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </SectionCard>

          {/* Récords personales */}
          {records.length > 0 && (
            <SectionCard className="space-y-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[var(--accent-warning)]" />
                <h2 className="text-sm font-semibold text-white">
                  Mejores marcas
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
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

          {/* Historial de entrenamientos */}
          <SectionCard className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Historial ({filtered.length})
              </h2>
              <span className="text-[11px] text-[var(--ink-tertiary)]">
                Toca uno para ver FC y zonas
              </span>
            </div>

            <div className="space-y-2">
              {filtered.map((w) => (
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
          </SectionCard>
        </>
      )}
    </div>
  );
}
