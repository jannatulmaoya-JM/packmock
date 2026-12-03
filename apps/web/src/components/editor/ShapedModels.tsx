"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import {
  DISPLAY_FRONT,
  LID_GAP,
  type BagStyle,
  bagHandleHole,
  bagParts,
  gableParts,
  hingedParts,
  shoulderParts,
  handleRect,
  lidHeight,
  pillowCurve,
  polygonDims,
  polygonOnEdge,
  polygonPanels,
  taperParts,
  tubeParts,
  windowRect,
} from "@/lib/dieline/boxes";
import { Dims, Mats, Panel, ShapePanel, half, holedRect, polyShape, useBandMaterials, useFilmMaterial, useSplitMaterials } from "./parts";

type Size = { width: number; depth: number; height: number };

/**
 * One side of a pillow box as a curved surface: a lens-shaped cross section
 * that pinches to nothing along the curved end folds. side = 1 front, −1 back.
 */
function pillowGeometry(W: number, D: number, H: number, e: number, side: 1 | -1) {
  const nx = 48, ny = 72;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, v = j / ny;
      const q = 2 * u - 1; // −1..1 across the panel
      const yEnd = H / 2 - e * (1 - q * q); // the curved fold
      const y = (2 * v - 1) * yEnd;
      const across = Math.sqrt(Math.max(0, 1 - q * q));
      const along = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(y) / yEnd, 6)));
      // the back is mirrored so its artwork reads the right way round from behind
      pos.push((side * q * W) / 2, y, side * (D / 2) * across * along);
      uv.push(u, (y + H / 2) / H);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
      idx.push(a, b, c, a, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Pillow box, standing up like its dieline so the artwork reads the same way. */
export function PillowModel({ m, d, mm }: { m: Mats; d: Dims; mm: Size }) {
  const { W, D, H, s } = d;
  const e = pillowCurve(mm) * s;
  const front = useMemo(() => pillowGeometry(W, D, H, e, 1), [W, D, H, e]);
  const back = useMemo(() => pillowGeometry(W, D, H, e, -1), [W, D, H, e]);
  useEffect(() => () => front.dispose(), [front]);
  useEffect(() => () => back.dispose(), [back]);
  return (
    <group position={[0, H / 2, 0]}>
      <mesh geometry={front} material={m.front} castShadow receiveShadow />
      <mesh geometry={back} material={m.back} castShadow receiveShadow />
    </group>
  );
}

/** Gable box: four walls, 45° roof, two handle panels glued back to back, gable triangles on the sides. */
export function GableModel({ m, d, mm, withWindow = false }: { m: Mats; d: Dims; mm: Size; withWindow?: boolean }) {
  const { W, D, H, t, s } = d;
  const g = gableParts(mm);
  const r = g.r * s, R = g.R * s, Hh = g.Hh * s;
  const hr = handleRect(mm.width, g.Hh);
  const handle = useMemo(
    () => holedRect(W, Hh, { x: hr.x * s, y: hr.y * s, w: hr.w * s, h: hr.h * s, r: hr.r * s }),
    [W, Hh, hr.x, hr.y, hr.w, hr.h, hr.r, s]
  );
  // front window: same rectangle as the dieline cut
  const wr = windowRect(mm.width, mm.height);
  const windowed = useMemo(
    () => (withWindow ? holedRect(W, H, { x: wr.x * s, y: wr.y * s, w: wr.w * s, h: wr.h * s, r: wr.r * s }) : null),
    [withWindow, W, H, wr.x, wr.y, wr.w, wr.h, wr.r, s]
  );
  const film = useFilmMaterial();
  const tri = useMemo(() => polyShape([[-D / 2, 0], [D / 2, 0], [0, r]]), [D, r]);
  const tilt = -Math.atan2(D / 2, r);
  const halfBox = (front: boolean) => (
    <group rotation={[0, front ? 0 : Math.PI, 0]}>
      {front && windowed ? (
        <>
          <ShapePanel shape={windowed} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
          <mesh material={film} position={[(wr.x + wr.w / 2) * s - W / 2, H - (wr.y + wr.h / 2) * s, D / 2 - t * 1.2]}>
            <planeGeometry args={[wr.w * s + 4 * s, wr.h * s + 4 * s]} />
          </mesh>
        </>
      ) : (
        <Panel w={W} h={H} t={t} outer={front ? m.front : m.back} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
      )}
      <Panel w={W} h={R} t={t} outer={m.top} inner={m.inner} position={[0, H + r / 2, D / 4]} rotation={[tilt, 0, 0]} />
      <ShapePanel shape={handle} t={t} outer={m.top} inner={m.inner} position={[0, H + r + Hh / 2, t / 2]} />
    </group>
  );
  return (
    <>
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      {halfBox(true)}
      {halfBox(false)}
      <Panel w={D - 2 * t} h={H} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H / 2, 0]} rotation={[0, -half, 0]} />
      <ShapePanel shape={tri} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H, 0]} rotation={[0, half, 0]} />
      <ShapePanel shape={tri} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H, 0]} rotation={[0, -half, 0]} />
    </>
  );
}

