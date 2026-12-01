"use client";

import { useEffect, useState } from "react";
import { Check, RefreshCw, ShoppingCart, Sparkles, Utensils } from "lucide-react";
import { BottomNav } from "@/components/nav/BottomNav";
import { NutritionChatTracker } from "@/components/meal/NutritionChatTracker";
import type { MealPlanJson, ShoppingSection } from "@/lib/schemas/meal";

interface MealPlanRecord {
  id: string;
  version: number;
  vigente_desde: string;
  json_menu: MealPlanJson;
  lista_compras: ShoppingSection[];
}

interface NutritionTarget {
  calorias: number;
  proteina_g: number;
  grasa_g: number;
  carbohidratos_g: number;
}

export default function MenuPage() {
  const [plan, setPlan] = useState<MealPlanRecord | null>(null);
  const [target, setTarget] = useState<NutritionTarget | null>(null);
  const [tab, setTab] = useState<"ia" | "menu" | "super">("ia");
  const [dayIdx, setDayIdx] = useState(0);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [openSwaps, setOpenSwaps] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [busyMode, setBusyMode] = useState<"baseline" | "gemini" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/meal/generate")
      .then((r) => r.json())
      .then((d) => {
        setPlan(d.plan ?? null);
        setTarget(d.nutrition_target ?? null);
      })
      .catch(() => setError("No se pudo cargar tu menú."))
      .finally(() => setLoading(false));
  }, []);

  async function generateMenu(mode: "baseline" | "gemini") {
    setError(null);
    setBusyMode(mode);
    try {
      const res = await fetch("/api/meal/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo generar el menú.");
        return;
      }
      setPlan(data.plan);
      if (data.nutrition_target) setTarget(data.nutrition_target);
      setDayIdx(0);
      setTab("menu");
    } catch {
      setError("Error de red al generar el menú.");
    } finally {
      setBusyMode(null);
    }
  }

  function toggleSuperItem(key: string) {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const currentDay = plan?.json_menu.dias[dayIdx];

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 pb-24">
      <BottomNav />
      <main className="max-w-lg mx-auto p-4 space-y-4">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-widest text-neutral-400">
            Nutrición diaria y semanal
          </p>
          <h1 className="text-2xl font-semibold text-white">Menú & Macros</h1>
        </div>

        {/* 3 pestañas: Coach IA / Menú / Súper */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setTab("ia")}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "ia"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Coach IA
          </button>
          <button
            onClick={() => setTab("menu")}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "menu"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <Utensils className="w-4 h-4" />
            Menú
          </button>
          <button
            onClick={() => setTab("super")}
            className={`h-11 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 ${
              tab === "super"
                ? "bg-white text-black border-white"
                : "bg-neutral-900 text-neutral-300 border-neutral-800"
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            Súper
          </button>
        </div>

        {tab === "ia" && <NutritionChatTracker />}

        {tab !== "ia" && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={() => generateMenu("baseline")}
                disabled={busyMode !== null}
                className="h-12 rounded-xl bg-white text-black font-medium text-sm px-4 disabled:opacity-50"
              >
                {busyMode === "baseline"
                  ? "Cargando FatSecret..."
                  : "Cargar mi menú FatSecret"}
              </button>
              <button
                onClick={() => generateMenu("gemini")}
                disabled={busyMode !== null}
                className="h-12 rounded-xl border border-neutral-700 bg-neutral-900 text-white font-medium text-sm px-4 disabled:opacity-50"
              >
                {busyMode === "gemini"
                  ? "Generando y validando ±5%..."
                  : "Generar menú con Gemini"}
              </button>
            </div>

            {error && (
              <p className="text-sm text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            {loading ? (
              <p className="text-sm text-neutral-400">Cargando menú...</p>
            ) : !plan ? (
              <div className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-5 text-sm text-neutral-400">
                Aún no tienes un menú activo. Carga tu menú base de FatSecret
                (3,144 kcal) o genera uno nuevo con Gemini ajustado a tus
                alimentos.
              </div>
            ) : (
              <>
                {tab === "menu" && currentDay && (
                  <div className="space-y-4">
                    {plan.json_menu.modo_batch_cooking &&
                      plan.json_menu.guia_preparacion_lotes &&
                      plan.json_menu.guia_preparacion_lotes.length > 0 && (
                        <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2">
                          <p className="text-xs uppercase tracking-wider text-neutral-400">
                            Preparación por lotes (≤ 3 veces/semana)
                          </p>
                          <ul className="list-disc pl-4 space-y-1 text-xs text-neutral-300">
                            {plan.json_menu.guia_preparacion_lotes.map(
                              (step, i) => (
                                <li key={i}>{step}</li>
                              )
                            )}
                          </ul>
                        </section>
                      )}

                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {plan.json_menu.dias.map((d, idx) => (
                        <button
                          key={d.dia}
                          onClick={() => setDayIdx(idx)}
                          className={`px-3.5 h-10 rounded-xl text-xs whitespace-nowrap border ${
                            idx === dayIdx
                              ? "bg-white text-black border-white font-medium"
                              : "bg-neutral-900 text-neutral-300 border-neutral-800"
                          }`}
                        >
                          {d.dia}
                        </button>
                      ))}
                    </div>

                    <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        <span>
                          {currentDay.dia} · v{plan.version}
                        </span>
                        {target && (
                          <span>Meta: {target.calorias} kcal (±5%)</span>
                        )}
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                          <p className="text-[11px] text-neutral-400">Kcal</p>
                          <p className="text-sm font-semibold text-white">
                            {currentDay.total_calorias}
                          </p>
                        </div>
                        <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                          <p className="text-[11px] text-neutral-400">Prot</p>
                          <p className="text-sm font-semibold text-white">
                            {currentDay.total_proteina_g}g
                          </p>
                        </div>
                        <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                          <p className="text-[11px] text-neutral-400">Carbs</p>
                          <p className="text-sm font-semibold text-white">
                            {currentDay.total_carbohidratos_g}g
                          </p>
                        </div>
                        <div className="rounded-xl bg-neutral-950 border border-neutral-800 py-2">
                          <p className="text-[11px] text-neutral-400">Grasa</p>
                          <p className="text-sm font-semibold text-white">
                            {currentDay.total_grasa_g}g
                          </p>
                        </div>
                      </div>
                    </section>

                    {currentDay.comidas.map((meal, idx) => {
                      const swapKey = `${currentDay.dia}-${idx}`;
                      return (
                        <article
                          key={swapKey}
                          className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-3"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-semibold text-white">
                              {meal.nombre}
                            </h3>
                            <span className="text-xs text-neutral-300">
                              {meal.calorias} kcal · {meal.proteina_g}P /{" "}
                              {meal.carbohidratos_g}C / {meal.grasa_g}G
                            </span>
                          </div>

                          <ul className="divide-y divide-neutral-800/80 text-xs">
                            {meal.ingredientes.map((ing, i) => (
                              <li
                                key={`${ing.alimento}-${i}`}
                                className="py-1.5 flex items-center justify-between gap-2"
                              >
                                <span className="text-neutral-200">
                                  {ing.alimento}{" "}
                                  <span className="text-neutral-400">
                                    ({ing.gramos} g)
                                  </span>
                                </span>
                                <span className="text-neutral-400 whitespace-nowrap">
                                  {Math.round(ing.calorias)} kcal
                                </span>
                              </li>
                            ))}
                          </ul>

                          <button
                            type="button"
                            onClick={() =>
                              setOpenSwaps((p) => ({
                                ...p,
                                [swapKey]: !p[swapKey],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            {openSwaps[swapKey]
                              ? "Ocultar reemplazos"
                              : "Ver reemplazo con macros similares"}
                          </button>

                          {openSwaps[swapKey] && (
                            <div className="rounded-xl bg-neutral-950 border border-neutral-800 p-3 space-y-1.5 text-xs">
                              {meal.reemplazos.map((rep, rIdx) => (
                                <div key={rIdx}>
                                  <p className="text-white">{rep.opcion}</p>
                                  <p className="text-neutral-400">
                                    {rep.nota_macros}
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                {tab === "super" && (
                  <div className="space-y-3">
                    {(plan.lista_compras || plan.json_menu.lista_compras).map(
                      (sec) => (
                        <section
                          key={sec.seccion}
                          className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-2.5"
                        >
                          <h3 className="text-sm font-semibold text-white">
                            {sec.seccion}
                          </h3>
                          <div className="space-y-2">
                            {sec.items.map((item, i) => {
                              const key = `${sec.seccion}-${i}`;
                              const done = Boolean(checkedItems[key]);
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => toggleSuperItem(key)}
                                  className={`w-full text-left flex items-center gap-3 rounded-xl px-3 py-2.5 border text-sm transition ${
                                    done
                                      ? "bg-neutral-950 border-neutral-800 text-neutral-500 line-through"
                                      : "bg-neutral-950 border-neutral-800 text-neutral-200"
                                  }`}
                                >
                                  <span
                                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                      done
                                        ? "bg-white text-black border-white"
                                        : "border-neutral-600"
                                    }`}
                                  >
                                    {done && <Check className="w-3.5 h-3.5" />}
                                  </span>
                                  <span>{item}</span>
                                </button>
                              );
                            })}
                          </div>
                        </section>
                      )
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}