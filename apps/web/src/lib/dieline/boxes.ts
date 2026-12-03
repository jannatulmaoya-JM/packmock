import { BoxTypeId, getBoxType } from "@/lib/boxTypes";
import { BottleShapeId, SquareBottleId, labelSize, squareBottle } from "@/lib/bottle";
import { DielineSpec, FaceKey, FaceMap, Label, Pt, Seg, arc, face, mirrorSegX, mirrorX, rect, resolveDieline, tuckFlap } from "./geometry";
import { fillet } from "./shape";
import { drinkCan, pouch, roundTin, squeezeTube } from "./flexible";
import { blisterCard, envelope, lockCornerTray, takeoutBox, takeoutParts } from "./cards";
import { garmentPattern } from "@/lib/garment";

/** labelW / labelH: a bottle label of the person's own size (lib/bottle.ts) */
type Size = { width: number; depth: number; height: number; labelW?: number; labelH?: number; capH?: number; capW?: number };

/** Tuck flap length — same rule the 3D model uses, so 2D and 3D match. */
export const tuckLength = (id: BoxTypeId, s: Size) => Math.min(s.depth * getBoxType(id).tuckRatio, s.height * 0.6);

/** Closed rounded rectangle (for windows and handle holes). */
export function roundRect(x: number, y: number, w: number, h: number, r: number): Pt[] {
  const rr = Math.max(0.1, Math.min(r, w / 2, h / 2));
  const pts: Pt[] = [
    ...arc(x + w - rr, y + rr, rr, 270, 360, 6),
    ...arc(x + w - rr, y + h - rr, rr, 0, 90, 6),
    ...arc(x + rr, y + h - rr, rr, 90, 180, 6),
    ...arc(x + rr, y + rr, rr, 180, 270, 6),
  ];
  return [...pts, pts[0]];
}

/** Window cut-out on the front panel (mm from the panel's top-left corner). The 3D model uses the same numbers. */
export function windowRect(W: number, H: number) {
  const w = W * 0.62;
  const h = Math.min(H * 0.42, W * 0.9);
  const r = Math.min(6, w * 0.12, h * 0.12);
  return { x: (W - w) / 2, y: H * 0.16, w, h, r };
}

/** Handle hole in a gable box's handle panel (mm from the handle panel's top-left corner). */
export function handleRect(W: number, Hh: number) {
  const w = Math.min(W * 0.55, 90);
  const h = Math.min(Hh * 0.38, 24);
  return { x: (W - w) / 2, y: Hh * 0.25, w, h, r: h / 2 };
}

/** Gable roof numbers shared by the dieline and the 3D model. */
export function gableParts(s: Size) {
  const r = s.depth / 2; // roof rise — 45° roof
  return { r, R: Math.hypot(s.depth / 2, r), Hh: Math.max(25, Math.min(70, s.height * 0.4)) };
}

/** How tall the finished 3D model stands (mm) — gable boxes add roof + handle above the walls. */
export function standingHeight(id: BoxTypeId, s: Size) {
  const bt = getBoxType(id);
  if (bt.hangTab) return s.height + hangHeight(s);
  if (bt.model === "bag") return s.height + bagParts(s, bt.bagStyle).handleH;
  if (bt.cupLid === "dome") return s.height + 90; // the straw sticks up out of the dome
  // tote straps and a hoodie's hood rise above the panel
  if (bt.garment === "tote") return s.height * 1.65;
  // wire handle above the top, or the flaps standing open — whichever is higher
  if (id === "takeout") {
    const p = takeoutParts(s);
    return s.height + Math.max(p.rise, p.fd + p.tab);
  }
  if (bt.garment === "hoodie") return s.height + s.width * 0.14;
  if (bt.sleeveOnly) return s.height * CUP_AROUND_SLEEVE.total;
  if (bt.model !== "gable") return s.height;
  const g = gableParts(s);
  return s.height + g.r + g.Hh;
}

/**
 * mm → scene units for the 3D view. The type's own default size is the yardstick
 * (its largest side = 2 units), so making one side bigger really grows the model
 * instead of shrinking the others to fit. Only a model far bigger or smaller than
 * the default is pulled back so it still sits in the frame.
 */
export function sceneScale(id: BoxTypeId, s: Size) {
  const d = getBoxType(id).defaults;
  const ref = Math.max(d.width, d.depth, standingHeight(id, d));
  const cur = Math.max(s.width, s.depth, standingHeight(id, s));
  return 2 / Math.min(Math.max(ref, cur / 1.3), cur * 2.5);
}

/** Pillow end curve depth (mm) — shared by the dieline and the 3D model. */
export const pillowCurve = (s: Size) => Math.max(3, Math.min(s.depth * 0.35, s.width * 0.3, s.height * 0.2));

/**
 * Crash-lock (auto-lock) bottom for a 4-panel tube: FRONT 0..W, SIDE, BACK, SIDE.
 * Front and back flaps have a 45° fold with a glue area and a lock tongue;
 * side flaps have a notch the tongues hook into. Glued flat, it pops open by itself.
 */
function crashLockBottom(W: number, D: number, H: number, gap: number) {
  const x1 = W, x2 = W + D, x3 = 2 * W + D;
  const pieces: Pt[][] = [];
  const creases: Seg[] = [];
  const labels: Label[] = [];
  const hw = D / 2; // front/back flaps meet in the middle
  const lk = Math.min(8, D * 0.18, W * 0.1); // lock tongue length
  const lw = Math.min(W * 0.16, 25); // half width of the tongue
  const k = Math.max(2, Math.min(hw, W / 2 - lw - gap - 2)); // glue fold run
  const ch = Math.min(D * 0.2, W * 0.12);
  for (const a of [0, x2]) {
    const m = a + W / 2;
    pieces.push([
      [a + gap, H], [a + gap, H + hw],
      [m - lw, H + hw], [m - lw * 0.6, H + hw + lk], [m + lw * 0.6, H + hw + lk], [m + lw, H + hw],
      [a + W - gap - ch, H + hw], [a + W - gap, H + hw - ch], [a + W - gap, H],
    ]);
    creases.push([[a + gap, H], [a + W - gap, H]], [[a + gap, H], [a + gap + k, H + hw]]);
    labels.push({ text: "GLUE", at: [a + gap + k * 0.3, H + hw * 0.75], size: 0.5 });
  }
  const fd = Math.max(5, W / 2 - 1);
  const nw = Math.min(lw * 0.65, D * 0.25);
  const nd = Math.min(lk + 1, fd * 0.3);
  for (const b of [x1, x3]) {
    const c = b + D / 2;
    pieces.push([
      [b + gap, H], [b + gap, H + fd * 0.55], [b + D * 0.2, H + fd],
      [c - nw, H + fd], [c - nw, H + fd - nd], [c + nw, H + fd - nd], [c + nw, H + fd],
      [b + D * 0.9 - gap, H + fd], [b + D - gap, H + fd * 0.8], [b + D - gap, H],
    ]);
    creases.push([[b + gap, H], [b + D - gap, H]]);
  }
  return { pieces, creases, labels };
}

/**
 * Snap-lock (1-2-3) bottom: fold the two side flaps in (1), then the front
 * flap (2) whose tongue drops into the notch of the back flap (3).
 */
function snapLockBottom(W: number, D: number, H: number, gap: number) {
  const x1 = W, x2 = W + D, x3 = 2 * W + D;
  const pieces: Pt[][] = [];
  const creases: Seg[] = [];
  const labels: Label[] = [];
  const ch = Math.min(D * 0.15, W * 0.1);
  const tw = Math.min(W * 0.18, 20); // half width of the tongue
  const lk = Math.min(D * 0.2, 10); // tongue length
  // 2 — front flap with the tongue
  const f = D / 2, m0 = W / 2;
  pieces.push([
    [gap, H], [gap + ch, H + f], [m0 - tw, H + f], [m0 - tw, H + f + lk],
    [m0 + tw, H + f + lk], [m0 + tw, H + f], [W - gap - ch, H + f], [W - gap, H],
  ]);
  // 3 — back flap with the notch the tongue drops into
  const b = D / 2 + lk, m2 = x2 + W / 2;
  pieces.push([
    [x2 + gap, H], [x2 + gap + ch, H + b], [m2 - tw - 1, H + b], [m2 - tw - 1, H + b - lk],
    [m2 + tw + 1, H + b - lk], [m2 + tw + 1, H + b], [x3 - gap - ch, H + b], [x3 - gap, H],
  ]);
  creases.push([[gap, H], [W - gap, H]], [[x2 + gap, H], [x3 - gap, H]]);
  labels.push({ text: "2", at: [m0, H + f * 0.5], size: 0.9 }, { text: "3", at: [m2, H + b * 0.4], size: 0.9 });
  // 1 — side flaps fold in first
  const fs = Math.max(5, Math.min(W / 2 - 2, D * 0.6));
  for (const sx of [x1, x3]) {
    pieces.push([[sx + gap, H], [sx + gap + D * 0.15, H + fs], [sx + D - gap - D * 0.15, H + fs], [sx + D - gap, H]]);
    creases.push([[sx + gap, H], [sx + D - gap, H]]);
    labels.push({ text: "1", at: [sx + D / 2, H + fs * 0.5], size: 0.9 });
  }
  return { pieces, creases, labels };
}

type TuckOpts = { bottom: "reverse" | "straight" | "autolock" | "snaplock"; window?: boolean; hang?: boolean };

/** Height of one half of a double hang tab (mm). */
export const hangHeight = (s: Size) => Math.max(22, Math.min(45, s.width * 0.35));

/** Euro slot hang hole: a rounded slot with a round bump on top for the peg. */
export function euroHole(cx: number, cy: number, panelW: number): Pt[] {
  const hw = Math.min(15, panelW * 0.22); // half the slot length
  const r = 3; // slot end radius
  const R = Math.min(5, hw * 0.45); // peg bump radius
  const by = cy - r + R * 0.6; // bump centre
  const dx = Math.sqrt(Math.max(0, R * R - (cy - r - by) ** 2));
  // bump arc runs from the left join, over the top (270° in y-down), to the right join
  let a0 = (Math.atan2(cy - r - by, -dx) * 180) / Math.PI;
  if (a0 < 0) a0 += 360;
  let a1 = (Math.atan2(cy - r - by, dx) * 180) / Math.PI;
  while (a1 < a0) a1 += 360;
  const pts: Pt[] = [
    ...arc(cx + hw - r, cy, r, 270, 450, 8), // right end
    ...arc(cx - hw + r, cy, r, 90, 270, 8), // left end
    [cx - dx, cy - r],
    ...arc(cx, by, R, a0, a1, 10), // bump over the top
    [cx + hw - r, cy - r],
  ];
  return [...pts, pts[0]];
}

/**
 * Tuck end box. Panels left→right: [glue] FRONT | SIDE | BACK | SIDE.
 * Top lid is always on BACK and tucks into FRONT.
 * reverse  (ECMA A20): bottom lid on FRONT, tucks into BACK.
 * straight (ECMA A15): bottom lid on BACK too, so the front panel stays clean.
 * autolock (crash lock): bottom locks itself when the box is opened.
 */
