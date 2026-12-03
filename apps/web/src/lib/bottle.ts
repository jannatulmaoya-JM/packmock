// Bottle shapes, worked out in millimetres so the 3D model and the printable
// label always agree. Every bottle is a turned (lathe) body plus a closure.
//   size.width  = body diameter
//   size.height = total height including the closure
//   size.depth  = cap height (pill bottle only; other shapes follow the width)
//   size.labelW / labelH = a label of the person's own size (mm). Unset = the label wraps
//   all the way round the straight wall. A narrower label sits centred on the front.
//   size.capH / capW = cap height and cap diameter (mm) for the shapes in CAP_SIZED; unset = the shape's own
type Size = { width: number; depth: number; height: number; labelW?: number; labelH?: number; capH?: number; capW?: number };

/** Shapes whose cap height and width the person can set. */
export const CAP_SIZED: BottleShapeId[] = ["supplement", "medicine", "pill"];

export type BottleShapeId =
  | "pill"
  | "water"
  | "wine"
  | "beer"
  | "dropper"
  | "pump"
  | "spray"
  | "shampoo"
  | "sauce"
  | "perfume"
  | "supplement"
  | "protein"
  | "tablettube"
  | "medicine";

/** What closes the bottle. smooth = a plain moulded cap with no grip ridges. */
export type ClosureKind = "ridged" | "screw" | "smooth" | "flip" | "capsule" | "crown" | "dropper" | "pump" | "spray" | "overcap";

export type BottleShape = {
  /** Body outline (radius, height) in mm, from the bottom centre up to the top of the neck. */
  pts: [number, number][];
  /** The closure sits from y0 to y0 + h, radius r. */
  closure: { kind: ClosureKind; r: number; y0: number; h: number };
  /**
   * Where the label goes (a straight part of the wall). arc = how much of the way round it
   * reaches (1 = all the way, with a glue overlap); a part-way label is centred on the front.
   */
  label: { r: number; bottom: number; top: number; arc?: number };
  /** Glass bodies are see-through and tinted by the body colour. */
  glass: boolean;
  /** Closure colour; undefined = the body colour. */
  capColor?: string;
  /** Whether the closure has a flat printable top (artwork face "top"). */
  capTop: boolean;
  /** Liquid seen through a glass body, and how high it comes (mm). */
  liquid?: { color: string; level: number };
  /** Band label round the neck (artwork face "back"). */
  neckLabel?: { r: number; bottom: number; top: number };
};

type Outline = {
  R: number;
  baseR: number;
  wallTop: number;
  neckY: number;
  neckR: number;
  neckTop: number;
  /** round = quarter-ellipse shoulder; s = long S curve (wine, beer, sauce) */
  shoulder: "round" | "s";
  /** a thin lip ring at the top of the neck */
  lip?: number;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Turn the usual bottle numbers into a lathe outline. */
function outline(o: Outline): [number, number][] {
  const pts: [number, number][] = [[0, 0]];
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * (i / 10);
    pts.push([o.R - o.baseR + o.baseR * Math.cos(a), o.baseR + o.baseR * Math.sin(a)]);
  }
  pts.push([o.R, o.wallTop]);
  const n = 20;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (o.shoulder === "round") {
      const a = (Math.PI / 2) * t;
      pts.push([o.neckR + (o.R - o.neckR) * Math.cos(a), o.wallTop + (o.neckY - o.wallTop) * Math.sin(a)]);
    } else {
      pts.push([o.R - (o.R - o.neckR) * smooth(t), o.wallTop + (o.neckY - o.wallTop) * t]);
    }
  }
  if (o.lip) {
    const ly = o.neckTop - o.lip * 1.6;
    pts.push([o.neckR, ly], [o.neckR + o.lip, ly], [o.neckR + o.lip, o.neckTop], [o.neckR * 0.8, o.neckTop]);
  } else pts.push([o.neckR, o.neckTop], [o.neckR * 0.86, o.neckTop]);
  pts.push([0, o.neckTop]);
  return pts;
}

/**
 * The shape of one bottle type at the size the person typed, with their own label size if
 * they gave one: its height stays centred where the standard label sits (kept on the bottle),
 * and a label shorter than the way round covers only that part of it.
 */
