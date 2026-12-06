// Mockup Studio: a scene is a stack of layers on a fixed-size artboard (px). The
// person's logo or design goes into "design" layers: four corner points, so it can
// sit in perspective on a billboard or lie flat on a card. Everything else (paper,
// shadows, lights, text) is an ordinary layer they can move, hide, recolour or delete.

export type Pt = [number, number];
export type Quad = [Pt, Pt, Pt, Pt]; // top-left, top-right, bottom-right, bottom-left

/** A flat colour, or a gradient across the layer's box (angle 0 = left→right, 90 = top→bottom). */
export type Paint =
  | string
  | { type: "linear"; angle: number; stops: [number, string][] }
  | { type: "radial"; cx: number; cy: number; r: number; stops: [number, string][] };

export type Blend = "normal" | "multiply" | "screen" | "overlay";

export type Shadow = { color: string; blur: number; x: number; y: number };

type Base = {
  id: string;
  name: string;
  visible: boolean;
  locked?: boolean;
  /** 0–1 */
  opacity: number;
  blend: Blend;
  shadow?: Shadow;
};

/** Box layers: x, y = top-left, turned `rotation` degrees about the box centre. */
type Boxed = { x: number; y: number; w: number; h: number; rotation: number };

export type RectLayer = Base & Boxed & { kind: "rect"; fill: Paint; radius: number; stroke?: { color: string; width: number } };
export type EllipseLayer = Base & Boxed & { kind: "ellipse"; fill: Paint; stroke?: { color: string; width: number } };
/** A closed polygon in artboard px (objects drawn in perspective). */
export type PolyLayer = Base & { kind: "poly"; points: Pt[]; fill: Paint };
export type TextLayer = Base &
  Boxed & { kind: "text"; text: string; font: string; size: number; weight: number; color: string; align: "left" | "center" | "right"; tracking: number };
export type ImageLayer = Base & Boxed & { kind: "image"; src: string; fit: "contain" | "cover" | "stretch" };
/** Paper or wall grain, generated (no file). */
export type NoiseLayer = Base & Boxed & { kind: "noise"; amount: number };
/**
 * Where the person's design goes. `slot` "main" takes the design uploaded for the whole
 * mockup unless the layer has its own `src`.
 */
export type DesignLayer = Base & {
  kind: "design";
  quad: Quad;
  slot: "main" | "second";
  src?: string;
  fit: "contain" | "cover" | "stretch";
  /** Empty space kept round a contained design, as a share of the slot (0–0.45) */
  pad: number;
  /** Background behind a contained design; empty = none */
  backing: string;
  /** Recolour the design to one ink (stamps, foil, one-colour print); empty = its own colours */
  tint: string;
  /** Worn-ink speckle, 0–1 (stamps) */
  grain: number;
  /** Cut the slot to an oval (round stickers, stamps) */
  round: boolean;
  /** Rounded corners, as a share of the slot's shorter side (0–0.5): phone screens, stickers */
  corner: number;
};

export type MockupLayer = RectLayer | EllipseLayer | PolyLayer | TextLayer | ImageLayer | NoiseLayer | DesignLayer;
export type LayerKind = MockupLayer["kind"];

export type Scene = {
  id: string;
  name: string;
  group: string;
  blurb: string;
  w: number;
  h: number;
  background: Paint;
  /** Bottom → top */
  layers: MockupLayer[];
};
