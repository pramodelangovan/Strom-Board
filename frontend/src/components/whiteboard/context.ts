import { createContext, useContext } from "react";
import type { BoardStore } from "./store";
import { SHAPE_BY_ID } from "./shapes";
import type {
  Arrow, CommentEl, ConnectorEl, Dash, DiagramEl, El, End, PenTool, Point, PollEl, Route, ShapeEl, StickyEl,
  TextEl, Tool, Viewport,
} from "./types";
import { DEFAULT_TEXT, genId, STICKY, STICKY_TEXT } from "./util";

export interface PenStyle {
  color: string;
  size: number;
}

export interface ConnectorDefaults {
  route: Route;
  startArrow: Arrow;
  endArrow: Arrow;
  stroke: string;
  strokeWidth: number;
  dash: Dash;
}

export interface WB {
  store: BoardStore;
  viewerName: string;
  tool: Tool;
  setTool: (t: Tool) => void;
  pen: Record<PenTool, PenStyle>;
  setPen: (tool: PenTool, patch: Partial<PenStyle>) => void;
  connector: ConnectorDefaults;
  setConnector: (patch: Partial<ConnectorDefaults>) => void;
  selection: string[];
  setSelection: (ids: string[]) => void;
  editingId: string | null;
  setEditingId: (id: string | null) => void;
  openCommentId: string | null;
  setOpenCommentId: (id: string | null) => void;
  viewport: Viewport;
  setViewport: (vp: Viewport | ((v: Viewport) => Viewport)) => void;
  /** world point at the middle of the visible canvas */
  viewCenter: () => Point;
  /** add a new element, select it, and (for text) start editing */
  add: (el: El, opts?: { edit?: boolean }) => void;
  /** merge `patch` into each element's data and save as one undo step */
  patch: (ids: string[], patch: Record<string, unknown> | ((el: El) => Record<string, unknown>)) => void;
  openDrawio: (diagramId?: string) => void;
  focusOn: (id: string) => void;
}

export const WhiteboardContext = createContext<WB | null>(null);

export function useWB(): WB {
  const ctx = useContext(WhiteboardContext);
  if (!ctx) throw new Error("useWB outside <Whiteboard>");
  return ctx;
}

/* ---- element factories ----------------------------------------------------------------- */

const z = (store: BoardStore) => store.maxZ() + 1;

export function newText(store: BoardStore, at: Point, html = ""): TextEl {
  return { id: genId("t"), kind: "text", z: z(store), data: { ...DEFAULT_TEXT, x: at.x - 120, y: at.y - 20, w: 240, h: 40, html } };
}

export function newSticky(store: BoardStore, at: Point, fill = STICKY[0]): StickyEl {
  return {
    id: genId("s"), kind: "sticky", z: z(store),
    data: { ...DEFAULT_TEXT, fontFamily: DEFAULT_TEXT.fontFamily, fontSize: 18, color: STICKY_TEXT, x: at.x - 110, y: at.y - 110, w: 220, h: 220, html: "", fill },
  };
}

export function newComment(store: BoardStore, at: Point): CommentEl {
  return { id: genId("c"), kind: "comment", z: z(store), data: { x: at.x - 16, y: at.y - 16, text: "" } };
}

export function newPoll(store: BoardStore, at: Point): PollEl {
  return {
    id: genId("p"), kind: "poll", z: z(store),
    data: {
      x: at.x - 160, y: at.y - 110, w: 320, h: 220, question: "What do you think?", multiple: false,
      options: [{ id: genId(), text: "Option 1" }, { id: genId(), text: "Option 2" }, { id: genId(), text: "Option 3" }],
    },
  };
}

export function newShape(store: BoardStore, shapeId: string, at: Point): ShapeEl {
  const def = SHAPE_BY_ID.get(shapeId)!;
  return {
    id: genId("h"), kind: "shape", z: z(store),
    data: {
      ...DEFAULT_TEXT, fontSize: 14, align: "center",
      shape: shapeId, x: at.x - def.w / 2, y: at.y - def.h / 2, w: def.w, h: def.h, text: def.bare ? "Text" : "",
      fill: def.bare ? "transparent" : "#1E293B", stroke: def.bare ? "transparent" : "#00D4FF",
      strokeWidth: 2, dash: "solid", opacity: 1,
    },
  };
}

export function newConnector(store: BoardStore, from: End, to: End, d: ConnectorDefaults): ConnectorEl {
  return { id: genId("k"), kind: "connector", z: z(store), data: { from, to, ...d, label: "" } };
}

export function newDiagram(store: BoardStore, at: Point, xml: string, svg: string, w: number, h: number): DiagramEl {
  return { id: genId("d"), kind: "diagram", z: z(store), data: { x: at.x - w / 2, y: at.y - h / 2, w, h, xml, svg } };
}
