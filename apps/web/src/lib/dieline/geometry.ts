// Dieline engine. All numbers are millimetres, y grows downwards (like SVG).
//
// A box is described as PIECES (closed outlines of each panel/flap) and
// CREASES (fold lines where two pieces meet). Cut lines are worked out
// automatically: every piece edge that is not covered by a crease is a cut.

import { offsetOutline, safeAreas } from "./shape";

export type Pt = [number, number];
export type Seg = [Pt, Pt];

export type Label = { text: string; at: Pt; size?: number };

/**
 * Where a 3D face's artwork sits on the flat dieline: a rectangle, plus how
 * far (clockwise) to turn that crop so it reads upright on the finished box.
 * Sides read as seen from outside; the top as seen from above with the front
 * at the bottom; the bottom with the front edge at the top.
 */
export type FaceRegion = {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: 0 | 90 | 180 | 270;
  /**
   * More parts of the same 3D face that sit elsewhere on the sheet (e.g. a
   * hinged lid's front wall above the base's front wall). Each is turned on
   * its own, then stacked below the first, top to bottom.
   */
  more?: Omit<FaceRegion, "more" | "moreDir">[];
  /** Stack the `more` parts below (default) or to the right (a pillow pouch's back, split by the fin seal). */
  moreDir?: "below" | "right";
};
export type FaceKey = "front" | "back" | "left" | "right" | "top" | "bottom";
export type FaceMap = Partial<Record<FaceKey, FaceRegion>>;
export const face = (x: number, y: number, w: number, h: number, rot: FaceRegion["rot"] = 0): FaceRegion => ({ x, y, w, h, rot });

export type DielineSpec = {
  /** Which part of the sheet becomes which side of the 3D model */
  faces?: FaceMap;
  pieces: Pt[][];
  creases: Seg[];
  labels: Label[];
  /** Cuts inside the outline, e.g. slit locks */
  extraCuts?: Pt[][];
  /** Main printed panels for safe zones (defaults to every rectangular piece) */
  panels?: Pt[][];
};

export const BLEED = 3; // mm printed past the cut line
export const SAFE = 3; // mm to keep text away from folds and cuts

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };

export type Dieline = {
  cut: Pt[][]; // polylines
  crease: Seg[];
  bleed: Pt[][]; // closed outlines BLEED mm outside the cut
  safe: Pt[][]; // closed outlines SAFE mm inside each main panel
  labels: Label[];
  faces: FaceMap;
  bounds: Bounds; // the cut size
  sheet: Bounds; // cut + bleed
};

const EPS = 1e-6;

export const rect = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** Points along a circular arc (angles in degrees, y-down). */
export function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 8): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/**
 * Tuck flap with rounded corners, hinged on the line y = y0 between x = xa and xb.
 * dir = -1 grows upwards, +1 grows downwards.
 */
export function tuckFlap(xa: number, xb: number, y0: number, depth: number, dir: -1 | 1): Pt[] {
  const r = Math.max(0.5, Math.min(depth * 0.6, (xb - xa) * 0.25, 8));
  const yEnd = y0 + dir * depth;
  if (dir === -1) {
    return [[xa, y0], ...arc(xa + r, yEnd + r, r, 180, 270), ...arc(xb - r, yEnd + r, r, 270, 360), [xb, y0]];
  }
  return [[xb, y0], ...arc(xb - r, yEnd - r, r, 0, 90), ...arc(xa + r, yEnd - r, r, 90, 180), [xa, y0]];
}

export const mirrorX = (pts: Pt[], axis: number): Pt[] => pts.map(([x, y]) => [2 * axis - x, y]);
export const mirrorSegX = ([a, b]: Seg, axis: number): Seg => [
  [2 * axis - a[0], a[1]],
  [2 * axis - b[0], b[1]],
];

