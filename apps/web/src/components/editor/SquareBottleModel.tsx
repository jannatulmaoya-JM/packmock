"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useEditor } from "@/store/editor";
import { SquareBottle, SquareBottleId, squareBottle } from "@/lib/bottle";
import { useArtworkTexture } from "./useArtworkTexture";
import { bodyMaterial } from "./BottleModel";

const N = 128; // points round each cross-section
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Cross-section at height y (mm): half sizes, squareness (superellipse power) and centre. */
function section(b: SquareBottle, y: number, power: number) {
  if (y <= b.wallTop) return { a: b.a, b: b.b, n: power, cz: 0 };
  if (y <= b.neckY) {
    const e = smooth((y - b.wallTop) / (b.neckY - b.wallTop));
    return { a: b.a + (b.neckR - b.a) * e, b: b.b + (b.neckR - b.b) * e, n: power + (2 - power) * e, cz: b.neckZ * e };
  }
  return { a: b.neckR, b: b.neckR, n: 2, cz: b.neckZ };
}

/** Point on a superellipse; theta runs clockwise seen from above so the faces point outwards. */
function onSection(sec: { a: number; b: number; n: number; cz: number }, i: number, k: number): [number, number] {
  const th = (-2 * Math.PI * i) / N;
  const c = Math.cos(th), s = Math.sin(th);
  const e = 2 / sec.n;
  return [k * sec.a * Math.sign(c) * Math.pow(Math.abs(c), e), sec.cz + k * sec.b * Math.sign(s) * Math.pow(Math.abs(s), e)];
}

