// Flexible packs (pouches, sachets) and metal packs (drink cans, tins).
// All sizes in mm. Same conventions as boxes.ts: y grows down the sheet.
import { DielineSpec, Label, Pt, Seg, arc, face, rect } from "./geometry";

type Size = { width: number; depth: number; height: number };

export type PouchKind = "standup" | "flat" | "sachet" | "pillow";

/** Seal widths and the other numbers a pouch's dieline and 3D model share (mm). */
export function pouchParts(s: Size, kind: PouchKind) {
  const W = s.width, H = s.height;
  return {
    /** side seal (pillow pouch: none, its sides are folds) */
    side: kind === "pillow" ? 0 : kind === "sachet" ? Math.max(4, Math.min(7, W * 0.08)) : Math.max(6, Math.min(10, W * 0.06)),
    /** top seal; the pillow pouch's crimped ends are wider */
    top: kind === "pillow" ? Math.max(12, Math.min(20, H * 0.08)) : kind === "sachet" ? Math.max(4, Math.min(7, H * 0.08)) : Math.max(8, Math.min(14, H * 0.06)),
    /** bottom seal (stand-up and flat pouches fold at the bottom, no seal) */
    bottom: kind === "pillow" ? Math.max(12, Math.min(20, H * 0.08)) : kind === "sachet" ? Math.max(4, Math.min(7, H * 0.08)) : 0,
    /** zip line, measured from the top */
    zipper: kind === "standup" ? Math.max(20, Math.min(40, H * 0.15)) : 0,
    /** bottom gusset strip (folds in half, up into the pouch) */
    gusset: kind === "standup" ? s.depth : 0,
    /** pillow pouch fin seal on the back */
    fin: kind === "pillow" ? 10 : 0,
    /** tear notch, measured from the top */
    notch: kind === "sachet" ? Math.max(4, Math.min(7, H * 0.08)) + 2 : Math.max(8, Math.min(14, H * 0.06)) + 6,
  };
}

/** Saw-tooth edge from (x0, y) to (x1, y); teeth stick out by `a` on the `dir` side. */
function zigzag(x0: number, x1: number, y: number, a: number, dir: -1 | 1): Pt[] {
  const n = Math.max(2, Math.round(Math.abs(x1 - x0) / 4));
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, y + (i % 2 ? dir * a : 0)]);
  return pts;
}

/** Small V tear notch cut into a side edge. */
const notchAt = (x: number, y: number, dir: -1 | 1): Pt[] => [[x, y - 2], [x + dir * 4, y], [x, y + 2]];

/** Seal guide lines (shown as folds so printers see them) for one face at (x, y). */
function sealGuides(x: number, y: number, W: number, H: number, p: ReturnType<typeof pouchParts>, flipped: boolean) {
  const segs: Seg[] = [];
  if (p.side) segs.push([[x + p.side, y], [x + p.side, y + H]], [[x + W - p.side, y], [x + W - p.side, y + H]]);
  const top = flipped ? y + H - p.top : y + p.top;
  if (p.top) segs.push([[x, top], [x + W, top]]);
  if (p.bottom) {
    const bot = flipped ? y + p.bottom : y + H - p.bottom;
    segs.push([[x, bot], [x + W, bot]]);
  }
  if (p.zipper) {
    const zy = flipped ? y + H - p.zipper : y + p.zipper;
    segs.push([[x + p.side, zy], [x + W - p.side, zy]]);
  }
  return segs;
}

/** Printable area of a pouch face, inside the seals. */
function printArea(x: number, y: number, W: number, H: number, p: ReturnType<typeof pouchParts>, flipped: boolean) {
  const t = flipped ? p.bottom : p.top, b = flipped ? p.top : p.bottom;
  return rect(x + p.side, y + t, W - 2 * p.side, H - t - b);
}

/**
 * Pouches and sachets:
 * - stand-up (doypack): FRONT, bottom gusset that folds up inside, BACK — one web; side seals, zipper.
 * - flat (3-side seal): FRONT and BACK folded at the bottom; side and top seals.
 * - sachet (4-side seal): FRONT and BACK apart, saw-tooth top and bottom.
 * - pillow (chips bag): one web wrapped round with a fin seal down the back, crimped ends.
 */