/** Parts of segment AB (as t-ranges 0..1) that are NOT covered by any crease. */
function uncovered(a: Pt, b: Pt, creases: Seg[]): [number, number][] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 < EPS) return [];
  const len = Math.sqrt(len2);
  const covered: [number, number][] = [];
  for (const [c, d] of creases) {
    // both crease ends must lie on the line through A and B
    const crossC = ((c[0] - a[0]) * dy - (c[1] - a[1]) * dx) / len;
    const crossD = ((d[0] - a[0]) * dy - (d[1] - a[1]) * dx) / len;
    if (Math.abs(crossC) > 1e-4 || Math.abs(crossD) > 1e-4) continue;
    const tc = ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / len2;
    const td = ((d[0] - a[0]) * dx + (d[1] - a[1]) * dy) / len2;
    const lo = Math.max(0, Math.min(tc, td));
    const hi = Math.min(1, Math.max(tc, td));
    if (hi - lo > EPS) covered.push([lo, hi]);
  }
  covered.sort((p, q) => p[0] - q[0]);
  const free: [number, number][] = [];
  let t = 0;
  for (const [lo, hi] of covered) {
    if (lo > t + EPS) free.push([t, lo]);
    t = Math.max(t, hi);
  }
  if (t < 1 - EPS) free.push([t, 1]);
  // drop slivers shorter than 0.05 mm
  return free.filter(([lo, hi]) => (hi - lo) * len > 0.05);
}

const key = ([x, y]: Pt) => `${x.toFixed(3)},${y.toFixed(3)}`;

/** Join loose segments into as few polylines as possible. */
function chain(segs: Seg[]): Pt[][] {
  const left = [...segs];
  const lines: Pt[][] = [];
  while (left.length) {
    const [a, b] = left.pop()!;
    const line: Pt[] = [a, b];
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const [c, d] = left[i];
        const end = key(line[line.length - 1]);
        const start = key(line[0]);
        if (key(c) === end) line.push(d);
        else if (key(d) === end) line.push(c);
        else if (key(d) === start) line.unshift(c);
        else if (key(c) === start) line.unshift(d);
        else continue;
        left.splice(i, 1);
        grew = true;
        break;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Turn a box description into cut + crease lines ready to draw or export. */
export function resolveDieline(spec: DielineSpec): Dieline {
  const cutSegs: Seg[] = [];
  const seen = new Set<string>();
  // Points closer than 0.001 mm are the same corner. Snap each one to the first
  // seen, so rounding noise can't split a corner into two and leave the outline open.
  const corners: Pt[] = [];
  const canon = (p: Pt): Pt => {
    for (const c of corners) if (Math.abs(c[0] - p[0]) < 1e-3 && Math.abs(c[1] - p[1]) < 1e-3) return c;
    corners.push(p);
    return p;
  };
  for (const piece of spec.pieces) {
    for (let i = 0; i < piece.length; i++) {
      const a = piece[i];
      const b = piece[(i + 1) % piece.length];
      for (const [lo, hi] of uncovered(a, b, spec.creases)) {
        // keep the exact corner points: a + (b - a) * 1 can land a hair off b, and a
        // value like 11.0075 then rounds two ways, so the outline never closes (no bleed)
        const p = canon(lo === 0 ? a : [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]);
        const q = canon(hi === 1 ? b : [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi]);
        const id = [key(p), key(q)].sort().join("|");
        if (seen.has(id)) continue; // same edge shared by two pieces
        seen.add(id);
        cutSegs.push([p, q]);
      }
    }
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const piece of spec.pieces)
    for (const [x, y] of piece) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }

  const outline = chain(cutSegs);
  const closed = outline.filter((l) => l.length > 3 && key(l[0]) === key(l[l.length - 1]));
  const bleed = closed.map((l) => offsetOutline(l, BLEED));
  // The printed sheet also has to hold the bleed
  let sx0 = minX, sy0 = minY, sx1 = maxX, sy1 = maxY;
  for (const b of bleed)
    for (const [x, y] of b) {
      sx0 = Math.min(sx0, x);
      sy0 = Math.min(sy0, y);
      sx1 = Math.max(sx1, x);
      sy1 = Math.max(sy1, y);
    }

  return {
    cut: [...outline, ...(spec.extraCuts ?? [])],
    bleed,
    safe: safeAreas(spec.panels ?? spec.pieces, SAFE),
    crease: spec.creases,
    labels: spec.labels,
    faces: spec.faces ?? {},
    bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
    sheet: { minX: sx0, minY: sy0, maxX: sx1, maxY: sy1, width: sx1 - sx0, height: sy1 - sy0 },
  };
}
