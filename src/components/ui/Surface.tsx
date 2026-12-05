import type { ButtonHTMLAttributes, ReactNode } from "react";

export function SectionCard({
  children,
  className = "",
  elevated = false,
}: {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  return (
    <section
      className={`rounded-3xl p-5 ${
        elevated ? "bg-[var(--surface-2)]" : "bg-[var(--surface-1)]"
      } ${className}`}
    >
      {children}
    </section>
  );
}

export function MetricTile({
  label,
  value,
  sublabel,
  accent = "default",
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: "default" | "success" | "warning" | "danger" | "info";
}) {
  const accentClass = {
    default: "text-white",
    success: "text-[var(--accent-success)]",
    warning: "text-[var(--accent-warning)]",
    danger: "text-[var(--accent-danger)]",
    info: "text-[var(--accent-info)]",
  }[accent];

  return (
    <div className="rounded-2xl bg-[var(--surface-2)] px-4 py-3.5">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
        {label}
      </p>
      <p className={`metric-num mt-1 text-2xl font-bold leading-none ${accentClass}`}>
        {value}
      </p>
      {sublabel ? (
        <p className="mt-1.5 text-xs text-[var(--ink-tertiary)]">{sublabel}</p>
      ) : null}
    </div>
  );
}

export function PillButton({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost";
}) {
  const styles = {
    primary:
      "bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold hover:opacity-90",
    secondary:
      "bg-[var(--surface-3)] text-white font-medium hover:bg-neutral-700/80",
    ghost:
      "bg-transparent text-[var(--ink-secondary)] hover:text-white font-medium",
  }[variant];

  return (
    <button
      {...props}
      className={`tactile inline-flex items-center justify-center gap-2 rounded-full px-5 min-h-[44px] text-sm disabled:opacity-40 disabled:pointer-events-none ${styles} ${className}`}
    >
      {children}
    </button>
  );
}