export function tuckEnd(s: Size, tuck: number, opts: TuckOpts): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const x1 = W, x2 = W + D, x3 = 2 * W + D, x4 = 2 * W + 2 * D;
  const g = Math.max(8, Math.min(15, D * 0.4, W * 0.4)); // glue flap width
  const df = Math.min(D * 0.8, W * 0.48); // dust flap length
  const gap = 1; // clearance so flaps fold cleanly
  const notch = Math.min(10, W * 0.15); // thumb notch radius
  const slit = Math.min(3, D * 0.1); // slit-lock cut length
  const fr = Math.min(4, df * 0.2); // dust flap corner radius
  const hang = !!opts.hang;
  // with the top lid on the front, the bottom lid goes on the back
  const straight = opts.bottom === "straight" || hang;
  const auto = opts.bottom === "autolock";
  const bx = straight ? x2 : 0; // left edge of the panel that carries the bottom lid
  // Round every flap corner that isn't on its fold line
  const round = (pts: Pt[], foldY: number) =>
    fillet(pts, pts.map((p, i) => (Math.abs(p[1] - foldY) > 1e-6 ? i : -1)).filter((i) => i >= 0), fr);

  // With a hang tab the back panel carries the tab, so the top lid moves to the front
  const lx = hang ? 0 : x2;
  const pieces: Pt[][] = [
    fillet([[0, 0], [-g, g * 0.5], [-g, H - g * 0.5], [0, H]], [1, 2], 2), // glue flap
    // front, with a thumb notch so the top tuck is easy to pull open
    hang ? rect(0, 0, W, H) : [[0, 0], ...arc(W / 2, 0, notch, 180, 0, 10), [W, 0], [W, H], [0, H]],
    rect(x1, 0, D, H), // side
    rect(x2, 0, W, H), // back
    rect(x3, 0, D, H), // side
    // top lid + its tuck flap
    rect(lx, -D, W, D),
    tuckFlap(lx + gap, lx + W - gap, -D, tuck, -1),
    // top dust flaps (outer corners rounded); the straight edge sits next to the lid
    ...(hang
      ? ([
          [[x1 + gap, 0], [x1 + gap, -df], [x2 - D * 0.4, -df], [x2 - gap, -df * 0.35], [x2 - gap, 0]],
          [[x3 + gap, 0], [x3 + gap, -df * 0.35], [x3 + D * 0.4, -df], [x4 - gap, -df], [x4 - gap, 0]],
        ] as Pt[][])
      : ([
          [[x1 + gap, 0], [x1 + gap, -df * 0.35], [x1 + D * 0.4, -df], [x2 - gap, -df], [x2 - gap, 0]],
          [[x3 + gap, 0], [x3 + gap, -df], [x4 - D * 0.4, -df], [x4 - gap, -df * 0.35], [x4 - gap, 0]],
        ] as Pt[][])
    ).map((p) => round(p, 0)),
  ];

  const creases: Seg[] = [
    [[0, 0], [0, H]],
    [[x1, 0], [x1, H]],
    [[x2, 0], [x2, H]],
    [[x3, 0], [x3, H]],
    [[lx, 0], [lx + W, 0]], // top lid hinge
    [[lx + gap, -D], [lx + W - gap, -D]], // top tuck
    [[x1 + gap, 0], [x2 - gap, 0]],
    [[x3 + gap, 0], [x4 - gap, 0]],
  ];

  const mid = H / 2;
  const labels: Label[] = [
    { text: "FRONT", at: [W / 2, opts.window ? H * 0.82 : mid] },
    { text: "SIDE", at: [x1 + D / 2, mid] },
    { text: "BACK", at: [x2 + W / 2, mid] },
    { text: "SIDE", at: [x3 + D / 2, mid] },
    { text: "TOP", at: [lx + W / 2, -D / 2] },
    { text: "GLUE", at: [-g / 2, mid], size: 0.7 },
  ];
  const panels = [rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H), rect(lx, -D, W, D)];
  // Slit locks: short cuts at both ends of each tuck fold so the tuck clicks in and stays shut
  const extraCuts: Pt[][] = [
    [[lx + gap, -D], [lx + gap, -D + slit]],
    [[lx + W - gap, -D], [lx + W - gap, -D + slit]],
  ];

  if (hang) {
    // Double hang tab on the back panel: the second half folds down behind the first
    const Ht = hangHeight(s), c = 1, hd = Ht * 0.45;
    pieces.push(rect(x2, -Ht, W, Ht), rect(x2 + c, -2 * Ht, W - 2 * c, Ht));
    creases.push([[x2, 0], [x3, 0]], [[x2 + c, -Ht], [x3 - c, -Ht]]);
    extraCuts.push(euroHole(x2 + W / 2, -Ht + hd, W), euroHole(x2 + W / 2, -Ht - hd, W));
    labels.push({ text: "HANG TAB", at: [x2 + W / 2, -Ht * 0.15], size: 0.6 }, { text: "TAB (folds behind)", at: [x2 + W / 2, -2 * Ht + Ht * 0.2], size: 0.5 });
  }

  if (auto || opts.bottom === "snaplock") {
    const b = auto ? crashLockBottom(W, D, H, gap) : snapLockBottom(W, D, H, gap);
    pieces.push(...b.pieces);
    creases.push(...b.creases);
    labels.push(...b.labels);
  } else {
    pieces.push(
      rect(bx, H, W, D),
      tuckFlap(bx + gap, bx + W - gap, H + D, tuck, 1),
      // bottom dust flaps — the straight edge always sits next to the bottom lid
      ...(straight
        ? ([
            [[x1 + gap, H], [x1 + gap, H + df * 0.35], [x1 + D * 0.4, H + df], [x2 - gap, H + df], [x2 - gap, H]],
            [[x3 + gap, H], [x3 + gap, H + df], [x4 - D * 0.4, H + df], [x4 - gap, H + df * 0.35], [x4 - gap, H]],
          ] as Pt[][])
        : ([
            [[x1 + gap, H], [x1 + gap, H + df], [x2 - D * 0.4, H + df], [x2 - gap, H + df * 0.35], [x2 - gap, H]],
            [[x3 + gap, H], [x3 + gap, H + df * 0.35], [x3 + D * 0.4, H + df], [x4 - gap, H + df], [x4 - gap, H]],
          ] as Pt[][])
      ).map((p) => round(p, H))
    );
    creases.push(
      [[bx, H], [bx + W, H]], // bottom lid hinge
      [[bx + gap, H + D], [bx + W - gap, H + D]], // bottom tuck
      [[x1 + gap, H], [x2 - gap, H]],
      [[x3 + gap, H], [x4 - gap, H]]
    );
    labels.push({ text: "BOTTOM", at: [bx + W / 2, H + D / 2] });
    panels.push(rect(bx, H, W, D));
    extraCuts.push([[bx + gap, H + D], [bx + gap, H + D - slit]], [[bx + W - gap, H + D], [bx + W - gap, H + D - slit]]);
  }

  if (opts.window) {
    const w = windowRect(W, H);
    extraCuts.push(roundRect(w.x, w.y, w.w, w.h, w.r));
    labels.push({ text: "WINDOW (PET film inside)", at: [W / 2, w.y + w.h / 2], size: 0.6 });
  }

  const faces: FaceMap = {
    front: face(0, 0, W, H),
    right: face(x1, 0, D, H),
    back: face(x2, 0, W, H),
    left: face(x3, 0, D, H),
    // a lid hinged at the back reads upside down on the flat; one hinged at the front doesn't
    top: hang ? face(0, -D, W, D) : face(x2, -D, W, D, 180),
  };
  if (opts.bottom === "reverse" && !hang) faces.bottom = face(0, H, W, D);
  if (straight) faces.bottom = face(x2, H, W, D, 180);

  return { pieces, creases, labels, panels, extraCuts, faces };
}

/**
 * Mailer box — roll end, tuck front (FEFCO 0427 style), simplified.
 * BASE in the middle; double walls on front and sides; BACK wall carries
 * the LID, the lid's front panel and a tuck that slides into the front wall.
 */
export function mailer(s: Size, tuck: number, opts: { vents?: boolean } = {}): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const c = 1.5; // clearance for inner (folded-in) walls
  const earW = Math.max(4, H - 4);
  const lidFlapW = Math.max(4, H - 3);
  const t = Math.min(tuck, H * 0.85);

  // Left half; the right half is mirrored around the box centre line
  const leftPieces: Pt[][] = [
    rect(-H, 0, H, D), // side wall (outer)
    rect(-2 * H + c, c, H - c, D - 2 * c), // side wall (inner, folds inside)
    // ears on back wall and front wall that tuck into the double side wall
    [[0, -2], [-earW, -2 - H * 0.25], [-earW, -H + 2], [0, -H + 2]],
    [[0, D + 2], [-earW, D + 2], [-earW, D + H - 2 - H * 0.25], [0, D + H - 2]],
    // lid side flap
    [[0, -H - D + 2], [-lidFlapW, -H - D + 2 + D * 0.15], [-lidFlapW, -H - 2], [0, -H - 2]],
  ];
  const leftCreases: Seg[] = [
    [[0, 0], [0, D]],
    [[-H, c], [-H, D - c]],
    [[0, -H + 2], [0, -2]],
    [[0, D + 2], [0, D + H - 2]],
    [[0, -H - D + 2], [0, -H - 2]],
  ];

  const pieces: Pt[][] = [
    rect(0, 0, W, D), // base
    rect(0, D, W, H), // front wall (outer)
    rect(c, D + H, W - 2 * c, H - c), // front wall (inner)
    rect(0, -H, W, H), // back wall
    rect(0, -H - D, W, D), // lid
    rect(0, -2 * H - D, W, H), // lid front
    tuckFlap(2, W - 2, -2 * H - D, t, -1), // lid tuck
    ...leftPieces,
    ...leftPieces.map((p) => mirrorX(p, W / 2)),
  ];
  const creases: Seg[] = [
    [[0, D], [W, D]],
    [[c, D + H], [W - c, D + H]],
    [[0, 0], [W, 0]],
    [[0, -H], [W, -H]],
    [[0, -H - D], [W, -H - D]],
    [[2, -2 * H - D], [W - 2, -2 * H - D]],
    ...leftCreases,
    ...leftCreases.map((sg) => mirrorSegX(sg, W / 2)),
  ];

  // Pizza boxes: two steam vents in the lid front panel
  const vw = Math.min(W * 0.12, 30), vh = Math.max(2, Math.min(H * 0.18, 6));
  const extraCuts = opts.vents
    ? [W * 0.25, W * 0.75].map((cx) => roundRect(cx - vw / 2, -2 * H - D + H * 0.45 - vh / 2, vw, vh, vh / 2))
    : [];

  return {
    pieces,
    creases,
    extraCuts,
    // The flat sheet is the box seen from below, so the side walls swap and the base turns round
    faces: {
      front: face(0, -2 * H - D, W, H, 180), // lid front flap
      back: face(0, -H, W, H),
      right: face(-H, 0, H, D, 90),
      left: face(W, 0, H, D, 270),
      top: face(0, -H - D, W, D, 180),
      bottom: face(0, 0, W, D, 180),
    },
    labels: [
      { text: "BASE", at: [W / 2, D / 2] },
      { text: "FRONT", at: [W / 2, D + H / 2] },
      { text: "FRONT (inside)", at: [W / 2, D + H * 1.5], size: 0.8 },
      { text: "BACK", at: [W / 2, -H / 2] },
      { text: "LID", at: [W / 2, -H - D / 2] },
      { text: "LID FRONT", at: [W / 2, -1.5 * H - D] },
      { text: "SIDE", at: [-H / 2, D / 2], size: 0.8 },
      { text: "SIDE", at: [W + H / 2, D / 2], size: 0.8 },
    ],
  };
}

