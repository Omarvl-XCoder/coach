"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ArrowLeft,
  Dumbbell,
  HeartPulse,
  Trash,
} from "lucide-react";
import {
  computeHrZones,
  estimateMaxHr,
  formatDuration,
  kcalPerMinute,
  paceMinPerKm,
  workoutKindLabel,
} from "@/lib/domain/health";
import {
  formatDateEs,
  formatTimeLocal,
  originLabel,
  type HealthWorkoutRow,
} from "@/lib/health/types";
import type { WorkoutLogRow } from "@/components/workout/TodayWorkoutClient";
import { WorkoutKindIcon } from "@/components/health/WorkoutKindIcon";
import { MetricTile, SectionCard } from "@/components/ui/Surface";

interface Props {
  workout: HealthWorkoutRow;
  sameDayLogs: WorkoutLogRow[];
  userAge: number | null;
  timeZone: string;
}

const ZONE_BAR_COLOR: Record<number, string> = {
  1: "bg-[var(--ink-secondary)]",
  2: "bg-[var(--accent-info)]",
  3: "bg-[var(--accent-success)]",
  4: "bg-[var(--accent-warning)]",
  5: "bg-[var(--accent-danger)]",
};

export function WorkoutDetailClient({
  workout,
  sameDayLogs,
  userAge,
  timeZone,
}: Props) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const maxHr = useMemo(() => estimateMaxHr(userAge), [userAge]);

  const hrChartData = useMemo(() => {
    if (!workout.fc_muestras || workout.fc_muestras.length === 0) return [];
    return workout.fc_muestras.map((s) => ({
      min: Math.round((s.t / 60) * 10) / 10,
      label: `${Math.floor(s.t / 60)}m`,
      bpm: s.bpm,
    }));
  }, [workout.fc_muestras]);

  const zones = useMemo(() => {
    if (!workout.fc_muestras || workout.fc_muestras.length === 0) return [];
    return computeHrZones(workout.fc_muestras, maxHr, workout.duracion_seg);
  }, [workout.fc_muestras, maxHr, workout.duracion_seg]);

  const kcalMin = kcalPerMinute(workout);
  const pace = paceMinPerKm(workout.duracion_seg, workout.distancia_km);

  const groupedLogs = useMemo(() => {
    const map = new Map<string, WorkoutLogRow[]>();
    for (const log of sameDayLogs) {
      const list = map.get(log.ejercicio) ?? [];
      list.push(log);
      map.set(log.ejercicio, list);
    }
    return Array.from(map.entries());
  }, [sameDayLogs]);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/health/workouts/${workout.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/actividad");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  const tooltipStyle = {
    backgroundColor: "#1c1c1e",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: "12px",
    fontSize: "12px",
    color: "#ffffff",
  };

  return (
    <div className="space-y-5">
      {/* Navegación superior */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/actividad"
          className="tactile inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3.5 min-h-[38px] text-xs font-medium text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Actividad
        </Link>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="tactile inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 min-h-[38px] text-xs text-[var(--ink-secondary)] hover:text-[var(--accent-danger)]"
          >
            <Trash className="w-3.5 h-3.5" />
            Eliminar
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="tactile rounded-full bg-[var(--surface-2)] px-3 min-h-[36px] text-xs text-[var(--ink-secondary)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="tactile rounded-full bg-[var(--accent-danger)] px-3.5 min-h-[36px] text-xs font-semibold text-white disabled:opacity-50"
            >
              {deleting ? "Eliminando…" : "Confirmar"}
            </button>
          </div>
        )}
      </div>

      {/* Cabecera de sesión */}
      <SectionCard className="space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-2)] text-[var(--accent-success)]">
            <WorkoutKindIcon tipo={workout.tipo} className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="display-title text-2xl text-white">
              {workoutKindLabel(workout.tipo)}
            </h1>
            <p className="text-xs text-[var(--ink-secondary)]">
              {formatDateEs(workout.fecha, true)} ·{" "}
              {formatTimeLocal(workout.inicio, timeZone)} –{" "}
              {formatTimeLocal(workout.fin, timeZone)}
            </p>
            <p className="text-[11px] text-[var(--ink-tertiary)]">
              {workout.fuente ? `${workout.fuente} · ` : ""}
              {originLabel(workout.origen)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <MetricTile
            label="Duración"
            value={formatDuration(workout.duracion_seg)}
            accent="success"
          />
          <MetricTile
            label="Calorías activas"
            value={
              workout.kcal_activas !== null
                ? `${Math.round(workout.kcal_activas)} kcal`
                : "—"
            }
            sublabel={
              workout.kcal_basales !== null
                ? `Total c/ basales: ${Math.round(
                    (workout.kcal_activas ?? 0) + workout.kcal_basales
                  )} kcal`
                : undefined
            }
            accent="warning"
          />
          <MetricTile
            label="FC promedio"
            value={
              workout.fc_promedio !== null
                ? `${Math.round(workout.fc_promedio)} lpm`
                : "—"
            }
            sublabel={
              workout.fc_min !== null && workout.fc_max !== null
                ? `Mín ${Math.round(workout.fc_min)} · Máx ${Math.round(workout.fc_max)} lpm`
                : workout.fc_max !== null
                  ? `Máx ${Math.round(workout.fc_max)} lpm`
                  : undefined
            }
            accent="danger"
          />
          <MetricTile
            label="Intensidad"
            value={kcalMin !== null ? `${kcalMin} kcal/m` : "—"}
            sublabel="Gasto energético medio"
            accent="info"
          />
          {workout.distancia_km !== null && (
            <MetricTile
              label="Distancia"
              value={`${workout.distancia_km.toFixed(2)} km`}
              sublabel={pace ?? undefined}
            />
          )}
          {workout.pasos !== null && (
            <MetricTile
              label="Pasos"
              value={workout.pasos.toLocaleString("es-MX")}
            />
          )}
        </div>
      </SectionCard>

      {/* Curva de Frecuencia Cardiaca */}
      <SectionCard className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[var(--accent-danger)]" />
            <h2 className="text-sm font-semibold text-white">
              Frecuencia cardiaca
            </h2>
          </div>
          {hrChartData.length > 0 && (
            <span className="text-[11px] text-[var(--ink-tertiary)]">
              {hrChartData.length} puntos
            </span>
          )}
        </div>

        {hrChartData.length === 0 ? (
          <p className="text-xs text-[var(--ink-secondary)]">
            Esta sesión no incluye muestras de pulso minuto a minuto. Si usas{" "}
            <strong className="text-white">export.zip</strong> con la opción de
            frecuencia cardiaca activada o{" "}
            <strong className="text-white">Health Auto Export</strong>, aquí verás tu
            curva completa de los AirPods Pro 3.
          </p>
        ) : (
          <div className="w-full h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hrChartData}>
                <defs>
                  <linearGradient id="hrFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff453a" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#ff453a" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#a1a1a6" fontSize={11} minTickGap={24} />
                <YAxis
                  stroke="#a1a1a6"
                  fontSize={11}
                  domain={["auto", "auto"]}
                  width={34}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${v} lpm`, "Pulso"]}
                  labelFormatter={(l) => `Minuto ${l}`}
                />
                <Area
                  type="monotone"
                  dataKey="bpm"
                  stroke="#ff453a"
                  strokeWidth={2}
                  fill="url(#hrFill)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </SectionCard>

      {/* Zonas de FC */}
      {zones.length > 0 && (
        <SectionCard className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Zonas de frecuencia cardiaca
            </h2>
            <span className="text-[11px] text-[var(--ink-tertiary)] metric-num">
              FC máx est.: {maxHr} lpm
            </span>
          </div>

          <div className="space-y-2.5">
            {zones.map((z) => (
              <div key={z.zona} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">Z{z.zona}</span>
                    <span className="text-[var(--ink-secondary)]">{z.label}</span>
                    <span className="text-[11px] text-[var(--ink-tertiary)] metric-num">
                      {z.rango}
                    </span>
                  </div>
                  <span className="metric-num font-medium text-white">
                    {z.pct}%{" "}
                    <span className="text-[var(--ink-tertiary)] font-normal">
                      ({formatDuration(z.seg)})
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
                  <div
                    className={`h-full rounded-full ${ZONE_BAR_COLOR[z.zona]}`}
                    style={{ width: `${Math.max(z.pct, z.seg > 0 ? 2 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Cruce con series registradas en Coach ese mismo día */}
      {groupedLogs.length > 0 && (
        <SectionCard className="space-y-3">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[var(--accent-info)]" />
            <h2 className="text-sm font-semibold text-white">
              Series registradas en Coach ese día
            </h2>
          </div>

          <div className="space-y-2.5">
            {groupedLogs.map(([ejercicio, sets]) => (
              <div
                key={ejercicio}
                className="rounded-2xl bg-[var(--surface-2)] px-3.5 py-3 space-y-1.5"
              >
                <p className="text-xs font-semibold text-white">{ejercicio}</p>
                <div className="flex flex-wrap gap-1.5">
                  {sets.map((s) => (
                    <span
                      key={s.id}
                      className="metric-num rounded-lg bg-black/50 px-2 py-1 text-[11px] text-[var(--ink-secondary)]"
                    >
                      S{s.serie}:{" "}
                      <strong className="text-white">
                        {s.peso_kg} {s.unidad_carga}
                      </strong>{" "}
                      × {s.repeticiones}
                      {s.rir !== null ? ` · RIR ${s.rir}` : ""}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
