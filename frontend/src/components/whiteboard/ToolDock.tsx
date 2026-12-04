import { Brush, Eraser, Hand, Highlighter, Maximize2, Minus, MousePointer2, PenLine, Plus, Redo2, Undo2 } from "lucide-react";
import type { ReactNode } from "react";
import { cx } from "../hud/cx";
import { useWB } from "./context";
import { GButton } from "./glass";
import type { PenTool, Tool } from "./types";
import { INK, PEN_SIZES } from "./util";

const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: "select", label: "Select", key: "V", icon: <MousePointer2 size={18} /> },
  { tool: "hand", label: "Pan", key: "H", icon: <Hand size={18} /> },
];
const PENS: { tool: PenTool | "eraser"; label: string; key: string; icon: ReactNode }[] = [
  { tool: "pen", label: "Pen", key: "P", icon: <PenLine size={18} /> },
  { tool: "marker", label: "Marker", key: "B", icon: <Brush size={18} /> },
  { tool: "highlighter", label: "Highlighter", key: "I", icon: <Highlighter size={18} /> },
  { tool: "eraser", label: "Eraser", key: "E", icon: <Eraser size={18} /> },
];

const Divider = () => <span className="mx-1 h-6 w-px shrink-0 bg-white/10" aria-hidden />;

interface Props {
  onUndo: () => void;
  onRedo: () => void;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onResetZoom: () => void;
}

export function ToolDock({ onUndo, onRedo, onZoom, onFit, onResetZoom }: Props) {
  const { tool, setTool, pen, setPen, store, viewport } = useWB();
  const penTool: PenTool = tool === "marker" || tool === "highlighter" ? tool : "pen";
  const style = pen[penTool];
  const drawing = tool === "pen" || tool === "marker" || tool === "highlighter";
  const status = store.status;

  return (
    <div className="flex items-center gap-1 px-2 py-2">
      {TOOLS.map((t) => (
        <GButton key={t.tool} label={t.label} shortcut={t.key} active={tool === t.tool} onClick={() => setTool(t.tool)}>
          {t.icon}
        </GButton>
      ))}
      <Divider />
      {PENS.map((t) => (
        <GButton key={t.tool} label={t.label} shortcut={t.key} active={tool === t.tool} onClick={() => setTool(t.tool)}>
          <span className="relative">
            {t.icon}
            {t.tool !== "eraser" && (
              <span className="absolute -bottom-1.5 left-1/2 h-[3px] w-4 -translate-x-1/2 rounded-full" style={{ background: pen[t.tool].color }} />
            )}
          </span>
        </GButton>
      ))}

      <div className={cx("flex items-center gap-1 overflow-hidden transition-[max-width,opacity] duration-300", drawing ? "max-w-[520px] opacity-100" : "max-w-0 opacity-0")}
        aria-hidden={!drawing} inert={!drawing}>
        <Divider />
        <div className="flex items-center gap-1" role="radiogroup" aria-label={`${penTool} colour`}>
          {INK.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={style.color === c} aria-label={`Colour ${c}`} title={c}
              onClick={() => setPen(penTool, { color: c })}
              className={cx("size-[22px] shrink-0 rounded-full border border-white/25 transition-transform hover:scale-110",
                style.color === c && "ring-2 ring-white/90 ring-offset-2 ring-offset-[#1c1f28]")}
              style={{ background: c }} />
          ))}
          <label className="relative ml-0.5 flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-full"
            style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }} title="Custom colour">
            <input type="color" aria-label="Custom pen colour" className="absolute inset-0 cursor-pointer opacity-0"
              value={style.color} onChange={(e) => setPen(penTool, { color: e.target.value })} />
          </label>
        </div>
        <Divider />
        <div className="flex items-center" role="radiogroup" aria-label="Stroke size">
          {PEN_SIZES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={style.size === s} aria-label={`Size ${s}`} title={`Size ${s}`}
              onClick={() => setPen(penTool, { size: s })}
              className={cx("glass-btn size-8", style.size === s && "!bg-white/15")}>
              <span className="rounded-full bg-white" style={{ width: Math.min(4 + s, 16), height: Math.min(4 + s, 16) }} />
            </button>
          ))}
        </div>
      </div>

      <Divider />
      <GButton label="Undo" shortcut="Ctrl+Z" onClick={onUndo} disabled={!store.canUndo}><Undo2 size={18} /></GButton>
      <GButton label="Redo" shortcut="Ctrl+Shift+Z" onClick={onRedo} disabled={!store.canRedo}><Redo2 size={18} /></GButton>
      <Divider />
      <GButton label="Zoom out" shortcut="Ctrl+-" onClick={() => onZoom(1 / 1.2)} className="size-8"><Minus size={16} /></GButton>
      <button type="button" onClick={onResetZoom} title="Reset zoom (Ctrl+0)" aria-label={`Zoom ${Math.round(viewport.zoom * 100)}%, reset to 100%`}
        className="glass-btn h-8 w-14 font-mono text-xs tabular-nums">
        {Math.round(viewport.zoom * 100)}%
      </button>
      <GButton label="Zoom in" shortcut="Ctrl+=" onClick={() => onZoom(1.2)} className="size-8"><Plus size={16} /></GButton>
      <GButton label="Fit to content" shortcut="Shift+1" onClick={onFit} className="size-8"><Maximize2 size={15} /></GButton>
      <span
        className={cx("ml-1 mr-1.5 size-2 shrink-0 rounded-full", status === "saved" ? "bg-success" : status === "offline" ? "bg-danger" : "animate-pulse bg-warning")}
        title={status === "saved" ? "All changes saved" : status === "offline" ? "Offline: changes will sync when the connection is back" : status === "loading" ? "Loading…" : "Saving…"}
        role="status"
        aria-label={status === "saved" ? "All changes saved" : status === "offline" ? "Offline" : "Saving"}
      />
    </div>
  );
}