/** Clearance between the drawer's tray and its sleeve (mm, each side). */
export const DRAWER_GAP = 1.5;

/** Open tray: base with four walls; corner flaps on the long walls glue to the short walls. */
export function tray(W: number, D: number, H: number, name = "TRAY BASE", asLid = false): DielineSpec {
  // An open tray is seen from below (base outside down); a lid tray is seen from above
  const faces: FaceMap = asLid
    ? { top: face(0, 0, W, D), front: face(0, D, W, H), back: face(0, -H, W, H, 180), left: face(-H, 0, H, D, 270), right: face(W, 0, H, D, 90) }
    : { bottom: face(0, 0, W, D, 180), front: face(0, D, W, H, 180), back: face(0, -H, W, H), right: face(-H, 0, H, D, 90), left: face(W, 0, H, D, 270) };
  const gf = Math.max(6, Math.min(15, H * 0.6, D * 0.3)); // corner glue flap width
  const leftPieces: Pt[][] = [
    rect(-H, 0, H, D), // short wall
    [[0, -1], [-gf, -1 - gf * 0.45], [-gf, -H + 1], [0, -H + 1]], // corner flap on back wall
    [[0, D + 1], [0, D + H - 1], [-gf, D + H - 1], [-gf, D + 1 + gf * 0.45]], // corner flap on front wall
  ];
  const leftCreases: Seg[] = [
    [[0, 0], [0, D]],
    [[0, -H + 1], [0, -1]],
    [[0, D + 1], [0, D + H - 1]],
  ];
  return {
    faces,
    pieces: [rect(0, 0, W, D), rect(0, -H, W, H), rect(0, D, W, H), ...leftPieces, ...leftPieces.map((p) => mirrorX(p, W / 2))],
    creases: [[[0, 0], [W, 0]], [[0, D], [W, D]], ...leftCreases, ...leftCreases.map((sg) => mirrorSegX(sg, W / 2))],
    labels: [
      { text: name, at: [W / 2, D / 2] },
      { text: "WALL", at: [W / 2, -H / 2], size: 0.8 },
      { text: "WALL", at: [W / 2, D + H / 2], size: 0.8 },
      { text: "END", at: [-H / 2, D / 2], size: 0.7 },
      { text: "END", at: [W + H / 2, D / 2], size: 0.7 },
    ],
  };
}

/** Sleeve: a tube open at both ends — TOP | FRONT | BOTTOM | BACK + glue flap. */
export function sleeve(W: number, D: number, H: number): DielineSpec {
  const g = Math.max(8, Math.min(15, D * 0.3));
  const ys = [0, D, D + H, 2 * D + H, 2 * D + 2 * H];
  const names = ["TOP", "FRONT", "BOTTOM", "BACK"];
  const pieces: Pt[][] = names.map((_, i) => rect(0, ys[i], W, ys[i + 1] - ys[i]));
  pieces.push([[0, ys[4]], [W, ys[4]], [W - g * 0.5, ys[4] + g], [g * 0.5, ys[4] + g]]); // glue flap
  return {
    faces: { top: face(0, 0, W, D), front: face(0, D, W, H), bottom: face(0, D + H, W, D), back: face(0, 2 * D + H, W, H, 180) },
    pieces,
    creases: ys.slice(1).map((y) => [[0, y], [W, y]] as Seg),
    labels: [
      ...names.map((text, i) => ({ text: `SLEEVE ${text}`, at: [W / 2, (ys[i] + ys[i + 1]) / 2] as Pt, size: 0.8 })),
      { text: "GLUE", at: [W / 2, ys[4] + g / 2], size: 0.6 },
    ],
  };
}

/** Put two layouts side by side on one sheet. */
function sideBySide(a: DielineSpec, b: DielineSpec, gap: number): DielineSpec {
  const ra = resolveDieline(a).bounds;
  const rb = resolveDieline(b).bounds;
  const dx = ra.maxX + gap - rb.minX;
  const dy = ra.minY - rb.minY;
  const mv = ([x, y]: Pt): Pt => [x + dx, y + dy];
  const bFaces = Object.fromEntries(
    Object.entries(b.faces ?? {}).map(([k, f]) => [k, { ...f, x: f.x + dx, y: f.y + dy, more: f.more?.map((m) => ({ ...m, x: m.x + dx, y: m.y + dy })) }])
  ) as FaceMap;
  return {
    faces: { ...a.faces, ...bFaces },
    pieces: [...a.pieces, ...b.pieces.map((p) => p.map(mv))],
    creases: [...a.creases, ...b.creases.map(([p, q]) => [mv(p), mv(q)] as Seg)],
    labels: [...a.labels, ...b.labels.map((l) => ({ ...l, at: mv(l.at) }))],
  };
}

/** Drawer box: the size is the outside of the sleeve; the tray fits inside it. */
export function drawer(s: Size): DielineSpec {
  const c = DRAWER_GAP;
  const t = tray(s.width - c, s.depth - 2 * c, s.height - 2 * c);
  const sl = sleeve(s.width, s.depth, s.height);
  return sideBySide(t, sl, 20);
}

/** Circular arc from (x0, y) to (x1, y) bulging by e (e > 0 bulges up / −y, e < 0 bulges down). */
function bow(x0: number, x1: number, y: number, e: number, steps = 16): Pt[] {
  const c = Math.abs(x1 - x0), h = Math.abs(e);
  if (h < 1e-6) return [[x0, y], [x1, y]];
  const R = (c * c) / 4 / (2 * h) + h / 2;
  const mx = (x0 + x1) / 2;
  const th = Math.asin(Math.min(1, c / (2 * R)));
  const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = -th + (2 * th * i) / steps;
    const dy = R * Math.cos(p) - (R - h); // 0 at the ends, h in the middle
    pts.push([mx + R * Math.sin(p), e > 0 ? y - dy : y + dy]);
  }
  if (x1 < x0) pts.reverse();
  pts[0] = [x0, y];
  pts[pts.length - 1] = [x1, y];
  return pts;
}

/**
 * Pillow box: FRONT | BACK + glue flap. Each end is a lens-shaped flap between
 * an outward cut curve and an inward curved fold — pressing the curved folds
 * closes the ends and bows the panels into a pillow.
 */
export function pillow(s: Size): DielineSpec {
  const W = s.width, H = s.height;
  const e = pillowCurve(s);
  const g = Math.max(8, Math.min(15, W * 0.15));
  const segs = (pts: Pt[]) => pts.slice(1).map((p, i) => [pts[i], p] as Seg);
  const pieces: Pt[][] = [];
  const creases: Seg[] = [[[W, 0], [W, H]], [[2 * W, 0], [2 * W, H]]];
  const labels: Label[] = [];
  const panels: Pt[][] = [];
  ["FRONT", "BACK"].forEach((name, i) => {
    const a = i * W;
    const topIn = bow(a, a + W, 0, -e); // fold, curves into the panel
    const botIn = bow(a + W, a, H, e); // fold, curves into the panel
    pieces.push([...topIn, ...botIn]);
    pieces.push([...bow(a, a + W, 0, e), ...[...topIn].reverse()]); // top end flap
    pieces.push([...bow(a + W, a, H, -e), ...[...botIn].reverse()]); // bottom end flap
    creases.push(...segs(topIn), ...segs(botIn));
    panels.push(rect(a, e, W, H - 2 * e));
    labels.push({ text: name, at: [a + W / 2, H / 2] }, { text: "END", at: [a + W / 2, -e * 0.2], size: 0.6 });
  });
  pieces.push(fillet([[2 * W, 0], [2 * W + g, g * 0.6], [2 * W + g, H - g * 0.6], [2 * W, H]], [1, 2], 2));
  labels.push({ text: "GLUE", at: [2 * W + g / 2, H / 2], size: 0.7 });
  return { pieces, creases, labels, panels, faces: { front: face(0, 0, W, H), back: face(W, 0, W, H) } };
}

/**
 * Gable box: 4-wall tube with a crash-lock bottom; front and back carry a
 * 45° roof and a handle panel with a handle hole; the sides end in gable
 * triangles that the roof glue tabs stick to.
 */
export function gable(s: Size, withWindow = false): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const x1 = W, x2 = W + D, x3 = 2 * W + D;
  const g = Math.max(8, Math.min(15, D * 0.4, W * 0.4));
  const gap = 1;
  const { r, R, Hh } = gableParts(s);
  const tw = Math.min(12, D * 0.3); // roof glue tab width
  const pieces: Pt[][] = [
    fillet([[0, 0], [-g, g * 0.5], [-g, H - g * 0.5], [0, H]], [1, 2], 2),
    rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H),
  ];
  const creases: Seg[] = [[[0, 0], [0, H]], [[x1, 0], [x1, H]], [[x2, 0], [x2, H]], [[x3, 0], [x3, H]]];
  const extraCuts: Pt[][] = [];
  if (withWindow) {
    const w = windowRect(W, H);
    extraCuts.push(roundRect(w.x, w.y, w.w, w.h, w.r));
  }
  const panels: Pt[][] = [rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H)];
  const labels: Label[] = [
    { text: withWindow ? "FRONT (window)" : "FRONT", at: [W / 2, withWindow ? H * 0.82 : H / 2] },
    { text: "SIDE", at: [x1 + D / 2, H / 2] },
    { text: "BACK", at: [x2 + W / 2, H / 2] },
    { text: "SIDE", at: [x3 + D / 2, H / 2] },
    { text: "GLUE", at: [-g / 2, H / 2], size: 0.7 },
  ];
  const yb = -(2 * r * tw) / D - 2; // tab edge stays clear of the gable triangle next to it
  for (const a of [0, x2]) {
    pieces.push(rect(a, -R, W, R), rect(a, -R - Hh, W, Hh));
    creases.push([[a, 0], [a + W, 0]], [[a, -R], [a + W, -R]]);
    for (const [edge, dir] of [[a, -1], [a + W, 1]] as const) {
      pieces.push([[edge, -R + 1], [edge + dir * tw, -R + 1 + tw * 0.4], [edge + dir * tw, yb], [edge, -2]]);
      creases.push([[edge, -R + 1], [edge, -2]]);
    }
    const h = handleRect(W, Hh);
    extraCuts.push(roundRect(a + h.x, -R - Hh + h.y, h.w, h.h, h.r));
    panels.push(rect(a, -R, W, R));
    labels.push({ text: "ROOF", at: [a + W / 2, -R / 2] }, { text: "HANDLE", at: [a + W / 2, -R - Hh * 0.22], size: 0.7 });
  }
  for (const b of [x1, x3]) {
    pieces.push([[b, 0], [b + D, 0], [b + D / 2, -r]]);
    creases.push([[b, 0], [b + D, 0]]);
  }
  const bottom = crashLockBottom(W, D, H, gap);
  pieces.push(...bottom.pieces);
  creases.push(...bottom.creases);
  labels.push(...bottom.labels);
  const faces: FaceMap = {
    front: face(0, 0, W, H),
    right: face(x1, 0, D, H),
    back: face(x2, 0, W, H),
    left: face(x3, 0, D, H),
    top: face(0, -R, W, R), // roof (also used on the handle)
  };
  return { pieces, creases, labels, panels, extraCuts, faces };
}