export function bottleShape(id: BottleShapeId, size: Size): BottleShape {
  const b = standardShape(id, size);
  const { labelW, labelH } = size;
  if (!labelW && !labelH) return b;
  const label = { ...b.label };
  if (labelH && labelH > 0) {
    const mid = (label.bottom + label.top) / 2;
    const h = Math.min(labelH, size.height - 2);
    label.bottom = Math.max(1, Math.min(mid - h / 2, size.height - 1 - h));
    label.top = label.bottom + h;
  }
  if (labelW && labelW > 0) label.arc = Math.min(1, labelW / (2 * Math.PI * label.r));
  return { ...b, label };
}

function standardShape(id: BottleShapeId, size: Size): BottleShape {
  const R = size.width / 2, H = size.height;
  const lbl = (bottom: number, top: number, r = R) => ({ r, bottom, top: Math.max(bottom + 5, top) });
  switch (id) {
    case "water": {
      const capH = Math.min(20, H * 0.1), capR = Math.min(R * 0.5, 15);
      const neckTop = H - capH * 0.7, wallTop = H * 0.55;
      return {
        pts: outline({ R, baseR: R * 0.25, wallTop, neckY: H * 0.82, neckR: capR * 0.9, neckTop, shoulder: "s", lip: 1.5 }),
        closure: { kind: "screw", r: capR, y0: H - capH, h: capH },
        label: lbl(R * 0.25 + H * 0.06, wallTop - 4),
        glass: true, // clear PET
        capColor: "#1f6fd1",
        capTop: true,
      };
    }
    case "wine": {
      const neckR = R * 0.38, wallTop = H * 0.58, capH = H * 0.13;
      return {
        pts: outline({ R, baseR: R * 0.08, wallTop, neckY: H * 0.72, neckR, neckTop: H, shoulder: "s" }),
        closure: { kind: "capsule", r: neckR * 1.05, y0: H - capH, h: capH },
        label: lbl(H * 0.1, wallTop - H * 0.06),
        glass: true,
        capColor: "#5a1220",
        capTop: false,
        liquid: { color: "#3b0a14", level: H * 0.7 },
        neckLabel: { r: neckR * 1.015, bottom: H * 0.77, top: H - capH - 3 },
      };
    }
    case "beer": {
      const neckR = R * 0.42, wallTop = H * 0.45;
      return {
        pts: outline({ R, baseR: R * 0.12, wallTop, neckY: H * 0.73, neckR, neckTop: H - 4, shoulder: "s", lip: 1.8 }),
        closure: { kind: "crown", r: neckR * 1.12, y0: H - 6, h: 6 },
        label: lbl(H * 0.08, wallTop - H * 0.04),
        glass: true,
        capColor: "#c9ccd1",
        capTop: true,
        liquid: { color: "#b8741a", level: H * 0.8 },
        neckLabel: { r: neckR * 1.015, bottom: H * 0.79, top: H * 0.9 },
      };
    }
    case "dropper": {
      const neckR = R * 0.55, neckTop = H * 0.6, wallTop = H * 0.5;
      return {
        pts: outline({ R, baseR: R * 0.12, wallTop, neckY: H * 0.56, neckR, neckTop, shoulder: "round" }),
        closure: { kind: "dropper", r: R * 0.62, y0: H * 0.58, h: H * 0.42 },
        label: lbl(H * 0.06, wallTop - 3),
        glass: true,
        capColor: "#1d1d1f",
        capTop: false,
        liquid: { color: "#e3b25c", level: H * 0.4 },
      };
    }
    case "pump": {
      const wallTop = H * 0.66;
      return {
        pts: outline({ R, baseR: R * 0.2, wallTop, neckY: H * 0.7, neckR: R * 0.38, neckTop: H * 0.73, shoulder: "round" }),
        closure: { kind: "pump", r: R * 0.5, y0: H * 0.7, h: H * 0.3 },
        label: lbl(H * 0.06, wallTop - 4),
        glass: false,
        capTop: false,
      };
    }
    case "spray": {
      const wallTop = H * 0.64;
      return {
        pts: outline({ R, baseR: R * 0.18, wallTop, neckY: H * 0.69, neckR: R * 0.4, neckTop: H * 0.72, shoulder: "round" }),
        closure: { kind: "spray", r: R * 0.55, y0: H * 0.69, h: H * 0.31 },
        label: lbl(H * 0.06, wallTop - 4),
        glass: false,
        capTop: false,
      };
    }
    case "shampoo": {
      const wallTop = H * 0.84;
      return {
        pts: outline({ R, baseR: R * 0.3, wallTop, neckY: H * 0.88, neckR: R * 0.5, neckTop: H * 0.9, shoulder: "round" }),
        closure: { kind: "flip", r: R * 0.62, y0: H * 0.88, h: H * 0.12 },
        label: lbl(H * 0.08, wallTop - 5),
        glass: false,
        capTop: true,
      };
    }
    case "sauce": {
      const neckR = R * 0.32, wallTop = H * 0.45, capH = H * 0.1;
      return {
        pts: outline({ R, baseR: R * 0.1, wallTop, neckY: H * 0.82, neckR, neckTop: H - capH * 0.7, shoulder: "s", lip: 1.2 }),
        closure: { kind: "screw", r: neckR * 1.18, y0: H - capH, h: capH },
        label: lbl(H * 0.06, wallTop - 3),
        glass: true,
        capColor: "#1d1d1f",
        capTop: true,
        liquid: { color: "#b3261e", level: H * 0.7 },
      };
    }
    case "supplement": {
      // HDPE capsule bottle: straight wall, short round shoulder, a narrower neck that shows
      // under a tall screw cap a little slimmer than the body (a 55 × 104 mm one takes a 5 × 2 in label)
      // (measured off a real one: cap ≈ 23% of the height and 82% of the body width, smooth)
      const capH = Math.min(size.capH ?? H * 0.23, H * 0.6);
      const capR = size.capW ? size.capW / 2 : R * 0.82;
      const neckR = Math.min(R * 0.7, capR * 0.86);
      const neckTop = H - capH * 0.6, neckY = H - capH - Math.max(2, H * 0.05);
      const wallTop = neckY - Math.min(R * 0.4, H * 0.1);
      return {
        pts: outline({ R, baseR: R * 0.14, wallTop, neckY, neckR, neckTop, shoulder: "round" }),
        closure: { kind: "smooth", r: capR, y0: H - capH, h: capH },
        label: lbl(R * 0.14 + 4, wallTop - 3),
        glass: false,
        capTop: true,
      };
    }
    case "protein": {
      // big powder tub: nearly straight wall, short shoulder, wide screw lid
      const capH = H * 0.15, neckR = R * 0.9;
      const neckTop = H - capH * 0.6, neckY = H - capH - 3;
      const wallTop = neckY - R * 0.12;
      return {
        pts: outline({ R, baseR: R * 0.08, wallTop, neckY, neckR, neckTop, shoulder: "round" }),
        closure: { kind: "screw", r: R * 0.97, y0: H - capH, h: capH },
        label: lbl(R * 0.08 + 5, wallTop - 4),
        glass: false,
        capTop: true,
      };
    }
    case "tablettube": {
      // effervescent tablet tube: a straight tube with a snap cap
      const capH = H * 0.15;
      return {
        pts: outline({ R, baseR: R * 0.15, wallTop: H - capH - 1, neckY: H - capH, neckR: R * 0.96, neckTop: H - capH * 0.4, shoulder: "round" }),
        closure: { kind: "screw", r: R * 1.04, y0: H - capH, h: capH },
        label: lbl(R * 0.15 + 3, H - capH - 4),
        glass: false,
        capTop: true,
      };
    }
    case "medicine": {
      // HDPE medicine / vitamin bottle: deep round shoulder, short neck with a
      // lip ring showing under a wide smooth screw cap, softly rounded base
      // (Pacdora's 45 × 86 mm one takes a 146 × 57 mm label)
      const capH = Math.min(size.capH ?? Math.min(H * 0.17, R * 0.75), H * 0.6);
      const neckR = size.capW ? Math.min(R * 0.9, size.capW / 2 / 1.08) : R * 0.85;
      const neckTop = H - capH * 0.55;
      const neckY = H - capH - Math.max(2, H * 0.035);
      const wallTop = neckY - Math.min(R * 0.3, neckY * 0.25);
      const baseR = Math.min(R * 0.18, wallTop * 0.2);
      return {
        pts: outline({ R, baseR, wallTop, neckY, neckR, neckTop, shoulder: "round", lip: Math.max(0.8, R * 0.05) }),
        closure: { kind: "screw", r: neckR * 1.08, y0: H - capH, h: capH },
        label: lbl(baseR + 1, wallTop - 0.5),
        glass: false,
        capTop: true,
      };
    }
    case "perfume": {
      const wallTop = H * 0.58;
      return {
        pts: outline({ R, baseR: R * 0.1, wallTop, neckY: H * 0.62, neckR: R * 0.25, neckTop: H * 0.66, shoulder: "round" }),
        closure: { kind: "overcap", r: R * 0.55, y0: H * 0.64, h: H * 0.36 },
        label: lbl(H * 0.12, wallTop - 4),
        glass: true,
        capColor: "#d4b26a",
        capTop: true,
        liquid: { color: "#f0cf7a", level: H * 0.5 },
      };
    }
    default: {
      // pill / vitamin bottle: the cap height is the depth field
      const capH = Math.min(size.capH ?? size.depth, H * 0.45);
      const capR = size.capW ? size.capW / 2 : Math.min(R * 0.92, R * 0.8 * 1.1);
      const neckR = Math.min(R * 0.8, capR / 1.1);
      const neckTop = H - capH * 0.6; // the cap screws down over the top of the neck
      const neckY = H - capH - Math.max(1.5, H * 0.04); // a short ring of neck shows under the cap
      const shoulderH = Math.min(R * 0.45, neckY * 0.25);
      const wallTop = neckY - shoulderH;
      const baseR = Math.min(R * 0.15, wallTop * 0.2);
      const margin = Math.max(2, (wallTop - baseR) * 0.05);
      return {
        pts: outline({ R, baseR, wallTop, neckY, neckR, neckTop, shoulder: "round" }),
        closure: { kind: "ridged", r: capR, y0: H - capH, h: capH },
        label: lbl(baseR + margin, wallTop - margin),
        glass: false,
        capTop: true,
      };
    }
  }
}

