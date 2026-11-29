"use client";

import { useState } from "react";
import Link from "next/link";
import { BottomNav } from "@/components/nav/BottomNav";
import {
  BASELINE_FATSECRET_TARGETS,
  BASELINE_FOODS,
  calculateNutritionTargets,
  type NutritionResult,
  type Objetivo,
  type Sexo,
} from "@/lib/domain/nutrition";

const EQUIPOS_DEFAULT = [
  "Barra",
  "Mancuernas",
  "Poleas",
  "Máquina Smith",
  "Prensa / Hack",
  "Máquinas guiadas",
];

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    usarImportado: boolean;
    mifflin: NutritionResult;
  } | null>(null);

  // Valores iniciales equilibrados con tu rutina (5 días) y tu diario FatSecret
  const [edad, setEdad] = useState(22);
  const [sexo, setSexo] = useState<Sexo>("masculino");
  const [estaturaCm, setEstaturaCm] = useState(175);
  const [pesoKg, setPesoKg] = useState(74);
  const [objetivo, setObjetivo] = useState<Objetivo>("masa");
  const [metaMedible, setMetaMedible] = useState("Ganar masa muscular limpia y progresar cargas");
  const [fechaMeta, setFechaMeta] = useState("2027-05-01");
  const [experiencia, setExperiencia] = useState<"principiante" | "intermedio" | "avanzado">("intermedio");
  const [diasPorSemana, setDiasPorSemana] = useState(5);
  const [minutosPorSesion, setMinutosPorSesion] = useState(60);
  const [lugar, setLugar] = useState("Gimnasio comercial");
  const [equipoText, setEquipoText] = useState(EQUIPOS_DEFAULT.join(", "));
  const [lesiones, setLesiones] = useState("");
  const [alimentosText, setAlimentosText] = useState(BASELINE_FOODS.join(", "));
  const [excluidosText, setExcluidosText] = useState("");
  const [vecesCocina, setVecesCocina] = useState(3);
  const [usarImportado, setUsarImportado] = useState(true);

  const previewMifflin = calculateNutritionTargets({
    edad: Number(edad) || 22,
    sexo,
    estatura_cm: Number(estaturaCm) || 175,
    peso_kg: Number(pesoKg) || 74,
    dias_por_semana: Number(diasPorSemana) || 5,
    objetivo,
  });

  function splitList(text: string): string[] {
    return text
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }

  async function handleSave() {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          edad,
          sexo,
          estatura_cm: estaturaCm,
          peso_inicial_kg: pesoKg,
          objetivo,
          meta_medible: metaMedible,
          fecha_meta: fechaMeta,
          experiencia,
          dias_por_semana: diasPorSemana,
          minutos_por_sesion: minutosPorSesion,
          lugar_entrenamiento: lugar,
          equipo: splitList(equipoText),
          lesiones,
          alimentos_habituales: splitList(alimentosText),
          alimentos_excluidos: splitList(excluidosText),
          veces_que_cocina_por_semana: vecesCocina,
          usar_calculo_importado: usarImportado,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo guardar el perfil.");
        setSaving(false);
        return;
      }

      setSavedResult({
        usarImportado,
        mifflin: data.calculo_mifflin,
      });
      setStep(4);
    } catch {
      setError("Error de conexión al guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-5">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Paso {step} de 4
          </p>
          <h1 className="text-2xl font-semibold text-white">Configura tu perfil</h1>
        </div>

        {/* Barra de progreso */}
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-1.5 rounded-full ${s <= step ? "bg-white" : "bg-neutral-800"}`}
            />
          ))}
        </div>

        {step === 1 && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
            <h2 className="font-medium text-white">1. Datos físicos</h2>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-sm text-neutral-300">
                Edad
                <input
                  type="number"
                  value={edad}
                  onChange={(e) => setEdad(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Sexo
                <select
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value as Sexo)}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                >
                  <option value="masculino">Masculino</option>
                  <option value="femenino">Femenino</option>
                </select>
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Estatura (cm)
                <input
                  type="number"
                  step="0.5"
                  value={estaturaCm}
                  onChange={(e) => setEstaturaCm(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Peso actual (kg)
                <input
                  type="number"
                  step="0.1"
                  value={pesoKg}
                  onChange={(e) => setPesoKg(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>
            </div>

            <button
              onClick={() => setStep(2)}
              className="w-full h-12 rounded-xl bg-white text-black font-medium"
            >
              Continuar
            </button>
          </section>
        )}

        {step === 2 && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
            <h2 className="font-medium text-white">2. Meta y entrenamiento</h2>

            <div className="grid grid-cols-3 gap-2">
              {(["masa", "grasa", "resistencia"] as Objetivo[]).map((obj) => (
                <button
                  key={obj}
                  type="button"
                  onClick={() => setObjetivo(obj)}
                  className={`h-11 rounded-xl border text-sm capitalize ${
                    objetivo === obj
                      ? "bg-white text-black border-white font-medium"
                      : "bg-neutral-950 text-neutral-300 border-neutral-800"
                  }`}
                >
                  {obj}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-sm text-neutral-300">
              Meta medible
              <input
                type="text"
                value={metaMedible}
                onChange={(e) => setMetaMedible(e.target.value)}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1 text-sm text-neutral-300">
                Fecha meta
                <input
                  type="date"
                  value={fechaMeta}
                  onChange={(e) => setFechaMeta(e.target.value)}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Experiencia
                <select
                  value={experiencia}
                  onChange={(e) =>
                    setExperiencia(e.target.value as "principiante" | "intermedio" | "avanzado")
                  }
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                >
                  <option value="principiante">Principiante</option>
                  <option value="intermedio">Intermedio</option>
                  <option value="avanzado">Avanzado</option>
                </select>
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Días / semana
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={diasPorSemana}
                  onChange={(e) => setDiasPorSemana(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>

              <label className="space-y-1 text-sm text-neutral-300">
                Minutos / sesión
                <input
                  type="number"
                  min={20}
                  max={180}
                  value={minutosPorSesion}
                  onChange={(e) => setMinutosPorSesion(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
                />
              </label>
            </div>

            <label className="block space-y-1 text-sm text-neutral-300">
              Lugar de entrenamiento
              <input
                type="text"
                value={lugar}
                onChange={(e) => setLugar(e.target.value)}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <label className="block space-y-1 text-sm text-neutral-300">
              Equipo disponible (separado por comas)
              <input
                type="text"
                value={equipoText}
                onChange={(e) => setEquipoText(e.target.value)}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <label className="block space-y-1 text-sm text-neutral-300">
              Lesiones o molestias (opcional)
              <input
                type="text"
                value={lesiones}
                onChange={(e) => setLesiones(e.target.value)}
                placeholder="Ej. molestia en hombro derecho"
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setStep(1)}
                className="h-12 rounded-xl border border-neutral-700 text-neutral-200"
              >
                Atrás
              </button>
              <button
                onClick={() => setStep(3)}
                className="h-12 rounded-xl bg-white text-black font-medium"
              >
                Continuar
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
            <h2 className="font-medium text-white">3. Alimentación y cálculo</h2>

            <label className="block space-y-1 text-sm text-neutral-300">
              Alimentos habituales (pre-cargados de tu PDF FatSecret)
              <textarea
                rows={4}
                value={alimentosText}
                onChange={(e) => setAlimentosText(e.target.value)}
                className="w-full rounded-xl bg-neutral-950 border border-neutral-800 p-3 text-sm text-white"
              />
            </label>

            <label className="block space-y-1 text-sm text-neutral-300">
              Alimentos excluidos (separados por comas)
              <input
                type="text"
                value={excluidosText}
                onChange={(e) => setExcluidosText(e.target.value)}
                placeholder="Ej. mariscos, brócoli"
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <label className="block space-y-1 text-sm text-neutral-300">
              Veces que cocinas por semana (≤ 3 activa preparaciones por lote)
              <input
                type="number"
                min={1}
                max={14}
                value={vecesCocina}
                onChange={(e) => setVecesCocina(Number(e.target.value))}
                className="w-full h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-white"
              />
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-neutral-800 bg-neutral-950 p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={usarImportado}
                onChange={(e) => setUsarImportado(e.target.checked)}
                className="mt-1 h-4 w-4 accent-white"
              />
              <span className="text-sm text-neutral-300">
                <strong className="text-white block">
                  Usar mis cálculos actuales de FatSecret (3,144 kcal)
                </strong>
                149 g proteína · 78 g grasa · 485 g carbohidratos. Si lo desmarcas,
                se usará Mifflin-St Jeor ({previewMifflin.calorias.valor} kcal).
              </span>
            </label>

            {error && (
              <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setStep(2)}
                className="h-12 rounded-xl border border-neutral-700 text-neutral-200"
              >
                Atrás
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="h-12 rounded-xl bg-white text-black font-medium disabled:opacity-50"
              >
                {saving ? "Guardando..." : "Guardar y calcular"}
              </button>
            </div>
          </section>
        )}

        {step === 4 && savedResult && (
          <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 space-y-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-widest text-neutral-400">
                Objetivo guardado en Supabase
              </p>
              <h2 className="text-xl font-semibold text-white">
                Tus números diarios
              </h2>
            </div>

            {savedResult.usarImportado && (
              <div className="rounded-xl border border-neutral-700 bg-neutral-950 p-4 space-y-1">
                <p className="text-xs text-neutral-400">Plan activo (FatSecret importado)</p>
                <p className="text-lg font-semibold text-white">
                  {BASELINE_FATSECRET_TARGETS.calorias} kcal ·{" "}
                  {BASELINE_FATSECRET_TARGETS.proteina_g}g P ·{" "}
                  {BASELINE_FATSECRET_TARGETS.grasa_g}g G ·{" "}
                  {BASELINE_FATSECRET_TARGETS.carbohidratos_g}g C
                </p>
                <p className="text-xs text-neutral-400">
                  Debajo tienes la referencia calculada en código con Mifflin-St Jeor para comparar.
                </p>
              </div>
            )}

            <div className="space-y-3">
              {[
                { label: "TMB (Reposo)", data: savedResult.mifflin.tmb },
                { label: "Gasto diario (TDEE)", data: savedResult.mifflin.tdee },
                { label: "Calorías objetivo", data: savedResult.mifflin.calorias },
                { label: "Proteína", data: savedResult.mifflin.proteina_g },
                { label: "Grasa", data: savedResult.mifflin.grasa_g },
                { label: "Carbohidratos", data: savedResult.mifflin.carbohidratos_g },
              ].map(({ label, data }) => (
                <div
                  key={label}
                  className="rounded-xl border border-neutral-800 bg-neutral-950 p-3.5 space-y-1"
                >
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-white">{label}</span>
                    <span className="text-base font-semibold text-white">
                      {data.valor} {data.unidad}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-neutral-400">{data.formula}</p>
                  <p className="text-xs text-neutral-300">{data.explicacion}</p>
                </div>
              ))}
            </div>

            <Link
              href="/hoy"
              className="flex items-center justify-center w-full h-12 rounded-xl bg-white text-black font-medium"
            >
              Ir a Hoy
            </Link>
          </section>
        )}
      </main>
    </div>
  );
}