import { getStroke } from "perfect-freehand";
import type { PenTool, StrokeData } from "./types";

export const PEN_LOOK: Record<PenTool, { scale: number; opacity: number; thinning: number; smoothing: number; streamline: number }> = {
  pen: { scale: 1, opacity: 1, thinning: 0.55, smoothing: 0.5, streamline: 0.45 },
  marker: { scale: 2.4, opacity: 0.95, thinning: 0, smoothing: 0.6, streamline: 0.55 },
  highlighter: { scale: 6, opacity: 0.32, thinning: 0, smoothing: 0.7, streamline: 0.6 },
};

function toPath(outline: number[][]): string {
  if (outline.length < 2) return "";
  const avg = (a: number, b: number) => ((a + b) / 2).toFixed(2);
  let d = `M${outline[0][0].toFixed(2)},${outline[0][1].toFixed(2)} Q`;
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    d += `${x0.toFixed(2)},${y0.toFixed(2)} ${avg(x0, x1)},${avg(y0, y1)} `;
  }
  return d + "Z";
}

export function strokeOutline(points: number[][], tool: PenTool, size: number, simulatePressure: boolean): string {
  const look = PEN_LOOK[tool];
  return toPath(
    getStroke(points, {
      size: size * look.scale,
      thinning: look.thinning,
      smoothing: look.smoothing,
      streamline: look.streamline,
      simulatePressure,
      last: true,
    }),
  );
}

export function strokePath(d: StrokeData): string {
  const pressured = d.points.some((p) => p[2] !== undefined && p[2] !== 0.5);
  return strokeOutline(d.points, d.tool, d.size, !pressured);
}

/** Build stroke data from world points ([x, y, pressure]). */
export function strokeFromPoints(points: number[][], tool: PenTool, color: string, size: number): StrokeData {
  const pad = size * PEN_LOOK[tool].scale;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x = Math.min(...xs) - pad;
  const y = Math.min(...ys) - pad;
  const w = Math.max(...xs) + pad - x;
  const h = Math.max(...ys) + pad - y;
  const rel = points.map(([px, py, pr]) => [Math.round((px - x) * 10) / 10, Math.round((py - y) * 10) / 10, Math.round((pr ?? 0.5) * 100) / 100]);
  return { tool, color, size, x, y, w, h, ow: w, oh: h, points: rel };
}
