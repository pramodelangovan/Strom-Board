/**
 * Diagram shape library (draw.io-style groups). Each shape gives an SVG outline `d`
 * (filled) and optional `lines` (stroked only) for a w x h box.
 */

export interface ShapeGeom {
  d: string;
  lines?: string;
}

export interface ShapeDef {
  id: string;
  label: string;
  group: "General" | "Flowchart" | "Arrows" | "Containers & UML";
  w: number;
  h: number;
  /** where the label sits */
  text?: "center" | "below" | "top";
  /** default fill/stroke override (e.g. "text" has none) */
  bare?: boolean;
  geom: (w: number, h: number) => ShapeGeom;
}

/** Scale a path written in unit coordinates ("x,y" pairs only, no arcs) to w x h. */
const unit = (path: string) => (w: number, h: number) =>
  path.replace(/(-?\d*\.?\d+),(-?\d*\.?\d+)/g, (_, x, y) => `${+(x * w).toFixed(2)},${+(y * h).toFixed(2)}`);
const u = (path: string, lines?: string) => (w: number, h: number): ShapeGeom => ({
  d: unit(path)(w, h),
  lines: lines ? unit(lines)(w, h) : undefined,
});

const rect = (w: number, h: number) => `M0,0 H${w} V${h} H0 Z`;
const ellipse = (w: number, h: number) =>
  `M0,${h / 2} A${w / 2},${h / 2} 0 1 0 ${w},${h / 2} A${w / 2},${h / 2} 0 1 0 0,${h / 2} Z`;
function roundRect(w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  return `M${r},0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${h - r} A${r},${r} 0 0 1 ${w - r},${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z`;
}
function polygon(n: number, inner?: number) {
  const pts: string[] = [];
  const count = inner ? n * 2 : n;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / count;
    const r = inner && i % 2 ? inner : 0.5;
    pts.push(`${(0.5 + r * Math.cos(a)).toFixed(4)},${(0.5 + r * Math.sin(a)).toFixed(4)}`);
  }
  return `M${pts.join(" L")} Z`;
}

