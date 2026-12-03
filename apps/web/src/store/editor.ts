"use client";

import { create } from "zustand";
import { BOX_TYPES, BoxTypeId, FaceId, SIZE_LIMITS, getBoxType } from "@/lib/boxTypes";
import { bottleShape, squareBottle } from "@/lib/bottle";
import type { Unit } from "@/lib/units";
import { Design, Layer, measureText } from "@/lib/design/types";

/** Colours a type starts in; if the body still has one of these, picking another type may change it. */
const STARTING_COLORS = new Set(["#1b1b1f", ...BOX_TYPES.map((b) => b.bodyColor).filter((c): c is string => !!c)]);

export type Finish = "matte" | "gloss";
export type Board = "white" | "kraft";
export type View = "3d" | "dieline" | "design";
/** auto = change one size and the others follow in proportion; custom = each on its own */
export type SizeLink = "auto" | "custom";
/** How see-through a bottle's body is */
export type Clarity = "solid" | "clear" | "frosted";

/** Does this type's body start see-through (glass)? */
function startsClear(id: BoxTypeId) {
  const bt = getBoxType(id);
  if (bt.model === "bottle") return bottleShape(bt.bottle ?? "pill", bt.defaults).glass;
  if (bt.model === "squarebottle") return squareBottle(bt.squareBottle ?? "whiskey", bt.defaults).glass;
  return false;
}

/**
 * labelW / labelH: a bottle label of the person's own size in mm (unset = wraps all the way round).
 * capH / capW: a bottle cap's height and diameter in mm (unset = the shape's own).
 */
type Size = { width: number; depth: number; height: number; labelW?: number; labelH?: number; capH?: number; capW?: number };
type SizeKey = "width" | "depth" | "height";

type EditorState = {
  boxType: BoxTypeId;
  size: Size;
  /** 0 = closed, 1 = fully open */
  lidOpen: number;
  baseColor: string;
  finish: Finish;
  board: Board;
  background: string;
  autoRotate: boolean;
  /** Studio brightness, 0.6 (dim) to 1.4 (bright); 1 = standard */
  light: number;
  /** Object URLs of uploaded artwork, one per face (quick mode) */
  artwork: Partial<Record<FaceId, string>>;
  /** True while an image or video export is running */
  exporting: boolean;
  /** What the centre of the editor shows */
  view: View;
  setView: (v: View) => void;
  /** Unit shown in the UI (sizes are always stored in mm) */
  unit: Unit;
  setUnit: (u: Unit) => void;
  /** Is the typed size the inside or the outside of the box? */
  sizeMode: "inside" | "outside";
  setSizeMode: (m: "inside" | "outside") => void;
  /** Board thickness in mm (folding card ≈ 0.4, E-flute ≈ 1.5) */
  thickness: number;
  setThickness: (t: number) => void;

  /** Layers placed on the flat dieline (Design view) */
  design: Design;
  /** Selected layer in the Design view */
  selected: string | null;
  /** Face images baked from the design; they win over `artwork` */
  designArt: Partial<Record<FaceId, string>>;
  setDesignArt: (a: Partial<Record<FaceId, string>>) => void;
  setDesignBg: (c: string | null) => void;
  addLayer: (l: Layer) => void;
  updateLayer: (id: string, patch: Partial<Layer>) => void;
  removeLayer: (id: string) => void;
  /** dir 1 = towards the front, −1 = towards the back */
  moveLayer: (id: string, dir: 1 | -1) => void;
  select: (id: string | null) => void;
  clearDesign: () => void;
  /** Design history for undo / redo */
  past: Design[];
  future: Design[];
  undo: () => void;
  redo: () => void;
  /** When the project was last saved in this browser (ms), or null */
  savedAt: number | null;
  setSavedAt: (t: number | null) => void;
  /** The project being edited (Workspace) and its name */
  projectId: string | null;
  projectName: string;
  setProjectName: (n: string) => void;

  setBoxType: (id: BoxTypeId) => void;
  sizeLink: SizeLink;
  setSizeLink: (l: SizeLink) => void;
  clarity: Clarity;
  setClarity: (c: Clarity) => void;
  setSize: (key: SizeKey, value: number) => void;
  /** A bottle label of its own size (mm), or null to wrap all the way round */
  setLabelSize: (l: { w: number; h: number } | null) => void;
  /** A bottle cap's own height / diameter (mm) */
  setCap: (c: { capH?: number; capW?: number }) => void;
  setLidOpen: (v: number) => void;
  setBaseColor: (c: string) => void;
  setFinish: (f: Finish) => void;
  setBoard: (b: Board) => void;
  setBackground: (c: string) => void;
  setAutoRotate: (v: boolean) => void;
  setLight: (v: number) => void;
  setArtwork: (face: FaceId, url: string | undefined) => void;
  setArtworkAll: (url: string) => void;
  setExporting: (v: boolean) => void;
};

