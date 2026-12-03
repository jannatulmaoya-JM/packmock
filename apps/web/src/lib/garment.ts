// T-shirt and polo shapes, worked out in millimetres so the flat print
// pattern (dieline) and the 3D garment always agree.
//   size.width  = chest width, laid flat
//   size.height = body length (shoulder to hem)
//   size.depth  = sleeve tip to sleeve tip (follows the width)
// Coordinates: x across (0 = centre), y DOWN from the top of the shoulders.

import { DielineSpec, Label, face } from "./dieline/geometry";

type Size = { width: number; depth: number; height: number };
type P = [number, number];

export type GarmentId = "tshirt" | "polo" | "longsleeve" | "hoodie" | "tote";

/** How wide the garment is from sleeve tip to sleeve tip, as a share of the chest width. */
export const GARMENT_SPAN = 1.6;
/** Same for each garment (long sleeves reach further out; a tote has none). */
export const garmentSpan = (id: GarmentId) => (id === "tote" ? 1 : id === "longsleeve" || id === "hoodie" ? 2 : GARMENT_SPAN);

const longSleeves = (id: GarmentId) => id === "longsleeve" || id === "hoodie";

export type Garment = {
  /** closed outline of one panel (front or back), y down */
  outline: P[];
  /** the neckline part of the outline, left neck point → right neck point */
  neck: P[];
  bounds: { minX: number; minY: number; w: number; h: number };
  /** main print area on the chest / back */
  print: { x: number; y: number; w: number; h: number };
};

function garmentParts(id: GarmentId, s: Size) {
  const W = s.width, L = s.height;
  return {
    W,
    L,
    shoulder: W * 0.88,
    neckW: id === "hoodie" ? W * 0.38 : W * 0.34,
    drop: W * 0.06, // shoulder slope
    frontNeck: id === "polo" ? W * 0.09 : id === "hoodie" ? W * 0.12 : W * 0.17,
    backNeck: W * 0.05,
    // sleeve length along its top edge, cuff width, and how far it hangs below horizontal
    sleeve: longSleeves(id) ? W * 0.9 : W * 0.4,
    sleeveOpen: longSleeves(id) ? W * 0.2 : W * 0.36,
    sleeveAngle: ((longSleeves(id) ? 46 : 27) * Math.PI) / 180,
    armpit: W * 0.46,
  };
}

/** Hoodie extras: hood size, kangaroo pocket and the rib waistband (mm). */
export function hoodieParts(s: Size) {
  const W = s.width, L = s.height;
  // the hood lies flat behind the shoulders, only its top arc showing above them
  return { hoodW: W * 0.66, hoodH: W * 0.4, pocketTop: L * 0.6, pocketBottom: L * 0.88, pocketW: W * 0.62, band: W * 0.1, string: W * 0.32 };
}

/** Tote bag: canvas panel with two straps (mm). */
export const toteParts = (s: Size) => ({ strap: 28, strapLen: s.height * 1.4, strapDx: s.width * 0.2 });

/** One panel's outline. Front has the deeper neckline. */
export function garment(id: GarmentId, s: Size, side: "front" | "back"): Garment {
  if (id === "tote") {
    // a plain rectangle; the print area is most of it
    const W = s.width, H = s.height;
    const outline: P[] = [[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]];
    return { outline, neck: [], bounds: { minX: -W / 2, minY: 0, w: W, h: H }, print: { x: -W * 0.38, y: H * 0.12, w: W * 0.76, h: H * 0.7 } };
  }
  const g = garmentParts(id, s);
  const depth = side === "front" ? g.frontNeck : g.backNeck;
  const sh: P = [g.shoulder / 2, g.drop];
  const dir: P = [Math.cos(g.sleeveAngle), Math.sin(g.sleeveAngle)];
  const tipTop: P = [sh[0] + g.sleeve * dir[0], sh[1] + g.sleeve * dir[1]];
  const tipBot: P = [tipTop[0] - g.sleeveOpen * dir[1], tipTop[1] + g.sleeveOpen * dir[0]];
  const arm: P = [g.W / 2, g.armpit];
  const hem: P = [g.W / 2 * 1.02, g.L];
  // neckline: half-ellipse from the left neck point down to the centre and up to the right
  const neck: P[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (Math.PI * i) / 24;
    neck.push([(g.neckW / 2) * Math.cos(a), depth * Math.sin(a)]);
  }
  const right: P[] = [sh, tipTop, tipBot, arm, hem];
  const left: P[] = right.map(([x, y]) => [-x, y] as P).reverse();
  // gentle curve along the hem
  const hemPts: P[] = [];
  for (let i = 1; i < 12; i++) {
    const t = i / 12;
    hemPts.push([hem[0] - 2 * hem[0] * t, g.L + Math.sin(Math.PI * t) * g.W * 0.012]);
  }
  const outline: P[] = [...neck, ...right, ...hemPts, ...left];
  const xs = outline.map((p) => p[0]), ys = outline.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const pw = g.W * 0.58, ph = Math.min(g.L * 0.55, pw * 1.3);
  return {
    outline,
    neck,
    bounds: { minX, minY, w: Math.max(...xs) - minX, h: Math.max(...ys) - minY },
    print: { x: -pw / 2, y: g.frontNeck + g.W * 0.08, w: pw, h: ph },
  };
}