export function pouch(s: Size, kind: PouchKind): DielineSpec {
  const W = s.width, H = s.height;
  const p = pouchParts(s, kind);
  const labels: Label[] = [];
  const creases: Seg[] = [];
  const extraCuts: Pt[][] = [];

  if (kind === "sachet") {
    const gap = 15, bx = W + gap, a = 1.5;
    const outline = (x: number): Pt[] => [...zigzag(x, x + W, 0, a, -1), ...zigzag(x + W, x, H, a, 1)];
    creases.push(...sealGuides(0, 0, W, H, p, false), ...sealGuides(bx, 0, W, H, p, false));
    extraCuts.push(notchAt(0, p.notch, 1), notchAt(bx + W, p.notch, -1));
    labels.push(
      { text: "FRONT", at: [W / 2, H / 2] },
      { text: "BACK", at: [bx + W / 2, H / 2] },
      { text: "SEAL", at: [W / 2, p.top / 2], size: 0.35 },
      { text: "SEAL", at: [bx + W / 2, p.top / 2], size: 0.35 }
    );
    return {
      pieces: [outline(0), outline(bx)],
      creases,
      extraCuts,
      labels,
      panels: [printArea(0, 0, W, H, p, false), printArea(bx, 0, W, H, p, false)],
      faces: { front: face(0, 0, W, H), back: face(bx, 0, W, H) },
    };
  }

  if (kind === "pillow") {
    const h = W / 2, f = p.fin;
    // web: fin | back (right half) | FRONT | back (left half) | fin
    const x0 = -h - f, x1 = W + h + f;
    creases.push(
      [[0, 0], [0, H]],
      [[W, 0], [W, H]],
      [[-h, 0], [-h, H]],
      [[W + h, 0], [W + h, H]],
      [[x0, p.top], [x1, p.top]],
      [[x0, H - p.bottom], [x1, H - p.bottom]]
    );
    extraCuts.push(notchAt(x0, p.top + 5, 1), notchAt(x1, p.top + 5, -1));
    labels.push(
      { text: "FRONT", at: [W / 2, H / 2] },
      { text: "BACK", at: [-h / 2, H / 2], size: 0.8 },
      { text: "BACK", at: [W + h / 2, H / 2], size: 0.8 },
      { text: "FIN", at: [x0 + f / 2, H / 2], size: 0.35 },
      { text: "FIN", at: [x1 - f / 2, H / 2], size: 0.35 },
      { text: "CRIMP SEAL", at: [W / 2, p.top / 2], size: 0.4 },
      { text: "CRIMP SEAL", at: [W / 2, H - p.bottom / 2], size: 0.4 }
    );
    return {
      pieces: [rect(x0, 0, x1 - x0, H)],
      creases,
      extraCuts,
      labels,
      panels: [rect(0, p.top, W, H - p.top - p.bottom), rect(-h, p.top, h, H - p.top - p.bottom), rect(W, p.top, h, H - p.top - p.bottom)],
      faces: {
        front: face(0, 0, W, H),
        // seen from behind, the half that wraps round from the front's right edge is on the left
        back: { ...face(W, 0, h, H), more: [face(-h, 0, h, H)], moreDir: "right" },
      },
    };
  }

  // stand-up and flat: FRONT, (gusset), BACK upside down below it
  const G = p.gusset;
  const by = H + G; // back panel's top on the sheet
  creases.push([[0, H], [W, H]], ...sealGuides(0, 0, W, H, p, false), ...sealGuides(0, by, W, H, p, true));
  if (G) creases.push([[0, H + G / 2], [W, H + G / 2]], [[0, by], [W, by]]);
  extraCuts.push(notchAt(0, p.notch, 1), notchAt(W, p.notch, -1), notchAt(0, by + H - p.notch, 1), notchAt(W, by + H - p.notch, -1));
  labels.push(
    { text: "FRONT", at: [W / 2, H / 2] },
    { text: "BACK", at: [W / 2, by + H / 2] },
    { text: "TOP SEAL", at: [W / 2, p.top / 2], size: 0.4 },
    { text: "TOP SEAL", at: [W / 2, by + H - p.top / 2], size: 0.4 }
  );
  if (p.zipper) labels.push({ text: "ZIPPER", at: [W / 2, p.zipper - 3], size: 0.35 }, { text: "ZIPPER", at: [W / 2, by + H - p.zipper + 3], size: 0.35 });
  if (G) labels.push({ text: "BOTTOM GUSSET — FOLDS UP INSIDE", at: [W / 2, H + G / 2], size: 0.45 });
  else labels.push({ text: "FOLD", at: [W / 2, H + 3], size: 0.35 });
  return {
    pieces: [rect(0, 0, W, H + G + H)],
    creases,
    extraCuts,
    labels,
    panels: [printArea(0, 0, W, H, p, false), printArea(0, by, W, H, p, true), ...(G ? [rect(0, H, W, G)] : [])],
    faces: {
      front: face(0, 0, W, H),
      back: face(0, by, W, H, 180),
      ...(G ? { bottom: face(0, H, W, G) } : {}),
    },
  };
}