/**
 * n-sided tuck box (triangle … octagon): n walls, a base under the front wall
 * and a lid hinged on the back-most wall. The lid and base outlines come from
 * the dieline itself, placed exactly as they fold, so artwork lines up.
 */
export function PolygonModel({ m, d, n, hingeRef }: { m: Mats; d: Dims; n: number; hingeRef: React.RefObject<THREE.Group | null> }) {
  const { W, H, t } = d;
  const { a, ap } = polygonDims(W, n);
  const info = useMemo(() => polygonPanels(n), [n]);
  // a face that spans several walls shows its share of the artwork on each
  const mats = useSplitMaterials(info.map((p) => ({ mat: m[p.face], part: p.part, parts: p.parts })));
  const b = Math.floor(n / 2);
  const phiB = (b * 2 * Math.PI) / n;
  // flat lid → hinge frame: x mirrored around the hinge's middle, y kept (see dieline faces)
  const lid = useMemo(() => polyShape(polygonOnEdge(0, 0, a, n, -1).map(([x, y]) => [-(x - a / 2), y])), [a, n]);
  // flat base → world: x from the front wall's middle, z inwards from the front edge
  const base = useMemo(() => polyShape(polygonOnEdge(0, 0, a, n, 1).map(([x, y]) => [x - a / 2, ap - y])), [a, n, ap]);
  return (
    <>
      {mats.map((mat, i) => {
        const phi = (i * 2 * Math.PI) / n;
        const k = ap - t / 2;
        return (
          <Panel key={i} w={a} h={H} t={t} outer={mat} inner={m.inner} position={[k * Math.sin(phi), H / 2, k * Math.cos(phi)]} rotation={[0, phi, 0]} />
        );
      })}
      <ShapePanel shape={base} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <group position={[ap * Math.sin(phiB), H, ap * Math.cos(phiB)]} rotation={[0, phiB + Math.PI, 0]}>
        <group ref={hingeRef}>
          <ShapePanel shape={lid} t={t} outer={m.top} inner={m.inner} position={[0, t / 2, 0]} rotation={[-half, 0, 0]} />
        </group>
      </group>
    </>
  );
}

/** Open box: base + four walls (food tray, open-top carton). */
export function OpenBoxModel({ m, d }: { m: Mats; d: Dims }) {
  const { W, D, H, t } = d;
  return (
    <>
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <Panel w={W} h={H} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
      <Panel w={W} h={H} t={t} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H / 2, 0]} rotation={[0, -half, 0]} />
    </>
  );
}

/** Paper tube: body with a bottom disc, and a slightly wider lid that lifts off. */
export function TubeModel({ m, d, mm, lidRef }: { m: Mats; d: Dims; mm: Size; lidRef: React.RefObject<THREE.Group | null> }) {
  const { W, H, s } = d;
  const { lidH, play } = tubeParts(mm);
  const r = W / 2, rl = r + play * s, lh = lidH * s;
  const insideMat = useMemo(() => {
    const c = m.inner.clone();
    c.side = THREE.BackSide;
    return c;
  }, [m.inner]);
  useEffect(() => () => insideMat.dispose(), [insideMat]);
  return (
    <>
      {/* turned half a turn so the middle of the wrap faces front and the seam is at the back */}
      <group rotation={[0, Math.PI, 0]}>
        <mesh material={m.front} position={[0, H / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, H, 96, 1, true]} />
        </mesh>
        <mesh material={insideMat} position={[0, H / 2, 0]}>
          <cylinderGeometry args={[r * 0.995, r * 0.995, H, 96, 1, true]} />
        </mesh>
      </group>
      <mesh material={m.bottom} position={[0, 0.001, 0]} rotation={[half, 0, 0]} receiveShadow>
        <circleGeometry args={[r, 96]} />
      </mesh>
      <group ref={lidRef}>
        <group rotation={[0, Math.PI, 0]}>
          <mesh material={m.back} position={[0, H - lh / 2 + 0.002, 0]} castShadow>
            <cylinderGeometry args={[rl, rl, lh, 96, 1, true]} />
          </mesh>
          <mesh material={insideMat} position={[0, H - lh / 2 + 0.002, 0]}>
            <cylinderGeometry args={[rl * 0.995, rl * 0.995, lh, 96, 1, true]} />
          </mesh>
        </group>
        <mesh material={m.top} position={[0, H + 0.002, 0]} rotation={[-half, 0, 0]} castShadow>
          <circleGeometry args={[rl, 96]} />
        </mesh>
      </group>
    </>
  );
}


