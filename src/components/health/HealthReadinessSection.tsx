"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Moon, ShieldCheck, Watch } from "lucide-react";
import type {
  DataAvailabilityItem,
  DailyTrackerDay,
  WeeklyKpiBlock,
} from "@/lib/domain/weekly-coach";
import { MetricTile, SectionCard } from "@/components/ui/Surface";

interface Props {
  estaSemana: WeeklyKpiBlock;
  diasSemana: DailyTrackerDay[];
  disponibilidad: DataAvailabilityItem[];
}

const STATUS_BADGE: Record<
  DataAvailabilityItem["estado"],
  { label: string; cls: string }
> = {
  activo: {
    label: "Activo",
    cls: "bg-[var(--accent-success)]/20 text-[var(--accent-success)]",
  },
  parcial: {
    label: "Sin registros",
    cls: "bg-[var(--surface-3)] text-[var(--ink-secondary)]",
  },
  amazfit_ready: {
    label: "Listo p/ Amazfit Active 3",
    cls: "bg-[var(--accent-info)]/20 text-[var(--accent-info)]",
  },
};

export function HealthReadinessSection({
  estaSemana,
  diasSemana,
  disponibilidad,
}: Props) {
  const hasSleepData = diasSemana.some((d) => d.sueno_horas !== null);

  const sleepData = diasSemana.map((d) => ({
    dia: d.dia_corto,
    horas: d.sueno_horas ?? 0,
  }));

  const tooltipStyle = {
    backgroundColor: "#1c1c1e",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: "12px",
    fontSize: "12px",
    color: "#ffffff",
  };

  return (
    <div className="space-y-5">
      {/* Salud y recuperación */}
      <SectionCard className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
              <Moon className="w-3.5 h-3.5 text-[var(--accent-info)]" />
              Salud y recuperación
            </div>
            <h2 className="display-title text-xl text-white">
              Sueño, HRV y estado físico
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-1 text-[11px] text-[var(--ink-secondary)]">
            <Watch className="w-3.5 h-3.5 text-[var(--accent-info)]" />
            Amazfit Ready
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <MetricTile
            label="Sueño prom."
            value={
              estaSemana.sueno_horas_prom !== null
                ? `${estaSemana.sueno_horas_prom} h`
                : "—"
            }
            sublabel="Esta semana"
            accent="info"
          />
          <MetricTile
            label="HRV prom."
            value={estaSemana.hrv_prom !== null ? `${estaSemana.hrv_prom} ms` : "—"}
            sublabel="Vía Amazfit / Salud"
            accent="success"
          />
          <MetricTile
            label="FC reposo"
            value={
              estaSemana.fc_reposo_prom !== null
                ? `${estaSemana.fc_reposo_prom} lpm`
                : "—"
            }
            sublabel="Vía Amazfit / Salud"
            accent="danger"
          />
          <MetricTile
            label="VO2 máx"
            value={
              estaSemana.vo2_max_ultimo !== null
                ? `${estaSemana.vo2_max_ultimo}`
                : "—"
            }
            sublabel="Estimado reloj"
            accent="warning"
          />
        </div>

        {hasSleepData ? (
          <div className="w-full h-[170px] pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sleepData}>
                <CartesianGrid stroke="#252527" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="dia" stroke="#a1a1a6" fontSize={11} />
                <YAxis stroke="#a1a1a6" fontSize={11} width={30} domain={[0, 10]} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => [`${v} h`, "Sueño"]}
                />
                <Bar
                  dataKey="horas"
                  name="Horas de sueño"
                  fill="#0a84ff"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-secondary)]">
            Registra tus horas de sueño en el tracker diario (o sincronízalas cuando
            tengas tu Amazfit Active 3 vía Zepp → Apple Salud) para ver aquí tu gráfica
            semanal de descanso.
          </p>
        )}
      </SectionCard>

      {/* Disponibilidad de datos */}
      <SectionCard className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-success)]" />
          <h2 className="text-sm font-semibold text-white">
            Disponibilidad de datos (AirPods Pro 3 → Amazfit Active 3)
          </h2>
        </div>

        <div className="divide-y divide-white/5">
          {disponibilidad.map((item) => {
            const badge = STATUS_BADGE[item.estado];
            return (
              <div
                key={item.metrica}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white">{item.metrica}</p>
                  <p className="text-[11px] text-[var(--ink-tertiary)]">
                    {item.fuente} · {item.detalle}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${badge.cls}`}
                >
                  {badge.label}
                </span>
              </div>
            );
          })}
        </div>
      </SectionCard>
    </div>
  );
}
