import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

type Variant = "primary" | "default" | "ghost" | "danger";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "md" | "sm";
  icon?: ReactNode;
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    "border-primary text-primary bg-primary/10 hover:bg-primary/20 hover:shadow-[0_0_12px_var(--primary-glow)]",
  default: "border-line text-body hover:border-white/30 hover:text-active hover:bg-white/[0.04]",
  ghost: "border-transparent text-muted hover:text-active hover:bg-white/[0.04]",
  danger: "border-danger/60 text-danger hover:bg-danger/10 hover:shadow-[0_0_12px_var(--danger-glow)]",
};

/** Line-style button. 36px (md) / 32px (sm) high, per design.md §7. */
export function HudButton({ variant = "default", size = "md", icon, loading, className, children, disabled, ...rest }: Props) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 border font-medium uppercase tracking-[0.16em] transition-[background,box-shadow,color,border-color] duration-150",
        "disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
        size === "md" ? "h-9 px-4 text-[11px]" : "h-8 px-3 text-[10px]",
        variants[variant],
        className,
      )}
    >
      {loading ? <span className="size-3 animate-spin rounded-full border border-current border-t-transparent" /> : icon}
      {children}
    </button>
  );
}
