"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CircleCheck,
  Copy,
  FileArchive,
  Headphones,
  RefreshCw,
  Smartphone,
  Upload,
} from "lucide-react";
import { readAppleHealthExport, type ImportPhase } from "@/lib/health/export-reader";
import { PillButton, SectionCard } from "@/components/ui/Surface";

interface Props {
  timeZone: string;
  appUrl: string;
  hasIngestToken: boolean;
  onImported?: () => void;
}

type RangeKey = "90" | "365" | "all";

function cutoffDateIso(days: number, timeZone: string): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
}

export function HealthSyncPanel({
  timeZone,
  appUrl,
  hasIngestToken,
  onImported,
}: Props) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"export" | "webhook">("webhook");
  const [range, setRange] = useState<RangeKey>("90");
  const [incluirFc, setIncluirFc] = useState(true);

  const [busy, setBusy] = useState(false);
  const [phaseLabel, setPhaseLabel] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<{
    nuevos: number;
    actualizados: number;
    total: number;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const webhookUrl = `${appUrl.replace(/\/$/, "")}/api/health/ingest`;

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setBusy(true);
    setError(null);
    setSummary(null);
    setProgress(0);
    setPhaseLabel("Leyendo archivo de Apple Salud…");

    try {
      const desde =
        range === "all" ? null : cutoffDateIso(Number(range), timeZone);

      const workouts = await readAppleHealthExport(
        file,
        { desde, incluirFc, timeZone },
        (phase: ImportPhase, fraction: number, found: number) => {
          const pct = Math.min(100, Math.round(fraction * 100));
          if (phase === "entrenos") {
            setPhaseLabel(
              `Buscando entrenamientos (${found} encontrados)…`
            );
            setProgress(incluirFc ? Math.round(pct * 0.45) : Math.round(pct * 0.8));
          } else {
            setPhaseLabel(
              `Extrayendo frecuencia cardiaca (${found.toLocaleString("es-MX")} lecturas)…`
            );
            setProgress(45 + Math.round(pct * 0.4));
          }
        }
      );

      if (workouts.length === 0) {
        setSummary({ nuevos: 0, actualizados: 0, total: 0 });
        setPhaseLabel("");
        setProgress(100);
        return;
      }

      let nuevos = 0;
      let actualizados = 0;
      const batchSize = 100;

      for (let i = 0; i < workouts.length; i += batchSize) {
        const batch = workouts.slice(i, i + batchSize);
        setPhaseLabel(
          `Guardando entrenamientos (${Math.min(i + batch.length, workouts.length)} de ${workouts.length})…`
        );
        const base = incluirFc ? 85 : 80;
        setProgress(
          base +
            Math.round(((i + batch.length) / workouts.length) * (100 - base))
        );

        const res = await fetch("/api/health/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workouts: batch }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Error al guardar lote (${res.status})`);
        }
        nuevos += Number(data.nuevos ?? 0);
        actualizados += Number(data.actualizados ?? 0);
      }

      setSummary({ nuevos, actualizados, total: nuevos + actualizados });
      setPhaseLabel("");
      setProgress(100);
      router.refresh();
      onImported?.();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo procesar el archivo de Apple Salud."
      );
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignora si el navegador bloquea el portapapeles
    }
  }

  const shortcutExample = JSON.stringify(
    {
      tipo: "Fuerza",
      fuente: "Amazfit Active 3",
      kcal: "<Muestras de Active Energy (Value, kcal)>",
      fc_valores: "<Muestras de Heart Rate (Value)>",
      fc_fechas: "<Muestras de Heart Rate (Start Date, ISO 8601)>",
    },
    null,
    2
  );

  const dailyShortcutExample = JSON.stringify(
    {
      fuente: "Amazfit Active 3",
      pasos: "<Steps (Value)>",
      kcal_activas_dia: "<Active Energy (Value, kcal)>",
      fc_reposo: "<Resting Heart Rate (Value)>",
      hrv_ms: "<Heart Rate Variability (Value)>",
      vo2_max: "<VO2 Max (Value)>",
      spo2_pct: "<Blood Oxygen (Value)>",
      sueno_inicios: "<Sleep (Start Date, ISO 8601)>",
      sueno_fines: "<Sleep (End Date, ISO 8601)>",
      sueno_fases: "<Sleep (Value)>",
    },
    null,
    2
  );

  return (
    <SectionCard className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-secondary)]">
            Apple Salud y Fitness
          </p>
          <h2 className="display-title text-xl text-white">
            Sincronizar entrenamientos
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-3 py-1 text-[11px] text-[var(--ink-secondary)]">
          <Headphones className="w-3.5 h-3.5 text-[var(--accent-success)]" />
          Amazfit Active 3 · AirPods
        </span>
      </div>

      {/* Selector de método */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--surface-2)] p-1">
        <button
          type="button"
          onClick={() => setTab("export")}
          className={`tactile flex items-center justify-center gap-1.5 rounded-xl min-h-[40px] text-xs font-semibold ${
            tab === "export"
              ? "bg-white text-black"
              : "text-[var(--ink-secondary)] hover:text-white"
          }`}
        >
          <FileArchive className="w-3.5 h-3.5" />
          Importar archivo
        </button>
        <button
          type="button"
          onClick={() => setTab("webhook")}
          className={`tactile flex items-center justify-center gap-1.5 rounded-xl min-h-[40px] text-xs font-semibold ${
            tab === "webhook"
              ? "bg-white text-black"
              : "text-[var(--ink-secondary)] hover:text-white"
          }`}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Sync automático
        </button>
      </div>

      {tab === "export" ? (
        <div className="space-y-4">
          <ol className="space-y-1.5 text-xs text-[var(--ink-secondary)] list-decimal list-inside">
            <li>
              En tu iPhone abre <strong className="text-white">Salud</strong> → toca tu{" "}
              <strong className="text-white">foto de perfil</strong> (arriba a la derecha).
            </li>
            <li>
              Baja y toca{" "}
              <strong className="text-white">Exportar todos los datos de salud</strong> →
              guárdalo en <strong className="text-white">Archivos</strong>.
            </li>
            <li>
              Selecciona el archivo <code className="text-white">export.zip</code> (o{" "}
              <code className="text-white">export.xml</code>) aquí. Se lee directo en tu
              dispositivo sin subir datos médicos privados.
            </li>
          </ol>

          <div className="space-y-2.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
              Rango a importar
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["90", "Últimos 90 días"],
                  ["365", "Último año"],
                  ["all", "Todo"],
                ] as Array<[RangeKey, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => setRange(key)}
                  className={`tactile rounded-xl min-h-[40px] px-2 text-xs font-medium ${
                    range === key
                      ? "bg-[var(--surface-3)] text-white ring-1 ring-white/25"
                      : "bg-[var(--surface-2)] text-[var(--ink-secondary)] hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2.5 rounded-2xl bg-[var(--surface-2)] px-3.5 py-3 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={incluirFc}
                disabled={busy}
                onChange={(e) => setIncluirFc(e.target.checked)}
                className="h-4 w-4 accent-white rounded"
              />
              <span>
                Incluir curva de frecuencia cardiaca y zonas{" "}
                <span className="text-[var(--ink-secondary)]">
                  (lecturas de AirPods Pro 3 / Apple Watch)
                </span>
              </span>
            </label>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".zip,.xml,application/zip,text/xml,application/xml"
            onChange={handleFileChange}
            className="hidden"
          />

          <PillButton
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="w-full"
          >
            <Upload className="w-4 h-4" />
            {busy ? "Procesando…" : "Seleccionar export.zip o export.xml"}
          </PillButton>

          {busy && (
            <div className="space-y-2 rounded-2xl bg-[var(--surface-2)] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--ink-secondary)]">{phaseLabel}</span>
                <span className="metric-num font-semibold text-white">{progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full rounded-full bg-[var(--accent-success)] transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {summary && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--surface-2)] p-3.5 text-xs">
              <CircleCheck className="w-4 h-4 shrink-0 text-[var(--accent-success)] mt-0.5" />
              <div className="space-y-0.5">
                {summary.total === 0 ? (
                  <p className="text-white font-medium">
                    No se encontraron entrenamientos en ese rango de fechas.
                  </p>
                ) : (
                  <>
                    <p className="text-white font-medium">
                      Importación completada: {summary.nuevos} nuevos
                      {summary.actualizados > 0
                        ? ` · ${summary.actualizados} actualizados`
                        : ""}
                    </p>
                    <p className="text-[var(--ink-secondary)]">
                      Tus sesiones y gráficas de pulso ya están listas abajo.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl bg-[var(--accent-danger)]/15 px-3.5 py-3 text-xs text-[var(--accent-danger)]">
              {error}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4 text-xs text-[var(--ink-secondary)]">
          <p>
            Para que tus entrenos y métricas diarias de tu{" "}
            <strong className="text-white">Amazfit Active 3</strong> (vía Zepp → Apple Salud) o{" "}
            <strong className="text-white">AirPods Pro 3</strong> aparezcan automáticamente,
            conecta tu iPhone a este webhook con un{" "}
            <strong className="text-white">Atajo de iOS</strong> (gratis) o con{" "}
            <strong className="text-white">Health Auto Export</strong>.
          </p>

          {!hasIngestToken && (
            <div className="rounded-2xl bg-[var(--accent-warning)]/15 px-3.5 py-3 text-[var(--accent-warning)]">
              Falta definir la variable{" "}
              <code className="font-mono text-white">HEALTH_INGEST_TOKEN</code>{" "}
              (mínimo 16 caracteres) en Vercel / <code className="font-mono">.env.local</code>{" "}
              para habilitar el webhook.
            </div>
          )}

          <div className="space-y-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em]">
              URL del webhook (POST)
            </p>
            <div className="flex items-center gap-2 rounded-2xl bg-[var(--surface-2)] px-3.5 py-2.5">
              <code className="flex-1 truncate font-mono text-[11px] text-white">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText("url", webhookUrl)}
                className="tactile inline-flex items-center gap-1 rounded-full bg-[var(--surface-3)] px-2.5 py-1 text-[11px] font-medium text-white"
              >
                <Copy className="w-3 h-3" />
                {copiedKey === "url" ? "Copiado" : "Copiar"}
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-white font-semibold">
                <Smartphone className="w-4 h-4 text-[var(--accent-success)]" />
                Atajo de iOS (Gratis y automático)
              </span>
              <button
                type="button"
                onClick={() => copyText("json", shortcutExample)}
                className="tactile inline-flex items-center gap-1 rounded-full bg-[var(--surface-3)] px-2.5 py-1 text-[11px] font-medium text-white"
              >
                <Copy className="w-3 h-3" />
                {copiedKey === "json" ? "Copiado" : "Copiar campos"}
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Abre <strong className="text-white">Atajos → Automatización → + → Entrenamiento</strong>{" "}
                → elige <strong className="text-white">Al finalizar</strong> y{" "}
                <strong className="text-white">Ejecutar inmediatamente</strong>.
              </li>
              <li>
                Agrega 2 acciones <strong className="text-white">Buscar muestras de Salud</strong>{" "}
                (separadas por <strong className="text-white">Nothing</strong>, en los últimos{" "}
                <strong className="text-white">90 minutos</strong>):{" "}
                <strong className="text-white">Heart Rate</strong> y{" "}
                <strong className="text-white">Active Energy (kcal)</strong>.
              </li>
              <li>
                Agrega <strong className="text-white">Obtener contenido de URL</strong> con método{" "}
                <strong className="text-white">POST</strong>, header{" "}
                <code className="font-mono text-white">x-coach-token</code> y cuerpo JSON con estos
                campos (Coach suma calorías, calcula duración y curva de pulso):
              </li>
            </ol>
            <pre className="overflow-x-auto rounded-xl bg-black/70 p-2.5 font-mono text-[10px] text-[var(--ink-secondary)]">
              {shortcutExample}
            </pre>
          </div>

          <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-white font-semibold">
                <Smartphone className="w-4 h-4 text-[var(--accent-info)]" />
                Atajo diario Amazfit Active 3 (sueño, HRV, VO2, pasos)
              </span>
              <button
                type="button"
                onClick={() => copyText("daily", dailyShortcutExample)}
                className="tactile inline-flex items-center gap-1 rounded-full bg-[var(--surface-3)] px-2.5 py-1 text-[11px] font-medium text-white"
              >
                <Copy className="w-3 h-3" />
                {copiedKey === "daily" ? "Copiado" : "Copiar campos"}
              </button>
            </div>
            <p>
              Crea una automatización diaria (ej. 9:00 AM y 10:00 PM) leyendo de{" "}
              <strong className="text-white">Apple Salud</strong> (últimas 24h) con estos campos:
            </p>
            <pre className="overflow-x-auto rounded-xl bg-black/70 p-2.5 font-mono text-[10px] text-[var(--ink-secondary)]">
              {dailyShortcutExample}
            </pre>
          </div>

          <div className="rounded-2xl bg-[var(--surface-2)] p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <Smartphone className="w-4 h-4 text-[var(--accent-info)]" />
              Alternativa: App Health Auto Export (de pago)
            </div>
            <p>
              Automatización <strong className="text-white">REST API</strong> a la URL de arriba,
              header <code className="font-mono text-white">Authorization: Bearer TU_TOKEN</code>,
              formato <strong className="text-white">JSON v2</strong>,{" "}
              <strong className="text-white">Workouts</strong> con Heart Rate activado.
            </p>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