export const SHAPES: ShapeDef[] = [
  // ---- General
  { id: "rect", label: "Rectangle", group: "General", w: 160, h: 80, geom: (w, h) => ({ d: rect(w, h) }) },
  { id: "rounded", label: "Rounded rectangle", group: "General", w: 160, h: 80, geom: (w, h) => ({ d: roundRect(w, h, Math.min(w, h) * 0.18) }) },
  { id: "ellipse", label: "Ellipse", group: "General", w: 140, h: 90, geom: (w, h) => ({ d: ellipse(w, h) }) },
  { id: "circle", label: "Circle", group: "General", w: 100, h: 100, geom: (w, h) => ({ d: ellipse(w, h) }) },
  { id: "square", label: "Square", group: "General", w: 100, h: 100, geom: (w, h) => ({ d: rect(w, h) }) },
  { id: "triangle", label: "Triangle", group: "General", w: 110, h: 100, geom: u("M0.5,0 L1,1 L0,1 Z") },
  { id: "diamond", label: "Rhombus", group: "General", w: 120, h: 120, geom: u("M0.5,0 L1,0.5 L0.5,1 L0,0.5 Z") },
  { id: "hexagon", label: "Hexagon", group: "General", w: 150, h: 90, geom: u("M0.2,0 L0.8,0 L1,0.5 L0.8,1 L0.2,1 L0,0.5 Z") },
  { id: "pentagon", label: "Pentagon", group: "General", w: 110, h: 105, geom: u(polygon(5)) },
  { id: "octagon", label: "Octagon", group: "General", w: 110, h: 110, geom: u("M0.29,0 L0.71,0 L1,0.29 L1,0.71 L0.71,1 L0.29,1 L0,0.71 L0,0.29 Z") },
  { id: "star", label: "Star", group: "General", w: 110, h: 105, geom: u(polygon(5, 0.2)) },
  { id: "parallelogram", label: "Parallelogram", group: "General", w: 160, h: 80, geom: u("M0.18,0 L1,0 L0.82,1 L0,1 Z") },
  { id: "trapezoid", label: "Trapezoid", group: "General", w: 160, h: 80, geom: u("M0.2,0 L0.8,0 L1,1 L0,1 Z") },
  { id: "cylinder", label: "Cylinder", group: "General", w: 100, h: 120, geom: (w, h) => {
    const ry = Math.min(h * 0.12, 18);
    return {
      d: `M0,${ry} A${w / 2},${ry} 0 0 1 ${w},${ry} V${h - ry} A${w / 2},${ry} 0 0 1 0,${h - ry} Z`,
      lines: `M0,${ry} A${w / 2},${ry} 0 0 0 ${w},${ry}`,
    };
  } },
  { id: "cloud", label: "Cloud", group: "General", w: 170, h: 110, geom: u("M0.25,0.8 C0.05,0.8 0,0.58 0.13,0.48 C0.04,0.27 0.24,0.14 0.36,0.22 C0.42,0.04 0.66,0.04 0.71,0.2 C0.87,0.1 1.02,0.3 0.92,0.46 C1.03,0.62 0.93,0.84 0.75,0.79 C0.65,0.97 0.38,0.97 0.25,0.8 Z") },
  { id: "note", label: "Note", group: "General", w: 120, h: 130, geom: (w, h) => {
    const f = Math.min(w, h) * 0.2;
    return { d: `M0,0 H${w - f} L${w},${f} V${h} H0 Z`, lines: `M${w - f},0 V${f} H${w}` };
  } },
  { id: "callout", label: "Callout", group: "General", w: 160, h: 110, geom: u("M0,0 L1,0 L1,0.74 L0.45,0.74 L0.24,1 L0.3,0.74 L0,0.74 Z") },
  { id: "cross", label: "Cross", group: "General", w: 100, h: 100, geom: u("M0.35,0 L0.65,0 L0.65,0.35 L1,0.35 L1,0.65 L0.65,0.65 L0.65,1 L0.35,1 L0.35,0.65 L0,0.65 L0,0.35 L0.35,0.35 Z") },
  { id: "text", label: "Text", group: "General", w: 140, h: 44, bare: true, geom: (w, h) => ({ d: rect(w, h) }) },

  // ---- Flowchart
  { id: "process", label: "Process", group: "Flowchart", w: 160, h: 80, geom: (w, h) => ({ d: rect(w, h) }) },
  { id: "terminator", label: "Terminator (start / end)", group: "Flowchart", w: 160, h: 64, geom: (w, h) => ({ d: roundRect(w, h, h / 2) }) },
  { id: "decision", label: "Decision", group: "Flowchart", w: 150, h: 110, geom: u("M0.5,0 L1,0.5 L0.5,1 L0,0.5 Z") },
  { id: "data", label: "Data (input / output)", group: "Flowchart", w: 160, h: 80, geom: u("M0.18,0 L1,0 L0.82,1 L0,1 Z") },
  { id: "predefined", label: "Predefined process", group: "Flowchart", w: 160, h: 80, geom: (w, h) => ({
    d: rect(w, h), lines: `M${w * 0.1},0 V${h} M${w * 0.9},0 V${h}`,
  }) },
  { id: "document", label: "Document", group: "Flowchart", w: 160, h: 90, geom: u("M0,0 L1,0 L1,0.84 C0.75,0.68 0.5,1.02 0.25,0.95 C0.12,0.92 0.05,0.88 0,0.84 Z") },
  { id: "multidoc", label: "Multiple documents", group: "Flowchart", w: 160, h: 100, geom: u(
    "M0,0.14 L0.9,0.14 L0.9,0.88 C0.68,0.75 0.45,1.02 0.22,0.96 C0.1,0.93 0.04,0.9 0,0.88 Z",
    "M0.05,0.14 L0.05,0.07 L0.95,0.07 L0.95,0.81 L0.9,0.81 M0.1,0.07 L0.1,0 L1,0 L1,0.74 L0.95,0.74",
  ) },
  { id: "manualInput", label: "Manual input", group: "Flowchart", w: 160, h: 80, geom: u("M0,0.3 L1,0 L1,1 L0,1 Z") },
  { id: "manualOperation", label: "Manual operation", group: "Flowchart", w: 160, h: 80, geom: u("M0,0 L1,0 L0.8,1 L0.2,1 Z") },
  { id: "preparation", label: "Preparation", group: "Flowchart", w: 160, h: 80, geom: u("M0.18,0 L0.82,0 L1,0.5 L0.82,1 L0.18,1 L0,0.5 Z") },
  { id: "delay", label: "Delay", group: "Flowchart", w: 140, h: 80, geom: (w, h) => {
    const r = Math.min(h / 2, w / 2);
    return { d: `M0,0 H${w - r} A${r},${h / 2} 0 0 1 ${w - r},${h} H0 Z` };
  } },
  { id: "database", label: "Database", group: "Flowchart", w: 110, h: 120, geom: (w, h) => {
    const ry = Math.min(h * 0.12, 18);
    return {
      d: `M0,${ry} A${w / 2},${ry} 0 0 1 ${w},${ry} V${h - ry} A${w / 2},${ry} 0 0 1 0,${h - ry} Z`,
      lines: `M0,${ry} A${w / 2},${ry} 0 0 0 ${w},${ry}`,
    };
  } },
  { id: "storedData", label: "Stored data", group: "Flowchart", w: 150, h: 80, geom: u("M0.15,0 L1,0 C0.88,0.2 0.88,0.8 1,1 L0.15,1 C0.02,0.85 0.02,0.15 0.15,0 Z") },
  { id: "internalStorage", label: "Internal storage", group: "Flowchart", w: 130, h: 100, geom: (w, h) => ({
    d: rect(w, h), lines: `M${w * 0.15},0 V${h} M0,${h * 0.2} H${w}`,
  }) },
  { id: "display", label: "Display", group: "Flowchart", w: 160, h: 80, geom: u("M0.18,0 L0.84,0 C1.02,0.2 1.02,0.8 0.84,1 L0.18,1 L0,0.5 Z") },
  { id: "card", label: "Card", group: "Flowchart", w: 140, h: 90, geom: u("M0.2,0 L1,0 L1,1 L0,1 L0,0.25 Z") },
  { id: "punchedTape", label: "Punched tape", group: "Flowchart", w: 160, h: 90, geom: u("M0,0.1 C0.25,0.26 0.25,-0.06 0.5,0.1 C0.75,0.26 0.75,-0.06 1,0.1 L1,0.9 C0.75,0.74 0.75,1.06 0.5,0.9 C0.25,0.74 0.25,1.06 0,0.9 Z") },
  { id: "loopLimit", label: "Loop limit", group: "Flowchart", w: 150, h: 80, geom: u("M0.15,0 L0.85,0 L1,0.28 L1,1 L0,1 L0,0.28 Z") },
  { id: "offPage", label: "Off-page reference", group: "Flowchart", w: 90, h: 100, geom: u("M0,0 L1,0 L1,0.62 L0.5,1 L0,0.62 Z") },
  { id: "onPage", label: "On-page reference", group: "Flowchart", w: 70, h: 70, geom: (w, h) => ({ d: ellipse(w, h) }) },
  { id: "merge", label: "Merge", group: "Flowchart", w: 110, h: 90, geom: u("M0,0 L1,0 L0.5,1 Z") },
  { id: "extract", label: "Extract", group: "Flowchart", w: 110, h: 90, geom: u("M0.5,0 L1,1 L0,1 Z") },
  { id: "sort", label: "Sort", group: "Flowchart", w: 110, h: 110, geom: u("M0.5,0 L1,0.5 L0.5,1 L0,0.5 Z", "M0,0.5 L1,0.5") },
  { id: "collate", label: "Collate", group: "Flowchart", w: 100, h: 110, geom: u("M0,0 L1,0 L0,1 L1,1 Z") },
  { id: "or", label: "Or", group: "Flowchart", w: 80, h: 80, geom: (w, h) => ({ d: ellipse(w, h), lines: `M${w / 2},0 V${h} M0,${h / 2} H${w}` }) },
  { id: "summing", label: "Summing junction", group: "Flowchart", w: 80, h: 80, geom: (w, h) => ({
    d: ellipse(w, h),
    lines: `M${w * 0.146},${h * 0.146} L${w * 0.854},${h * 0.854} M${w * 0.854},${h * 0.146} L${w * 0.146},${h * 0.854}`,
  }) },

  // ---- Arrows
  { id: "arrowRight", label: "Arrow right", group: "Arrows", w: 150, h: 80, geom: u("M0,0.3 L0.65,0.3 L0.65,0 L1,0.5 L0.65,1 L0.65,0.7 L0,0.7 Z") },
  { id: "arrowLeft", label: "Arrow left", group: "Arrows", w: 150, h: 80, geom: u("M1,0.3 L0.35,0.3 L0.35,0 L0,0.5 L0.35,1 L0.35,0.7 L1,0.7 Z") },
  { id: "arrowUp", label: "Arrow up", group: "Arrows", w: 80, h: 150, geom: u("M0.3,1 L0.3,0.35 L0,0.35 L0.5,0 L1,0.35 L0.7,0.35 L0.7,1 Z") },
  { id: "arrowDown", label: "Arrow down", group: "Arrows", w: 80, h: 150, geom: u("M0.3,0 L0.3,0.65 L0,0.65 L0.5,1 L1,0.65 L0.7,0.65 L0.7,0 Z") },
  { id: "doubleArrow", label: "Double arrow", group: "Arrows", w: 170, h: 80, geom: u("M0,0.5 L0.22,0 L0.22,0.3 L0.78,0.3 L0.78,0 L1,0.5 L0.78,1 L0.78,0.7 L0.22,0.7 L0.22,1 Z") },
  { id: "chevron", label: "Step", group: "Arrows", w: 150, h: 80, geom: u("M0,0 L0.75,0 L1,0.5 L0.75,1 L0,1 L0.25,0.5 Z") },
  { id: "pentagonArrow", label: "Process arrow", group: "Arrows", w: 160, h: 80, geom: u("M0,0 L0.8,0 L1,0.5 L0.8,1 L0,1 Z") },

  // ---- Containers & UML
  { id: "container", label: "Container", group: "Containers & UML", w: 320, h: 220, text: "top", geom: (w, h) => ({
    d: rect(w, h), lines: `M0,${Math.min(36, h)} H${w}`,
  }) },
  { id: "group", label: "Group frame", group: "Containers & UML", w: 320, h: 220, text: "top", geom: (w, h) => ({ d: roundRect(w, h, 14) }) },
  { id: "actor", label: "Actor", group: "Containers & UML", w: 50, h: 100, text: "below", geom: (w, h) => {
    const r = Math.min(w, h) * 0.22;
    const cx = w / 2;
    return {
      d: `M${cx - r},${r} A${r},${r} 0 1 0 ${cx + r},${r} A${r},${r} 0 1 0 ${cx - r},${r} Z`,
      lines: `M${cx},${2 * r} V${h * 0.68} M0,${h * 0.38} H${w} M${cx},${h * 0.68} L0,${h} M${cx},${h * 0.68} L${w},${h}`,
    };
  } },
  { id: "class", label: "Class", group: "Containers & UML", w: 180, h: 140, text: "top", geom: (w, h) => ({
    d: rect(w, h), lines: `M0,${Math.min(32, h)} H${w} M0,${h * 0.6} H${w}`,
  }) },
  { id: "component", label: "Component", group: "Containers & UML", w: 170, h: 90, geom: (w, h) => ({
    d: rect(w, h),
    lines: `M${w - 32},10 h22 v8 h-22 Z M${w - 36},12 h8 v4 h-8 Z`,
  }) },
  { id: "package", label: "Package", group: "Containers & UML", w: 180, h: 120, text: "top", geom: (w, h) => ({
    d: `M0,0 H${w * 0.4} V20 H${w} V${h} H0 Z`, lines: `M0,20 H${w * 0.4}`,
  }) },
  { id: "server", label: "Server", group: "Containers & UML", w: 90, h: 120, geom: (w, h) => ({
    d: roundRect(w, h, 6),
    lines: `M0,${h / 3} H${w} M0,${(2 * h) / 3} H${w} M${w * 0.15},${h / 6} H${w * 0.4} M${w * 0.15},${h / 2} H${w * 0.4} M${w * 0.15},${(5 * h) / 6} H${w * 0.4}`,
  }) },
];

export const SHAPE_BY_ID = new Map(SHAPES.map((s) => [s.id, s]));
export const SHAPE_GROUPS = ["General", "Flowchart", "Arrows", "Containers & UML"] as const;

export function shapeGeom(id: string, w: number, h: number): ShapeGeom {
  return (SHAPE_BY_ID.get(id) ?? SHAPES[0]).geom(Math.max(1, w), Math.max(1, h));
}