/**
 * Label size in mm: all the way round plus a 6 mm glue overlap, or the person's own width
 * when it reaches only part of the way (no overlap then). With a neck band, its size too.
 */
export function labelSize(size: Size, id: BottleShapeId = "pill") {
  const { label, neckLabel } = bottleShape(id, size);
  const full = (label.arc ?? 1) >= 1;
  return {
    width: full ? 2 * Math.PI * label.r + 6 : (size.labelW as number),
    height: label.top - label.bottom,
    overlap: full ? 6 : 0,
    neck: neckLabel ? { width: 2 * Math.PI * neckLabel.r + 6, height: neckLabel.top - neckLabel.bottom } : null,
  };
}

// ---------------------------------------------------------------------------
// Square bottles (whiskey, milk jug): not turned, so they're built from
// cross-sections — a rounded square that eases into a round neck.

export type SquareBottleId = "whiskey" | "jug";

export type SquareBottle = {
  /** half width / half depth of the body, and how square its corners are (superellipse power) */
  a: number;
  b: number;
  /** heights: body wall top, shoulder top (neck starts), neck top */
  wallTop: number;
  neckY: number;
  neckTop: number;
  neckR: number;
  /** how far the neck sits towards the front (+) or back (−) (milk jug neck is off-centre) */
  neckZ: number;
  closure: { kind: "cork" | "screw"; r: number; y0: number; h: number; color: string };
  /** flat labels on the front (and back) face, mm */
  label: { w: number; bottom: number; top: number };
  backLabel: boolean;
  glass: boolean;
  liquid?: { color: string; level: number };
  handle: boolean;
};

