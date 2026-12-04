import { useId } from "react";
import { cx } from "./cx";

interface Props {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** Line-style toggle: 1px track, hollow square knob that glows when on. */
export function HudSwitch({ label, description, checked, onChange, disabled }: Props) {
  const id = useId();
  return (
    <div className={cx("flex items-start justify-between gap-6 py-1", disabled && "opacity-50")}>
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm text-active">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative mt-0.5 h-5 w-10 shrink-0 border transition-colors",
          checked ? "border-primary bg-primary/15 shadow-[0_0_10px_var(--primary-glow)]" : "border-line bg-black/40",
        )}
      >
        <span
          className={cx(
            "absolute top-1/2 size-3 -translate-y-1/2 border transition-[left,background]",
            checked ? "left-[calc(100%-16px)] border-primary bg-primary" : "left-1 border-muted",
          )}
        />
      </button>
    </div>
  );
}
