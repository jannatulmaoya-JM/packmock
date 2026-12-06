"use client";

// State of the Mockup Studio: the scene being edited (a private copy), the person's
// designs per slot, the selected layer, and undo/redo of the layer stack.
import { create } from "zustand";
import type { DesignLayer, MockupLayer, Paint, Scene } from "@/lib/mockup/types";
import { sceneById } from "@/lib/mockup/scenes";

type Designs = Partial<Record<DesignLayer["slot"], string>>;
type Snapshot = { layers: MockupLayer[]; background: Paint };

type S = {
  scene: Scene | null;
  designs: Designs;
  selected: string | null;
  past: Snapshot[];
  future: Snapshot[];
  init: (id: string) => boolean;
  select: (id: string | null) => void;
  /** Change a layer. history: false = part of a drag already recorded by `checkpoint`. */
  update: (id: string, patch: Partial<MockupLayer>, history?: boolean) => void;
  /** Record the current state once, before a drag. */
  checkpoint: () => void;
  add: (l: MockupLayer) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => void;
  /** 1 = towards the front */
  move: (id: string, dir: 1 | -1) => void;
  setBackground: (p: Paint) => void;
  reset: () => void;
  undo: () => void;
  redo: () => void;
  setDesign: (slot: DesignLayer["slot"], src: string | undefined) => void;
};

const MERGE_MS = 450;
let last = 0;
let seq = 0;
export const newLayerId = () => `u${Date.now().toString(36)}${(seq++).toString(36)}`;

const snap = (s: Scene): Snapshot => ({ layers: s.layers, background: s.background });

export const useStudio = create<S>((set, get) => {
  /** Keep the state before a change for undo; quick runs of changes count as one step. */
  const record = (merge: boolean) => {
    const { scene, past } = get();
    if (!scene) return;
    const now = Date.now();
    const join = merge && now - last < MERGE_MS;
    last = now;
    if (!join) set({ past: [...past.slice(-99), snap(scene)], future: [] });
  };
  const setLayers = (layers: MockupLayer[], extra: Partial<S> = {}) => {
    const { scene } = get();
    if (scene) set({ scene: { ...scene, layers }, ...extra });
  };
  return {
    scene: null,
    designs: {},
    selected: null,
    past: [],
    future: [],
    init: (id) => {
      const scene = sceneById(id);
      if (!scene) return false;
      set({ scene, selected: null, past: [], future: [] });
      return true;
    },
    select: (id) => set({ selected: id }),
    update: (id, patch, history = true) => {
      const { scene } = get();
      if (!scene) return;
      if (history) record(true);
      setLayers(scene.layers.map((l) => (l.id === id ? ({ ...l, ...patch } as MockupLayer) : l)));
    },
    checkpoint: () => {
      last = 0;
      record(false);
    },
    add: (l) => {
      const { scene } = get();
      if (!scene) return;
      last = 0;
      record(false);
      setLayers([...scene.layers, l], { selected: l.id });
    },
    remove: (id) => {
      const { scene, selected } = get();
      if (!scene) return;
      last = 0;
      record(false);
      setLayers(scene.layers.filter((l) => l.id !== id), { selected: selected === id ? null : selected });
    },
    duplicate: (id) => {
      const { scene } = get();
      const l = scene?.layers.find((x) => x.id === id);
      if (!scene || !l) return;
      last = 0;
      record(false);
      const d = 24;
      const copy = { ...structuredClone(l), id: newLayerId(), name: `${l.name} copy`, locked: false } as MockupLayer;
      if (copy.kind === "poly") copy.points = copy.points.map(([x, y]) => [x + d, y + d]);
      else if (copy.kind === "design") copy.quad = copy.quad.map(([x, y]) => [x + d, y + d]) as DesignLayer["quad"];
      else {
        copy.x += d;
        copy.y += d;
      }
      const i = scene.layers.findIndex((x) => x.id === id);
      const layers = [...scene.layers];
      layers.splice(i + 1, 0, copy);
      setLayers(layers, { selected: copy.id });
    },
    move: (id, dir) => {
      const { scene } = get();
      if (!scene) return;
      const layers = [...scene.layers];
      const i = layers.findIndex((l) => l.id === id), j = i + dir;
      if (i < 0 || j < 0 || j >= layers.length) return;
      last = 0;
      record(false);
      [layers[i], layers[j]] = [layers[j], layers[i]];
      setLayers(layers);
    },
    setBackground: (p) => {
      const { scene } = get();
      if (!scene) return;
      record(true);
      set({ scene: { ...scene, background: p } });
    },
    reset: () => {
      const { scene } = get();
      const fresh = scene && sceneById(scene.id);
      if (!scene || !fresh) return;
      last = 0;
      record(false);
      set({ scene: { ...scene, layers: fresh.layers, background: fresh.background }, selected: null });
    },
    undo: () => {
      const { scene, past, future } = get();
      if (!scene || !past.length) return;
      last = 0;
      const prev = past[past.length - 1];
      set({ scene: { ...scene, ...prev }, past: past.slice(0, -1), future: [snap(scene), ...future].slice(0, 100) });
    },
    redo: () => {
      const { scene, past, future } = get();
      if (!scene || !future.length) return;
      last = 0;
      const [next, ...rest] = future;
      set({ scene: { ...scene, ...next }, past: [...past, snap(scene)].slice(-100), future: rest });
    },
    setDesign: (slot, src) => set({ designs: { ...get().designs, [slot]: src } }),
  };
});