const start = getBoxType("tuck");

/** Text layers keep their box fitted to the text, around the same centre. */
function fitText(l: Layer): Layer {
  if (l.kind !== "text") return l;
  const m = measureText(l);
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  return { ...l, w: m.w, h: m.h, x: cx - m.w / 2, y: cy - m.h / 2 };
}

/** Changes closer together than this become one undo step (a drag, a burst of typing). */
const MERGE_MS = 450;
let lastCommit = 0;
/** The shape "auto" sizing keeps (set when auto is turned on or a new type is picked) */
let ratioBase: Size | null = null;

export const useEditor = create<EditorState>((set, get) => {
  /** Change the design and record the old one for undo. */
  const commit = (design: Design, extra: Partial<EditorState> = {}) => {
    const s = get();
    const now = Date.now();
    const merge = now - lastCommit < MERGE_MS;
    lastCommit = now;
    set({ design, past: merge ? s.past : [...s.past.slice(-99), s.design], future: [], ...extra });
  };
  return {
  boxType: start.id,
  size: { ...start.defaults },
  lidOpen: 0,
  baseColor: "#ffffff",
  finish: "matte",
  board: "white",
  background: "#eceef2",
  autoRotate: false,
  light: 1,
  artwork: {},
  exporting: false,
  view: "3d",
  setView: (v) => set({ view: v }),
  unit: "mm",
  setUnit: (u) => set({ unit: u }),
  sizeMode: "inside",
  setSizeMode: (m) => set({ sizeMode: m }),
  thickness: 0.4,
  setThickness: (t) => set({ thickness: t }),

  design: { bg: null, layers: [] },
  selected: null,
  designArt: {},
  setDesignArt: (a) => {
    const old = get().designArt;
    set({ designArt: a });
    // free the previous face images
    Object.values(old).forEach((u) => u && !Object.values(a).includes(u) && URL.revokeObjectURL(u));
  },
  setDesignBg: (c) => commit({ ...get().design, bg: c }),
  addLayer: (l) => {
    lastCommit = 0; // adding is always its own step
    commit({ ...get().design, layers: [...get().design.layers, fitText(l)] }, { selected: l.id });
  },
  updateLayer: (id, patch) =>
    commit({
      ...get().design,
      layers: get().design.layers.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, ...patch };
        const retext = "text" in patch || "fontFamily" in patch || "fontSize" in patch || "bold" in patch || "italic" in patch;
        return retext ? fitText(next) : next;
      }),
    }),
  removeLayer: (id) => {
    lastCommit = 0;
    commit({ ...get().design, layers: get().design.layers.filter((l) => l.id !== id) }, { selected: get().selected === id ? null : get().selected });
  },
  moveLayer: (id, dir) => {
    const layers = [...get().design.layers];
    const i = layers.findIndex((l) => l.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= layers.length) return;
    [layers[i], layers[j]] = [layers[j], layers[i]];
    lastCommit = 0;
    commit({ ...get().design, layers });
  },
  select: (id) => set({ selected: id }),
  clearDesign: () => {
    lastCommit = 0;
    commit({ bg: null, layers: [] }, { selected: null });
  },
  past: [],
  future: [],
  undo: () => {
    const s = get();
    if (!s.past.length) return;
    lastCommit = 0;
    const design = s.past[s.past.length - 1];
    set({
      design,
      past: s.past.slice(0, -1),
      future: [s.design, ...s.future].slice(0, 100),
      selected: design.layers.some((l) => l.id === s.selected) ? s.selected : null,
    });
  },
  redo: () => {
    const s = get();
    if (!s.future.length) return;
    lastCommit = 0;
    const [design, ...rest] = s.future;
    set({
      design,
      past: [...s.past, s.design].slice(-100),
      future: rest,
      selected: design.layers.some((l) => l.id === s.selected) ? s.selected : null,
    });
  },
  savedAt: null,
  setSavedAt: (t) => set({ savedAt: t }),
  projectId: null,
  projectName: start.name,
  setProjectName: (n) => set({ projectName: n }),

  setBoxType: (id) => {
    const bt = getBoxType(id);
    // bottles, jugs and tubes start in their own colour
    const bottle = bt.model === "bottle" || !!bt.bodyColor;
    const { baseColor } = get();
    // Only swap the colour if the person hasn't picked their own
    const untouched = baseColor === "#ffffff" || STARTING_COLORS.has(baseColor);
    ratioBase = { ...bt.defaults };
    // a project still named after its product follows the new product's name
    const { projectName, boxType: was } = get();
    if (projectName === getBoxType(was).name) set({ projectName: bt.name });
    set({
      boxType: id,
      size: { ...bt.defaults },
      clarity: startsClear(id) ? "clear" : "solid",
      // a new type starts closed (some can't open at all)
      lidOpen: 0,
      // Mailers are usually corrugated (E-flute); carton boxes folding card
      thickness: bt.boardMm ?? 0.4,
      // Bottles start in their own colour (dark plastic, green wine glass…), glossy; boxes go back to white card
      ...(untouched
        ? bottle
          ? { baseColor: bt.bodyColor ?? "#1b1b1f", finish: (bt.model === "garment" ? "matte" : "gloss") as Finish }
          : { baseColor: "#ffffff", finish: "matte" as Finish }
        : {}),
    });
  },
  sizeLink: "custom",
  setSizeLink: (l) => {
    ratioBase = { ...get().size };
    set({ sizeLink: l });
  },
  clarity: startsClear(start.id) ? "clear" : "solid",
  setClarity: (c) => {
    const s = get();
    // a dark starting plastic would read as smoked glass: going see-through starts it clear white
    const tint = c !== "solid" && !startsClear(s.boxType) && STARTING_COLORS.has(s.baseColor) ? { baseColor: "#ffffff" } : {};
    set({ clarity: c, ...tint });
  },
  setSize: (key, value) => {
    const link = getBoxType(get().boxType).depthFromWidth;
    const old = get().size;
    let size = { ...old, [key]: value };
    if (get().sizeLink === "auto") {
      // keep the shape: every side follows by the same factor. The factor is taken
      // from a fixed shape (not the last size), so typing "1", "15", "150" can't wreck it.
      const base = (ratioBase ??= { ...old });
      if (base[key] > 0) {
        const k = value / base[key];
        const fit = (v: number) => Math.round(Math.min(SIZE_LIMITS.max, Math.max(SIZE_LIMITS.min, v * k)) * 10) / 10;
        // (the label's own size, if any, stays as typed)
        size = { ...old, width: fit(base.width), depth: fit(base.depth), height: fit(base.height), [key]: value };
      }
    } else ratioBase = null;
    if (link && key === "width") size.depth = Math.round(size.width * link * 10) / 10;
    set({ size });
  },
  setLabelSize: (l) => {
    const { labelW: _w, labelH: _h, ...rest } = get().size;
    void _w;
    void _h;
    set({ size: l ? { ...rest, labelW: l.w, labelH: l.h } : rest });
  },
  setCap: (c) => set({ size: { ...get().size, ...c } }),
  setLidOpen: (v) => set({ lidOpen: v }),
  setBaseColor: (c) => set({ baseColor: c }),
  setFinish: (f) => set({ finish: f }),
  setBoard: (b) => set({ board: b }),
  setBackground: (c) => set({ background: c }),
  setAutoRotate: (v) => set({ autoRotate: v }),
  setLight: (v) => set({ light: Math.min(1.4, Math.max(0.6, v)) }),
  setArtwork: (face, url) => set({ artwork: { ...get().artwork, [face]: url } }),
  setArtworkAll: (url) =>
    set({ artwork: { front: url, back: url, left: url, right: url, top: url, bottom: url } }),
  setExporting: (v) => set({ exporting: v }),
  };
});
