import type { ReactNode } from "react";
import { cx } from "./cx";

export type Status = "info" | "success" | "warning" | "danger" | "muted";

const styles: Record<Status, string> = {
  info: "border-info/60 text-info shadow-[0_0_8px_var(--info-glow)]",
  success: "border-success/60 text-success shadow-[0_0_8px_var(--success-glow)]",
  warning: "border-warning/60 text-warning shadow-[0_0_8px_var(--warning-glow)]",
  danger: "border-danger/60 text-danger shadow-[0_0_8px_var(--danger-glow)]",
  muted: "border-line text-muted",
};

/** design.md Prompt 3 <HudStatusBadge>: sharp tag with neon border. */
export function HudStatusBadge({ type = "info", children, dot = true }: { type?: Status; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1.5 border bg-black/30 px-2 font-mono text-[10px] uppercase tracking-[0.16em] whitespace-nowrap",
        styles[type],
      )}
    >
      {dot && <span className="size-1.5 rounded-full border border-current" aria-hidden />}
      {children}
    </span>
  );
}
