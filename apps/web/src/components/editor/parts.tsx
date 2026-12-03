"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { FaceId } from "@/lib/boxTypes";

export type Mats = Record<FaceId, THREE.Material> & { inner: THREE.Material };
export type Dims = { W: number; D: number; H: number; t: number; s: number };
export const half = Math.PI / 2;

type Placement = { position?: [number, number, number]; rotation?: [number, number, number] };

type PanelProps = Placement & {
  w: number;
  h: number;
  t: number;
  outer: THREE.Material;
  inner: THREE.Material;
};

/**
 * A box geometry whose four thin edges take the colour of the printed side's own border:
 * on a real carton the edges are folds, so the print runs round them — a white strip there
 * makes the box read as foam board or PVC.
 */
function cardGeometry(w: number, h: number, t: number) {
  const g = new THREE.BoxGeometry(w, h, t);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const e = 0.002;
  for (let i = 0; i < pos.count; i++) {
    const nx = nor.getX(i), ny = nor.getY(i);
    const u = THREE.MathUtils.clamp(pos.getX(i) / w + 0.5, e, 1 - e);
    const v = THREE.MathUtils.clamp(pos.getY(i) / h + 0.5, e, 1 - e);
    if (Math.abs(nx) > 0.5) uv.setXY(i, nx > 0 ? 1 - e : e, v);
    else if (Math.abs(ny) > 0.5) uv.setXY(i, u, ny > 0 ? 1 - e : e);
  }
  uv.needsUpdate = true;
  return g;
}

/** A thin card panel. Its +Z side is the printed outside; the edges carry the print round. */
export function Panel({ w, h, t, outer, inner, position, rotation }: PanelProps) {
  const materials = useMemo(() => [outer, outer, outer, outer, outer, inner], [inner, outer]);
  const geometry = useMemo(() => cardGeometry(w, h, t), [w, h, t]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh position={position} rotation={rotation} material={materials} geometry={geometry} castShadow receiveShadow />;
}

/** Rounded rectangle path, centred at (cx, cy) in shape coordinates (y up). */
export function roundedRectPath(cx: number, cy: number, w: number, h: number, r: number) {
  const x = cx - w / 2, y = cy - h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  const p = new THREE.Path();
  p.moveTo(x + rr, y);
  p.lineTo(x + w - rr, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rr);
  p.lineTo(x + w, y + h - rr);
  p.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  p.lineTo(x + rr, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rr);
  p.lineTo(x, y + rr);
  p.quadraticCurveTo(x, y, x + rr, y);
  return p;
}

/** w × h rectangle (centred) with a rounded hole given in top-left, y-down panel coordinates. */
export function holedRect(w: number, h: number, hole: { x: number; y: number; w: number; h: number; r: number }) {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, -h / 2);
  sh.lineTo(w / 2, -h / 2);
  sh.lineTo(w / 2, h / 2);
  sh.lineTo(-w / 2, h / 2);
  sh.closePath();
  sh.holes.push(roundedRectPath(hole.x + hole.w / 2 - w / 2, h / 2 - (hole.y + hole.h / 2), hole.w, hole.h, hole.r));
  return sh;
}

/** Closed polygon shape from points (y up). */
export function polyShape(pts: [number, number][]) {
  const sh = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  return sh;
}

/**
 * Flat card of any outline (holes allowed). The printed outside faces +Z and the
 * artwork is stretched over the outline's bounding box; the inside shows the board.
 */
export function ShapePanel({ shape, t, outer, inner, position, rotation }: Placement & { shape: THREE.Shape; t: number; outer: THREE.Material; inner: THREE.Material }) {
  const geo = useMemo(() => {
    const g = new THREE.ShapeGeometry(shape, 12);
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    const sx = bb.max.x - bb.min.x || 1, sy = bb.max.y - bb.min.y || 1;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - bb.min.x) / sx, (pos.getY(i) - bb.min.y) / sy);
    uv.needsUpdate = true;
    return g;
  }, [shape]);
  const back = useMemo(() => {
    const m = inner.clone();
    m.side = THREE.BackSide;
    return m;
  }, [inner]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => back.dispose(), [back]);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geo} material={outer} position={[0, 0, t / 2]} castShadow receiveShadow />
      <mesh geometry={geo} material={back} position={[0, 0, -t / 2]} receiveShadow />
    </group>
  );
}