/** Two-piece box: open base, and a slightly bigger lid that sits over the top of it. */
export function TwoPieceModel({ m, d, mm, lidRef }: { m: Mats; d: Dims; mm: Size; lidRef: React.RefObject<THREE.Group | null> }) {
  const { W, D, H, t, s } = d;
  const g = LID_GAP * s + t; // the lid's walls sit outside the base walls
  const Lw = W + 2 * g, Ld = D + 2 * g, Lh = lidHeight(mm) * s;
  return (
    <>
      {/* Base */}
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <Panel w={W} h={H} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
      <Panel w={W} h={H} t={t} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H / 2, 0]} rotation={[0, -half, 0]} />
      {/* Lid (upside-down tray) */}
      <group ref={lidRef}>
        <group position={[0, H + t - Lh, 0]}>
          <Panel w={Lw} h={Ld} t={t} outer={m.top} inner={m.inner} position={[0, Lh - t / 2, 0]} rotation={[-half, 0, 0]} />
          <Panel w={Lw} h={Lh} t={t} outer={m.front} inner={m.inner} position={[0, Lh / 2, Ld / 2 - t / 2]} />
          <Panel w={Lw} h={Lh} t={t} outer={m.back} inner={m.inner} position={[0, Lh / 2, -Ld / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
          <Panel w={Ld - 2 * t} h={Lh} t={t} outer={m.right} inner={m.inner} position={[Lw / 2 - t / 2, Lh / 2, 0]} rotation={[0, half, 0]} />
          <Panel w={Ld - 2 * t} h={Lh} t={t} outer={m.left} inner={m.inner} position={[-Lw / 2 + t / 2, Lh / 2, 0]} rotation={[0, -half, 0]} />
        </group>
      </group>
    </>
  );
}

/** Counter display: low front lip, sloping sides, tall back with the header facing the shopper. */
export function DisplayModel({ m, d }: { m: Mats; d: Dims }) {
  const { W, D, H, t } = d;
  const Hf = H * DISPLAY_FRONT;
  const right = useMemo(() => polyShape([[-D / 2, 0], [D / 2, 0], [D / 2, H], [-D / 2, Hf]]), [D, H, Hf]);
  const left = useMemo(() => polyShape([[-D / 2, 0], [D / 2, 0], [D / 2, Hf], [-D / 2, H]]), [D, H, Hf]);
  return (
    <>
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      {/* header: printed side faces forward */}
      <Panel w={W} h={H} t={t * 2} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t]} />
      <Panel w={W} h={Hf} t={t * 2} outer={m.front} inner={m.inner} position={[0, Hf / 2, D / 2 - t]} />
      <ShapePanel shape={right} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, 0, 0]} rotation={[0, half, 0]} />
      <ShapePanel shape={left} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, 0, 0]} rotation={[0, -half, 0]} />
    </>
  );
}


/**
 * Paper bag, open top. rope = rope handles knotted through holes; flat = flat
 * paper handles glued inside; diecut = a handle slot cut through front and
 * back; none = grocery bag.
 */
