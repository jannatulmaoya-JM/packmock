"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useEditor } from "@/store/editor";
import { Garment, GarmentId, garment, hoodieParts, poloParts, toteParts } from "@/lib/garment";
import type { Dims, Mats } from "./parts";

type Size = { width: number; depth: number; height: number };
type P = [number, number];

function inside(pts: P[], x: number, y: number) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Distance to the outline and the closest point on it. */
function nearest(pts: P[], x: number, y: number): { d: number; p: P } {
  let best = Infinity, bp: P = pts[0];
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[j], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay;
    const L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    const px = ax + t * dx, py = ay + t * dy;
    const d = Math.hypot(x - px, y - py);
    if (d < best) {
      best = d;
      bp = [px, py];
    }
  }
  return { d: best, p: bp };
}

/** How far a panel puffs out at distance d from its edge (mm). */
const puff = (d: number, T: number, dm: number) => T * Math.sqrt(Math.min(d, dm) / dm);

/**
 * One panel (front or back) as a puffed surface. A grid is laid over the
 * outline; points outside are pulled onto the edge, so the mesh follows the
 * cut shape. UVs cover the panel's bounding box, like its dieline face.
 */
function panelGeometry(g: Garment, side: 1 | -1, T: number, dm: number, top: number, s: number) {
  const b = g.bounds;
  const nx = 110, ny = Math.round((nx * b.h) / b.w);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const flat: P[] = []; // each vertex's spot on the flat panel, after snapping to the edge
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      let x = b.minX - 2 + ((b.w + 4) * i) / nx, y = b.minY - 2 + ((b.h + 4) * j) / ny;
      let d = 0;
      if (inside(g.outline, x, y)) d = nearest(g.outline, x, y).d;
      else [x, y] = nearest(g.outline, x, y).p;
      flat.push([x, y]);
      pos.push(x * s, (top - y) * s, side * (puff(d, T, dm) + 0.4) * s);
      const u = (x - b.minX) / b.w;
      uv.push(side === 1 ? u : 1 - u, 1 - (y - b.minY) / b.h);
    }
  }
  // Snapped points round a hollow (neck, armpits) would join up across it: skip
  // any triangle whose middle isn't on the cloth.
  const keep = (a: number, bb: number, c: number) => {
    const cx = (flat[a][0] + flat[bb][0] + flat[c][0]) / 3, cy = (flat[a][1] + flat[bb][1] + flat[c][1]) / 3;
    return inside(g.outline, cx, cy);
  };
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, bb = a + 1, c = a + nx + 2, d = a + nx + 1;
      // rows run down the garment, so the front needs the flipped winding to face +z
      if (side === 1) {
        if (keep(a, c, bb)) idx.push(a, c, bb);
        if (keep(a, d, c)) idx.push(a, d, c);
      } else {
        if (keep(a, bb, c)) idx.push(a, bb, c);
        if (keep(a, c, d)) idx.push(a, c, d);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** T-shirt or polo, laid out as if on an invisible mannequin. */
export default function GarmentModel({ m, d, mm, kind }: { m: Mats; d: Dims; mm: Size; kind: GarmentId }) {
  const { s } = d;
  const baseColor = useEditor((st) => st.baseColor);
  const front = useMemo(() => garment(kind, mm, "front"), [kind, mm]);
  const back = useMemo(() => garment(kind, mm, "back"), [kind, mm]);
  // how full the panels puff out: a tote is flat canvas, a hoodie thick fleece
  const T = mm.width * (kind === "tote" ? 0.02 : kind === "hoodie" ? 0.055 : 0.045), dm = mm.width * 0.16;
  const top = Math.max(front.bounds.minY + front.bounds.h, back.bounds.minY + back.bounds.h); // hem → y = 0

  const geos = useMemo(() => {
    const out: Record<string, THREE.BufferGeometry> = {
      front: panelGeometry(front, 1, T, dm, top, s),
      back: panelGeometry(back, -1, T, dm, top, s),
    };
    // rib round the neck
    const ribAlong = (pts: P[], z: number) =>
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x * s, (top - y) * s, z * s))), 48, 4 * s, 8, false);
    /** Patch lying on a panel between heights y0..y1, x from xr(y); uv = the panel's, so print carries on across it. */
    const patch = (g: Garment, side: 1 | -1, y0: number, y1: number, xr: (y: number) => [number, number], lift: number) => {
      const rows = 10, cols = 24;
      const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let j = 0; j <= rows; j++) {
        const y = y0 + ((y1 - y0) * j) / rows;
        const [xa, xb] = xr(y);
        for (let i = 0; i <= cols; i++) {
          const x = xa + ((xb - xa) * i) / cols;
          const dd = inside(g.outline, x, y) ? nearest(g.outline, x, y).d : 0;
          pos.push(x * s, (top - y) * s, side * (puff(dd, T, dm) + lift) * s);
          const u = (x - g.bounds.minX) / g.bounds.w;
          uv.push(side === 1 ? u : 1 - u, 1 - (y - g.bounds.minY) / g.bounds.h);
        }
      }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const a = j * (cols + 1) + i;
          if (side === 1) idx.push(a, a + cols + 2, a + 1, a, a + cols + 1, a + cols + 2);
          else idx.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1);
        }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      return geo;
    };
    /** The body's width at height y (the hem part of the outline). */
    const bodyX = (y: number): [number, number] => [-(mm.width / 2) * (1 + 0.02 * (y / mm.height)), (mm.width / 2) * (1 + 0.02 * (y / mm.height))];

    if (kind === "tshirt" || kind === "longsleeve") {
      out.ribF = ribAlong(front.neck, 2.5);
      out.ribB = ribAlong(back.neck, -2.5);
    } else if (kind === "hoodie") {
      const hp = hoodieParts(mm);
      // kangaroo pocket: wider at the bottom, print carries on across it
      out.pocket = patch(front, 1, hp.pocketTop, hp.pocketBottom, (y) => {
        const t = (y - hp.pocketTop) / (hp.pocketBottom - hp.pocketTop);
        const w = hp.pocketW * (0.72 + 0.28 * Math.min(1, t * 2.2));
        return [-w / 2, w / 2];
      }, 1.6);
      // pocket edge: top seam and the two slanted hand openings
      const pw = hp.pocketW;
      const edge: P[] = [
        [-pw / 2, hp.pocketBottom],
        [-pw / 2, hp.pocketTop + (hp.pocketBottom - hp.pocketTop) * 0.45],
        [-pw * 0.36, hp.pocketTop],
        [pw * 0.36, hp.pocketTop],
        [pw / 2, hp.pocketTop + (hp.pocketBottom - hp.pocketTop) * 0.45],
        [pw / 2, hp.pocketBottom],
      ];
      out.pocketEdge = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          edge.map(([x, y]) => new THREE.Vector3(x * s, (top - y) * s, (puff(nearest(front.outline, x, y).d, T, dm) + 2.4) * s)),
          false,
          "catmullrom",
          0.05
        ),
        64,
        1.3 * s,
        6,
        false
      );
      // rib waistband front and back
      out.bandF = patch(front, 1, mm.height - hp.band, mm.height, bodyX, 1);
      out.bandB = patch(back, -1, mm.height - hp.band, mm.height, bodyX, 1);
    } else if (kind === "tote") {
      // two flat canvas straps rising from the top edge, front and back
      const tp = toteParts(mm);
      const rise = tp.strapLen / 2 - 60;
      const curve = new THREE.CatmullRomCurve3(
        [
          [-tp.strapDx, 40],
          [-tp.strapDx * 1.05, -rise * 0.55],
          [0, -rise],
          [tp.strapDx * 1.05, -rise * 0.55],
          [tp.strapDx, 40],
        ].map(([x, y]) => new THREE.Vector3(x * s, (top - y) * s, 0))
      );
      out.strap = new THREE.TubeGeometry(curve, 64, (tp.strap / 2) * s, 12, false);
    } else {
      // polo collar: a band lying round the neckline on the front and back
      const pp = poloParts(mm);
      const band = (g: Garment, side: 1 | -1) => {
        const n = g.neck.length, rows = 6;
        const pos: number[] = [], idx: number[] = [];
        for (let i = 0; i < n; i++) {
          const prev = g.neck[Math.max(0, i - 1)], next = g.neck[Math.min(n - 1, i + 1)];
          let nx = -(next[1] - prev[1]), ny = next[0] - prev[0];
          const L = Math.hypot(nx, ny) || 1;
          nx /= L;
          ny /= L;
          if (nx * g.neck[i][0] + ny * g.neck[i][1] < 0) [nx, ny] = [-nx, -ny]; // away from the neck hole
          // on the front the collar ends in two points either side of the placket
          const mid = (n - 1) / 2;
          const point = side === 1 ? 1 + 0.75 * Math.exp(-(((i - mid) / (n * 0.14)) ** 2)) : 1;
          if (side === 1 && Math.abs(i - mid) < n * 0.18) {
            // lean the points down towards the placket
            ny = Math.max(ny, 0.85);
            nx *= 0.5;
          }
          for (let r = 0; r <= rows; r++) {
            const w = (pp.collar * point * r) / rows;
            const x = g.neck[i][0] + nx * w, y = g.neck[i][1] + ny * w;
            const dd = inside(g.outline, x, y) ? nearest(g.outline, x, y).d : 0;
            // the collar rolls over at the neck and lies a little proud of the shirt
            pos.push(x * s, (top - y) * s, side * (puff(dd, T, dm) + 4 + 7 * Math.sin((Math.PI * (1 - r / rows)) / 2)) * s);
          }
        }
        for (let i = 0; i < n - 1; i++)
          for (let r = 0; r < rows; r++) {
            if (side === 1 && Math.abs(i + 0.5 - (n - 1) / 2) < 1) continue; // the opening between the two points
            const a = i * (rows + 1) + r;
            idx.push(a, a + rows + 1, a + 1, a + 1, a + rows + 1, a + rows + 2);
          }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        return geo;
      };
      out.collarF = band(front, 1);
      out.collarB = band(back, -1);
      // placket: the button strip below the collar
      const fd = front.neck[Math.floor(front.neck.length / 2)][1];
      const cx = 0, x0 = cx - pp.placketW / 2, y0 = fd, rows = 8, cols = 3;
      const pos: number[] = [], idx: number[] = [];
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const x = x0 + (pp.placketW * i) / cols, y = y0 + (pp.placketL * j) / rows;
          pos.push(x * s, (top - y) * s, (puff(nearest(front.outline, x, y).d, T, dm) + 1.2) * s);
        }
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const a = j * (cols + 1) + i;
          idx.push(a, a + cols + 2, a + 1, a, a + cols + 1, a + cols + 2);
        }
      const pl = new THREE.BufferGeometry();
      pl.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      pl.setIndex(idx);
      pl.computeVertexNormals();
      out.placket = pl;
    }
    return out;
  }, [front, back, kind, mm, T, dm, top, s]);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const mats = useMemo(() => {
    const c = new THREE.Color(baseColor);
    const rib = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.86), roughness: 0.95, side: THREE.DoubleSide });
    const inner = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.8), roughness: 1, side: THREE.BackSide });
    const fabric = new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
    const lining = new THREE.MeshStandardMaterial({ color: c.clone().multiplyScalar(0.55), roughness: 1, side: THREE.DoubleSide });
    const string = new THREE.MeshStandardMaterial({ color: "#f2f2ee", roughness: 0.8 });
    return { rib, inner, fabric, lining, string };
  }, [baseColor]);

  // hood size and place, in scene units
  const hood = useMemo(() => {
    if (kind !== "hoodie") return null;
    const hp = hoodieParts(mm);
    const fd = front.neck[Math.floor(front.neck.length / 2)][1];
    return {
      w: (hp.hoodW / 2) * s,
      h: (hp.hoodH / 2) * s,
      d: T * 1.3 * s,
      y: (top - hp.hoodH * 0.08) * s,
      z: -T * 1.1 * s, // behind the front panel, so only the top arc and the opening show
      // drawstrings hang from either side of the neck opening
      sx: front.neck[0][0] * -0.45 * s,
      sy: (top - fd * 0.5 - hp.string / 2) * s,
      sz: (T * 0.5 + 3) * s,
      sl: hp.string * s,
    };
  }, [kind, mm, front, top, T, s]);
  useEffect(() => () => Object.values(mats).forEach((x) => x.dispose()), [mats]);

  // buttons down the placket
  const buttons = useMemo(() => {
    if (kind !== "polo") return [];
    const pp = poloParts(mm);
    const fd = front.neck[Math.floor(front.neck.length / 2)][1];
    return Array.from({ length: pp.buttons }, (_, i) => {
      const y = fd + pp.buttonTop + i * pp.buttonGap;
      return { y: (top - y) * s, z: (puff(nearest(front.outline, 0, y).d, T, dm) + 2) * s };
    });
  }, [kind, mm, front, top, T, dm, s]);

  return (
    <>
      <mesh geometry={geos.front} material={m.front} castShadow receiveShadow />
      <mesh geometry={geos.front} material={mats.inner} />
      <mesh geometry={geos.back} material={m.back} castShadow receiveShadow />
      <mesh geometry={geos.back} material={mats.inner} />
      {geos.ribF && <mesh geometry={geos.ribF} material={mats.rib} />}
      {geos.ribB && <mesh geometry={geos.ribB} material={mats.rib} />}
      {geos.collarF && <mesh geometry={geos.collarF} material={mats.rib} castShadow />}
      {geos.collarB && <mesh geometry={geos.collarB} material={mats.rib} castShadow />}
      {geos.placket && <mesh geometry={geos.placket} material={mats.rib} />}
      {buttons.map((b, i) => (
        <mesh key={i} position={[0, b.y, b.z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[5 * s, 5 * s, 1.5 * s, 20]} />
          <meshStandardMaterial color="#f4f4f0" roughness={0.4} />
        </mesh>
      ))}
      {geos.pocket && <mesh geometry={geos.pocket} material={m.front} castShadow />}
      {geos.pocketEdge && <mesh geometry={geos.pocketEdge} material={mats.rib} />}
      {geos.bandF && <mesh geometry={geos.bandF} material={mats.rib} />}
      {geos.bandB && <mesh geometry={geos.bandB} material={mats.rib} />}
      {hood && (
        <>
          {/* hood lying down behind the neck, its lining showing in the opening */}
          <mesh material={mats.fabric} position={[0, hood.y, hood.z]} scale={[hood.w, hood.h, hood.d]} castShadow>
            <sphereGeometry args={[1, 48, 24]} />
          </mesh>
          <mesh material={mats.lining} position={[0, hood.y + hood.h * 0.05, hood.z + hood.d * 0.99]} scale={[hood.w * 0.55, hood.h * 0.6, 1]}>
            <circleGeometry args={[1, 48]} />
          </mesh>
          {/* drawstrings */}
          {[-1, 1].map((k) => (
            <mesh key={k} material={mats.string} position={[k * hood.sx, hood.sy, hood.sz]} castShadow>
              <cylinderGeometry args={[2.2 * s, 2.2 * s, hood.sl, 10]} />
            </mesh>
          ))}
        </>
      )}
      {geos.strap && (
        <>
          <mesh geometry={geos.strap} material={mats.fabric} position={[0, 0, (T * 0.6 + 2) * s]} scale={[1, 1, 0.15]} castShadow />
          <mesh geometry={geos.strap} material={mats.fabric} position={[0, 0, -(T * 0.6 + 2) * s]} scale={[1, 1, 0.15]} castShadow />
        </>
      )}
    </>
  );
}