/** Sizes of an n-sided tube whose width is the corner-to-corner (circle) diameter. */
export function polygonDims(width: number, n: number) {
  const R = width / 2;
  return { R, a: 2 * R * Math.sin(Math.PI / n), ap: R * Math.cos(Math.PI / n) };
}

/** Regular n-gon standing on the edge (x, y)→(x + a, y); dir −1 grows up (−y), +1 down. */
export function polygonOnEdge(x: number, y: number, a: number, n: number, dir: -1 | 1): Pt[] {
  const pts: Pt[] = [[x, y], [x + a, y]];
  let ang = 0;
  let [px, py] = [x + a, y];
  for (let k = 1; k < n - 1; k++) {
    ang += (dir * 2 * Math.PI) / n;
    px += a * Math.cos(ang);
    py += a * Math.sin(ang);
    pts.push([px, py]);
  }
  return pts;
}

/** Which 3D face each panel of an n-sided tube shows, and its share of that face's artwork. */
export function polygonPanels(n: number) {
  const list = Array.from({ length: n }, (_, i) => {
    const deg = (i * 360) / n;
    const f: FaceKey = deg === 0 ? "front" : Math.abs(deg - 180) < 1e-6 ? "back" : deg < 180 ? "right" : "left";
    return { i, face: f };
  });
  return list.map((p) => {
    const group = list.filter((q) => q.face === p.face);
    return { ...p, part: group.indexOf(p), parts: group.length };
  });
}

/** A flap on any edge A→B, pointing away from `centre`, with rounded outer corners. */
function edgeFlap(A: Pt, B: Pt, centre: Pt, depth: number, gap: number): { piece: Pt[]; crease: Seg } {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const u: Pt = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  let nv: Pt = [-u[1], u[0]];
  const mid: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  if ((mid[0] - centre[0]) * nv[0] + (mid[1] - centre[1]) * nv[1] < 0) nv = [-nv[0], -nv[1]];
  const a: Pt = [A[0] + u[0] * gap, A[1] + u[1] * gap];
  const b: Pt = [B[0] - u[0] * gap, B[1] - u[1] * gap];
  const ins = Math.min(depth * 0.25, L * 0.1);
  const p1: Pt = [a[0] + nv[0] * depth + u[0] * ins, a[1] + nv[1] * depth + u[1] * ins];
  const p2: Pt = [b[0] + nv[0] * depth - u[0] * ins, b[1] + nv[1] * depth - u[1] * ins];
  return { piece: fillet([a, p1, p2, b], [1, 2], Math.min(depth * 0.6, L * 0.25, 8)), crease: [a, b] };
}

/**
 * n-sided tuck box (triangle, pentagon, hexagon, octagon…): n side panels +
 * glue flap; the lid sits on the back-most panel and the base on the front,
 * each with a tuck on its far edge; dust flaps on panels that aren't next to
 * a lid. Width is corner to corner.
 */
export function polygon(s: Size, n: number): DielineSpec {
  const { a, ap } = polygonDims(s.width, n);
  const H = s.height;
  const gap = 1;
  const g = Math.max(8, Math.min(15, a * 0.4));
  const tk = Math.min(a * 0.45, ap * 0.8, H * 0.3);
  const xs = Array.from({ length: n }, (_, i) => i * a);
  const info = polygonPanels(n);
  const pieces: Pt[][] = [fillet([[0, 0], [-g, g * 0.5], [-g, H - g * 0.5], [0, H]], [1, 2], 2)];
  const creases: Seg[] = [[[0, 0], [0, H]]];
  const labels: Label[] = [{ text: "GLUE", at: [-g / 2, H / 2], size: 0.7 }];
  xs.forEach((x, i) => {
    pieces.push(rect(x, 0, a, H));
    if (i) creases.push([[x, 0], [x, H]]);
    labels.push({ text: info[i].face === "front" ? "FRONT" : info[i].face === "back" ? "BACK" : "SIDE", at: [x + a / 2, H / 2], size: 0.8 });
  });

  const lidPanel = Math.floor(n / 2);
  const farEdge = Math.floor(n / 2);
  const addEnd = (panel: number, y: number, dir: -1 | 1, name: string) => {
    const poly = polygonOnEdge(xs[panel], y, a, n, dir);
    const c: Pt = [poly.reduce((t, p) => t + p[0], 0) / n, poly.reduce((t, p) => t + p[1], 0) / n];
    pieces.push(poly);
    creases.push([poly[0], poly[1]]);
    const f = edgeFlap(poly[farEdge], poly[(farEdge + 1) % n], c, tk, gap);
    pieces.push(f.piece);
    creases.push(f.crease);
    labels.push({ text: name, at: c });
    // dust flaps on panels that aren't the lid's panel or next to it
    const near = new Set([panel, (panel + 1) % n, (panel + n - 1) % n]);
    const d = ap * 0.55, inset = (a * d) / ap / 2;
    xs.forEach((x, i) => {
      if (near.has(i)) return;
      pieces.push([[x + gap, y], [x + inset, y + dir * d], [x + a - inset, y + dir * d], [x + a - gap, y]]);
      creases.push([[x + gap, y], [x + a - gap, y]]);
    });
    return poly;
  };
  const lid = addEnd(lidPanel, 0, -1, "LID");
  const base = addEnd(0, H, 1, "BASE");

  const bbox = (pts: Pt[]) => {
    const x0 = Math.min(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1]));
    return { x: x0, y: y0, w: Math.max(...pts.map((p) => p[0])) - x0, h: Math.max(...pts.map((p) => p[1])) - y0 };
  };
  const faces: FaceMap = {};
  for (const key of ["front", "right", "back", "left"] as FaceKey[]) {
    const idx = info.filter((p) => p.face === key).map((p) => p.i);
    if (idx.length) faces[key] = face(Math.min(...idx) * a, 0, idx.length * a, H);
  }
  const lb = bbox(lid), bb = bbox(base);
  faces.top = face(lb.x, lb.y, lb.w, lb.h, 180);
  faces.bottom = face(bb.x, bb.y, bb.w, bb.h);

  return { pieces, creases, labels, panels: xs.map((x) => rect(x, 0, a, H)), faces };
}

export const hexagon = (s: Size) => polygon(s, 6);

/** Two-piece box: the lid is this much bigger than the base on every side (mm). */
export const LID_GAP = 2;
/** Two-piece box lid height (mm). */
export const lidHeight = (s: Size) => Math.max(15, Math.min(60, s.height * 0.4));

/** Two-piece box: open base tray + a slightly bigger lid tray, on one sheet. */
export function twoPiece(s: Size): DielineSpec {
  const base = tray(s.width, s.depth, s.height, "BASE");
  const lid = tray(s.width + 2 * LID_GAP, s.depth + 2 * LID_GAP, lidHeight(s), "LID (top)", true);
  return sideBySide(base, lid, 20);
}

/** Hinged-lid boxes: how tall the base and lid walls are (they meet when closed). */
export const hingedParts = (s: Size, lidShare: number) => {
  const lid = Math.max(8, s.height * lidShare);
  return { lid, base: Math.max(8, s.height - lid) };
};

/** One side wall plus the two corner ears that glue it to the long walls (x ≤ 0 side; mirror for the other). */
function trayEnd(y0: number, D: number, h: number) {
  const gf = Math.max(6, Math.min(15, h * 0.6, D * 0.3));
  const pieces: Pt[][] = [
    rect(-h, y0, h, D),
    [[0, y0 - 1], [-gf, y0 - 1 - gf * 0.45], [-gf, y0 - h + 1], [0, y0 - h + 1]],
    [[0, y0 + D + 1], [0, y0 + D + h - 1], [-gf, y0 + D + h - 1], [-gf, y0 + D + 1 + gf * 0.45]],
  ];
  const creases: Seg[] = [
    [[0, y0], [0, y0 + D]],
    [[0, y0 - h + 1], [0, y0 - 1]],
    [[0, y0 + D + 1], [0, y0 + D + h - 1]],
  ];
  return { pieces, creases };
}

/**
 * Hinged-lid box in one piece: an open base, and a lid tray joined to the top
 * of the base's back wall. A tab on the lid front locks into a slot in the
 * base front. Burger clamshells have equal halves; flip-top boxes a short lid.
 */
export function hinged(s: Size, lidShare: number, name = "LID"): DielineSpec {
  const W = s.width, D = s.depth;
  const { lid: hl, base: hb } = hingedParts(s, lidShare);
  const L = -hb - hl - D; // lid top's far (front) edge
  const tw = Math.min(W * 0.3, 50), tl = Math.max(6, Math.min(hl * 0.55, hb * 0.5, 15));
  const cx = W / 2;
  const slotY = D + hb - tl * 0.7;
  const base = trayEnd(0, D, hb), lid = trayEnd(L, D, hl);
  const left = [...base.pieces, ...lid.pieces], leftC = [...base.creases, ...lid.creases];
  return {
    pieces: [
      rect(0, 0, W, D), // base
      rect(0, D, W, hb), // base front
      rect(0, -hb, W, hb), // base back
      rect(0, -hb - hl, W, hl), // lid back
      rect(0, L, W, D), // lid top
      rect(0, L - hl, W, hl), // lid front
      tuckFlap(cx - tw / 2, cx + tw / 2, L - hl, tl, -1), // lock tab
      ...left,
      ...left.map((p) => mirrorX(p, W / 2)),
    ],
    creases: [
      [[0, 0], [W, 0]],
      [[0, D], [W, D]],
      [[0, -hb], [W, -hb]], // hinge
      [[0, -hb - hl], [W, -hb - hl]],
      [[0, L], [W, L]],
      [[cx - tw / 2, L - hl], [cx + tw / 2, L - hl]],
      ...leftC,
      ...leftC.map((sg) => mirrorSegX(sg, W / 2)),
    ],
    extraCuts: [rect(cx - tw / 2 - 1, slotY - 0.75, tw + 2, 1.5)],
    panels: [rect(0, 0, W, D), rect(0, D, W, hb), rect(0, -hb - hl, W, hb + hl), rect(0, L, W, D), rect(0, L - hl, W, hl), rect(-hb, 0, hb, D), rect(W, 0, hb, D), rect(-hl, L, hl, D), rect(W, L, hl, D)],
    faces: {
      bottom: face(0, 0, W, D, 180),
      top: face(0, L, W, D, 180),
      back: face(0, -hb - hl, W, hb + hl),
      // the lid's walls sit above the base's walls on the finished box
      front: { ...face(0, L - hl, W, hl, 180), more: [face(0, D, W, hb, 180)] },
      right: { ...face(-hl, L, hl, D, 270), more: [face(-hb, 0, hb, D, 90)] },
      left: { ...face(W, L, hl, D, 90), more: [face(W, 0, hb, D, 270)] },
    },
    labels: [
      { text: "BASE", at: [W / 2, D / 2] },
      { text: "FRONT", at: [W / 2, D + hb / 2], size: 0.8 },
      { text: "BACK", at: [W / 2, -hb / 2], size: 0.8 },
      { text: "HINGE", at: [W / 2, -hb - 3], size: 0.5 },
      { text: name, at: [W / 2, L + D / 2] },
      { text: "LID FRONT", at: [W / 2, L - hl / 2], size: 0.7 },
      { text: "SLOT", at: [W / 2, slotY + 4], size: 0.4 },
    ],
  };
}