export function BagModel({ m, d, mm, style = "rope" }: { m: Mats; d: Dims; mm: Size; style?: BagStyle }) {
  const { W, D, H, t, s } = d;
  const p = bagParts(mm, style);
  const rope = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1f1f22", roughness: 0.85 }), []);
  useEffect(() => () => rope.dispose(), [rope]);
  const handle = useMemo(() => {
    if (!p.handleH) return null;
    const dx = p.holeDx * s, hh = p.handleH * s;
    // flat handles start inside the top band, rope handles at the holes
    const y0 = H - (style === "flat" ? p.band * 0.6 : p.holeY) * s;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-dx, y0, 0),
      new THREE.Vector3(-dx * 0.95, H + hh * 0.55, 0),
      new THREE.Vector3(0, H + hh, 0),
      new THREE.Vector3(dx * 0.95, H + hh * 0.55, 0),
      new THREE.Vector3(dx, y0, 0),
    ]);
    return style === "flat" ? new THREE.TubeGeometry(curve, 64, (p.strap / 2) * s, 12, false) : new THREE.TubeGeometry(curve, 64, 2.5 * s, 10, false);
  }, [p.holeDx, p.holeY, p.handleH, p.band, p.strap, s, H, style]);
  useEffect(() => () => handle?.dispose(), [handle]);
  const slot = useMemo(() => {
    if (style !== "diecut") return null;
    const h = bagHandleHole(mm);
    return holedRect(W, H, { x: h.x * s, y: h.y * s, w: h.w * s, h: h.h * s, r: h.r * s });
  }, [style, mm, W, H, s]);
  const flat = style === "flat";
  return (
    <>
      {slot ? (
        <>
          <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
          <ShapePanel shape={slot} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
          <ShapePanel shape={slot} t={t} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
          <Panel w={D - 2 * t} h={H} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H / 2, 0]} rotation={[0, half, 0]} />
          <Panel w={D - 2 * t} h={H} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H / 2, 0]} rotation={[0, -half, 0]} />
        </>
      ) : (
        <OpenBoxModel m={m} d={d} />
      )}
      {handle && (
        <>
          {/* flat paper straps are glued inside the band; rope goes through the holes */}
          <mesh geometry={handle} material={flat ? m.inner : rope} position={[0, 0, flat ? D / 2 - t * 3 : D / 2 + t * 1.5]} scale={flat ? [1, 1, 0.15] : 1} castShadow />
          <mesh geometry={handle} material={flat ? m.inner : rope} position={[0, 0, flat ? -D / 2 + t * 3 : -D / 2 - t * 1.5]} scale={flat ? [1, 1, 0.15] : 1} castShadow />
        </>
      )}
    </>
  );
}

