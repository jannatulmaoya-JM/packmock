// Flat paper packs: envelope, blister header card, and the glueless lock-corner tray.
// All sizes in mm. Same conventions as boxes.ts: y grows down the sheet.
import { DielineSpec, Pt, Seg, face, mirrorSegX, mirrorX, rect } from "./geometry";
import { euroHole, roundRect, taperParts, tapered } from "./boxes";

type Size = { width: number; depth: number; height: number };

/* ───────────────────────── Envelope ───────────────────────── */

/** Flap depths (mm) — shared by the dieline and the 3D model. */
export function envelopeParts(s: Size) {
  const W = s.width, H = s.height;
  return { top: H * 0.5, bottom: H * 0.62, side: Math.min(W * 0.2, H * 0.45) };
}

/** Top (closing) flap outline: a soft V hinged on y = 0, growing up. */
export function envelopeTopFlap(W: number, f: number): Pt[] {
  const tip = W * 0.07;
  return [[0, 0], [W * 0.1, -f * 0.3], [W / 2 - tip, -f], [W / 2 + tip, -f], [W * 0.9, -f * 0.3], [W, 0]];
}

/** Bottom (glued) flap outline, hinged on y = H, growing down. */
export function envelopeBottomFlap(W: number, H: number, f: number): Pt[] {
  return [[W, H], [W * 0.95, H + f], [W * 0.05, H + f], [0, H]];
}

/**
 * Envelope: FRONT in the middle, side flaps fold in first, the bottom flap
 * glues over them, and the top flap closes over everything.
 */
export function envelope(s: Size): DielineSpec {
  const W = s.width, H = s.height;
  const p = envelopeParts(s);
  const side: Pt[] = [[0, 0], [0, H], [-p.side, H * 0.86], [-p.side, H * 0.14]];
  const sideCrease: Seg = [[0, 0], [0, H]];
  return {
    // folded flaps are seen from the back: turned half a turn
    faces: { front: face(0, 0, W, H), back: face(0, H, W, p.bottom, 180), top: face(0, -p.top, W, p.top, 180) },
    pieces: [rect(0, 0, W, H), envelopeTopFlap(W, p.top), envelopeBottomFlap(W, H, p.bottom), side, mirrorX(side, W / 2)],
    creases: [[[0, 0], [W, 0]], [[0, H], [W, H]], sideCrease, mirrorSegX(sideCrease, W / 2)],
    panels: [rect(0, 0, W, H)],
    labels: [
      { text: "ENVELOPE FRONT", at: [W / 2, H / 2] },
      { text: "CLOSING FLAP", at: [W / 2, -p.top * 0.4], size: 0.7 },
      { text: "BACK FLAP (glue)", at: [W / 2, H + p.bottom * 0.45], size: 0.7 },
      { text: "SIDE", at: [-p.side / 2, H / 2], size: 0.6 },
      { text: "SIDE", at: [W + p.side / 2, H / 2], size: 0.6 },
    ],
  };
}

/* ─────────────────────── Blister header card ─────────────────────── */

/** Hang hole and blister window (mm, from the card's top-left) — shared with the 3D model. */
export function blisterParts(s: Size) {
  const W = s.width, H = s.height;
  const hangY = Math.max(9, Math.min(16, H * 0.07));
  const bw = W * 0.62, bh = H * 0.5;
  const win = { x: (W - bw) / 2, y: H * 0.34, w: bw, h: bh, r: Math.min(8, bw * 0.12) };
  // the blister's flange is caught between the two card layers, a little bigger than the window
  const flange = 6;
  return { hangY, win, flange, bubble: { w: bw - 4, h: bh - 4, d: Math.max(4, s.depth) } };
}

/**
 * Folded blister card: FRONT on top, BACK below, folded at the bottom edge.
 * The front has a window for the plastic bubble; both layers carry the
 * euro hang hole so they line up once folded.
 */