export function squareBottle(id: SquareBottleId, size: Size): SquareBottle {
  const a = size.width / 2, b = size.depth / 2, H = size.height;
  if (id === "jug") {
    const neckR = Math.min(a, b) * 0.26;
    return {
      a,
      b,
      wallTop: H * 0.62,
      neckY: H * 0.86,
      neckTop: H * 0.94,
      neckR,
      neckZ: -b * 0.35, // neck towards the back, where the handle is
      closure: { kind: "screw", r: neckR * 1.15, y0: H * 0.9, h: H * 0.1, color: "#1f6fd1" },
      label: { w: a * 1.5, bottom: H * 0.1, top: H * 0.55 },
      backLabel: false,
      glass: false,
      handle: true,
    };
  }
  const neckR = Math.min(a, b) * 0.36;
  return {
    a,
    b,
    wallTop: H * 0.62,
    neckY: H * 0.72,
    neckTop: H * 0.88,
    neckR,
    neckZ: 0,
    closure: { kind: "cork", r: neckR * 1.45, y0: H * 0.86, h: H * 0.14, color: "#2b1d14" },
    label: { w: a * 1.55, bottom: H * 0.12, top: H * 0.5 },
    backLabel: true,
    glass: true,
    liquid: { color: "#a8611c", level: H * 0.6 },
    handle: false,
  };
}
