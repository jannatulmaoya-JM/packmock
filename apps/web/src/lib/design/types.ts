// A design is a stack of layers placed on the flat dieline, in millimetres.
// The same layers are drawn in the 2D editor, baked into the 3D textures and
// written into the print PDF, so all three always match.

export type LayerKind = "image" | "text" | "rect" | "ellipse";

export type Layer = {
  id: string;
  kind: LayerKind;
  name: string;
  /** Top-left corner and size on the dieline (mm), before rotation */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Degrees, clockwise, around the layer's centre */
  rotation: number;
  opacity: number;
  /** Colour of text and shapes */
  fill: string;
  /** Image layers: object URL of the uploaded file (only valid for this visit) */
  src?: string;
  /** Image layers: id of the saved file in the browser's storage, so it survives a reload */
  asset?: string;
  /** Text layers */
  text?: string;
  fontFamily?: string;
  /** Text size in mm (cap height is roughly 0.7 of this) */
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  align?: "left" | "center" | "right";
};

export type Design = {
  /** Colour printed over the whole sheet; null = the box colour */
  bg: string | null;
  layers: Layer[];
};

export const FONTS = ["Arial", "Helvetica", "Verdana", "Trebuchet MS", "Georgia", "Times New Roman", "Courier New", "Impact"];

/** Line height as a share of the font size */
export const LINE = 1.2;

export const textLines = (t?: string) => (t && t.length ? t : " ").split("\n");

/** Canvas font string; size is in whatever unit the canvas is scaled to (we use mm). */
export const fontCss = (l: Pick<Layer, "fontFamily" | "fontSize" | "bold" | "italic">, size = l.fontSize ?? 10) =>
  `${l.italic ? "italic " : ""}${l.bold ? 700 : 400} ${size}px "${l.fontFamily ?? "Arial"}", sans-serif`;

let measureCtx: CanvasRenderingContext2D | null = null;

/** Width and height (mm) of a text layer's lines. */
export function measureText(l: Pick<Layer, "text" | "fontFamily" | "fontSize" | "bold" | "italic">) {
  const size = l.fontSize ?? 10;
  const lines = textLines(l.text);
  if (typeof document === "undefined") return { w: size * 0.6 * Math.max(...lines.map((s) => s.length)), h: lines.length * size * LINE };
  measureCtx ??= document.createElement("canvas").getContext("2d");
  // Measure at 100 px and scale, so tiny mm sizes still measure accurately
  measureCtx!.font = fontCss(l, 100);
  const w = Math.max(...lines.map((s) => measureCtx!.measureText(s).width)) * (size / 100);
  return { w: Math.max(w, size * 0.5), h: lines.length * size * LINE };
}

let n = 0;
export const newId = () => `l${Date.now().toString(36)}${(n++).toString(36)}`;