export function blisterCard(s: Size): DielineSpec {
  const W = s.width, H = s.height;
  const b = blisterParts(s);
  const hole = euroHole(W / 2, b.hangY, W);
  const w = b.win;
  return {
    faces: { front: face(0, 0, W, H), back: face(0, H, W, H, 180) },
    pieces: [rect(0, 0, W, H), rect(0, H, W, H)],
    creases: [[[0, H], [W, H]]],
    extraCuts: [
      hole,
      hole.map(([x, y]) => [x, 2 * H - y] as Pt), // same hole on the back, where it lands after folding
      roundRect(w.x, w.y, w.w, w.h, w.r),
    ],
    labels: [
      { text: "CARD FRONT", at: [W / 2, H * 0.22], size: 0.8 },
      { text: "BLISTER WINDOW", at: [W / 2, w.y + w.h / 2], size: 0.7 },
      { text: "CARD BACK", at: [W / 2, H * 1.5], size: 0.8 },
    ],
  };
}

/* ─────────────────────── Lock-corner tray ─────────────────────── */

/** Numbers the lock-corner dieline uses (mm). */
export function lockCornerParts(s: Size) {
  const D = s.depth, H = s.height;
  return {
    play: 1.5, // inner end wall is this much shorter and narrower so it folds clean
    tab: Math.max(5, Math.min(10, H * 0.25)),
    tabW: Math.max(8, Math.min(30, D * 0.18)),
    flap: Math.max(8, Math.min(D * 0.42, H * 1.1)), // corner flap length along the end wall
  };
}

/**
 * Glueless lock-corner tray. Corner flaps on the long walls fold onto the
 * end walls, then each end wall's inner layer folds down over them and its
 * two tabs lock into slots in the base — no glue.
 */
export function lockCornerTray(s: Size): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const p = lockCornerParts(s);
  const Hi = H - p.play;
  const tabYs = [D * 0.3, D * 0.7];
  const xo = -H - Hi; // free edge of the inner end wall

  // inner end wall with its locking tabs on the free edge
  const inner: Pt[] = [[-H, p.play], [xo, p.play]];
  for (const c of tabYs) inner.push([xo, c - p.tabW / 2], [xo - p.tab, c - p.tabW / 2 + 2], [xo - p.tab, c + p.tabW / 2 - 2], [xo, c + p.tabW / 2]);
  inner.push([xo, D - p.play], [-H, D - p.play]);

  const off = Math.min(p.flap * 0.15, H * 0.3); // corner flap taper
  const left: Pt[][] = [
    rect(-H, 0, H, D), // outer end wall
    inner,
    [[0, -1], [-p.flap, -1 - off], [-p.flap, -H + 2], [0, -H + 1]], // corner flap on the back wall
    [[0, D + 1], [0, D + H - 1], [-p.flap, D + H - 2], [-p.flap, D + 1 + off]], // corner flap on the front wall
  ];
  const leftCreases: Seg[] = [
    [[0, 0], [0, D]],
    [[-H, p.play], [-H, D - p.play]],
    [[0, -H + 1], [0, -1]],
    [[0, D + 1], [0, D + H - 1]],
  ];
  // slots in the base, just inside each end wall, for the tabs
  const slots: Pt[][] = [];
  for (const c of tabYs) {
    const sl = rect(p.play, c - p.tabW / 2, 1.5, p.tabW);
    slots.push([...sl, sl[0]], [...mirrorX(sl, W / 2), mirrorX(sl, W / 2)[0]]);
  }
  return {
    // seen from below like the food tray: base outside down
    faces: { bottom: face(0, 0, W, D, 180), front: face(0, D, W, H, 180), back: face(0, -H, W, H), right: face(-H, 0, H, D, 90), left: face(W, 0, H, D, 270) },
    pieces: [rect(0, 0, W, D), rect(0, -H, W, H), rect(0, D, W, H), ...left, ...left.map((q) => mirrorX(q, W / 2))],
    creases: [[[0, 0], [W, 0]], [[0, D], [W, D]], ...leftCreases, ...leftCreases.map((sg) => mirrorSegX(sg, W / 2))],
    extraCuts: slots,
    labels: [
      { text: "TRAY BASE", at: [W / 2, D / 2] },
      { text: "WALL", at: [W / 2, -H / 2], size: 0.8 },
      { text: "WALL", at: [W / 2, D + H / 2], size: 0.8 },
      { text: "END", at: [-H / 2, D / 2], size: 0.7 },
      { text: "END", at: [W + H / 2, D / 2], size: 0.7 },
      { text: "FOLD IN", at: [xo + Hi / 2, D / 2], size: 0.6 },
      { text: "FOLD IN", at: [W - xo - Hi / 2, D / 2], size: 0.6 },
    ],
  };
}

