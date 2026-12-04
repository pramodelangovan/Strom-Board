import type { CSSProperties } from "react";
import type { Box, BoxEl, El, Point, Port, TextStyle, Viewport } from "./types";

/** Random id that works on plain-http LAN hosts too (crypto.randomUUID needs a secure context). */
export function genId(prefix = ""): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(14));
  return prefix + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

/* ---- palettes (design.md §11: board content colours) --------------------------------- */

export const INK = ["#FFFFFF", "#94A3B8", "#FF2E63", "#FF8A3D", "#FFB800", "#00FF88", "#00D4FF", "#3B82F6", "#A855F7", "#F472B6", "#111827"];
export const STICKY = ["#FDE68A", "#FBCFE8", "#BBF7D0", "#BFDBFE", "#DDD6FE", "#FED7AA", "#E5E7EB"];
export const STICKY_TEXT = "#1F2937";
export const FILLS = ["transparent", "#0F172A", "#1E293B", "#0E3A4A", "#123B2A", "#3F2E0A", "#3B1426", "#2E1F4F", "#FFFFFF", "#FDE68A", "#BFDBFE"];

export const FONTS: { label: string; value: string }[] = [
  { label: "Sans", value: '"Inter Variable", Inter, system-ui, sans-serif' },
  { label: "System", value: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif' },
  { label: "Rounded", value: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif' },
  { label: "Serif", value: 'ui-serif, Georgia, "Times New Roman", serif' },
  { label: "Mono", value: '"JetBrains Mono Variable", ui-monospace, monospace' },
  { label: "Hand", value: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive' },
];
export const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64, 80, 96];

export const DEFAULT_TEXT: TextStyle = { fontFamily: FONTS[0].value, fontSize: 18, color: "#FFFFFF", align: "left" };

export const PEN_SIZES = [2, 4, 8, 14];

/* ---- geometry -------------------------------------------------------------------------- */

export const COMMENT_PIN = 32;

export function boxOf(el: El): Box | null {
  switch (el.kind) {
    case "connector":
      return null;
    case "comment":
      return { x: el.data.x, y: el.data.y, w: COMMENT_PIN, h: COMMENT_PIN };
    default:
      return { x: el.data.x, y: el.data.y, w: el.data.w, h: el.data.h };
  }
}

export function isBoxEl(el: El): el is BoxEl {
  return el.kind !== "connector" && el.kind !== "comment";
}

/** Things a connector can attach to. */
export function isConnectable(el: El | undefined): el is BoxEl {
  return !!el && isBoxEl(el) && el.kind !== "stroke";
}

export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export function portPoint(b: Box, port: Port): Point {
  switch (port) {
    case "n":
      return { x: b.x + b.w / 2, y: b.y };
    case "s":
      return { x: b.x + b.w / 2, y: b.y + b.h };
    case "e":
      return { x: b.x + b.w, y: b.y + b.h / 2 };
    case "w":
      return { x: b.x, y: b.y + b.h / 2 };
  }
}

export const PORTS: Port[] = ["n", "e", "s", "w"];

export function nearestPort(b: Box, p: Point): { port: Port; dist: number } {
  let best: { port: Port; dist: number } = { port: "n", dist: Infinity };
  for (const port of PORTS) {
    const q = portPoint(b, port);
    const dist = Math.hypot(q.x - p.x, q.y - p.y);
    if (dist < best.dist) best = { port, dist };
  }
  return best;
}

export function contains(b: Box, p: Point, pad = 0): boolean {
  return p.x >= b.x - pad && p.x <= b.x + b.w + pad && p.y >= b.y - pad && p.y <= b.y + b.h + pad;
}

export function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function inside(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
}

export function rectFrom(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

export function unionBox(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  const r = Math.max(...boxes.map((b) => b.x + b.w));
  const btm = Math.max(...boxes.map((b) => b.y + b.h));
  return { x, y, w: r - x, h: btm - y };
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export const screenToWorld = (vp: Viewport, sx: number, sy: number): Point => ({
  x: (sx - vp.x) / vp.zoom,
  y: (sy - vp.y) / vp.zoom,
});

export const clampZoom = (z: number) => Math.min(4, Math.max(0.1, z));

/** Zoom keeping the screen point (sx, sy) fixed. */
export function zoomAt(vp: Viewport, zoom: number, sx: number, sy: number): Viewport {
  const z = clampZoom(zoom);
  const w = screenToWorld(vp, sx, sy);
  return { zoom: z, x: sx - w.x * z, y: sy - w.y * z };
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

export function dashArray(dash: string, width: number): string | undefined {
  if (dash === "dashed") return `${width * 4} ${width * 3}`;
  if (dash === "dotted") return `${width} ${width * 2}`;
  return undefined;
}

export function textStyleCss(s: Partial<TextStyle>): CSSProperties {
  const deco = [s.underline && "underline", s.strike && "line-through"].filter(Boolean).join(" ");
  return {
    fontFamily: s.fontFamily,
    fontSize: s.fontSize,
    color: s.color,
    textAlign: s.align,
    fontWeight: s.bold ? 700 : undefined,
    fontStyle: s.italic ? "italic" : undefined,
    textDecoration: deco || undefined,
  };
}
