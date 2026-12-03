import type { Dieline } from "@/lib/dieline/geometry";
import type { Layer } from "./types";

/** Lines a dragged layer can stick to: x values for vertical guides, y values for horizontal ones. */
export type SnapTargets = { xs: number[]; ys: number[] };
export type Guides = { xs: number[]; ys: number[] };

/** Axis-aligned box of a (possibly turned) layer. */
export function layerBox(l: Pick<Layer, "x" | "y" | "w" | "h" | "rotation">) {
  const t = (l.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
  const w = l.w * c + l.h * s, h = l.w * s + l.h * c;
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  return { x0: cx - w / 2, x1: cx + w / 2, cx, y0: cy - h / 2, y1: cy + h / 2, cy };
}

/** Sheet centre, every face's edges and centre, and the other layers' edges and centres. */
export function snapTargets(d: Pick<Dieline, "sheet" | "faces">, layers: Layer[], skip: string): SnapTargets {
  const { minX, minY, width, height } = d.sheet;
  const xs = [minX + width / 2], ys = [minY + height / 2];
  for (const f of Object.values(d.faces)) {
    if (!f) continue;
    xs.push(f.x, f.x + f.w / 2, f.x + f.w);
    ys.push(f.y, f.y + f.h / 2, f.y + f.h);
  }
  for (const l of layers) {
    if (l.id === skip) continue;
    const b = layerBox(l);
    xs.push(b.x0, b.cx, b.x1);
    ys.push(b.y0, b.cy, b.y1);
  }
  return { xs, ys };
}

/** Best shift (within `tol`) that lines one of `mine` up with one of `lines`. */
function best(mine: number[], lines: number[], tol: number) {
  let shift = 0, dist = tol, hit: number | null = null;
  for (const m of mine)
    for (const t of lines) {
      const g = Math.abs(t - m);
      if (g < dist) {
        dist = g;
        shift = t - m;
        hit = t;
      }
    }
  return { shift, hit };
}

/**
 * Nudge a moving layer so its left/centre/right and top/middle/bottom
 * land on the nearest target within `tol` mm. Returns the new position
 * and the guide lines to draw. Hold Alt while dragging to skip snapping.
 */
export function snapMove(l: Layer, x: number, y: number, t: SnapTargets, tol: number) {
  const b = layerBox({ ...l, x, y });
  const sx = best([b.x0, b.cx, b.x1], t.xs, tol);
  const sy = best([b.y0, b.cy, b.y1], t.ys, tol);
  const guides: Guides = { xs: sx.hit === null ? [] : [sx.hit], ys: sy.hit === null ? [] : [sy.hit] };
  return { x: x + sx.shift, y: y + sy.shift, guides };
}