/* ─────────────────────── Chinese takeout box ─────────────────────── */

/**
 * Takeout pail numbers (mm): the popcorn box's flared body, plus the top
 * flaps. Front and back flaps meet in the middle; a tab on the front flap
 * slips into a slit in the back flap. Side flaps fold in first, underneath.
 */
export function takeoutParts(s: Size) {
  const p = taperParts(s, "popcorn");
  return {
    ...p,
    fd: p.Dt / 2, // front / back flap: half the top each
    tab: Math.max(6, Math.min(14, p.Dt * 0.12)),
    tabW: p.Wt * 0.22,
    fs: Math.min(p.Wt * 0.3, p.Dt * 0.42), // side flap
    chamfer: Math.min(p.Dt * 0.12, 10),
    rise: p.Wt * 0.38, // wire handle above the top
  };
}

export function takeoutBox(s: Size): DielineSpec {
  const body = tapered(s, "popcorn");
  const p = takeoutParts(s);
  const { Wb, Db, ox, oy, hF, hS, fd, tab, tabW, fs, chamfer: c } = p;
  const cx = Wb / 2;
  const Yf = Db + hF; // front wall's top edge
  const Yb = -hF; // back wall's top edge
  const front: Pt[] = [
    [-ox, Yf], [-ox + c, Yf + fd], [cx - tabW / 2, Yf + fd], [cx - tabW / 2 + 3, Yf + fd + tab],
    [cx + tabW / 2 - 3, Yf + fd + tab], [cx + tabW / 2, Yf + fd], [Wb + ox - c, Yf + fd], [Wb + ox, Yf],
  ];
  const back: Pt[] = [[-ox, Yb], [Wb + ox, Yb], [Wb + ox - c, Yb - fd], [-ox + c, Yb - fd]];
  const k = Math.min(fs * 0.7, (Db + 2 * oy) * 0.3);
  const right: Pt[] = [[-hS, -oy], [-hS, Db + oy], [-hS - fs, Db + oy - k], [-hS - fs, -oy + k]];
  const left = mirrorX(right, Wb / 2);
  const sideCrease: Seg = [[-hS, -oy], [-hS, Db + oy]];
  const slitY = Yb - fd + tab * 0.6; // the front tab tucks in here
  return {
    pieces: [...body.pieces, front, back, right, left],
    creases: [...body.creases, [[-ox, Yf], [Wb + ox, Yf]], [[-ox, Yb], [Wb + ox, Yb]], sideCrease, mirrorSegX(sideCrease, Wb / 2)],
    extraCuts: [[[cx - tabW / 2 - 1, slitY], [cx + tabW / 2 + 1, slitY]]],
    panels: [...(body.panels ?? []), front, back, right, left],
    // each wall's face also carries its top flap (the flap is the top part of the image)
    faces: {
      bottom: body.faces!.bottom,
      front: face(-ox, Db, Wb + 2 * ox, hF + fd + tab, 180),
      back: face(-ox, Yb - fd, Wb + 2 * ox, hF + fd),
      right: face(-hS - fs, -oy, hS + fs, Db + 2 * oy, 90),
      left: face(Wb, -oy, hS + fs, Db + 2 * oy, 270),
    },
    labels: [
      ...body.labels,
      { text: "FRONT FLAP", at: [cx, Yf + fd * 0.45], size: 0.6 },
      { text: "BACK FLAP", at: [cx, Yb - fd * 0.45], size: 0.6 },
      { text: "TUCK", at: [-hS - fs / 2, Db / 2], size: 0.5 },
      { text: "TUCK", at: [Wb + hS + fs / 2, Db / 2], size: 0.5 },
    ],
  };
}
