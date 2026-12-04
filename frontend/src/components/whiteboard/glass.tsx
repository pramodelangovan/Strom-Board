import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Plus } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { cx } from "../hud/cx";

/** Keeps focus (and the text selection) in the text being edited when a tool button is clicked. */
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

type Side = "left" | "right" | "bottom";

interface PanelProps {
  side: Side;
  open: boolean;
  onToggle: () => void;
  label: string;
  /** distance from the screen edges (px), e.g. to clear the board navbar */
  offset: { top?: number; left?: number; right?: number; bottom?: number };
  className?: string;
  children: ReactNode;
}

/** Frosted panel that slides off-screen, leaving a semicircle tab to bring it back. */
export function GlassPanel({ side, open, onToggle, label, offset, className, children }: PanelProps) {
  const style: CSSProperties = { transition: "transform 280ms cubic-bezier(.2,.8,.2,1)" };
  if (side === "left") {
    Object.assign(style, { left: offset.left ?? 12, top: offset.top ?? 64, bottom: offset.bottom ?? 96 });
    if (!open) style.transform = `translateX(calc(-100% - ${(offset.left ?? 12) + 2}px))`;
  } else if (side === "right") {
    Object.assign(style, { right: offset.right ?? 12, top: offset.top ?? 64, bottom: offset.bottom ?? 96 });
    if (!open) style.transform = `translateX(calc(100% + ${(offset.right ?? 12) + 2}px))`;
  } else {
    Object.assign(style, { left: "50%", bottom: offset.bottom ?? 16, transform: "translateX(-50%)" });
    if (!open) style.transform = `translateX(-50%) translateY(calc(100% + ${(offset.bottom ?? 16) + 2}px))`;
  }
  const Icon = side === "left" ? (open ? ChevronLeft : ChevronRight)
    : side === "right" ? (open ? ChevronRight : ChevronLeft)
      : open ? ChevronDown : ChevronUp;
  return (
    <div className="pointer-events-none fixed z-30 flex" style={style}>
      <div className={cx("glass pointer-events-auto flex min-h-0 flex-col", className)} aria-hidden={!open} inert={!open}>
        {children}
      </div>
      <button
        type="button"
        onClick={onToggle}
        onMouseDown={keepFocus}
        className={cx("glass-tab pointer-events-auto", `glass-tab-${side}`)}
        aria-label={open ? `Hide ${label}` : `Show ${label}`}
        title={open ? `Hide ${label}` : `Show ${label}`}
        aria-expanded={open}
      >
        <Icon size={14} strokeWidth={2.2} />
      </button>
    </div>
  );
}

interface BtnProps {
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  shortcut?: string;
}

export function GButton({ label, onClick, active, disabled, className, children, shortcut }: BtnProps) {
  return (
    <button
      type="button"
      className={cx("glass-btn size-9 shrink-0", className)}
      aria-label={label}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={active === undefined ? undefined : active}
      disabled={disabled}
      onMouseDown={keepFocus}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function Section({ title, children, action, collapsible, defaultOpen = true }: {
  title: string; children: ReactNode; action?: ReactNode; collapsible?: boolean; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-white/[0.07] px-4 py-3.5 last:border-b-0">
      <div className="mb-2.5 flex items-center justify-between">
        {collapsible ? (
          <button type="button" onClick={() => setOpen(!open)} className="glass-label flex items-center gap-1 hover:text-white" aria-expanded={open}>
            <ChevronDown size={12} className={cx("transition-transform", !open && "-rotate-90")} /> {title}
          </button>
        ) : (
          <h3 className="glass-label">{title}</h3>
        )}
        {action}
      </div>
      {open && children}
    </section>
  );
}

export function Swatches({ colors, value, onChange, custom = true, label }: {
  colors: string[]; value: string; onChange: (c: string) => void; custom?: boolean; label: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={label}>
      {colors.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c.toLowerCase()}
          aria-label={c === "transparent" ? "No fill" : c}
          title={c === "transparent" ? "No fill" : c}
          onMouseDown={keepFocus}
          onClick={() => onChange(c)}
          className={cx(
            "relative size-6 rounded-full border border-white/20 transition-transform hover:scale-110",
            value.toLowerCase() === c.toLowerCase() && "ring-2 ring-primary ring-offset-2 ring-offset-[#1c1f28]",
          )}
          style={{ background: c === "transparent" ? "repeating-conic-gradient(#555 0 25%, #2a2a2a 0 50%) 50% / 8px 8px" : c }}
        />
      ))}
      {custom && (
        <label className="relative flex size-6 cursor-pointer items-center justify-center rounded-full border border-dashed border-white/30 text-white/70 hover:text-white" title="Custom colour">
          <Plus size={12} />
          <input type="color" aria-label={`${label}: custom colour`} className="absolute inset-0 cursor-pointer opacity-0"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: ReactNode }[]; label: string;
}) {
  return (
    <div className="glass-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.label}
          title={o.label}
          onMouseDown={keepFocus}
          onClick={() => onChange(o.value)}
          className={cx("glass-btn text-xs", value === o.value && "!bg-white/15 !text-white")}
        >
          {o.icon ?? o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="glass-label">{label}</span>
      {children}
    </label>
  );
}