/** Tapered boxes: the walls' bottom and top sizes (mm). Popcorn flares out; a pyramid comes to a point. */
export function taperParts(s: Size, kind: "popcorn" | "pyramid") {
  const H = s.height;
  const p =
    kind === "pyramid"
      ? { Wb: s.width, Db: s.depth, Wt: 0, Dt: 0 }
      : { Wb: s.width * POPCORN_BASE, Db: s.depth * POPCORN_BASE, Wt: s.width, Dt: s.depth };
  const ox = (p.Wt - p.Wb) / 2, oy = (p.Dt - p.Db) / 2; // how far each wall leans out (in = negative)
  return { ...p, H, ox, oy, hF: Math.hypot(H, oy), hS: Math.hypot(H, ox) };
}
/** Popcorn box base as a share of the top opening. */
export const POPCORN_BASE = 0.72;

/** Glue flap along edge P→Q, on the side away from `inside` (a point in the wall it belongs to). */
function edgeGlueFlap(P: Pt, Q: Pt, inside: Pt, g: number) {
  const L = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
  const a: Pt = [(Q[0] - P[0]) / L, (Q[1] - P[1]) / L];
  let n: Pt = [-a[1], a[0]];
  const mid: Pt = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
  if ((inside[0] - mid[0]) * n[0] + (inside[1] - mid[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const at = (k: number, out: number): Pt => [P[0] + a[0] * k + n[0] * out, P[1] + a[1] * k + n[1] * out];
  const inset = 1, slope = Math.min(g * 0.8, L * 0.25);
  return {
    flap: [at(inset, 0), at(inset + slope, g), at(L - inset - slope, g), at(L - inset, 0)] as Pt[],
    crease: [at(inset, 0), at(L - inset, 0)] as Seg,
  };
}

/** Drop repeated neighbouring points (a pyramid's walls are triangles). */
const dedupe = (pts: Pt[]) => pts.filter((p, i) => Math.hypot(p[0] - pts[(i + pts.length - 1) % pts.length][0], p[1] - pts[(i + pts.length - 1) % pts.length][1]) > 1e-6);

/**
 * Tapered box in one piece: base with four sloping walls. Popcorn box = open
 * top that flares out; pyramid = walls meet at a point. The side walls carry
 * glue flaps on both slanted edges.
 */
export function tapered(s: Size, kind: "popcorn" | "pyramid"): DielineSpec {
  const { Wb, Db, ox, oy, hF, hS } = taperParts(s, kind);
  const g = Math.max(8, Math.min(14, Math.min(hF, hS) * 0.15));
  const front = dedupe([[0, Db], [Wb, Db], [Wb + ox, Db + hF], [-ox, Db + hF]]);
  const back = dedupe([[0, 0], [-ox, -hF], [Wb + ox, -hF], [Wb, 0]]);
  const right = dedupe([[0, 0], [0, Db], [-hS, Db + oy], [-hS, -oy]]);
  const left = dedupe([[Wb, 0], [Wb + hS, -oy], [Wb + hS, Db + oy], [Wb, Db]]);
  const flaps = [
    edgeGlueFlap([0, 0], [-hS, -oy], [-hS / 2, Db / 2], g),
    edgeGlueFlap([0, Db], [-hS, Db + oy], [-hS / 2, Db / 2], g),
    edgeGlueFlap([Wb, 0], [Wb + hS, -oy], [Wb + hS / 2, Db / 2], g),
    edgeGlueFlap([Wb, Db], [Wb + hS, Db + oy], [Wb + hS / 2, Db / 2], g),
  ];
  const fx = Math.max(ox, 0), fy = Math.max(oy, 0);
  const wallName = kind === "pyramid" ? "" : " WALL";
  return {
    pieces: [rect(0, 0, Wb, Db), front, back, right, left, ...flaps.map((f) => f.flap)],
    creases: [[[0, 0], [Wb, 0]], [[0, Db], [Wb, Db]], [[0, 0], [0, Db]], [[Wb, 0], [Wb, Db]], ...flaps.map((f) => f.crease)],
    panels: [rect(0, 0, Wb, Db), front, back, right, left],
    faces: {
      bottom: face(0, 0, Wb, Db, 180),
      front: face(-fx, Db, Wb + 2 * fx, hF, 180),
      back: face(-fx, -hF, Wb + 2 * fx, hF),
      right: face(-hS, -fy, hS, Db + 2 * fy, 90),
      left: face(Wb, -fy, hS, Db + 2 * fy, 270),
    },
    labels: [
      { text: "BASE", at: [Wb / 2, Db / 2], size: 0.8 },
      { text: `FRONT${wallName}`, at: [Wb / 2, Db + hF * (kind === "pyramid" ? 0.3 : 0.5)], size: 0.8 },
      { text: `BACK${wallName}`, at: [Wb / 2, -hF * (kind === "pyramid" ? 0.3 : 0.5)], size: 0.8 },
      { text: "SIDE", at: [-hS * (kind === "pyramid" ? 0.3 : 0.5), Db / 2], size: 0.7 },
      { text: "SIDE", at: [Wb + hS * (kind === "pyramid" ? 0.3 : 0.5), Db / 2], size: 0.7 },
    ],
  };
}

/** Tissue box opening: a long stadium in the middle of the top (mm from the panel corner). */
export function tissueHole(W: number, D: number) {
  const w = W * 0.52, h = Math.min(D * 0.3, 45);
  return { x: (W - w) / 2, y: (D - h) / 2, w, h, r: h / 2 };
}

/** Window in a cake box lid (mm from the lid's corner). */
export function lidWindowRect(W: number, D: number) {
  const w = W * 0.6, h = D * 0.55;
  return { x: (W - w) / 2, y: (D - h) / 2, w, h, r: Math.min(8, w * 0.1, h * 0.1) };
}
/** Cake box lid front flap height as a share of the wall height. */
export const CAKE_FLAP = 0.45;

/**
 * Cake / bakery box: one piece, base with four walls (corner ears glue inside
 * the side walls), lid hinged on the back wall with side flaps, a front flap
 * with a tuck, and a window in the lid.
 */
export function cake(s: Size, withWindow = true): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const gf = Math.max(6, Math.min(18, H * 0.6, D * 0.3)); // corner ear width
  const hf = H * CAKE_FLAP; // lid front flap
  const tk = Math.min(hf * 0.8, D * 0.25);
  const ls = Math.max(5, hf * 0.9); // lid side flap
  const L = -H - D; // lid's far edge
  const leftPieces: Pt[][] = [
    rect(-H, 0, H, D), // side wall
    [[0, -1], [-gf, -1 - gf * 0.45], [-gf, -H + 1], [0, -H + 1]], // ear on back wall
    [[0, D + 1], [0, D + H - 1], [-gf, D + H - 1], [-gf, D + 1 + gf * 0.45]], // ear on front wall
    [[0, L + 2], [-ls, L + 2 + ls * 0.4], [-ls, -H - 2 - ls * 0.2], [0, -H - 2]], // lid side flap
  ];
  const leftCreases: Seg[] = [
    [[0, 0], [0, D]],
    [[0, -H + 1], [0, -1]],
    [[0, D + 1], [0, D + H - 1]],
    [[0, L + 2], [0, -H - 2]],
  ];
  const w = lidWindowRect(W, D);
  return {
    pieces: [
      rect(0, 0, W, D), // base
      rect(0, D, W, H), // front wall
      rect(0, -H, W, H), // back wall
      rect(0, L, W, D), // lid
      rect(0, L - hf, W, hf), // lid front flap
      tuckFlap(2, W - 2, L - hf, tk, -1),
      ...leftPieces,
      ...leftPieces.map((p) => mirrorX(p, W / 2)),
    ],
    creases: [
      [[0, 0], [W, 0]],
      [[0, D], [W, D]],
      [[0, -H], [W, -H]],
      [[0, L], [W, L]],
      [[2, L - hf], [W - 2, L - hf]],
      ...leftCreases,
      ...leftCreases.map((sg) => mirrorSegX(sg, W / 2)),
    ],
    extraCuts: withWindow ? [roundRect(w.x, L + w.y, w.w, w.h, w.r)] : [],
    faces: {
      front: face(0, D, W, H, 180),
      back: face(0, -H, W, H),
      right: face(-H, 0, H, D, 90),
      left: face(W, 0, H, D, 270),
      top: face(0, L, W, D, 180),
      bottom: face(0, 0, W, D, 180),
    },
    panels: [rect(0, 0, W, D), rect(0, D, W, H), rect(0, -H, W, H), rect(-H, 0, H, D), rect(W, 0, H, D), rect(0, L - hf, W, hf)],
    labels: [
      { text: "BASE", at: [W / 2, D / 2] },
      { text: "FRONT", at: [W / 2, D + H / 2] },
      { text: "BACK", at: [W / 2, -H / 2] },
      { text: withWindow ? "LID WINDOW" : "LID", at: [W / 2, L + D / 2], size: 0.8 },
      { text: "LID FRONT", at: [W / 2, L - hf / 2], size: 0.8 },
      { text: "SIDE", at: [-H / 2, D / 2], size: 0.8 },
      { text: "SIDE", at: [W + H / 2, D / 2], size: 0.8 },
    ],
  };
}

/** Counter display: front wall height as a share of the back wall. */
export const DISPLAY_FRONT = 0.35;

/**
 * Counter display box: open tray with a low double front lip, sloping side
 * walls and a tall back wall that works as the header card.
 */
export function display(s: Size): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const Hf = H * DISPLAY_FRONT;
  const c = 1.5;
  const gf = Math.max(6, Math.min(15, Hf * 0.6, D * 0.3));
  const leftPieces: Pt[][] = [
    [[0, 0], [-H, 0], [-Hf, D], [0, D]], // sloping side wall
    [[0, -1], [-gf, -1 - gf * 0.45], [-gf, -H + 1], [0, -H + 1]], // glue flap on back wall
    [[0, D + 1], [0, D + Hf - 1], [-gf, D + Hf - 1], [-gf, D + 1 + gf * 0.45]], // glue flap on front wall
  ];
  const leftCreases: Seg[] = [
    [[0, 0], [0, D]],
    [[0, -H + 1], [0, -1]],
    [[0, D + 1], [0, D + Hf - 1]],
  ];
  return {
    pieces: [
      rect(0, 0, W, D), // base
      rect(0, -H, W, H), // back wall
      rect(c, -2 * H + c, W - 2 * c, H - c), // header — folds over the top so its print faces the shopper
      rect(0, D, W, Hf), // front lip
      rect(c, D + Hf, W - 2 * c, Hf - c), // front lip, folded inside
      ...leftPieces,
      ...leftPieces.map((p) => mirrorX(p, W / 2)),
    ],
    creases: [
      [[0, 0], [W, 0]],
      [[0, D], [W, D]],
      [[c, D + Hf], [W - c, D + Hf]],
      [[c, -H], [W - c, -H]],
      ...leftCreases,
      ...leftCreases.map((sg) => mirrorSegX(sg, W / 2)),
    ],
    panels: [rect(0, 0, W, D), rect(0, -H, W, H), rect(c, -2 * H + c, W - 2 * c, H - c), rect(0, D, W, Hf)],
    faces: {
      back: face(c, -2 * H + c, W - 2 * c, H - c, 180), // the header the shopper sees
      front: face(0, D, W, Hf, 180),
      right: face(-H, 0, H, D, 90),
      left: face(W, 0, H, D, 270),
      bottom: face(0, 0, W, D, 180),
    },
    labels: [
      { text: "BASE", at: [W / 2, D / 2] },
      { text: "BACK (outside)", at: [W / 2, -H / 2], size: 0.8 },
      { text: "HEADER — faces the shopper", at: [W / 2, -1.5 * H] },
      { text: "FRONT", at: [W / 2, D + Hf / 2], size: 0.8 },
      { text: "FRONT (inside)", at: [W / 2, D + Hf * 1.5], size: 0.6 },
      { text: "SIDE", at: [-H * 0.35, D * 0.4], size: 0.7 },
      { text: "SIDE", at: [W + H * 0.35, D * 0.4], size: 0.7 },
    ],
  };
}

/** Width of the slots between corrugated flaps (mm). */
export const SLOT = 4;

/**
 * Slotted corrugated carton (FEFCO 0200 / 0201 / 0203). Four panels in a row
 * with a manufacturer's joint; every panel carries a flap top and bottom,
 * separated by slots.
 *   half  (0201 RSC): all flaps are half the depth, so the long flaps meet in the middle
 *   full  (0203):     all flaps are the full depth, so the long flaps overlap completely
 *   open  (0200):     no top flaps — an open-top tray
 */
export function slotted(s: Size, kind: "half" | "full" | "open"): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const x1 = W, x2 = W + D, x3 = 2 * W + D;
  const xs = [0, x1, x2, x3];
  const ws = [W, D, W, D];
  const f = kind === "full" ? D : D / 2;
  const j = Math.max(25, Math.min(40, H * 0.2)); // manufacturer's joint (glue tab) width
  const sl = SLOT / 2;
  const pieces: Pt[][] = [fillet([[0, 0], [-j, j * 0.35], [-j, H - j * 0.35], [0, H]], [1, 2], 3)];
  const creases: Seg[] = [[[0, 0], [0, H]]];
  const labels: Label[] = [{ text: "JOINT", at: [-j / 2, H / 2], size: 0.7 }];
  const names = ["FRONT", "SIDE", "BACK", "SIDE"];
  xs.forEach((x, i) => {
    const w = ws[i];
    pieces.push(rect(x, 0, w, H));
    if (i) creases.push([[x, 0], [x, H]]);
    labels.push({ text: names[i], at: [x + w / 2, H / 2] });
    // bottom flap
    pieces.push(rect(x + sl, H, w - 2 * sl, f));
    creases.push([[x + sl, H], [x + w - sl, H]]);
    // top flap
    if (kind !== "open") {
      pieces.push(rect(x + sl, -f, w - 2 * sl, f));
      creases.push([[x + sl, 0], [x + w - sl, 0]]);
    }
  });
  labels.push({ text: kind === "full" ? "FLAPS OVERLAP FULLY" : "FLAP", at: [x2 + W / 2, H + f / 2], size: 0.7 });
  const faces: FaceMap = {
    front: face(0, 0, W, H),
    right: face(x1, 0, D, H),
    back: face(x2, 0, W, H),
    left: face(x3, 0, D, H),
    bottom: face(sl, H, W - 2 * sl, f),
  };
  // the outer top flap (on the back panel) is what you see from above
  if (kind !== "open") faces.top = face(x2 + sl, -f, W - 2 * sl, f, 180);
  return { pieces, creases, labels, faces, panels: xs.map((x, i) => rect(x, 0, ws[i], H)) };
}