/** Polo extras: collar width and placket (button strip) size, mm. */
export function poloParts(s: Size) {
  const W = s.width;
  // buttons sit below the collar points: first one at buttonTop, then every buttonGap
  return { collar: W * 0.15, placketW: W * 0.075, placketL: W * 0.36, buttons: 3, buttonTop: W * 0.2, buttonGap: W * 0.065 };
}

/**
 * Flat print pattern: FRONT and BACK panels side by side (all-over print),
 * with the usual chest / back print area marked as the safe zone.
 */
export function garmentPattern(s: Size, id: GarmentId): DielineSpec {
  const f = garment(id, s, "front"), b = garment(id, s, "back");
  const gap = 40;
  const place = (g: Garment, ox: number) => g.outline.map(([x, y]) => [x - g.bounds.minX + ox, y - g.bounds.minY] as P);
  const bx = f.bounds.w + gap;
  const printRect = (g: Garment, ox: number): P[] => {
    const x = g.print.x - g.bounds.minX + ox, y = g.print.y - g.bounds.minY;
    return [[x, y], [x + g.print.w, y], [x + g.print.w, y + g.print.h], [x, y + g.print.h]];
  };
  const labels: Label[] = [
    { text: "FRONT", at: [f.bounds.w / 2, f.bounds.h * (id === "tote" ? 0.92 : 0.82)] },
    { text: "BACK — AS SEEN FROM BEHIND", at: [bx + b.bounds.w / 2, b.bounds.h * 0.82], size: 0.8 },
    { text: "PRINT AREA", at: [f.bounds.w / 2, f.print.y - f.bounds.minY + 8], size: 0.5 },
    { text: "PRINT AREA", at: [bx + b.bounds.w / 2, b.print.y - b.bounds.minY + 8], size: 0.5 },
  ];
  if (id === "polo") labels.push({ text: "COLLAR AND PLACKET: RIB KNIT", at: [f.bounds.w / 2, f.bounds.h * 0.9], size: 0.45 });
  if (id === "hoodie") labels.push({ text: "HOOD, CUFFS AND WAISTBAND: PLAIN FABRIC", at: [f.bounds.w / 2, f.bounds.h * 0.9], size: 0.45 });
  const pieces = [place(f, 0), place(b, bx)];
  if (id === "tote") {
    // two straps, cut as strips under the panels
    const t = toteParts(s);
    for (let i = 0; i < 2; i++) {
      const y = f.bounds.h + 30 + i * (t.strap + 15);
      pieces.push([[0, y], [t.strapLen, y], [t.strapLen, y + t.strap], [0, y + t.strap]]);
      labels.push({ text: "STRAP — SEW ENDS INSIDE THE TOP", at: [t.strapLen / 2, y + t.strap / 2], size: 0.45 });
    }
  }
  return {
    pieces,
    creases: [],
    labels,
    panels: [printRect(f, 0), printRect(b, bx)],
    faces: { front: face(0, 0, f.bounds.w, f.bounds.h), back: face(bx, 0, b.bounds.w, b.bounds.h) },
  };
}
