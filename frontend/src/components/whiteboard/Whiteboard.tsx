import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cloneEls, contentBounds, fitViewport, reorder, withInnerConnectors } from "./actions";
import { boundsOf, Canvas } from "./Canvas";
import { ContentPanel } from "./ContentPanel";
import {
  newComment, newDiagram, newPoll, newShape, newSticky, newText, WhiteboardContext, type ConnectorDefaults, type PenStyle, type WB,
} from "./context";
import { DiagramPanel } from "./DiagramPanel";
import { DrawioModal, type DrawioResult } from "./DrawioModal";
import { GlassPanel } from "./glass";
import { useBoardStore } from "./store";
import { ToolDock } from "./ToolDock";
import type { El, PenTool, Tool, Viewport } from "./types";
import { boxOf, screenToWorld, zoomAt } from "./util";

const PANELS_KEY = "strom.wb.panels";
const PENS_KEY = "strom.wb.pens";

interface Props {
  boardId: number;
  /** guest token; members use their normal session */
  token?: string;
  viewerName: string;
  /** board navbar/sidebar visible: panels move clear of them */
  chrome: boolean;
}

function load<T>(key: string, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return fallback;
  }
}

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
};

/** The board's whiteboard: canvas, tool dock (bottom), diagram panel (left), content panel (right). */
export function Whiteboard({ boardId, token, viewerName, chrome }: Props) {
  const store = useBoardStore(boardId, token);
  const [tool, setTool] = useState<Tool>("select");
  const [pen, setPens] = useState<Record<PenTool, PenStyle>>(() =>
    load(PENS_KEY, { pen: { color: "#FFFFFF", size: 4 }, marker: { color: "#00D4FF", size: 4 }, highlighter: { color: "#FFB800", size: 4 } }),
  );
  const [connector, setConnectorState] = useState<ConnectorDefaults>({
    route: "orthogonal", startArrow: "none", endArrow: "arrow", stroke: "#94A3B8", strokeWidth: 2, dash: "solid",
  });
  const [selection, setSelectionState] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openCommentId, setOpenCommentId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ x: window.innerWidth / 2, y: window.innerHeight / 2, zoom: 1 });
  const [panels, setPanels] = useState(() => load(PANELS_KEY, { left: true, right: true, dock: true }));
  const [drawio, setDrawio] = useState<{ id?: string } | null>(null);
  const clipboard = useRef<El[]>([]);
  const fitted = useRef(false);

  useEffect(() => localStorage.setItem(PANELS_KEY, JSON.stringify(panels)), [panels]);
  useEffect(() => localStorage.setItem(PENS_KEY, JSON.stringify(pen)), [pen]);

  const setSelection = useCallback((ids: string[]) => setSelectionState(ids), []);
  // drop selected ids that someone else deleted
  const liveSelection = selection.filter((id) => store.els.has(id));

  const stage = () => ({ w: window.innerWidth, h: window.innerHeight });
  const viewCenter = useCallback(() => {
    const s = stage();
    return screenToWorld(viewport, s.w / 2, s.h / 2);
  }, [viewport]);

  // first load: frame what is already on the board
  useEffect(() => {
    if (fitted.current || store.status === "loading") return;
    fitted.current = true;
    if (store.els.size) setViewport(fitViewport(contentBounds(store), stage()));
  });

  const ctx: WB = useMemo(() => ({
    store,
    viewerName,
    tool,
    setTool: (t) => {
      setTool(t);
      setEditingId(null);
      if (t !== "select") setOpenCommentId(null);
    },
    pen,
    setPen: (t, p) => setPens((cur) => ({ ...cur, [t]: { ...cur[t], ...p } })),
    connector,
    setConnector: (p) => setConnectorState((c) => ({ ...c, ...p })),
    selection: liveSelection,
    setSelection,
    editingId,
    setEditingId,
    openCommentId,
    setOpenCommentId,
    viewport,
    setViewport,
    viewCenter,
    add: (el, opts) => {
      store.put([el]);
      setTool("select");
      setSelectionState([el.id]);
      if (opts?.edit) setEditingId(el.id);
      if (el.kind === "comment") setOpenCommentId(el.id);
    },
    patch: (ids, p) => {
      const els = ids.map((id) => store.get(id)).filter((x): x is El => !!x);
      store.put(els.map((el) => ({ ...el, data: { ...el.data, ...(typeof p === "function" ? p(el) : p) } }) as El));
    },
    openDrawio: (id) => setDrawio({ id }),
    focusOn: (id) => {
      const el = store.get(id);
      if (!el) return;
      const b = boundsOf(el, store.els);
      const s = stage();
      setViewport((v) => ({ ...v, x: s.w / 2 - (b.x + b.w / 2) * v.zoom, y: s.h / 2 - (b.y + b.h / 2) * v.zoom }));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [store, viewerName, tool, pen, connector, liveSelection.join(","), editingId, openCommentId, viewport, viewCenter, setSelection, store.getVersion()]);

  const undo = useCallback(() => setSelectionState(store.undo().filter((id) => store.els.has(id))), [store]);
  const redo = useCallback(() => setSelectionState(store.redo().filter((id) => store.els.has(id))), [store]);
  const zoomBy = useCallback((f: number) => {
    const s = stage();
    setViewport((v) => zoomAt(v, v.zoom * f, s.w / 2, s.h / 2));
  }, []);
  const fit = useCallback(() => setViewport(fitViewport(contentBounds(store), stage())), [store]);
  const resetZoom = useCallback(() => zoomBy(1 / viewport.zoom), [zoomBy, viewport.zoom]);

  /* ---- keyboard shortcuts (M and F belong to the board room) ------------------------------ */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || drawio) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const sel = ctx.selection;
      if (mod) {
        if (key === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
        else if (key === "y") { e.preventDefault(); redo(); }
        else if (key === "a") { e.preventDefault(); setSelectionState(store.list().map((el) => el.id)); }
        else if (key === "d" && sel.length) {
          e.preventDefault();
          const copies = cloneEls(store, withInnerConnectors(store, sel), 24, 24);
          store.put(copies);
          setSelectionState(copies.map((c) => c.id));
        } else if (key === "c" && sel.length) {
          clipboard.current = structuredClone(withInnerConnectors(store, sel));
        } else if (key === "x" && sel.length) {
          clipboard.current = structuredClone(withInnerConnectors(store, sel));
          store.remove(sel);
          setSelectionState([]);
        } else if (key === "v" && clipboard.current.length) {
          e.preventDefault();
          const src = clipboard.current;
          const boxes = src.map((el) => boxOf(el)).filter(Boolean);
          const c = viewCenter();
          const first = boxes[0];
          const copies = cloneEls(store, src, first ? c.x - first.x - first.w / 2 : 24, first ? c.y - first.y - first.h / 2 : 24);
          store.put(copies);
          setSelectionState(copies.map((x) => x.id));
        } else if (key === "=" || key === "+") { e.preventDefault(); zoomBy(1.2); }
        else if (key === "-") { e.preventDefault(); zoomBy(1 / 1.2); }
        else if (key === "0") { e.preventDefault(); resetZoom(); }
        return;
      }
      if (e.altKey) return;
      if ((key === "delete" || key === "backspace") && sel.length) {
        e.preventDefault();
        store.remove(sel);
        setSelectionState([]);
        return;
      }
      if (key === "escape") {
        setSelectionState([]);
        setOpenCommentId(null);
        setTool("select");
        return;
      }
      if (key === "enter" && sel.length === 1) {
        const el = store.get(sel[0]);
        if (el && ["text", "sticky", "shape", "connector"].includes(el.kind)) {
          e.preventDefault();
          setEditingId(el.id);
        }
        return;
      }
      if (key.startsWith("arrow") && sel.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
        store.put(sel.map((id) => store.get(id)!).filter((el) => el && el.kind !== "connector")
          .map((el) => ({ ...el, data: { ...el.data, x: (el.data as { x: number }).x + dx, y: (el.data as { y: number }).y + dy } }) as El));
        return;
      }
      if (e.shiftKey && (e.code === "Digit1")) { e.preventDefault(); fit(); return; }
      if (key === "]" && sel.length) return reorder(store, sel, "front");
      if (key === "[" && sel.length) return reorder(store, sel, "back");
      const tools: Record<string, Tool> = { v: "select", h: "hand", p: "pen", b: "marker", i: "highlighter", e: "eraser", a: "connector" };
      if (tools[key]) {
        ctx.setTool(tools[key]);
        return;
      }
      const at = viewCenter();
      if (key === "t") ctx.add(newText(store, at), { edit: true });
      else if (key === "n") ctx.add(newSticky(store, at), { edit: true });
      else if (key === "c") ctx.add(newComment(store, at));
      else if (key === "o") ctx.add(newPoll(store, at));
      else if (key === "r") ctx.add(newShape(store, "rounded", at));
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ctx, store, undo, redo, zoomBy, resetZoom, fit, viewCenter, drawio]);

  /* ---- draw.io ---------------------------------------------------------------------------- */
  const drawioEl = drawio?.id ? store.get(drawio.id) : undefined;
  const saveDrawio = useCallback((r: DrawioResult) => {
    const existing = drawio?.id ? store.get(drawio.id) : undefined;
    const scale = Math.min(1, 720 / r.width);
    if (existing?.kind === "diagram") {
      const ratio = r.height / r.width;
      store.put([{ ...existing, data: { ...existing.data, xml: r.xml, svg: r.svg, h: existing.data.w * ratio } }]);
    } else {
      const el = newDiagram(store, viewCenter(), r.xml, r.svg, r.width * scale, r.height * scale);
      store.put([el]);
      setSelectionState([el.id]);
    }
    setDrawio(null);
  }, [drawio, store, viewCenter]);
  const closeDrawio = useCallback(() => setDrawio(null), []);

  const top = chrome ? 68 : 64;
  const left = chrome ? 260 : 12;
  const sideBottom = panels.dock ? 84 : 16;

  return (
    <WhiteboardContext.Provider value={ctx}>
      <Canvas />
      <GlassPanel side="left" label="diagram panel" open={panels.left} onToggle={() => setPanels((p) => ({ ...p, left: !p.left }))}
        offset={{ top, left, bottom: sideBottom }} className="max-h-full">
        <DiagramPanel />
      </GlassPanel>
      <GlassPanel side="right" label="content panel" open={panels.right} onToggle={() => setPanels((p) => ({ ...p, right: !p.right }))}
        offset={{ top, right: 12, bottom: sideBottom }} className="max-h-full">
        <ContentPanel />
      </GlassPanel>
      <GlassPanel side="bottom" label="tools" open={panels.dock} onToggle={() => setPanels((p) => ({ ...p, dock: !p.dock }))}
        offset={{ bottom: 16 }} className="max-w-[calc(100vw-24px)] overflow-x-auto !rounded-[18px]">
        <ToolDock onUndo={undo} onRedo={redo} onZoom={zoomBy} onFit={fit} onResetZoom={resetZoom} />
      </GlassPanel>
      {drawio && (
        <DrawioModal xml={drawioEl?.kind === "diagram" ? drawioEl.data.xml : ""} onSave={saveDrawio} onClose={closeDrawio} />
      )}
    </WhiteboardContext.Provider>
  );
}

