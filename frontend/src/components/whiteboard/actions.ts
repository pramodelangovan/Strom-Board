import { boundsOf } from "./Canvas";
import type { BoardStore } from "./store";
import type { Box, El, Viewport } from "./types";
import { boxOf, genId, isBoxEl, unionBox } from "./util";

const prefix: Record<El["kind"], string> = {
  stroke: "w", text: "t", sticky: "s", comment: "c", poll: "p", shape: "h", connector: "k", diagram: "d",
};

/** Copies of `els` shifted by (dx, dy) with fresh ids; connectors between copied items are re-attached. */
export function cloneEls(store: BoardStore, els: El[], dx: number, dy: number): El[] {
  const idMap = new Map(els.map((el) => [el.id, genId(prefix[el.kind])]));
  let z = store.maxZ();
  return els
    .slice()
    .sort((a, b) => a.z - b.z)
    .map((el) => {
      const copy = structuredClone(el) as El;
      copy.id = idMap.get(el.id)!;
      copy.z = ++z;
      delete copy.rev;
      delete copy.poll;
      delete copy.author;
      if (copy.kind === "connector") {
        for (const key of ["from", "to"] as const) {
          const end = copy.data[key];
          const mapped = end.id ? idMap.get(end.id) : undefined;
          copy.data[key] = mapped ? { ...end, id: mapped, x: end.x + dx, y: end.y + dy } : { x: end.x + dx, y: end.y + dy };
        }
      } else {
        copy.data.x += dx;
        copy.data.y += dy;
        if (copy.kind === "comment") delete copy.data.replies;
      }
      return copy;
    });
}

/** Selection plus the connectors running between selected elements. */
export function withInnerConnectors(store: BoardStore, ids: string[]): El[] {
  const set = new Set(ids);
  const extra = store.list().filter(
    (el) => el.kind === "connector" && !set.has(el.id) && el.data.from.id && el.data.to.id && set.has(el.data.from.id) && set.has(el.data.to.id),
  );
  return [...ids.map((id) => store.get(id)).filter((x): x is El => !!x), ...extra];
}

export function reorder(store: BoardStore, ids: string[], where: "front" | "back") {
  const els = ids.map((id) => store.get(id)).filter((x): x is El => !!x).sort((a, b) => a.z - b.z);
  let z = where === "front" ? store.maxZ() : store.minZ() - els.length;
  store.put(els.map((el) => ({ ...el, z: ++z }) as El));
}

export type AlignMode = "left" | "hcenter" | "right" | "top" | "vmiddle" | "bottom";

export function align(store: BoardStore, ids: string[], mode: AlignMode) {
  const els = ids.map((id) => store.get(id)).filter((el): el is El => !!el && el.kind !== "connector");
  const all = unionBox(els.map((el) => boxOf(el)!));
  if (!all || els.length < 2) return;
  store.put(
    els.map((el) => {
      const b = boxOf(el)!;
      const x = mode === "left" ? all.x : mode === "right" ? all.x + all.w - b.w : mode === "hcenter" ? all.x + (all.w - b.w) / 2 : b.x;
      const y = mode === "top" ? all.y : mode === "bottom" ? all.y + all.h - b.h : mode === "vmiddle" ? all.y + (all.h - b.h) / 2 : b.y;
      return { ...el, data: { ...el.data, x, y } } as El;
    }),
  );
}

export function distribute(store: BoardStore, ids: string[], axis: "h" | "v") {
  const els = ids.map((id) => store.get(id)).filter((el): el is El => !!el && el.kind !== "connector");
  if (els.length < 3) return;
  const key = axis === "h" ? "x" : "y";
  const size = axis === "h" ? "w" : "h";
  const sorted = els.map((el) => ({ el, b: boxOf(el)! })).sort((a, b) => a.b[key] - b.b[key]);
  const first = sorted[0].b;
  const last = sorted[sorted.length - 1].b;
  const used = sorted.reduce((s, x) => s + x.b[size], 0);
  const gap = (last[key] + last[size] - first[key] - used) / (sorted.length - 1);
  let cursor = first[key];
  store.put(
    sorted.map(({ el, b }) => {
      const next = { ...el, data: { ...el.data, [key]: cursor } } as El;
      cursor += b[size] + gap;
      return next;
    }),
  );
}

export function contentBounds(store: BoardStore): Box | null {
  return unionBox(store.list().map((el) => boundsOf(el, store.els)));
}

export function fitViewport(box: Box | null, stage: { w: number; h: number }, pad = 80): Viewport {
  if (!box || box.w + box.h === 0) return { x: stage.w / 2, y: stage.h / 2, zoom: 1 };
  const zoom = Math.min(2, Math.max(0.1, Math.min((stage.w - pad * 2) / Math.max(box.w, 1), (stage.h - pad * 2) / Math.max(box.h, 1))));
  return { zoom, x: stage.w / 2 - (box.x + box.w / 2) * zoom, y: stage.h / 2 - (box.y + box.h / 2) * zoom };
}

export const textTargets = (els: El[]) => els.filter((el) => el.kind === "text" || el.kind === "sticky" || el.kind === "shape");
export const boxTargets = (els: El[]) => els.filter(isBoxEl);