/** Clear PET film for windows. */
export function useFilmMaterial() {
  const m = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    []
  );
  useEffect(() => () => m.dispose(), [m]);
  return m;
}


/**
 * Show only part i of n (left to right) of a material's image — for a face
 * whose artwork spans several panels, like a hexagon's sides.
 */
export function useSplitMaterial(mat: THREE.Material, i: number, n: number) {
  const out = useMemo(() => {
    const src = mat as THREE.MeshPhysicalMaterial;
    if (!src.map) return null;
    const m = src.clone();
    const t = src.map.clone();
    t.repeat.set(1 / n, 1);
    t.offset.set(i / n, 0);
    t.needsUpdate = true;
    m.map = t;
    return m;
  }, [mat, i, n]);
  useEffect(
    () => () => {
      out?.map?.dispose();
      out?.dispose();
    },
    [out]
  );
  return out ?? mat;
}


function splitMaterial(mat: THREE.Material, i: number, n: number) {
  const src = mat as THREE.MeshPhysicalMaterial;
  if (!src.map || n < 2) return null;
  const m = src.clone();
  const t = src.map.clone();
  t.repeat.set(1 / n, 1);
  t.offset.set(i / n, 0);
  t.needsUpdate = true;
  m.map = t;
  return m;
}

/** Many split materials at once (one per panel of a polygon box). */
export function useSplitMaterials(specs: { mat: THREE.Material; part: number; parts: number }[]) {
  const key = specs.map((s) => `${s.mat.uuid}:${s.part}/${s.parts}`).join("|");
  // `key` captures everything in `specs` that matters
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const made = useMemo(() => specs.map((s) => splitMaterial(s.mat, s.part, s.parts)), [key]);
  useEffect(
    () => () =>
      made.forEach((m) => {
        m?.map?.dispose();
        m?.dispose();
      }),
    [made]
  );
  return made.map((m, i) => m ?? specs[i].mat);
}

/**
 * Show only a horizontal band of a material's image, from `top` to `bottom`
 * (0 = top edge, 1 = bottom edge) — for a face whose image stacks two walls,
 * like a hinged lid's wall above the base's wall.
 */
function bandMaterial(mat: THREE.Material, top: number, bottom: number) {
  const src = mat as THREE.MeshPhysicalMaterial;
  if (!src.map || (top <= 0 && bottom >= 1)) return null;
  const m = src.clone();
  const t = src.map.clone();
  t.repeat.set(1, bottom - top);
  t.offset.set(0, 1 - bottom);
  t.needsUpdate = true;
  m.map = t;
  return m;
}

/** Many band materials at once. */
export function useBandMaterials(specs: { mat: THREE.Material; top: number; bottom: number }[]) {
  const key = specs.map((s) => `${s.mat.uuid}:${s.top.toFixed(4)}-${s.bottom.toFixed(4)}`).join("|");
  // `key` captures everything in `specs` that matters
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const made = useMemo(() => specs.map((s) => bandMaterial(s.mat, s.top, s.bottom)), [key]);
  useEffect(
    () => () =>
      made.forEach((m) => {
        m?.map?.dispose();
        m?.dispose();
      }),
    [made]
  );
  return made.map((m, i) => m ?? specs[i].mat);
}

/** w × h rectangle (centred) with any polygon hole given in top-left, y-down panel coordinates. */
export function rectWithHole(w: number, h: number, hole: [number, number][]) {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, -h / 2);
  sh.lineTo(w / 2, -h / 2);
  sh.lineTo(w / 2, h / 2);
  sh.lineTo(-w / 2, h / 2);
  sh.closePath();
  const p = new THREE.Path();
  hole.forEach(([x, y], i) => (i ? p.lineTo(x - w / 2, h / 2 - y) : p.moveTo(x - w / 2, h / 2 - y)));
  p.closePath();
  sh.holes.push(p);
  return sh;
}