/**
 * Seal end carton (cereal / tissue box): tube with glued ends — an outer
 * full-depth flap on the back panel, an inner flap on the front and two
 * dust flaps, at both ends.
 */
export function sealEnd(s: Size, tissue = false): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const x1 = W, x2 = W + D, x3 = 2 * W + D, x4 = 2 * W + 2 * D;
  const g = Math.max(8, Math.min(15, D * 0.4, W * 0.4));
  const gap = 1;
  const hole = tissue ? tissueHole(W, D) : null;
  // A tissue box's top flaps must stay clear of the opening
  const innerAt = (y: number) => (hole && y === 0 ? Math.max(6, hole.y - 4) : D * 0.6);
  const dustAt = (y: number) => Math.min(D * 0.5, W * 0.45, hole && y === 0 ? hole.x - 4 : Infinity);
  const pieces: Pt[][] = [
    fillet([[0, 0], [-g, g * 0.5], [-g, H - g * 0.5], [0, H]], [1, 2], 2),
    rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H),
  ];
  const creases: Seg[] = [[[0, 0], [0, H]], [[x1, 0], [x1, H]], [[x2, 0], [x2, H]], [[x3, 0], [x3, H]]];
  const labels: Label[] = [
    { text: "FRONT", at: [W / 2, H / 2] },
    { text: "SIDE", at: [x1 + D / 2, H / 2] },
    { text: "BACK", at: [x2 + W / 2, H / 2] },
    { text: "SIDE", at: [x3 + D / 2, H / 2] },
    { text: "GLUE", at: [-g / 2, H / 2], size: 0.7 },
  ];
  for (const [y, dir] of [[0, -1], [H, 1]] as const) {
    const out = (v: number) => y + dir * v;
    const inner = innerAt(y), dust = dustAt(y);
    pieces.push(
      rect(x2, Math.min(y, out(D)), W, D), // outer flap, glued over the rest
      rect(gap, Math.min(y, out(inner)), W - 2 * gap, inner), // inner flap
      [[x1 + gap, y], [x1 + gap + D * 0.15, out(dust)], [x2 - gap - D * 0.15, out(dust)], [x2 - gap, y]],
      [[x3 + gap, y], [x3 + gap + D * 0.15, out(dust)], [x4 - gap - D * 0.15, out(dust)], [x4 - gap, y]]
    );
    creases.push([[x2, y], [x3, y]], [[gap, y], [W - gap, y]], [[x1 + gap, y], [x2 - gap, y]], [[x3 + gap, y], [x4 - gap, y]]);
    labels.push({ text: "GLUE ON INSIDE", at: [x2 + W / 2, out(D / 2)], size: 0.6 });
  }
  return {
    pieces,
    creases,
    labels,
    panels: [rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H), rect(x2, -D, W, D), rect(x2, H, W, D)],
    extraCuts: hole ? [roundRect(x2 + hole.x, -D + hole.y, hole.w, hole.h, hole.r)] : [],
    faces: {
      front: face(0, 0, W, H),
      right: face(x1, 0, D, H),
      back: face(x2, 0, W, H),
      left: face(x3, 0, D, H),
      top: face(x2, -D, W, D, 180),
      bottom: face(x2, H, W, D, 180),
    },
  };
}

/** Paper tube: lid height and the small extra size of the lid so it slides over the body (mm). */
export const tubeParts = (s: Size) => ({ lidH: Math.max(10, Math.min(s.depth, s.height * 0.6)), play: 1.5, overlap: 8 });

/**
 * Paper tube (wound tube with a lift-off lid): wrap for the body, wrap for the
 * lid, and discs for the lid top and the bottom. Width = diameter.
 */
export function paperTube(s: Size): DielineSpec {
  const { lidH, play, overlap } = tubeParts(s);
  const H = s.height, d = s.width, dl = d + 2 * play;
  const bodyW = Math.PI * d + overlap;
  const lidW = Math.PI * dl + overlap;
  const gapY = 12;
  const disc = (cx: number, cy: number, r: number): Pt[] => arc(cx, cy, r, 0, 360, 72).slice(0, -1);
  const lidY = H + gapY;
  const discY = lidY + lidH + gapY;
  return {
    pieces: [
      rect(0, 0, bodyW, H),
      rect(0, lidY, lidW, lidH),
      disc(dl / 2, discY + dl / 2, dl / 2),
      disc(dl + gapY + d / 2, discY + dl / 2, d / 2),
    ],
    creases: [],
    labels: [
      { text: "BODY WRAP — FRONT IS THE CENTRE", at: [(bodyW - overlap) / 2, H / 2], size: 0.8 },
      { text: "GLUE", at: [bodyW - overlap / 2, H / 2], size: 0.4 },
      { text: "LID WRAP", at: [(lidW - overlap) / 2, lidY + lidH / 2], size: 0.7 },
      { text: "LID TOP", at: [dl / 2, discY + dl / 2], size: 0.6 },
      { text: "BOTTOM", at: [dl + gapY + d / 2, discY + dl / 2], size: 0.6 },
    ],
    panels: [rect(0, 0, bodyW - overlap, H), rect(0, lidY, lidW - overlap, lidH)],
    faces: {
      front: face(0, 0, bodyW, H),
      back: face(0, lidY, lidW, lidH),
      top: face(0, discY, dl, dl),
      bottom: face(dl + gapY, discY + play, d, d),
    },
  };
}

/**
 * A cone-frustum wall rolled out flat: an arc-shaped band. The wider end is
 * at the top of the flat (so artwork reads upright), centred on the middle.
 * Returns everything the 3D model needs to map artwork exactly.
 */
export function frustumWrap(topD: number, bottomD: number, h: number, overlap = 8) {
  const big = Math.max(topD, bottomD), small = Math.min(topD, bottomD);
  const taper = Math.max(0.5, (big - small) / 2); // never a perfect cylinder: keeps the maths finite
  const L = Math.hypot(h, taper); // slant height
  const R2 = (L * big) / (2 * taper); // outer radius (wide end)
  const R1 = R2 - L; // inner radius (narrow end)
  const theta = (Math.PI * big) / R2; // angle the wall spans
  const extra = overlap / R2; // glue overlap at one end
  const a0 = -Math.PI / 2 - theta / 2, a1 = -Math.PI / 2 + theta / 2 + extra; // −90° = straight up
  const steps = 72;
  const outer: Pt[] = [], inner: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    outer.push([R2 * Math.cos(a), R2 * Math.sin(a)]);
    inner.push([R1 * Math.cos(a), R1 * Math.sin(a)]);
  }
  const piece = [...outer, ...inner.reverse()];
  const xs = piece.map((p) => p[0]), ys = piece.map((p) => p[1]);
  const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  // the glue overlap's fold line
  const g0: Pt = [R1 * Math.cos(a1 - extra), R1 * Math.sin(a1 - extra)];
  const g1: Pt = [R2 * Math.cos(a1 - extra), R2 * Math.sin(a1 - extra)];
  return { piece, box, R1, R2, theta, a0, glueFold: [g0, g1] as Seg, wideAtTop: topD >= bottomD };
}

