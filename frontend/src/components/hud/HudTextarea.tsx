import { useId, type TextareaHTMLAttributes } from "react";
import { cx } from "./cx";

interface Props extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function HudTextarea({ label, hint, error, className, id, rows = 3, ...rest }: Props) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={inputId} className="hud-label">
        {label}
      </label>
      <textarea
        {...rest}
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        className={cx(
          "w-full resize-y border bg-black/40 px-3 py-2 text-sm text-active placeholder:text-muted/70 outline-none transition-[border-color,box-shadow]",
          "focus:border-primary focus:shadow-[0_0_0_1px_var(--primary),0_0_10px_var(--primary-glow)] focus-visible:outline-none",
          error ? "border-danger/70" : "border-line hover:border-white/25",
        )}
      />
      {error ? <p className="text-xs text-danger">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}
