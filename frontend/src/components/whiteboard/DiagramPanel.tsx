import {
  AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround,
  AlignStartHorizontal, AlignStartVertical, AlignVerticalSpaceAround, ArrowDownToLine, ArrowUpToLine, Copy, ExternalLink,
  Search, Spline, Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { cx } from "../hud/cx";
import { align, cloneEls, distribute, reorder, withInnerConnectors, type AlignMode } from "./actions";
import { newShape, useWB } from "./context";
import { Field, GButton, Section, Segmented, Swatches } from "./glass";
import { SHAPE_GROUPS, SHAPES, shapeGeom, type ShapeDef } from "./shapes";
import type { Arrow, ConnectorEl, Dash, El, Route, ShapeEl } from "./types";
import { FILLS, INK } from "./util";

const ARROWS: { value: Arrow; label: string }[] = [
  { value: "none", label: "None" },
  { value: "arrow", label: "Arrow" },
  { value: "open", label: "Open arrow" },
  { value: "diamond", label: "Diamond" },
  { value: "circle", label: "Circle" },
];
const ROUTES: { value: Route; label: string }[] = [
  { value: "straight", label: "Straight" },
  { value: "orthogonal", label: "Elbow" },
  { value: "curved", label: "Curved" },
];
const DASHES: { value: Dash; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "dashed", label: "Dashed" },
  { value: "dotted", label: "Dotted" },
];
const WIDTHS = [1, 2, 3, 4, 6];

export function DiagramPanel() {
  const wb = useWB();
  const { store, selection } = wb;
  const [query, setQuery] = useState("");
  const selected = selection.map((id) => store.get(id)).filter((x): x is El => !!x);
  const shapes = selected.filter((el): el is ShapeEl => el.kind === "shape");
  const connectors = selected.filter((el): el is ConnectorEl => el.kind === "connector");
  const diagram = selected.length === 1 && selected[0].kind === "diagram" ? selected[0] : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? SHAPES.filter((s) => s.label.toLowerCase().includes(q) || s.group.toLowerCase().includes(q)) : SHAPES;
  }, [query]);

  return (
    <div className="flex w-[280px] min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2 px-4 pb-2 pt-4">
        <h2 className="text-[15px] font-semibold text-white">Diagram</h2>
        <button type="button" onClick={() => wb.openDrawio()} className="glass-btn ml-auto h-7 bg-white/[0.06] px-2.5 text-[11px] font-medium"
          title="Open the full draw.io editor and place the diagram on the board">
          <ExternalLink size={13} /> draw.io editor
        </button>
      </header>
      <div className="px-4 pb-2">
        <label className="relative block">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input className="glass-input w-full pl-8" placeholder="Search shapes" value={query} aria-label="Search shapes"
            onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {selected.length > 0 && <Arrange ids={selection} />}
        {shapes.length > 0 && <ShapeStyle shapes={shapes} />}
        <ConnectorSection selected={connectors} />
        {diagram && (
          <Section title="draw.io diagram">
            <button type="button" onClick={() => wb.openDrawio(diagram.id)} className="glass-btn glass-btn-primary h-9 w-full text-xs font-semibold">
              <ExternalLink size={14} /> Edit in draw.io
            </button>
          </Section>
        )}
        {SHAPE_GROUPS.map((group) => {
          const items = filtered.filter((s) => s.group === group);
          if (!items.length) return null;
          return (
            <Section key={group} title={group} collapsible defaultOpen={group !== "Containers & UML" || !!query}>
              <div className="grid grid-cols-5 gap-1">
                {items.map((s) => <ShapeTile key={s.id} def={s} />)}
              </div>
            </Section>
          );
        })}
        {!filtered.length && <p className="px-4 py-6 text-center text-xs text-white/45">No shapes match “{query}”.</p>}
        <p className="px-4 pb-4 pt-2 text-[11px] leading-relaxed text-white/40">
          Click or drag a shape onto the board. Hover a shape and drag from a blue dot to connect it. Double-click to add text.
        </p>
      </div>
    </div>
  );
}

