import { cx } from "./cx";

type Variant = "primary" | "success" | "warning" | "danger" | "neutral";

const color: Record<Variant, string> = {
  primary: "text-primary [text-shadow:0_0_10px_var(--primary-glow)]",
  success: "text-success [text-shadow:0_0_10px_var(--success-glow)]",
  warning: "text-warning [text-shadow:0_0_10px_var(--warning-glow)]",
  danger: "text-danger [text-shadow:0_0_10px_var(--danger-glow)]",
  neutral: "text-active",
};

/** design.md Prompt 3 <HudMetricLabel>: tracked title over a large mono readout. */
export function HudMetric({ label, value, unit, variant = "neutral", sub }: { label: string; value: string | number; unit?: string; variant?: Variant; sub?: string }) {
  return (
    <div className="hud-card flex min-w-0 flex-col gap-2 px-5 py-4">
      <span className="hud-label truncate">{label}</span>
      <span className={cx("truncate font-mono text-2xl font-bold leading-8", color[variant])}>
        {value}
        {unit && <span className="ml-1.5 text-sm font-medium text-muted">{unit}</span>}
      </span>
      {sub && <span className="truncate font-mono text-[11px] text-muted">{sub}</span>}
    </div>
  );
}
