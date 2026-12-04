import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { connectorGeom } from "./connector";
import { newConnector, newShape, newText, useWB } from "./context";
import { ElementView } from "./ElementView";
import { strokeFromPoints, strokeOutline, PEN_LOOK } from "./strokes";
import type { Box, ConnectorData, ConnectorEl, El, End, PenTool, Point, Port, StrokeEl } from "./types";
import {
  boxOf, distToSegment, genId, inside, isConnectable, nearestPort, portPoint, PORTS, rectFrom, screenToWorld, unionBox, zoomAt,
} from "./util";

type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
const ALL_HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const WIDTH_ONLY = new Set(["text", "poll"]);

type Drag =
  | { mode: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { mode: "draw"; tool: PenTool; points: number[][]; pressure: boolean }
  | { mode: "erase"; hits: Set<string> }
  | { mode: "move"; start: Point; originals: El[]; moved: boolean }
  | { mode: "resize"; handle: Handle; start: Point; orig: El }
  | { mode: "marquee"; start: Point; additive: boolean; base: string[] }
  | { mode: "connect"; from: End; cur: Point }
  | { mode: "endpoint"; which: "from" | "to"; orig: ConnectorEl };

interface Live {
  stroke?: { d: string; color: string; opacity: number };
  marquee?: Box;
  temp?: ConnectorData;
  snap?: string | null;
  erasing?: Set<string>;
  eraser?: Point;
}

function moveEl(el: El, dx: number, dy: number, moving: Set<string>): El {
  if (el.kind === "connector") {
    const shift = (end: End): End => (end.id && moving.has(end.id)) || !end.id ? { ...end, x: end.x + dx, y: end.y + dy } : end;
    return { ...el, data: { ...el.data, from: shift(el.data.from), to: shift(el.data.to) } };
  }
  return { ...el, data: { ...el.data, x: el.data.x + dx, y: el.data.y + dy } } as El;
}

function resizeBox(b: Box, h: Handle, dx: number, dy: number, keepRatio: boolean): Box {
  const min = 16;
  let { x, y, w, h: hh } = b;
  if (h.includes("e")) w = Math.max(min, b.w + dx);
  if (h.includes("s")) hh = Math.max(min, b.h + dy);
  if (h.includes("w")) {
    w = Math.max(min, b.w - dx);
    x = b.x + b.w - w;
  }
  if (h.includes("n")) {
    hh = Math.max(min, b.h - dy);
    y = b.y + b.h - hh;
  }
  if (keepRatio && h.length === 2) {
    const s = Math.max(w / b.w, hh / b.h);
    w = b.w * s;
    hh = b.h * s;
    if (h.includes("w")) x = b.x + b.w - w;
    if (h.includes("n")) y = b.y + b.h - hh;
  }
  return { x, y, w, h: hh };
}

function strokeHit(el: StrokeEl, p: Point, radius: number): boolean {
  const d = el.data;
  if (p.x < d.x - radius || p.x > d.x + d.w + radius || p.y < d.y - radius || p.y > d.y + d.h + radius) return false;
  const sx = d.w / d.ow;
  const sy = d.h / d.oh;
  const r = radius + (d.size * PEN_LOOK[d.tool].scale) / 2;
  const pts = d.points;
  for (let i = 0; i < pts.length; i++) {
    const a = { x: d.x + pts[i][0] * sx, y: d.y + pts[i][1] * sy };
    const b = i + 1 < pts.length ? { x: d.x + pts[i + 1][0] * sx, y: d.y + pts[i + 1][1] * sy } : a;
    if (distToSegment(p, a, b) <= r) return true;
  }
  return false;
}

function connectorBox(el: ConnectorEl, els: Map<string, El>): Box {
  const pts = connectorGeom(el.data, els).points;
  return unionBox(pts.map((p) => ({ x: p.x, y: p.y, w: 0, h: 0 })))!;
}

export function boundsOf(el: El, els: Map<string, El>): Box {
  return el.kind === "connector" ? connectorBox(el, els) : boxOf(el)!;
}

export function Canvas() {
  const wb = useWB();
  const { store, tool, viewport: vp, setViewport, selection, setSelection, editingId, setEditingId, pen, connector } = wb;
  const rootRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ dist: number; mid: Point; vp: typeof vp } | null>(null);
  const [live, setLive] = useState<Live>({});
  const [hover, setHover] = useState<string | null>(null);
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const vpRef = useRef(vp);
  vpRef.current = vp;

  const local = useCallback((e: { clientX: number; clientY: number }) => {
    const r = rootRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }, []);
  const world = useCallback((e: { clientX: number; clientY: number }) => {
    const s = local(e);
    return screenToWorld(vpRef.current, s.x, s.y);
  }, [local]);

  /* ---- wheel: scroll pans, ctrl/cmd + scroll (and trackpad pinch) zooms ---------------------- */
  useEffect(() => {
    const node = rootRef.current!;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest(".wb-comment-pop")) return;
      e.preventDefault();
      const s = local(e);
      if (e.ctrlKey || e.metaKey) {
        setViewport((v) => zoomAt(v, v.zoom * Math.exp(-e.deltaY * 0.01), s.x, s.y));
      } else {
        const k = e.deltaMode === 1 ? 16 : 1;
        setViewport((v) => ({ ...v, x: v.x - e.deltaX * k, y: v.y - e.deltaY * k }));
      }
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [local, setViewport]);

  /* ---- hold space to pan ----------------------------------------------------------------- */
  useEffect(() => {
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
    };
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !typing(e.target)) {
        e.preventDefault();
        setSpace(true);
      }
    };
    const up = (e: KeyboardEvent) => e.code === "Space" && setSpace(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  /** Topmost connectable element under the pointer (skipping `exclude`). */
  const connectableAt = (clientX: number, clientY: number, exclude?: string): string | null => {
    for (const node of document.elementsFromPoint(clientX, clientY)) {
      const id = (node as HTMLElement).closest?.("[data-el]")?.getAttribute("data-el");
      if (id && id !== exclude && isConnectable(store.get(id))) return id;
    }
    return null;
  };

  const endAt = (e: { clientX: number; clientY: number }, exclude?: string): End => {
    const p = world(e);
    const id = connectableAt(e.clientX, e.clientY, exclude);
    if (!id) return { x: p.x, y: p.y };
    const box = boxOf(store.get(id)!)!;
    const near = nearestPort(box, p);
    const port: Port | undefined = near.dist < 18 / vpRef.current.zoom ? near.port : undefined;
    const at = port ? portPoint(box, port) : p;
    return { id, port, x: at.x, y: at.y };
  };

  /* ---- pointer down ------------------------------------------------------------------------- */
  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest(".wb-comment-pop")) return;
    if (e.pointerType === "touch") {
      touches.current.set(e.pointerId, local(e));
      if (touches.current.size === 2) {
        // second finger: abandon whatever the first started and pinch instead
        drag.current = null;
        setLive({});
        const [a, b] = [...touches.current.values()];
        pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, vp: vpRef.current };
        return;
      }
    }

    const elNode = target.closest("[data-el]");
    const elId = elNode?.getAttribute("data-el") ?? null;
    if (editingId && elId === editingId) return; // clicks inside the text being edited
    if (editingId) (document.activeElement as HTMLElement | null)?.blur();
    if (wb.openCommentId && !target.closest(`[data-el="${wb.openCommentId}"]`)) wb.setOpenCommentId(null);

    const p = world(e);
    const s = local(e);
    rootRef.current!.setPointerCapture(e.pointerId);

    if (e.button === 1 || space || tool === "hand") {
      e.preventDefault();
      drag.current = { mode: "pan", sx: s.x, sy: s.y, vx: vp.x, vy: vp.y };
      setPanning(true);
      return;
    }
    if (e.button !== 0) return;

    if (tool === "pen" || tool === "marker" || tool === "highlighter") {
      e.preventDefault();
      const pressure = e.pointerType === "pen";
      drag.current = { mode: "draw", tool, points: [[p.x, p.y, pressure ? e.pressure : 0.5]], pressure };
      setSelection([]);
      return;
    }
    if (tool === "eraser") {
      e.preventDefault();
      drag.current = { mode: "erase", hits: new Set() };
      eraseAt(p);
      return;
    }
    if (tool === "connector") {
      e.preventDefault();
      const from = endAt(e);
      drag.current = { mode: "connect", from, cur: p };
      return;
    }

    // select tool
    const handle = target.getAttribute("data-handle") as Handle | null;
    const endHandle = target.getAttribute("data-end") as "from" | "to" | null;
    const port = target.getAttribute("data-port") as Port | null;
    if (port) {
      e.preventDefault();
      const id = target.getAttribute("data-port-el")!;
      const at = portPoint(boxOf(store.get(id)!)!, port);
      drag.current = { mode: "connect", from: { id, port, x: at.x, y: at.y }, cur: p };
      return;
    }
    if (handle && selection.length === 1) {
      e.preventDefault();
      drag.current = { mode: "resize", handle, start: p, orig: store.get(selection[0])! };
      return;
    }
    if (endHandle && selection.length === 1) {
      e.preventDefault();
      drag.current = { mode: "endpoint", which: endHandle, orig: store.get(selection[0]) as ConnectorEl };
      return;
    }
    if (elId && store.get(elId)) {
      if (target.closest("button, input, textarea, select")) return;
      e.preventDefault();
      let ids = selection;
      if (e.shiftKey) {
        ids = selection.includes(elId) ? selection.filter((x) => x !== elId) : [...selection, elId];
        setSelection(ids);
        if (!ids.includes(elId)) return;
      } else if (!selection.includes(elId)) {
        ids = [elId];
        setSelection(ids);
      }
      drag.current = { mode: "move", start: p, originals: ids.map((id) => store.get(id)!).filter(Boolean), moved: false };
      return;
    }
    e.preventDefault();
    drag.current = { mode: "marquee", start: p, additive: e.shiftKey, base: e.shiftKey ? selection : [] };
    if (!e.shiftKey) setSelection([]);
  };

  const eraseAt = (p: Point) => {
    const d = drag.current;
    if (d?.mode !== "erase") return;
    const radius = 8 / vpRef.current.zoom;
    for (const el of store.list()) {
      if (el.kind === "stroke" && !d.hits.has(el.id) && strokeHit(el, p, radius)) d.hits.add(el.id);
    }
    setLive({ erasing: new Set(d.hits), eraser: p });
  };

  /* ---- pointer move ------------------------------------------------------------------------- */
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === "touch" && touches.current.has(e.pointerId)) {
      touches.current.set(e.pointerId, local(e));
      if (pinch.current && touches.current.size >= 2) {
        const [a, b] = [...touches.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const start = pinch.current;
        const zoomed = zoomAt(start.vp, start.vp.zoom * (dist / start.dist), start.mid.x, start.mid.y);
        setViewport({ ...zoomed, x: zoomed.x + mid.x - start.mid.x, y: zoomed.y + mid.y - start.mid.y });
        return;
      }
    }
    const d = drag.current;
    if (!d) {
      if (tool === "select" || tool === "connector") {
        const t = e.target as HTMLElement;
        const portEl = t.getAttribute("data-port-el");
        const id = portEl ?? t.closest("[data-el]")?.getAttribute("data-el") ?? null;
        const next = id && isConnectable(store.get(id)) && id !== editingId ? id : null;
        if (next !== hover) setHover(next);
      }
      if (tool === "eraser") setLive({ eraser: world(e) });
      return;
    }
    const p = world(e);
    switch (d.mode) {
      case "pan": {
        const s = local(e);
        setViewport((v) => ({ ...v, x: d.vx + s.x - d.sx, y: d.vy + s.y - d.sy }));
        break;
      }
      case "draw": {
        const events = "getCoalescedEvents" in e.nativeEvent ? e.nativeEvent.getCoalescedEvents() : [];
        for (const ev of events.length ? events : [e.nativeEvent]) {
          const q = world(ev);
          d.points.push([q.x, q.y, d.pressure ? ev.pressure : 0.5]);
        }
        const style = pen[d.tool];
        setLive({ stroke: { d: strokeOutline(d.points, d.tool, style.size, !d.pressure), color: style.color, opacity: PEN_LOOK[d.tool].opacity } });
        break;
      }
      case "erase":
        eraseAt(p);
        break;
      case "move": {
        const dx = p.x - d.start.x;
        const dy = p.y - d.start.y;
        if (!d.moved && Math.hypot(dx, dy) * vpRef.current.zoom < 3) return;
        d.moved = true;
        const moving = new Set(d.originals.map((o) => o.id));
        store.preview(d.originals.map((o) => moveEl(o, dx, dy, moving)));
        break;
      }
      case "resize": {
        const o = d.orig;
        const b = boxOf(o)!;
        const handle = WIDTH_ONLY.has(o.kind) ? (d.handle.includes("w") ? "w" : "e") : d.handle;
        const nb = resizeBox(b, handle, p.x - d.start.x, p.y - d.start.y, e.shiftKey || o.kind === "stroke" || o.kind === "diagram");
        store.preview([{ ...o, data: { ...o.data, ...nb, ...(WIDTH_ONLY.has(o.kind) ? { h: b.h } : {}) } } as El]);
        break;
      }
      case "marquee": {
        const r = rectFrom(d.start, p);
        const hits = store.list().filter((el) => inside(boundsOf(el, store.els), r)).map((el) => el.id);
        setSelection([...new Set([...d.base, ...hits])]);
        setLive({ marquee: r });
        break;
      }
      case "connect": {
        const to = endAt(e, d.from.id);
        setLive({ temp: { ...connector, from: d.from, to, label: "" }, snap: to.id ?? null });
        break;
      }
      case "endpoint": {
        const end = endAt(e, d.orig.id);
        const other = d.which === "from" ? d.orig.data.to : d.orig.data.from;
        const safe = end.id && end.id === other.id ? { x: end.x, y: end.y } : end; // no self-loops
        store.preview([{ ...d.orig, data: { ...d.orig.data, [d.which]: safe } }]);
        setLive({ snap: safe.id ?? null });
        break;
      }
    }
  };

  /* ---- pointer up --------------------------------------------------------------------------- */
  const onPointerUp = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (pinch.current) {
      if (touches.current.size < 2) pinch.current = null;
      return;
    }
    const d = drag.current;
    drag.current = null;
    setPanning(false);
    if (!d) return;
    switch (d.mode) {
      case "draw": {
        if (d.points.length) {
          const style = pen[d.tool];
          const pts = d.points.length === 1 ? [...d.points, [d.points[0][0] + 0.5, d.points[0][1] + 0.5, d.points[0][2]]] : d.points;
          const el: StrokeEl = { id: genId("w"), kind: "stroke", z: store.maxZ() + 1, data: strokeFromPoints(pts, d.tool, style.color, style.size) };
          store.put([el]);
        }
        break;
      }
      case "erase":
        if (d.hits.size) store.remove([...d.hits]);
        break;
      case "move":
        if (d.moved) {
          const before = new Map(d.originals.map((o) => [o.id, o as El | null]));
          store.put(d.originals.map((o) => store.get(o.id)!).filter(Boolean), before);
        }
        break;
      case "resize":
      case "endpoint": {
        const cur = store.get(d.orig.id);
        if (cur && cur !== d.orig) store.put([cur], new Map([[d.orig.id, d.orig]]));
        break;
      }
      case "connect": {
        const to = endAt(e, d.from.id);
        const len = Math.hypot(to.x - d.from.x, to.y - d.from.y);
        if (len * vpRef.current.zoom > 8 || (to.id && to.id !== d.from.id)) {
          const el = newConnector(store, d.from, to, connector);
          store.put([el]);
          setSelection([el.id]);
        }
        break;
      }
    }
    setLive(tool === "eraser" ? { eraser: world(e) } : {});
  };

  /* ---- double click: edit text / labels / diagrams, or new text on empty canvas -------------- */
  const onDoubleClick = (e: React.MouseEvent) => {
    if (tool !== "select") return;
    const target = e.target as HTMLElement;
    if (target.closest(".wb-comment-pop, button, input, textarea")) return;
    const id = target.closest("[data-el]")?.getAttribute("data-el");
    const el = id ? store.get(id) : undefined;
    if (el) {
      if (["text", "sticky", "shape", "connector"].includes(el.kind)) {
        setSelection([el.id]);
        setEditingId(el.id);
      } else if (el.kind === "diagram") wb.openDrawio(el.id);
      else if (el.kind === "comment") wb.setOpenCommentId(el.id);
      return;
    }
    const t = newText(store, world(e));
    t.data.x += 120;
    t.data.y += 20;
    wb.add(t, { edit: true });
  };

  /* ---- drop a shape from the library --------------------------------------------------------- */
  const onDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes("application/x-strom-shape")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };
  const onDrop = (e: React.DragEvent) => {
    const shape = e.dataTransfer.getData("application/x-strom-shape");
    if (!shape) return;
    e.preventDefault();
    wb.add(newShape(store, shape, world(e)));
  };

  /* ---- render ------------------------------------------------------------------------------- */
  const version = store.getVersion();
  const els = store.list();
  const sel = selection.map((id) => store.get(id)).filter((x): x is El => !!x);
  const single = sel.length === 1 ? sel[0] : null;
  const inv = 1 / vp.zoom;
  const grid = 32 * vp.zoom;

  const cursor =
    panning ? "grabbing" : space || tool === "hand" ? "grab" : tool === "eraser" ? "none"
      : tool === "select" ? "default" : "crosshair";

  const bgStyle: CSSProperties = {
    backgroundSize: `${grid}px ${grid}px, ${grid}px ${grid}px, ${grid * 4}px ${grid * 4}px, ${grid * 4}px ${grid * 4}px`,
    backgroundPosition: `${vp.x}px ${vp.y}px`,
    cursor,
  };

  return (
    <div
      ref={rootRef}
      className="wb-canvas absolute inset-0 touch-none select-none overflow-hidden"
      style={bgStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => tool === "eraser" && !drag.current && setLive({})}
      onDoubleClick={onDoubleClick}
      onDragOver={onDragOver}
      onDrop={onDrop}
      role="application"
      aria-label="Whiteboard canvas"
    >
      <div className="absolute left-0 top-0" style={{ transform: `translate(${vp.x}px, ${vp.y}px) scale(${vp.zoom})`, transformOrigin: "0 0" }}>
        {els.map((el) => (
          <ElementView key={el.id} el={el} editing={editingId === el.id} dimmed={!!live.erasing?.has(el.id)}
            version={el.kind === "connector" ? version : undefined} />
        ))}

        {/* live overlays */}
        {live.stroke && (
          <svg width={1} height={1} className="pointer-events-none absolute overflow-visible">
            <path d={live.stroke.d} fill={live.stroke.color} opacity={live.stroke.opacity} />
          </svg>
        )}
        {live.temp && <TempConnector data={live.temp} />}
        {live.snap && store.get(live.snap) && <SnapOutline box={boxOf(store.get(live.snap)!)!} inv={inv} />}

        {/* selection */}
        {sel.map((el) =>
          el.kind === "connector" ? null : (
            <div key={el.id} className="wb-sel" style={{ ...boxStyle(boundsOf(el, store.els), 4 * inv), borderWidth: 1.5 * inv, borderRadius: 6 * inv }} />
          ),
        )}
        {sel.length > 1 && <div className="wb-sel-group" style={{ ...boxStyle(unionBox(sel.map((el) => boundsOf(el, store.els)))!, 10 * inv), borderWidth: inv }} />}
        {single && single.kind !== "connector" && single.kind !== "comment" && !editingId && (
          <Handles box={boxOf(single)!} inv={inv} only={WIDTH_ONLY.has(single.kind) ? ["e", "w"] : ALL_HANDLES} />
        )}
        {single?.kind === "connector" && <EndHandles el={single} inv={inv} />}

        {/* connection ports on hover */}
        {hover && (tool === "select" || tool === "connector") && !drag.current && store.get(hover) && (
          <Ports id={hover} box={boxOf(store.get(hover)!)!} inv={inv} />
        )}

        {live.marquee && <div className="wb-marquee" style={{ ...boxStyle(live.marquee), borderWidth: inv }} />}
        {live.eraser && (
          <div className="wb-eraser" style={{ left: live.eraser.x, top: live.eraser.y, width: 16 * inv, height: 16 * inv, borderWidth: 1.5 * inv }} />
        )}
      </div>
    </div>
  );
}