/** Surface through a list of (height, scale) rows; scale 0 closes the end. */
function loft(b: SquareBottle, rows: [number, number][], power: number, s: number) {
  const pos: number[] = [], idx: number[] = [];
  rows.forEach(([y, k]) => {
    const sec = section(b, y, power);
    for (let i = 0; i <= N; i++) {
      const [x, z] = onSection(sec, i, k);
      pos.push(x * s, y * s, z * s);
    }
  });
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, c = a + N + 2;
      idx.push(a, a + 1, c, a, c, a + N + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A label that hugs the front (side 1) or back (−1) face, artwork upright from outside. */
function labelPatch(b: SquareBottle, power: number, side: 1 | -1, s: number) {
  const nx = 40, ny = 4;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const { w, bottom, top } = b.label;
  for (let j = 0; j <= ny; j++) {
    const y = bottom + ((top - bottom) * j) / ny;
    for (let i = 0; i <= nx; i++) {
      const x = -w / 2 + (w * i) / nx;
      const u = Math.min(1, Math.abs(x) / b.a);
      const z = b.b * Math.pow(1 - Math.pow(u, power), 1 / power) + 0.35;
      pos.push(side * x * s, y * s, side * z * s);
      uv.push(i / nx, j / ny);
    }
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, c = a + nx + 2;
      idx.push(a, a + 1, c, a, c, a + nx + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Square glass whiskey bottle with a cork, or a plastic milk jug with a handle. */
export default function SquareBottleModel({ s, capRef, kind }: { s: number; capRef: React.RefObject<THREE.Group | null>; kind: SquareBottleId }) {
  const size = useEditor((st) => st.size);
  const baseColor = useEditor((st) => st.baseColor);
  const finish = useEditor((st) => st.finish);
  const clarity = useEditor((st) => st.clarity);
  const frontTex = useArtworkTexture(useEditor((st) => st.designArt.front ?? st.artwork.front));
  const backTex = useArtworkTexture(useEditor((st) => st.designArt.back ?? st.artwork.back));
  const b = useMemo(() => squareBottle(kind, size), [kind, size]);
  const power = kind === "jug" ? 3.2 : 6;

  const geos = useMemo(() => {
    const rows: [number, number][] = [[0, 0], [0, 0.94], [2.5, 1]];
    for (let i = 1; i <= 6; i++) rows.push([2.5 + ((b.wallTop - 2.5) * i) / 6, 1]);
    for (let i = 1; i <= 24; i++) rows.push([b.wallTop + ((b.neckY - b.wallTop) * i) / 24, 1]);
    rows.push([b.neckTop, 1], [b.neckTop, 0.8], [b.neckTop, 0]);
    let liquid: THREE.BufferGeometry | null = null;
    if (b.liquid) {
      const lr: [number, number][] = [[1, 0], [1, 0.93], [b.liquid.level, 0.93], [b.liquid.level, 0]];
      liquid = loft(b, lr, power, s);
    }
    let handle: THREE.BufferGeometry | null = null;
    if (b.handle) {
      // grip on the back, from the shoulder by the neck down to the upper body
      const z0 = -b.b;
      const curve = new THREE.CatmullRomCurve3(
        [
          [0, b.neckY * 0.97, b.neckZ - b.neckR * 0.7],
          [0, b.neckY * 0.95, z0 - 12],
          [0, (b.wallTop + b.neckY) / 2, z0 - 20],
          [0, b.wallTop * 0.95, z0 - 12],
          [0, b.wallTop * 0.82, z0 + 6],
        ].map(([x, y, z]) => new THREE.Vector3(x * s, y * s, z * s))
      );
      handle = new THREE.TubeGeometry(curve, 48, 8 * s, 16, false);
    }
    return {
      body: loft(b, rows, power, s),
      liquid,
      handle,
      front: labelPatch(b, power, 1, s),
      back: b.backLabel ? labelPatch(b, power, -1, s) : null,
    };
  }, [b, power, s]);
  useEffect(() => () => Object.values(geos).forEach((g) => g?.dispose()), [geos]);

  const gloss = finish === "gloss";
  const mats = useMemo(() => {
    // a solid body is closed, so one side is enough (both sides caused shadow speckle)
    const body = bodyMaterial(clarity, baseColor, gloss, false);
    const cap = new THREE.MeshPhysicalMaterial({ color: b.closure.color, roughness: b.closure.kind === "cork" ? 0.6 : 0.4, clearcoat: 0.3 });
    const liquid = b.liquid ? new THREE.MeshPhysicalMaterial({ color: b.liquid.color, roughness: 0.25, clearcoat: 0.5 }) : null;
    const label = (t: THREE.Texture | null) =>
      t ? new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: gloss ? 0.3 : 0.7, clearcoat: gloss ? 0.5 : 0 }) : null;
    return { body, cap, liquid, front: label(frontTex), back: label(backTex) };
  }, [b, clarity, baseColor, gloss, frontTex, backTex]);
  useEffect(() => () => Object.values(mats).forEach((m) => m?.dispose()), [mats]);

  const c = b.closure;
  return (
    <>
      {clarity !== "solid" && geos.liquid && mats.liquid && <mesh geometry={geos.liquid} material={mats.liquid} />}
      <mesh geometry={geos.body} material={mats.body} castShadow receiveShadow />
      {geos.handle && <mesh geometry={geos.handle} material={mats.body} castShadow />}
      {mats.front && <mesh geometry={geos.front} material={mats.front} />}
      {geos.back && mats.back && <mesh geometry={geos.back} material={mats.back} />}
      <group ref={capRef}>
        {c.kind === "cork" ? (
          // bar-top stopper: a wide wooden top over a cork plug
          <>
            <mesh material={mats.cap} position={[0, (c.y0 + c.h * 0.65) * s, b.neckZ * s]} castShadow>
              <cylinderGeometry args={[c.r * s, c.r * s, c.h * 0.7 * s, 64]} />
            </mesh>
            <mesh position={[0, (c.y0 + c.h * 0.15) * s, b.neckZ * s]}>
              <cylinderGeometry args={[b.neckR * 0.95 * s, b.neckR * 0.95 * s, c.h * 0.3 * s, 32]} />
              <meshStandardMaterial color="#c8a27a" roughness={0.9} />
            </mesh>
          </>
        ) : (
          <mesh material={mats.cap} position={[0, (c.y0 + c.h / 2) * s, b.neckZ * s]} castShadow>
            <cylinderGeometry args={[c.r * s, c.r * s, c.h * s, 64]} />
          </mesh>
        )}
      </group>
    </>
  );
}