/** Drink can: printed straight onto the body between the neck and the base (mm). */
export const drinkCanParts = (s: Size) => ({ neck: s.height * 0.1, base: s.height * 0.07 });

/** Drink can artwork area: the body rolled out flat (no seam, so no overlap). */
export function drinkCan(s: Size): DielineSpec {
  const { neck, base } = drinkCanParts(s);
  const w = Math.PI * s.width, h = s.height - neck - base;
  return {
    pieces: [rect(0, 0, w, h)],
    creases: [],
    labels: [
      { text: "CAN BODY — PRINTED ON THE CAN, FRONT IS THE CENTRE", at: [w / 2, h / 2], size: 0.7 },
      { text: "NECK", at: [w / 2, -4], size: 0.35 },
    ],
    panels: [rect(0, 0, w, h)],
    faces: { front: face(0, 0, w, h) },
  };
}

/** Round tin: lid height = depth; the lid is a little wider than the body (mm). */
export const tinParts = (s: Size) => ({ lidH: Math.max(8, Math.min(s.depth, s.height * 0.5)), play: 1, overlap: 6 });

/** Round tin wraps: body band, lid band and lid top. */
export function roundTin(s: Size): DielineSpec {
  const { lidH, play, overlap } = tinParts(s);
  const d = s.width, ld = d + 2 * play;
  const bw = Math.PI * d + overlap, bh = s.height - 2;
  const lw = Math.PI * ld + overlap;
  const ly = bh + 15, cy = ly + lidH + 15 + ld / 2;
  return {
    pieces: [rect(0, 0, bw, bh), rect(0, ly, lw, lidH), arc(ld / 2, cy, ld / 2, 0, 360, 72).slice(0, -1)],
    creases: [],
    labels: [
      { text: "BODY WRAP — FRONT IS THE CENTRE", at: [(bw - overlap) / 2, bh / 2], size: 0.7 },
      { text: "LID WRAP", at: [(lw - overlap) / 2, ly + lidH / 2], size: 0.6 },
      { text: "LID TOP", at: [ld / 2, cy], size: 0.6 },
    ],
    panels: [rect(0, 0, bw - overlap, bh), rect(0, ly, lw - overlap, lidH)],
    faces: { front: face(0, 0, bw, bh), back: face(0, ly, lw, lidH), top: face(0, cy - ld / 2, ld, ld) },
  };
}

/**
 * Squeeze tube (cream, toothpaste), standing on its cap. width = tube
 * diameter, height = total length including the cap (mm).
 */
export function squeezeParts(s: Size) {
  const R = s.width / 2, H = s.height;
  const capH = Math.max(10, Math.min(H * 0.14, 30));
  const shoulder = Math.max(4, R * 0.35);
  const crimp = Math.max(6, Math.min(H * 0.06, 14));
  return { R, capH, capR: R * 0.86, shoulder, bodyY: capH + shoulder, crimp, length: H - capH - shoulder };
}

/** Squeeze tube artwork: the body rolled out flat, crimp seal at the top. */
export function squeezeTube(s: Size): DielineSpec {
  const p = squeezeParts(s);
  const w = 2 * Math.PI * p.R, h = p.length;
  return {
    pieces: [rect(0, 0, w, h)],
    creases: [[[0, p.crimp], [w, p.crimp]]],
    labels: [
      { text: "TUBE BODY — FRONT IS THE CENTRE", at: [w / 2, h / 2], size: 0.7 },
      { text: "CRIMP SEAL (flattened)", at: [w / 2, p.crimp / 2], size: 0.4 },
      { text: "SHOULDER / CAP END", at: [w / 2, h - 4], size: 0.35 },
    ],
    panels: [rect(0, p.crimp, w, h - p.crimp)],
    faces: { front: face(0, 0, w, h) },
  };
}
