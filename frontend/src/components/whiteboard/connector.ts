import type { ConnectorData, El, End, Point, Port, Route } from "./types";
import { boxOf, center, isConnectable, portPoint } from "./util";

export interface Resolved extends Point {
  side: Port | null;
}

const NORMAL: Record<Port, Point> = { n: { x: 0, y: -1 }, s: { x: 0, y: 1 }, e: { x: 1, y: 0 }, w: { x: -1, y: 0 } };

function attachedBox(end: End, els: Map<string, El>) {
  const el = end.id ? els.get(end.id) : undefined;
  return isConnectable(el) ? boxOf(el) : null;
}

/** Where an endpoint sits: on its element's port (fixed or facing the other end), or free. */
export function resolveEnd(end: End, other: End, els: Map<string, El>): Resolved {
  const box = attachedBox(end, els);
  if (!box) return { x: end.x, y: end.y, side: null };
  if (end.port) return { ...portPoint(box, end.port), side: end.port };
  const otherBox = attachedBox(other, els);
  const target = otherBox ? center(otherBox) : { x: other.x, y: other.y };
  const c = center(box);
  const dx = (target.x - c.x) / Math.max(box.w, 1);
  const dy = (target.y - c.y) / Math.max(box.h, 1);
  const side: Port = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n";
  return { ...portPoint(box, side), side };
}

function facing(from: Point, to: Point): Port {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n";
}

export interface ConnectorGeom {
  d: string;
  points: Point[];
  mid: Point;
  a: Resolved;
  b: Resolved;
}

function orthogonal(a: Resolved, b: Resolved): Point[] {
  const gap = 24;
  const sa = a.side ?? facing(a, b);
  const sb = b.side ?? facing(b, a);
  const a1 = { x: a.x + NORMAL[sa].x * gap, y: a.y + NORMAL[sa].y * gap };
  const b1 = { x: b.x + NORMAL[sb].x * gap, y: b.y + NORMAL[sb].y * gap };
  const horizontal = sa === "e" || sa === "w";
  const mid = horizontal
    ? [{ x: (a1.x + b1.x) / 2, y: a1.y }, { x: (a1.x + b1.x) / 2, y: b1.y }]
    : [{ x: a1.x, y: (a1.y + b1.y) / 2 }, { x: b1.x, y: (a1.y + b1.y) / 2 }];
  const pts = [a, a1, ...mid, b1, b];
  // drop repeated and collinear points
  const out: Point[] = [];
  for (const p of pts) {
    const last = out[out.length - 1];
    if (last && Math.abs(last.x - p.x) < 0.5 && Math.abs(last.y - p.y) < 0.5) continue;
    const prev = out[out.length - 2];
    if (prev && last && ((Math.abs(prev.x - last.x) < 0.5 && Math.abs(last.x - p.x) < 0.5) || (Math.abs(prev.y - last.y) < 0.5 && Math.abs(last.y - p.y) < 0.5))) {
      out[out.length - 1] = p;
      continue;
    }
    out.push(p);
  }
  return out;
}

function polylineMid(pts: Point[]): Point {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let half = total / 2;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (half <= seg && seg > 0) {
      const t = half / seg;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
    }
    half -= seg;
  }
  return pts[0];
}

export function connectorGeom(data: ConnectorData, els: Map<string, El>, route: Route = data.route): ConnectorGeom {
  const a = resolveEnd(data.from, data.to, els);
  const b = resolveEnd(data.to, data.from, els);
  if (route === "curved") {
    const dist = Math.max(40, Math.hypot(b.x - a.x, b.y - a.y) / 2.5);
    const na = NORMAL[a.side ?? facing(a, b)];
    const nb = NORMAL[b.side ?? facing(b, a)];
    const c1 = { x: a.x + na.x * dist, y: a.y + na.y * dist };
    const c2 = { x: b.x + nb.x * dist, y: b.y + nb.y * dist };
    const mid = {
      x: 0.125 * a.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * b.x,
      y: 0.125 * a.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * b.y,
    };
    return { d: `M${a.x},${a.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${b.x},${b.y}`, points: [a, c1, c2, b], mid, a, b };
  }
  const points = route === "orthogonal" ? orthogonal(a, b) : [a, b];
  return { d: "M" + points.map((p) => `${p.x},${p.y}`).join(" L"), points, mid: polylineMid(points), a, b };
}
