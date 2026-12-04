import { useId, type InputHTMLAttributes } from "react";
import { cx } from "./cx";

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

/** Labelled 36px input with a cyan focus line (design.md §7, §9.7). */
export function HudInput({ label, hint, error, className, id, ...rest }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="hud-label">
        {label}
      </label>
      <input
        {...rest}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          "h-9 w-full border bg-black/40 px-3 text-sm text-active placeholder:text-muted/70 outline-none transition-[border-color,box-shadow]",
          "focus:border-primary focus:shadow-[0_0_0_1px_var(--primary),0_0_10px_var(--primary-glow)] focus-visible:outline-none",
          "read-only:cursor-default read-only:text-body read-only:bg-white/[0.02]",
          error ? "border-danger/70" : "border-line hover:border-white/25",
        )}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
