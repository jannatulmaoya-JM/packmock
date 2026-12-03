"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { PouchKind, pouchParts } from "@/lib/dieline/flexible";
import type { Dims, Mats } from "./parts";

type Size = { width: number; depth: number; height: number };

const ease = (v: number) => {
  const c = Math.min(1, Math.max(0, v));
  return Math.sin((c * Math.PI) / 2);
};

/**
 * One face of a filled pouch: flat in the seals, puffed out in the middle.
 * side = 1 front (+z), −1 back. UVs cover the whole face, so the artwork
 * lands where it sits on the flat dieline (seals included).
 */
function pouchSurface(W: number, H: number, p: { side: number; top: number; bottom: number }, bulge: number, base: number, kind: PouchKind, side: 1 | -1, eps: number) {
  const nx = 48, ny = 72;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const inner = W / 2 - p.side; // half-width inside the side seals
  const topEdge = H - p.top, botEdge = p.bottom;
  for (let j = 0; j <= ny; j++) {
    const y = (H * j) / ny;
    // how full the pouch is at this height
    const fromTop = ease((topEdge - y) / (H * 0.22));
    let prof: number;
    if (kind === "standup") prof = base + (bulge - base) * ease(y / (H * 0.35)); // opened gusset at the base
    else prof = bulge * ease((y - botEdge) / (H * (kind === "flat" ? 0.12 : 0.22)));
    prof *= y >= topEdge ? 0 : fromTop;
    if (y <= botEdge) prof = 0;
    for (let i = 0; i <= nx; i++) {
      const x = -W / 2 + (W * i) / nx;
      const u = Math.abs(x) / Math.max(inner, 1e-6);
      const sx = u >= 1 ? 0 : Math.pow(1 - u * u, 0.55);
      pos.push(x, y, side * (sx * prof + eps));
      const tu = (x + W / 2) / W;
      uv.push(side === 1 ? tu : 1 - tu, y / H);
    }
  }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1;
      if (side === 1) idx.push(a, b, c, a, c, d);
      else idx.push(a, c, b, a, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Stand-up pouch, flat pouch, sachet or pillow pouch, filled. */
export default function PouchModel({ m, d, mm, kind }: { m: Mats; d: Dims; mm: Size; kind: PouchKind }) {
  const { W, H, s } = d;
  const geo = useMemo(() => {
    const raw = pouchParts(mm, kind);
    const p = { side: raw.side * s, top: raw.top * s, bottom: raw.bottom * s };
    const bulge = (kind === "pillow" ? Math.min(mm.width * 0.2, mm.height * 0.15) : kind === "sachet" ? Math.min(mm.width, mm.height) * 0.07 : Math.min(mm.width * 0.12, mm.height * 0.09)) * s;
    const base = kind === "standup" ? (raw.gusset / 2) * s : 0;
    const eps = 0.25 * s;
    return {
      front: pouchSurface(W, H, p, bulge, base, kind, 1, eps),
      back: pouchSurface(W, H, p, bulge, base, kind, -1, eps),
      base,
      inner: W / 2 - p.side,
      zip: raw.zipper * s,
    };
  }, [mm, kind, W, H, s]);
  useEffect(
    () => () => {
      geo.front.dispose();
      geo.back.dispose();
    },
    [geo]
  );
  return (
    <>
      <mesh geometry={geo.front} material={m.front} castShadow receiveShadow />
      <mesh geometry={geo.back} material={m.back} castShadow receiveShadow />
      {kind === "standup" && geo.base > 0 && (
        // the opened bottom gusset it stands on
        <mesh material={m.bottom} position={[0, 0.002, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[geo.inner, geo.base, 1]} receiveShadow>
          <circleGeometry args={[1, 64]} />
        </mesh>
      )}
    </>
  );
}