/** Ice-cream tub lid: how far its skirt hangs over the rim (mm). */
export const TUB_SKIRT = 8;

/** Paper cup: top diameter = width, bottom diameter = depth. With `lid`, adds a press-on lid with a skirt (ice-cream tub). */
export function paperCup(s: Size, lid = false): DielineSpec {
  const top = s.width, bottom = Math.min(s.depth, s.width), H = s.height;
  const f = frustumWrap(top, bottom, H);
  const disc = bottom + 12; // the bottom disc is cut bigger; its edge folds down into the wall
  const cx = f.box.x + f.box.w + 15 + disc / 2, cy = f.box.y + f.box.h - disc / 2;
  const spec: DielineSpec = {
    pieces: [f.piece, arc(cx, cy, disc / 2, 0, 360, 72).slice(0, -1)],
    creases: [f.glueFold],
    labels: [
      { text: lid ? "TUB WALL — FRONT IS THE CENTRE" : "CUP WALL — FRONT IS THE CENTRE", at: [0, -(f.R1 + f.R2) / 2], size: 0.8 },
      { text: "BOTTOM", at: [cx, cy], size: 0.6 },
    ],
    panels: [],
    faces: { front: face(f.box.x, f.box.y, f.box.w, f.box.h), bottom: face(cx - bottom / 2, cy - bottom / 2, bottom, bottom) },
  };
  if (lid) {
    const r = top / 2 + 1.5, R = r + TUB_SKIRT; // lid top sits just outside the rim; the skirt folds down
    const lx = cx + disc / 2 + 15 + R, ly = f.box.y + f.box.h - R;
    const ring = arc(lx, ly, r, 0, 360, 72);
    spec.pieces.push(arc(lx, ly, R, 0, 360, 96).slice(0, -1));
    spec.creases.push(...ring.slice(0, -1).map((p, i) => [p, ring[i + 1]] as Seg));
    spec.labels.push({ text: "LID TOP", at: [lx, ly], size: 0.7 }, { text: "SKIRT", at: [lx, ly + r + TUB_SKIRT / 2], size: 0.4 });
    spec.faces!.top = face(lx - r, ly - r, 2 * r, 2 * r);
  }
  return spec;
}

/** For the cup-sleeve preview: how much plain cup shows above and below the sleeve (× sleeve height). */
export const CUP_AROUND_SLEEVE = { above: 0.45, below: 0.9, total: 2.35 };

/** Coffee cup sleeve: the band's top diameter = width, bottom = depth, height = height. */
export function cupSleeve(s: Size): DielineSpec {
  const f = frustumWrap(s.width, Math.min(s.depth, s.width), s.height, 12);
  return {
    pieces: [f.piece],
    creases: [f.glueFold],
    labels: [
      { text: "SLEEVE — FRONT IS THE CENTRE", at: [0, -(f.R1 + f.R2) / 2], size: 0.8 },
      { text: "GLUE", at: [(f.glueFold[0][0] + f.glueFold[1][0]) / 2 + 3, (f.glueFold[0][1] + f.glueFold[1][1]) / 2], size: 0.4 },
    ],
    panels: [],
    faces: { front: face(f.box.x, f.box.y, f.box.w, f.box.h) },
  };
}

export type BagStyle = "rope" | "flat" | "diecut" | "none";

/** Shopping bag: turn-over top band height and handle layout (mm). */
export const bagParts = (s: Size, style: BagStyle = "rope") => ({
  band: style === "none" ? 0 : Math.max(style === "diecut" ? 45 : 25, Math.min(style === "diecut" ? 60 : 45, s.height * 0.12)),
  bottom: s.depth / 2 + 15,
  holeY: Math.max(15, Math.min(25, s.height * 0.07)),
  holeDx: Math.max(20, s.width * 0.2),
  /** how high a rope / flat handle stands above the bag (0 = no handle sticking up) */
  handleH: style === "rope" || style === "flat" ? Math.max(60, Math.min(160, s.width * 0.45)) : 0,
  /** flat paper handle width (the strip is cut 3× this and folded in three) */
  strap: 13,
});

/** Die-cut handle hole in a bag's front/back (mm from the panel's top-left). */
export function bagHandleHole(s: Size) {
  const w = Math.min(s.width * 0.38, 95), h = 24;
  const top = Math.max(12, Math.min(18, s.height * 0.05));
  return { x: (s.width - w) / 2, y: top, w, h, r: h / 2 };
}

/**
 * Paper shopping bag (SOS / block bottom): FRONT | GUSSET | BACK | GUSSET +
 * glue flap, and bottom flaps that fold into a flat block bottom.
 * - rope: top band turns inside; rope handles knotted through holes.
 * - flat: top band holds two flat paper handles (cut as separate strips).
 * - diecut: deeper band; a handle slot cut through front and back.
 * - none: grocery / lunch bag, saw-tooth open top.
 */
export function shoppingBag(s: Size, style: BagStyle = "rope"): DielineSpec {
  const W = s.width, D = s.depth, H = s.height;
  const { band, bottom, holeY, holeDx, handleH, strap } = bagParts(s, style);
  const x1 = W, x2 = W + D, x3 = 2 * W + D, x4 = 2 * W + 2 * D;
  const g = 18;
  const top = style === "none" ? 0 : band;
  // body; a grocery bag's saw-tooth top is part of the body outline itself, so the cut stays one closed loop
  let body = rect(0, 0, x4, H);
  if (style === "none") {
    const n = Math.round(x4 / 5), teeth: Pt[] = [];
    for (let i = 1; i < n; i++) teeth.push([(x4 * i) / n, i % 2 ? -3 : 0]);
    body = [[0, H], [0, 0], ...teeth, [x4, 0], [x4, H]];
  }
  const pieces: Pt[][] = [
    rect(-g, -top, g, H + bottom + top), // glue flap (full height, glued inside the last gusset)
    body,
    rect(0, H, x4, bottom), // bottom flaps
  ];
  if (style !== "none") pieces.push(rect(0, -band, x4, band)); // turn-over top band
  const creases: Seg[] = [
    [[0, -top], [0, H + bottom]],
    [[0, H], [x4, H]], // bottom fold
  ];
  if (top) creases.push([[0, 0], [x4, 0]]); // top band fold
  for (const x of [x1, x2, x3]) creases.push([[x, -top], [x, H + bottom]]);
  // gussets fold inwards down the middle, with 45° folds at the bottom
  for (const gx of [x1, x3]) {
    const c = gx + D / 2;
    creases.push([[c, -top], [c, H + bottom]], [[gx, H], [c, H - D / 2]], [[gx + D, H], [c, H - D / 2]]);
  }
  // bottom slits between panels so the flaps can fold
  const extraCuts: Pt[][] = [x1, x2, x3].map((x) => [[x, H + bottom], [x, H + 4]] as Pt[]);
  const labels: Label[] = [
    { text: "FRONT", at: [W / 2, H / 2] },
    { text: "GUSSET", at: [x1 + D / 2, H / 2], size: 0.7 },
    { text: "BACK", at: [x2 + W / 2, H / 2] },
    { text: "GUSSET", at: [x3 + D / 2, H / 2], size: 0.7 },
    { text: "BOTTOM", at: [x4 / 2, H + bottom / 2], size: 0.6 },
    { text: "GLUE", at: [-g / 2, H / 2], size: 0.5 },
  ];
  if (top) labels.push({ text: "TOP BAND — FOLDS INSIDE", at: [x4 / 2, -band / 2], size: 0.6 });
  if (style === "rope") {
    // handle holes through the front and back (and the band behind them)
    for (const px of [0, x2]) {
      for (const dx of [-holeDx, holeDx]) {
        const cx = px + W / 2 + dx;
        extraCuts.push(arc(cx, holeY, 2.5, 0, 360, 16), arc(cx, -holeY, 2.5, 0, 360, 16));
      }
    }
  } else if (style === "diecut") {
    // handle slot through the front and back, and the band that folds behind them
    const h = bagHandleHole(s);
    for (const px of [0, x2]) extraCuts.push(roundRect(px + h.x, h.y, h.w, h.h, h.r), roundRect(px + h.x, -h.y - h.h, h.w, h.h, h.r));
  } else if (style === "flat") {
    // two flat paper handle strips, folded in three along their length
    const len = handleH * 2.2 + 80, sw = strap * 3;
    for (let i = 0; i < 2; i++) {
      const y = H + bottom + 15 + i * (sw + 10);
      pieces.push(rect(0, y, len, sw));
      creases.push([[0, y + strap], [len, y + strap]], [[0, y + 2 * strap], [len, y + 2 * strap]]);
      labels.push({ text: "FLAT HANDLE — FOLD IN THREE, GLUE ENDS INSIDE THE BAND", at: [len / 2, y + sw / 2], size: 0.45 });
    }
  }
  return {
    pieces,
    creases,
    extraCuts,
    labels,
    panels: [rect(0, 0, W, H), rect(x1, 0, D, H), rect(x2, 0, W, H), rect(x3, 0, D, H)],
    faces: { front: face(0, 0, W, H), right: face(x1, 0, D, H), back: face(x2, 0, W, H), left: face(x3, 0, D, H) },
  };
}

/** Shoulder box: base and lid heights, and how far the neck sits inside the walls (mm). */
export const shoulderParts = (s: Size) => ({ base: s.height * 0.55, lid: s.height * 0.4, inset: 3, neck: s.height - 3 });

/**
 * Shoulder (neck) box: base tray and lid tray of the same footprint, plus a
 * neck sleeve glued inside the base that the lid sits on.
 */
export function shoulderBox(s: Size): DielineSpec {
  const W = s.width, D = s.depth;
  const p = shoulderParts(s);
  const base = tray(W, D, p.base, "BASE");
  const lid = tray(W, D, p.lid, "LID (top)", true);
  const nw = W - 2 * p.inset, nd = D - 2 * p.inset;
  // the neck is a tube standing up: length = neck height, panels nd | nw | nd | nw
  const sl = sleeve(p.neck, nd, nw);
  sl.labels = sl.labels.map((l) => ({ ...l, text: l.text.startsWith("SLEEVE") ? "NECK" : l.text }));
  sl.faces = {};
  return sideBySide(sideBySide(base, lid, 20), sl, 20);
}

/** Can label: wraps the can between the rims (width = diameter). */
export const canParts = (s: Size) => ({ rim: Math.max(4, Math.min(8, s.height * 0.05)), overlap: 6 });

export function canLabel(s: Size): DielineSpec {
  const { rim, overlap } = canParts(s);
  const w = Math.PI * s.width + overlap, h = s.height - 2 * rim;
  return {
    pieces: [rect(0, 0, w, h)],
    creases: [],
    labels: [
      { text: "CAN LABEL — FRONT IS THE CENTRE", at: [(w - overlap) / 2, h / 2], size: 0.8 },
      { text: "OVERLAP", at: [w - overlap / 2, h / 2], size: 0.35 },
    ],
    panels: [rect(0, 0, w - overlap, h)],
    faces: { front: face(0, 0, w, h) },
  };
}

