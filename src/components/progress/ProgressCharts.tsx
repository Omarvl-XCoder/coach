"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { WeekBucket } from "@/lib/domain/health";

export interface WeightPoint {
  fecha: string;
  peso_kg: number;
}

export interface MeasurementPoint {
  fecha: string;
  cintura_cm: number | null;
  cadera_cm: number | null;
  brazo_cm: number | null;
}

export interface ExerciseLoadPoint {
  fecha: string;
  ejercicio: string;
  carga_max: number;
  unidad: string;
}

interface Props {
  weights: WeightPoint[];
  measurements: MeasurementPoint[];
  exerciseLoads: ExerciseLoadPoint[];
  healthWeeks?: WeekBucket[];
}

export function ProgressCharts({
  weights,
  measurements,
  exerciseLoads,
  healthWeeks = [],
}: Props) {
  const hasHealthData = useMemo(
    () => healthWeeks.some((w) => w.sesiones > 0),
    [healthWeeks]
  );
  const exercises = useMemo(
    () => Array.from(new Set(exerciseLoads.map((e) => e.ejercicio))),
    [exerciseLoads]
  );

  const [selectedEx, setSelectedEx] = useState(exercises[0] ?? "");

  const selectedLoadSeries = useMemo(
    () => exerciseLoads.filter((e) => e.ejercicio === selectedEx),
    [exerciseLoads, selectedEx]
  );

  const tooltipStyle = {
    backgroundColor: "#171717",
    border: "1px solid #404040",
    borderRadius: "10px",
    fontSize: "12px",
    color: "#ffffff",
  };

  return (
    <div className="space-y-4">
      {hasHealthData && (
        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              Apple Fitness semanal (min activos)
            </h2>
            <span className="text-[11px] text-neutral-400">Últimas 8 semanas</span>
          </div>
          <div className="w-full">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={healthWeeks}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="etiqueta" stroke="#a3a3a3" fontSize={11} />
                <YAxis stroke="#a3a3a3" fontSize={11} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="minutos"
                  name="Minutos activos"
                  fill="#30d158"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-white">Peso diario (kg)</h2>
        {weights.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Registra tu peso diario en Check-in para ver tu evolución.
          </p>
        ) : (
          <div className="w-full">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={weights}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="fecha" stroke="#a3a3a3" fontSize={11} />
                <YAxis stroke="#a3a3a3" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="peso_kg"
                  name="Peso (kg)"
                  stroke="#ffffff"
                  strokeWidth={2}
                  dot={{ fill: "#ffffff", r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Medidas corporales (cm)
        </h2>
        {measurements.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Registra tus medidas en la pestaña Medidas cuando decidas tomarlas.
          </p>
        ) : (
          <div className="w-full">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={measurements}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="fecha" stroke="#a3a3a3" fontSize={11} />
                <YAxis stroke="#a3a3a3" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="cintura_cm"
                  name="Cintura"
                  stroke="#ffffff"
                  strokeWidth={2}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="cadera_cm"
                  name="Cadera"
                  stroke="#a3a3a3"
                  strokeWidth={2}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="brazo_cm"
                  name="Brazo"
                  stroke="#737373"
                  strokeWidth={2}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Carga por ejercicio
          </h2>
          {exercises.length > 0 && (
            <select
              value={selectedEx}
              onChange={(e) => setSelectedEx(e.target.value)}
              className="max-w-[55%] h-9 rounded-lg bg-neutral-950 border border-neutral-800 px-2 text-xs text-white"
            >
              {exercises.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          )}
        </div>

        {selectedLoadSeries.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Registra series en «Hoy» para ver tu progresión de cargas.
          </p>
        ) : (
          <div className="w-full">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={selectedLoadSeries}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="fecha" stroke="#a3a3a3" fontSize={11} />
                <YAxis stroke="#a3a3a3" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="carga_max"
                  name={`Carga (${selectedLoadSeries[0]?.unidad || "kg"})`}
                  stroke="#ffffff"
                  strokeWidth={2}
                  dot={{ fill: "#ffffff", r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}