function ShapeTile({ def }: { def: ShapeDef }) {
  const wb = useWB();
  const g = useMemo(() => {
    const s = 30 / Math.max(def.w, def.h);
    return { w: def.w * s, h: def.h * s, ...shapeGeom(def.id, def.w * s, def.h * s) };
  }, [def]);
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-strom-shape", def.id);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={() => wb.add(newShape(wb.store, def.id, wb.viewCenter()))}
      title={def.label}
      aria-label={`Add ${def.label}`}
      className="glass-btn aspect-square w-full"
    >
      <svg width={36} height={36} viewBox={`-3 -3 ${g.w + 6} ${g.h + 6}`} style={{ overflow: "visible" }}>
        {def.bare ? (
          <text x={g.w / 2} y={g.h / 2 + 4} textAnchor="middle" fontSize={12} fill="currentColor" fontWeight={600}>Aa</text>
        ) : (
          <>
            <path d={g.d} fill="rgba(0,212,255,0.12)" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
            {g.lines && <path d={g.lines} fill="none" stroke="currentColor" strokeWidth={1.3} />}
          </>
        )}
      </svg>
    </button>
  );
}

function ShapeStyle({ shapes }: { shapes: ShapeEl[] }) {
  const { patch } = useWB();
  const d = shapes[0].data;
  const ids = shapes.map((s) => s.id);
  return (
    <Section title={`Shape style · ${shapes.length}`}>
      <div className="flex flex-col gap-3">
        <Field label="Fill"><Swatches label="Fill" colors={FILLS} value={d.fill} onChange={(fill) => patch(ids, { fill })} /></Field>
        <Field label="Line"><Swatches label="Line colour" colors={["transparent", ...INK]} value={d.stroke} onChange={(stroke) => patch(ids, { stroke })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Line width">
            <select className="glass-input" value={d.strokeWidth} onChange={(e) => patch(ids, { strokeWidth: Number(e.target.value) })}>
              {WIDTHS.map((w) => <option key={w} value={w}>{w}px</option>)}
            </select>
          </Field>
          <Field label="Line style">
            <select className="glass-input" value={d.dash} onChange={(e) => patch(ids, { dash: e.target.value })}>
              {DASHES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label={`Opacity · ${Math.round(d.opacity * 100)}%`}>
          <input type="range" min={0.1} max={1} step={0.05} value={d.opacity} className="accent-[var(--primary)]"
            onChange={(e) => patch(ids, { opacity: Number(e.target.value) })} />
        </Field>
        <Field label="Shape">
          <select className="glass-input" value={d.shape} onChange={(e) => patch(ids, { shape: e.target.value })}>
            {SHAPE_GROUPS.map((g) => (
              <optgroup key={g} label={g}>
                {SHAPES.filter((s) => s.group === g).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </optgroup>
            ))}
          </select>
        </Field>
      </div>
    </Section>
  );
}

function ConnectorSection({ selected }: { selected: ConnectorEl[] }) {
  const { tool, setTool, connector, setConnector, patch } = useWB();
  const cur = selected.length ? selected[0].data : connector;
  const ids = selected.map((c) => c.id);
  // edits apply to the selected connectors and become the default for new ones
  const set = (p: Record<string, unknown>) => {
    setConnector(p);
    if (ids.length) patch(ids, p);
  };
  return (
    <Section title={selected.length ? `Connector · ${selected.length} selected` : "Connector"}>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => setTool(tool === "connector" ? "select" : "connector")} aria-pressed={tool === "connector"}
          className={cx("glass-btn h-9 w-full bg-white/[0.05] text-xs font-medium")} title="Connector tool (A)">
          <Spline size={15} /> {tool === "connector" ? "Drawing connectors… (Esc to stop)" : "Draw connector"}
        </button>
        <Segmented<Route> label="Route" value={cur.route} onChange={(route) => set({ route })} options={ROUTES} />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start">
            <select className="glass-input" value={cur.startArrow} onChange={(e) => set({ startArrow: e.target.value })}>
              {ARROWS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="End">
            <select className="glass-input" value={cur.endArrow} onChange={(e) => set({ endArrow: e.target.value })}>
              {ARROWS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
            </select>
          </Field>
          <Field label="Width">
            <select className="glass-input" value={cur.strokeWidth} onChange={(e) => set({ strokeWidth: Number(e.target.value) })}>
              {WIDTHS.map((w) => <option key={w} value={w}>{w}px</option>)}
            </select>
          </Field>
          <Field label="Style">
            <select className="glass-input" value={cur.dash} onChange={(e) => set({ dash: e.target.value })}>
              {DASHES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Colour"><Swatches label="Connector colour" colors={INK} value={cur.stroke} onChange={(stroke) => set({ stroke })} /></Field>
        {selected.length === 1 && (
          <Field label="Label">
            <input key={`${selected[0].id}:${selected[0].data.label}`} className="glass-input" defaultValue={selected[0].data.label} maxLength={200}
              placeholder="Double-click the line to edit too"
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
              onBlur={(e) => e.target.value !== selected[0].data.label && patch(ids, { label: e.target.value })} />
          </Field>
        )}
      </div>
    </Section>
  );
}

const ALIGNS: { mode: AlignMode; label: string; icon: React.ReactNode }[] = [
  { mode: "left", label: "Align left", icon: <AlignStartVertical size={15} /> },
  { mode: "hcenter", label: "Align centres horizontally", icon: <AlignCenterVertical size={15} /> },
  { mode: "right", label: "Align right", icon: <AlignEndVertical size={15} /> },
  { mode: "top", label: "Align top", icon: <AlignStartHorizontal size={15} /> },
  { mode: "vmiddle", label: "Align middles vertically", icon: <AlignCenterHorizontal size={15} /> },
  { mode: "bottom", label: "Align bottom", icon: <AlignEndHorizontal size={15} /> },
];

function Arrange({ ids }: { ids: string[] }) {
  const { store, setSelection } = useWB();
  const many = ids.filter((id) => store.get(id)?.kind !== "connector").length;
  return (
    <Section title={`Arrange · ${ids.length} selected`}>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1">
          <GButton label="Bring to front" shortcut="]" className="size-8" onClick={() => reorder(store, ids, "front")}><ArrowUpToLine size={15} /></GButton>
          <GButton label="Send to back" shortcut="[" className="size-8" onClick={() => reorder(store, ids, "back")}><ArrowDownToLine size={15} /></GButton>
          <GButton label="Duplicate" shortcut="Ctrl+D" className="size-8" onClick={() => {
            const copies = cloneEls(store, withInnerConnectors(store, ids), 24, 24);
            store.put(copies);
            setSelection(copies.map((c) => c.id));
          }}><Copy size={15} /></GButton>
          <GButton label="Delete" shortcut="Del" className="size-8 hover:!text-danger" onClick={() => {
            store.remove(ids);
            setSelection([]);
          }}><Trash2 size={15} /></GButton>
        </div>
        {many >= 2 && (
          <div className="flex flex-wrap gap-1">
            {ALIGNS.map((a) => (
              <GButton key={a.mode} label={a.label} className="size-8" onClick={() => align(store, ids, a.mode)}>{a.icon}</GButton>
            ))}
            <GButton label="Distribute horizontally" className="size-8" disabled={many < 3} onClick={() => distribute(store, ids, "h")}><AlignHorizontalSpaceAround size={15} /></GButton>
            <GButton label="Distribute vertically" className="size-8" disabled={many < 3} onClick={() => distribute(store, ids, "v")}><AlignVerticalSpaceAround size={15} /></GButton>
          </div>
        )}
      </div>
    </Section>
  );
}