/** Shoulder box: base, a neck glued inside it, and a lid that sits on the shoulder. */
export function ShoulderModel({ m, d, mm, lidRef }: { m: Mats; d: Dims; mm: Size; lidRef: React.RefObject<THREE.Group | null> }) {
  const { W, D, H, t, s } = d;
  const p = shoulderParts(mm);
  const hb = p.base * s, hl = p.lid * s, hn = p.neck * s, i = p.inset * s;
  const nw = W - 2 * i, nd = D - 2 * i;
  return (
    <>
      {/* base */}
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <Panel w={W} h={hb} t={t} outer={m.front} inner={m.inner} position={[0, hb / 2, D / 2 - t / 2]} />
      <Panel w={W} h={hb} t={t} outer={m.back} inner={m.inner} position={[0, hb / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={D - 2 * t} h={hb} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, hb / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={hb} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, hb / 2, 0]} rotation={[0, -half, 0]} />
      {/* neck — plain board, shows between base and lid */}
      <Panel w={nw} h={hn} t={t} outer={m.inner} inner={m.inner} position={[0, hn / 2, nd / 2 - t / 2]} />
      <Panel w={nw} h={hn} t={t} outer={m.inner} inner={m.inner} position={[0, hn / 2, -nd / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={nd - 2 * t} h={hn} t={t} outer={m.inner} inner={m.inner} position={[nw / 2 - t / 2, hn / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={nd - 2 * t} h={hn} t={t} outer={m.inner} inner={m.inner} position={[-nw / 2 + t / 2, hn / 2, 0]} rotation={[0, -half, 0]} />
      {/* lid, upside down on top */}
      <group ref={lidRef}>
        <group position={[0, H - hl, 0]}>
          <Panel w={W} h={D} t={t} outer={m.top} inner={m.inner} position={[0, hl - t / 2, 0]} rotation={[-half, 0, 0]} />
          <Panel w={W} h={hl} t={t} outer={m.front} inner={m.inner} position={[0, hl / 2, D / 2 - t / 2]} />
          <Panel w={W} h={hl} t={t} outer={m.back} inner={m.inner} position={[0, hl / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
          <Panel w={D - 2 * t} h={hl} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, hl / 2, 0]} rotation={[0, half, 0]} />
          <Panel w={D - 2 * t} h={hl} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, hl / 2, 0]} rotation={[0, -half, 0]} />
        </group>
      </group>
    </>
  );
}

/**
 * Hinged-lid box (burger clamshell, flip top): open base, and a lid tray
 * hinged on the top of the back wall. Each side's artwork stacks the lid's
 * wall above the base's wall, so both walls take their own band of it.
 */
export function HingedModel({ m, d, mm, lidShare, lidRef }: { m: Mats; d: Dims; mm: Size; lidShare: number; lidRef: React.RefObject<THREE.Group | null> }) {
  const { W, D, t, s } = d;
  const p = hingedParts(mm, lidShare);
  const hb = p.base * s, hl = p.lid * s;
  const f = p.lid / (p.lid + p.base); // where the lid's band ends in each side's image
  const [fB, bB, rB, lB, fL, bL, rL, lL] = useBandMaterials([
    { mat: m.front, top: f, bottom: 1 },
    { mat: m.back, top: f, bottom: 1 },
    { mat: m.right, top: f, bottom: 1 },
    { mat: m.left, top: f, bottom: 1 },
    { mat: m.front, top: 0, bottom: f },
    { mat: m.back, top: 0, bottom: f },
    { mat: m.right, top: 0, bottom: f },
    { mat: m.left, top: 0, bottom: f },
  ]);
  return (
    <>
      {/* base */}
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <Panel w={W} h={hb} t={t} outer={fB} inner={m.inner} position={[0, hb / 2, D / 2 - t / 2]} />
      <Panel w={W} h={hb} t={t} outer={bB} inner={m.inner} position={[0, hb / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={D - 2 * t} h={hb} t={t} outer={rB} inner={m.inner} position={[W / 2 - t / 2, hb / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={hb} t={t} outer={lB} inner={m.inner} position={[-W / 2 + t / 2, hb / 2, 0]} rotation={[0, -half, 0]} />
      {/* lid, hinged on the back wall's top edge */}
      <group position={[0, hb, -D / 2]} ref={lidRef}>
        <Panel w={W} h={hl} t={t} outer={bL} inner={m.inner} position={[0, hl / 2, t / 2]} rotation={[0, Math.PI, 0]} />
        <Panel w={W} h={D} t={t} outer={m.top} inner={m.inner} position={[0, hl - t / 2, D / 2]} rotation={[-half, 0, 0]} />
        <Panel w={W} h={hl} t={t} outer={fL} inner={m.inner} position={[0, hl / 2, D - t / 2]} />
        <Panel w={D - 2 * t} h={hl} t={t} outer={rL} inner={m.inner} position={[W / 2 - t / 2, hl / 2, D / 2]} rotation={[0, half, 0]} />
        <Panel w={D - 2 * t} h={hl} t={t} outer={lL} inner={m.inner} position={[-W / 2 + t / 2, hl / 2, D / 2]} rotation={[0, -half, 0]} />
      </group>
    </>
  );
}

/**
 * Tapered box (popcorn, pyramid): base with four sloping walls. Each wall is
 * drawn from the same outline as the flat dieline, so its artwork matches.
 */
export function TaperModel({ m, d, mm, kind }: { m: Mats; d: Dims; mm: Size; kind: "popcorn" | "pyramid" }) {
  const { t, s } = d;
  const p = taperParts(mm, kind);
  const Wb = p.Wb * s, Db = p.Db * s, Wt = p.Wt * s, Dt = p.Dt * s, hF = p.hF * s, hS = p.hS * s;
  const aF = Math.atan2(p.oy, p.H), aS = Math.atan2(p.ox, p.H); // how far the walls lean out
  const shapes = useMemo(() => {
    // wall outlines in their own plane: bottom edge on y = 0, centred
    const wall = (b: number, top: number, h: number) =>
      polyShape(top > 1e-6 ? [[-b / 2, 0], [b / 2, 0], [top / 2, h], [-top / 2, h]] : [[-b / 2, 0], [b / 2, 0], [0, h]]);
    return { fb: wall(Wb, Wt, hF), side: wall(Db, Dt, hS) };
  }, [Wb, Wt, hF, Db, Dt, hS]);
  return (
    <>
      <Panel w={Wb} h={Db} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <group position={[0, 0, Db / 2]} rotation={[aF, 0, 0]}>
        <ShapePanel shape={shapes.fb} t={t} outer={m.front} inner={m.inner} position={[0, 0, -t / 2]} />
      </group>
      <group position={[0, 0, -Db / 2]} rotation={[-aF, Math.PI, 0]}>
        <ShapePanel shape={shapes.fb} t={t} outer={m.back} inner={m.inner} position={[0, 0, -t / 2]} />
      </group>
      <group position={[Wb / 2, 0, 0]} rotation={[0, 0, -aS]}>
        <ShapePanel shape={shapes.side} t={t} outer={m.right} inner={m.inner} position={[-t / 2, 0, 0]} rotation={[0, half, 0]} />
      </group>
      <group position={[-Wb / 2, 0, 0]} rotation={[0, 0, aS]}>
        <ShapePanel shape={shapes.side} t={t} outer={m.left} inner={m.inner} position={[t / 2, 0, 0]} rotation={[0, -half, 0]} />
      </group>
    </>
  );
}