const boxStyle = (b: Box, pad = 0): CSSProperties => ({
  position: "absolute",
  left: b.x - pad,
  top: b.y - pad,
  width: b.w + pad * 2,
  height: b.h + pad * 2,
});

function Handles({ box, inv, only }: { box: Box; inv: number; only: Handle[] }) {
  const size = 10 * inv;
  const at: Record<Handle, Point> = {
    nw: { x: box.x, y: box.y }, n: { x: box.x + box.w / 2, y: box.y }, ne: { x: box.x + box.w, y: box.y },
    e: { x: box.x + box.w, y: box.y + box.h / 2 }, se: { x: box.x + box.w, y: box.y + box.h },
    s: { x: box.x + box.w / 2, y: box.y + box.h }, sw: { x: box.x, y: box.y + box.h }, w: { x: box.x, y: box.y + box.h / 2 },
  };
  const cursors: Record<Handle, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" };
  return (
    <>
      {only.map((h) => (
        <div key={h} data-handle={h} className="wb-handle"
          style={{ left: at[h].x - size / 2, top: at[h].y - size / 2, width: size, height: size, borderWidth: 1.5 * inv, cursor: cursors[h] }} />
      ))}
    </>
  );
}

function EndHandles({ el, inv }: { el: ConnectorEl; inv: number }) {
  const { store } = useWB();
  const g = connectorGeom(el.data, store.els);
  const size = 12 * inv;
  return (
    <>
      {(["from", "to"] as const).map((which) => {
        const p = which === "from" ? g.a : g.b;
        const attached = !!el.data[which].id;
        return (
          <div key={which} data-end={which} className={attached ? "wb-handle wb-handle-attached" : "wb-handle"}
            style={{ left: p.x - size / 2, top: p.y - size / 2, width: size, height: size, borderWidth: 1.5 * inv, cursor: "move" }} />
        );
      })}
    </>
  );
}

function Ports({ id, box, inv }: { id: string; box: Box; inv: number }) {
  const size = 12 * inv;
  return (
    <>
      {PORTS.map((p) => {
        const pt = portPoint(box, p);
        return (
          <div key={p} data-port={p} data-port-el={id} className="wb-port" title="Drag to connect"
            style={{ left: pt.x - size / 2, top: pt.y - size / 2, width: size, height: size, borderWidth: 1.5 * inv }} />
        );
      })}
    </>
  );
}

function SnapOutline({ box, inv }: { box: Box; inv: number }) {
  return <div className="wb-snap" style={{ ...boxStyle(box, 3 * inv), borderWidth: 2 * inv, borderRadius: 6 * inv }} />;
}

function TempConnector({ data }: { data: ConnectorData }) {
  const { store } = useWB();
  const g = connectorGeom(data, store.els);
  return (
    <svg width={1} height={1} className="pointer-events-none absolute overflow-visible">
      <path d={g.d} fill="none" stroke={data.stroke} strokeWidth={data.strokeWidth} strokeDasharray="6 4" opacity={0.85} />
    </svg>
  );
}
