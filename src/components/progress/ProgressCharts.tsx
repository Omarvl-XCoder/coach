"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export interface CheckinPoint {
  semana: string;
  peso_promedio: number;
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
  checkins: CheckinPoint[];
  exerciseLoads: ExerciseLoadPoint[];
}

export function ProgressCharts({ checkins, exerciseLoads }: Props) {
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
      {/* Gráfica 1: Peso promedio */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-white">Peso promedio (kg)</h2>
        {checkins.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Registra tu primer check-in para ver la curva de peso.
          </p>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={checkins}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="semana" stroke="#a3a3a3" fontSize={11} />
                <YAxis stroke="#a3a3a3" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="peso_promedio"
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

      {/* Gráfica 2: Medidas */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Medidas corporales (cm)
        </h2>
        {checkins.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Agrega cintura, cadera o brazo en tus check-ins para graficarlos.
          </p>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={checkins}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="semana" stroke="#a3a3a3" fontSize={11} />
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

      {/* Gráfica 3: Carga de ejercicios principales */}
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
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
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