/** Cream jar: lid height = depth; label wraps the body below the lid. */
export const jarParts = (s: Size) => ({
  lidH: Math.max(8, Math.min(s.depth, s.height * 0.6)),
  labelGap: 3,
  play: 1.5,
});

export function jarLabels(s: Size): DielineSpec {
  const { lidH, labelGap, play } = jarParts(s);
  const d = s.width;
  const bodyH = s.height - lidH;
  const w = Math.PI * d + 6, h = Math.max(5, bodyH - 2 * labelGap);
  const ld = d + 2 * play;
  const cy = h + 15 + ld / 2;
  return {
    pieces: [rect(0, 0, w, h), arc(ld / 2, cy, ld / 2, 0, 360, 72).slice(0, -1)],
    creases: [],
    labels: [
      { text: "JAR LABEL — FRONT IS THE CENTRE", at: [(w - 6) / 2, h / 2], size: 0.7 },
      { text: "LID TOP", at: [ld / 2, cy], size: 0.6 },
    ],
    panels: [rect(0, 0, w - 6, h)],
    faces: { front: face(0, 0, w, h), top: face(0, cy - ld / 2, ld, ld) },
  };
}

/** Bottle label: one rectangle that wraps all the way round, with a glue overlap. */
export function bottleLabel(s: Size, shape: BottleShapeId = "pill"): DielineSpec {
  const { width, height, overlap, neck } = labelSize(s, shape);
  const spec: DielineSpec = {
    pieces: [rect(0, 0, width, height)],
    faces: { front: face(0, 0, width, height) },
    creases: [],
    labels: [
      { text: "LABEL — FRONT IS THE CENTRE", at: [(width - overlap) / 2, height / 2] },
      // a part-way label has no glue overlap
      ...(overlap > 0 ? [{ text: "OVERLAP", at: [width - overlap / 2, height / 2] as [number, number], size: 0.45 }] : []),
    ],
  };
  if (neck) {
    // neck band, under the body label
    const y = height + 15;
    spec.pieces.push(rect(0, y, neck.width, neck.height));
    spec.faces!.back = face(0, y, neck.width, neck.height);
    spec.labels.push({ text: "NECK LABEL", at: [(neck.width - overlap) / 2, y + neck.height / 2], size: 0.5 });
  }
  return spec;
}

/** Square bottle (whiskey, milk jug): flat front label, and a back label if it has one. */
export function squareBottleLabels(s: Size, id: SquareBottleId): DielineSpec {
  const b = squareBottle(id, s);
  const w = b.label.w, h = b.label.top - b.label.bottom;
  const spec: DielineSpec = {
    pieces: [rect(0, 0, w, h)],
    creases: [],
    labels: [{ text: "FRONT LABEL", at: [w / 2, h / 2] }],
    faces: { front: face(0, 0, w, h) },
  };
  if (b.backLabel) {
    spec.pieces.push(rect(w + 15, 0, w, h));
    spec.labels.push({ text: "BACK LABEL", at: [w + 15 + w / 2, h / 2] });
    spec.faces!.back = face(w + 15, 0, w, h);
  }
  return spec;
}

export type Board = { thickness: number; sizeMode: "inside" | "outside" };

/**
 * Panel size (fold to fold) from the size the person typed:
 * folds sit half a board thickness out from the inside face, so
 * panel = inside + thickness = outside − thickness.
 */
export function panelSize(s: Size, b?: Board): Size {
  if (!b || !b.thickness) return s;
  const k = b.sizeMode === "inside" ? b.thickness : -b.thickness;
  return { width: s.width + k, depth: s.depth + k, height: s.height + k };
}

/** Build the finished dieline for a box type at a given size (mm). */
export function buildDieline(id: BoxTypeId, typed: Size, board?: Board) {
  const bt = getBoxType(id);
  const s = bt.model === "bottle" ? typed : panelSize(typed, board);
  const tuck = tuckLength(id, s);
  const spec =
    id === "mailer" ? mailer(s, tuck)
    : id === "pizza" ? mailer(s, tuck, { vents: true })
    : id === "cake" ? cake(s)
    : id === "bakery" ? cake(s, false)
    : id === "rsc" ? slotted(s, "half")
    : id === "fullflap" ? slotted(s, "full")
    : id === "opentop" ? slotted(s, "open")
    : id === "foodtray" ? tray(s.width, s.depth, s.height, "TRAY BASE")
    : id === "locktray" ? lockCornerTray(s)
    : id === "envelope" ? envelope(s)
    : id === "blistercard" ? blisterCard(s)
    : id === "takeout" ? takeoutBox(s)
    : id === "sleeve" ? sleeve(s.width, s.depth, s.height)
    : id === "sealend" ? sealEnd(s)
    : id === "hangtab" ? tuckEnd(s, tuck, { bottom: "straight", hang: true })
    : id === "triangle" ? polygon(s, 3)
    : id === "pentagon" ? polygon(s, 5)
    : id === "octagon" ? polygon(s, 8)
    : id === "tube" ? paperTube(s)
    : id === "tub" ? paperCup(typed, true)
    : bt.model === "cup" && !bt.sleeveOnly ? paperCup(typed)
    : bt.model === "bag" ? shoppingBag(s, bt.bagStyle ?? "rope")
    : bt.model === "pouch" ? pouch(typed, bt.pouch ?? "standup")
    : id === "drinkcan" ? drinkCan(typed)
    : id === "tin" ? roundTin(typed)
    : getBoxType(id).model === "hinged" ? hinged(s, getBoxType(id).lidShare ?? 0.5, "LID (top)")
    : id === "tissue" ? sealEnd(s, true)
    : id === "popcorn" ? tapered(s, "popcorn")
    : id === "pyramid" ? tapered(s, "pyramid")
    : id === "cupsleeve" ? cupSleeve(typed)
    : id === "shoulder" ? shoulderBox(s)
    : id === "can" ? canLabel(typed)
    : id === "jar" ? jarLabels(typed)
    : id === "display" ? display(s)
    : id === "twopiece" ? twoPiece(s)
    : id === "snaplock" ? tuckEnd(s, tuck, { bottom: "snaplock" })
    : id === "drawer" ? drawer(s)
    : bt.model === "bottle" ? bottleLabel(s, bt.bottle ?? "pill")
    : bt.model === "squarebottle" ? squareBottleLabels(typed, bt.squareBottle ?? "whiskey")
    : bt.model === "squeeze" ? squeezeTube(typed)
    : bt.model === "garment" ? garmentPattern(typed, bt.garment ?? "tshirt")
    : id === "pillow" ? pillow(s)
    : getBoxType(id).model === "gable" ? gable(s, !!bt.window)
    : id === "hexagon" ? hexagon(s)
    : id === "straight" ? tuckEnd(s, tuck, { bottom: "straight" })
    : id === "autolock" ? tuckEnd(s, tuck, { bottom: "autolock" })
    : id === "window" ? tuckEnd(s, tuck, { bottom: "reverse", window: true })
    : tuckEnd(s, tuck, { bottom: "reverse" });
  return resolveDieline(spec);
}

export const DIELINE_NAMES: Record<BoxTypeId, string> = {
  tuck: "Reverse tuck end",
  straight: "Straight tuck end",
  autolock: "Auto-lock bottom (crash lock)",
  snaplock: "Snap-lock bottom (1-2-3)",
  twopiece: "Two-piece box (lid + base)",
  pizza: "Pizza box (roll end, vents)",
  cake: "Cake box with lid window",
  display: "Counter display box",
  bakery: "Bakery box (lid with front flap)",
  rsc: "Regular slotted carton (FEFCO 0201)",
  fullflap: "Full overlap slotted carton (FEFCO 0203)",
  opentop: "Open-top slotted carton (FEFCO 0200)",
  foodtray: "Open tray with glued corners",
  locktray: "Lock-corner tray (no glue, tab lock)",
  envelope: "Envelope (side flaps, glued back, closing flap)",
  blistercard: "Folded blister card (window, euro hang hole)",
  takeout: "Chinese takeout box (fold-over flaps, tab lock)",
  sleeve: "Sleeve (open both ends)",
  sealend: "Seal end carton (glued ends)",
  hangtab: "Tuck end with euro hang tab",
  triangle: "Triangle tuck box",
  pentagon: "Pentagon tuck box",
  octagon: "Octagon tuck box",
  tube: "Paper tube (body, lid, discs)",
  cup: "Paper cup (wall + bottom disc)",
  tub: "Ice-cream tub (wall, bottom, lid with skirt)",
  clamshell: "Burger clamshell (hinged lid, lock tab)",
  fliptop: "Hinged-lid box (flip top, lock tab)",
  tissue: "Tissue box (seal end, top opening)",
  popcorn: "Popcorn box (tapered, open top)",
  pyramid: "Pyramid box (four triangles)",
  wine: "Wine box (gable top, handle)",
  cupsleeve: "Coffee cup sleeve",
  bag: "Paper bag with rope handles (block bottom)",
  bagflat: "Paper bag with flat paper handles",
  bagdie: "Paper bag with die-cut handle",
  baggrocery: "Grocery / lunch bag (no handle)",
  drinkcan: "Drink can (printed body)",
  tin: "Round tin (body, lid wrap, lid top)",
  standup: "Stand-up pouch (bottom gusset, zipper)",
  flatpouch: "Flat pouch (3-side seal)",
  sachet: "Sachet (4-side seal)",
  pillowpouch: "Pillow pouch (fin seal, crimped ends)",
  cuplid: "Hot cup with sip lid",
  coldcup: "Cold cup with dome lid",
  bucket: "Food bucket (popcorn, chicken)",
  shoulder: "Shoulder box (base, lid, neck)",
  can: "Tin can label",
  jar: "Cream jar labels (body + lid top)",
  window: "Reverse tuck with window",
  square: "Reverse tuck end",
  mailer: "Mailer (roll end, tuck front)",
  drawer: "Tray and sleeve",
  gable: "Gable box with handle",
  gablewin: "Gable box with front window",
  pillow: "Pillow box",
  hexagon: "Hexagon tuck box",
  bottle: "Pill bottle wrap-around label",
  water: "Water bottle label",
  winebottle: "Wine bottle label",
  beer: "Beer bottle label",
  dropper: "Dropper bottle label",
  pump: "Pump bottle label",
  spray: "Spray bottle label",
  shampoo: "Flip-cap bottle label",
  sauce: "Sauce bottle label",
  perfume: "Perfume bottle label",
  whiskey: "Square whiskey bottle labels (front + back)",
  jug: "Milk jug label",
  squeeze: "Squeeze tube (printed body, crimp seal)",
  supplement: "Supplement bottle label",
  protein: "Protein tub label",
  efftube: "Tablet tube label",
  medbottle: "Medicine bottle wrap-around label",
  supbox: "Supplement box (reverse tuck end)",
  tshirt: "T-shirt print pattern (front + back)",
  polo: "Polo shirt print pattern (front + back)",
  longsleeve: "Long-sleeve T-shirt print pattern",
  hoodie: "Hoodie print pattern (front + back)",
  tote: "Tote bag panels and straps",
};
