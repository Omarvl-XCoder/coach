"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Sparkles, Trash2 } from "lucide-react";

interface FoodLogItem {
  id: string;
  fecha: string;
  alimento: string;
  porcion: string;
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

interface MacroTotals {
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  added?: FoodLogItem[];
}

function MacroBar({
  label,
  current,
  target,
}: {
  label: string;
  current: number;
  target: number;
}) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((current / safeTarget) * 100));
  const diff = Math.round(target - current);
  const over = diff < 0;

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-neutral-200">{label}</span>
        <span className="text-neutral-300">
          <strong className="text-white">{current}g</strong> / {target}g{" "}
          <span
            className={
              over ? "text-amber-400 font-medium" : "text-neutral-400"
            }
          >
            ({over ? `+${Math.abs(diff)}g extra` : `faltan ${diff}g`})
          </span>
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-neutral-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            over ? "bg-amber-400" : "bg-white"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

const QUICK_PROMPTS = [
  "¿Cómo voy hoy y qué me falta?",
  "¿Qué ceno para completar mis macros sin pasarme?",
];

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function NutritionChatTracker() {
  const [logs, setLogs] = useState<FoodLogItem[]>([]);
  const [totals, setTotals] = useState<MacroTotals>({
    calorias: 0,
    proteina_g: 0,
    carbohidratos_g: 0,
    grasa_g: 0,
  });
  const [target, setTarget] = useState<MacroTotals | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Cuéntame qué comiste hoy (ej. «Desayuné 4 huevos, 2 tortillas y un plátano») y lo sumo automáticamente a tus macros.",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  function toggleMic() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setError(
        "Tu navegador no soporta dictado directo; puedes usar el micrófono de tu teclado."
      );
      return;
    }

    setError(null);
    const rec = new SpeechRec();
    rec.lang = "es-MX";
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setInput(transcript.trim());
    };

    rec.onerror = () => {
      setListening(false);
      setError("No se pudo escuchar el micrófono. Revisa el permiso en tu navegador.");
    };

    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  useEffect(() => {
    let active = true;
    fetch("/api/nutrition/chat")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setLogs(data.logs ?? []);
        setTotals(
          data.totals ?? {
            calorias: 0,
            proteina_g: 0,
            carbohidratos_g: 0,
            grasa_g: 0,
          }
        );
        setTarget(data.target ?? null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function sendMessage(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    setError(null);
    setInput("");
    setSending(true);
    setMessages((prev) => [...prev, { role: "user", text: clean }]);

    try {
      const res = await fetch("/api/nutrition/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo procesar tu mensaje.");
        return;
      }

      setLogs(data.logs ?? []);
      if (data.totals) setTotals(data.totals);
      if (data.target) setTarget(data.target);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.reply,
          added: data.added ?? [],
        },
      ]);
    } catch {
      setError("Error de red al hablar con Coach IA.");
    } finally {
      setSending(false);
    }
  }

  async function handleDeleteLog(id: string) {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/nutrition/chat?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("No se pudo eliminar el registro.");
        return;
      }
      const nextLogs = logs.filter((l) => l.id !== id);
      setLogs(nextLogs);
      setTotals({
        calorias: Math.round(nextLogs.reduce((a, l) => a + Number(l.calorias), 0)),
        proteina_g: Math.round(
          nextLogs.reduce((a, l) => a + Number(l.proteina_g), 0)
        ),
        carbohidratos_g: Math.round(
          nextLogs.reduce((a, l) => a + Number(l.carbohidratos_g), 0)
        ),
        grasa_g: Math.round(nextLogs.reduce((a, l) => a + Number(l.grasa_g), 0)),
      });
    } catch {
      setError("Error de red al eliminar.");
    } finally {
      setDeletingId(null);
    }
  }

  // Datos para el anillo circular de calorías
  const targetKcal = target?.calorias ?? 3000;
  const kcalPct = Math.min(100, Math.round((totals.calorias / Math.max(1, targetKcal)) * 100));
  const kcalDiff = targetKcal - totals.calorias;
  const kcalOver = kcalDiff < 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (kcalPct / 100) * circumference;

  return (
    <div className="space-y-4">
      {/* Panel visual: Anillo de calorías + 3 barras de macros */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/70 p-4 space-y-4">
        <div className="flex items-center gap-4">
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r={radius}
                stroke="#262626"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="50"
                cy="50"
                r={radius}
                stroke={kcalOver ? "#fbbf24" : "#ffffff"}
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-bold text-white leading-none">
                {totals.calorias}
              </span>
              <span className="text-[10px] text-neutral-400 mt-1">
                de {targetKcal} kcal
              </span>
            </div>
          </div>

          <div className="space-y-1 flex-1">
            <p className="text-xs uppercase tracking-wider text-neutral-400">
              Avance de hoy
            </p>
            <p className="text-lg font-semibold text-white">
              {kcalOver
                ? `+${Math.abs(kcalDiff)} kcal arriba`
                : `Faltan ${kcalDiff} kcal`}
            </p>
            <p className="text-xs text-neutral-400">
              {kcalPct}% de tu meta diaria completado.
            </p>
          </div>
        </div>

        {target ? (
          <div className="space-y-3 pt-2 border-t border-neutral-800">
            <MacroBar
              label="Proteína"
              current={totals.proteina_g}
              target={target.proteina_g}
            />
            <MacroBar
              label="Carbohidratos"
              current={totals.carbohidratos_g}
              target={target.carbohidratos_g}
            />
            <MacroBar
              label="Grasa"
              current={totals.grasa_g}
              target={target.grasa_g}
            />
          </div>
        ) : (
          <p className="text-xs text-neutral-400">
            Completa tu perfil en Onboarding para comparar contra tus metas exactas.
          </p>
        )}
      </section>

      {/* Chat con Coach IA */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/60 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sparkles className="w-4 h-4" />
          Chat nutricional IA
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => sendMessage(q)}
              className="text-[11px] px-2.5 py-1.5 rounded-lg bg-neutral-950 border border-neutral-800 text-neutral-300 hover:border-neutral-600"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
                m.role === "user"
                  ? "bg-white text-black ml-8 font-medium"
                  : "bg-neutral-950 border border-neutral-800 text-neutral-200 mr-4"
              }`}
            >
              <p className="whitespace-pre-line">{m.text}</p>
              {m.added && m.added.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-neutral-800">
                  {m.added.map((item) => (
                    <span
                      key={item.id}
                      className="text-[10px] px-2 py-0.5 rounded bg-neutral-800 text-neutral-200"
                    >
                      +{item.alimento} ({item.calorias} kcal)
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          {sending && (
            <p className="text-xs text-neutral-400 animate-pulse">
              Calculando macros y actualizando tu día...
            </p>
          )}
        </div>

        {error && (
          <p className="text-xs text-red-400 bg-red-950/40 border border-red-900 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (listening && recognitionRef.current) {
              recognitionRef.current.stop();
              setListening(false);
            }
            void sendMessage(input);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? "Escuchando... habla ahora"
                : "Ej. Comí 150g pollo, 2 tortillas y 1 plátano..."
            }
            className="flex-1 h-12 rounded-xl bg-neutral-950 border border-neutral-800 px-3 text-sm text-white focus:outline-none focus:border-white"
          />
          <button
            type="button"
            disabled={sending}
            onClick={toggleMic}
            className={`h-12 w-12 rounded-xl border flex items-center justify-center shrink-0 transition ${
              listening
                ? "bg-red-600 border-red-500 text-white animate-pulse"
                : "bg-neutral-950 border-neutral-800 text-neutral-300 hover:text-white"
            }`}
            title={listening ? "Detener dictado" : "Dictar por voz"}
          >
            {listening ? (
              <MicOff className="w-4 h-4" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="h-12 w-12 rounded-xl bg-white text-black flex items-center justify-center shrink-0 disabled:opacity-50"
            title="Enviar"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </section>

      {/* Lista de comidas registradas hoy */}
      <section className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-4 space-y-2.5">
        <h3 className="text-sm font-semibold text-white">
          Registrado hoy ({logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-neutral-400">
            Aún no registras comidas hoy. Escríbele al chat lo que vayas
            comiendo.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-800/80 text-xs">
            {logs.map((item) => (
              <li
                key={item.id}
                className="py-2 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-white font-medium">
                    {item.alimento}{" "}
                    <span className="text-neutral-400 font-normal">
                      ({item.porcion})
                    </span>
                  </p>
                  <p className="text-neutral-400">
                    {item.calorias} kcal · {item.proteina_g}P /{" "}
                    {item.carbohidratos_g}C / {item.grasa_g}G
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => handleDeleteLog(item.id)}
                  className="p-2 rounded-lg border border-neutral-800 text-neutral-400 hover:text-red-400 hover:border-red-900 shrink-0"
                  title="Eliminar registro"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}