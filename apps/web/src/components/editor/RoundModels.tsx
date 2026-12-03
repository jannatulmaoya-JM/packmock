"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useEditor } from "@/store/editor";
import { CUP_AROUND_SLEEVE, TUB_SKIRT, canParts, frustumWrap, jarParts } from "@/lib/dieline/boxes";
import { drinkCanParts, squeezeParts, tinParts } from "@/lib/dieline/flexible";
import type { Dims, Mats } from "./parts";

type Size = { width: number; depth: number; height: number };
const half = Math.PI / 2;

/**
 * A cone-frustum wall whose artwork is mapped from the flat (rolled-out)
 * dieline, so a design made on the arc lands exactly where it will print.
 * Radii and heights are in scene units; `wrap` is the flat layout in mm.
 */
function frustumGeometry(rb: number, rt: number, y0: number, y1: number, wrap: ReturnType<typeof frustumWrap>) {
  const nPhi = 128, nH = 6;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nH; j++) {
    const h = j / nH; // 0 bottom → 1 top
    const r = rb + (rt - rb) * h;
    const fr = wrap.R1 + (wrap.R2 - wrap.R1) * h; // flat radius (narrow end at the bottom)
    for (let i = 0; i <= nPhi; i++) {
      const phi = -Math.PI + (2 * Math.PI * i) / nPhi; // 0 = front, seam at the back
      pos.push(r * Math.sin(phi), y0 + (y1 - y0) * h, r * Math.cos(phi));
      const a = -Math.PI / 2 + (phi / (2 * Math.PI)) * wrap.theta;
      const fx = fr * Math.cos(a), fy = fr * Math.sin(a);
      uv.push((fx - wrap.box.x) / wrap.box.w, 1 - (fy - wrap.box.y) / wrap.box.h);
    }
  }
  for (let j = 0; j < nH; j++)
    for (let i = 0; i < nPhi; i++) {
      const a = j * (nPhi + 1) + i, b = a + 1, c = a + nPhi + 2, d = a + nPhi + 1;
      idx.push(a, b, c, a, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function useBackSide(mat: THREE.Material) {
  const m = useMemo(() => {
    const c = mat.clone();
    c.side = THREE.BackSide;
    return c;
  }, [mat]);
  useEffect(() => () => m.dispose(), [m]);
  return m;
}

/** Free a material or geometry when it's replaced or the model goes away. */
function useDisposeOnChange(v: { dispose: () => void }) {
  useEffect(() => () => v.dispose(), [v]);
}

/** Paper cup (printed wall), or a plain cup wearing a printed sleeve. */
export function CupModel({
  m,
  d,
  mm,
  sleeveOnly,
  lid,
  capRef,
}: {
  m: Mats;
  d: Dims;
  mm: Size;
  sleeveOnly?: boolean;
  /** tub = printed press-on lid with a skirt; sip = plastic hot-cup lid; dome = clear dome + straw */
  lid?: "tub" | "sip" | "dome";
  capRef?: React.RefObject<THREE.Group | null>;
}) {
  const { s } = d;
  const inside = useBackSide(m.inner);
  const white = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#f7f7f5", roughness: 0.6 }), []);
  const rim = useMemo(() => new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 }), []);
  const plastic = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#1c1c1e", roughness: 0.35, clearcoat: 0.6 }), []);
  const clear = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 0.92, roughness: 0.05, thickness: 0.02, transparent: true, opacity: 0.35, side: THREE.DoubleSide }),
    []
  );
  const straw = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2a9d8f", roughness: 0.5 }), []);
  useDisposeOnChange(white);
  useDisposeOnChange(rim);
  useDisposeOnChange(plastic);
  useDisposeOnChange(clear);
  useDisposeOnChange(straw);

  // Sizes in mm: the cup, and (for a sleeve) where the band sits on it
  const geo = useMemo(() => {
    const top = mm.width, bottom = Math.min(mm.depth, mm.width), h = mm.height;
    const wrap = frustumWrap(top, bottom, h, sleeveOnly ? 12 : 8);
    if (!sleeveOnly) {
      return { cupB: bottom / 2, cupT: top / 2, cupH: h, wall: frustumGeometry((bottom / 2) * s, (top / 2) * s, 0, h * s, wrap), band: null as null | { y0: number } };
    }
    // extend the sleeve's taper above and below to make the cup it sits on
    const k = (top - bottom) / 2 / h; // radius change per mm of height
    const above = h * CUP_AROUND_SLEEVE.above, below = h * CUP_AROUND_SLEEVE.below;
    const cupB = Math.max(bottom / 2 - k * below, bottom * 0.3), cupT = top / 2 + k * above;
    const off = 0.6; // the sleeve sits just proud of the cup
    return {
      cupB,
      cupT,
      cupH: h + above + below,
      wall: frustumGeometry((bottom / 2 + off) * s, (top / 2 + off) * s, below * s, (below + h) * s, wrap),
      band: { y0: below },
    };
  }, [mm, s, sleeveOnly]);
  const plainWall = useMemo(
    () => new THREE.CylinderGeometry(geo.cupT * s, geo.cupB * s, geo.cupH * s, 128, 1, true),
    [geo, s]
  );
  useEffect(() => () => geo.wall.dispose(), [geo]);
  useEffect(() => () => plainWall.dispose(), [plainWall]);

  return (
    <>
      {sleeveOnly ? (
        <>
          <mesh geometry={plainWall} material={white} position={[0, (geo.cupH * s) / 2, 0]} castShadow receiveShadow />
          <mesh geometry={geo.wall} material={m.front} castShadow />
        </>
      ) : (
        <mesh geometry={geo.wall} material={m.front} castShadow receiveShadow />
      )}
      <mesh geometry={plainWall} material={inside} position={[0, (geo.cupH * s) / 2, 0]} scale={[0.995, 1, 0.995]} />
      {/* recessed bottom and rolled rim */}
      <mesh material={sleeveOnly ? white : m.bottom} position={[0, 3 * s, 0]} rotation={[half, 0, 0]}>
        <circleGeometry args={[geo.cupB * s * 0.97, 64]} />
      </mesh>
      <mesh material={rim} position={[0, geo.cupH * s, 0]} rotation={[half, 0, 0]}>
        <torusGeometry args={[geo.cupT * s, 1.3 * s, 12, 96]} />
      </mesh>
      {lid === "sip" && (
        // plastic sip lid: skirt over the rim, a raised centre and a drinking slot
        <group>
          <mesh material={plastic} position={[0, (geo.cupH + 1) * s, 0]} castShadow>
            <cylinderGeometry args={[(geo.cupT + 1.8) * s, (geo.cupT + 1.8) * s, 7 * s, 96]} />
          </mesh>
          <mesh material={plastic} position={[0, (geo.cupH + 6.5) * s, 0]} castShadow>
            <cylinderGeometry args={[geo.cupT * 0.82 * s, geo.cupT * 0.9 * s, 5 * s, 96]} />
          </mesh>
          <mesh material={rim} position={[0, (geo.cupH + 9.05) * s, geo.cupT * 0.55 * s]}>
            <boxGeometry args={[geo.cupT * 0.35 * s, 0.2 * s, 3 * s]} />
          </mesh>
        </group>
      )}
      {lid === "dome" && (
        // clear dome lid with a straw
        <group>
          <mesh material={clear} position={[0, (geo.cupH + 1) * s, 0]}>
            <cylinderGeometry args={[(geo.cupT + 1.6) * s, (geo.cupT + 1.6) * s, 4 * s, 96, 1, true]} />
          </mesh>
          <mesh material={clear} position={[0, (geo.cupH + 3) * s, 0]} scale={[1, Math.min(geo.cupT * 0.7, 40) / (geo.cupT + 1.4), 1]}>
            <sphereGeometry args={[(geo.cupT + 1.4) * s, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          <mesh material={straw} position={[geo.cupT * 0.2 * s, (geo.cupH * 0.55 + 45) * s, 0]} rotation={[0, 0, -0.12]} castShadow>
            <cylinderGeometry args={[3.2 * s, 3.2 * s, (geo.cupH * 0.9 + 90) * s, 16]} />
          </mesh>
        </group>
      )}
      {lid === "tub" && (
        <group ref={capRef}>
          {/* skirt over the rim, and the printed lid top */}
          <mesh material={white} position={[0, (geo.cupH + 1.5 - TUB_SKIRT / 2) * s, 0]} castShadow>
            <cylinderGeometry args={[(geo.cupT + 1.6) * s, (geo.cupT + 1.6) * s, TUB_SKIRT * s, 96, 1, true]} />
          </mesh>
          <mesh material={inside} position={[0, (geo.cupH + 1.5 - TUB_SKIRT / 2) * s, 0]}>
            <cylinderGeometry args={[(geo.cupT + 1.4) * s, (geo.cupT + 1.4) * s, TUB_SKIRT * s, 96, 1, true]} />
          </mesh>
          <mesh material={m.top} position={[0, (geo.cupH + 1.5) * s, 0]} rotation={[-half, 0, 0]} castShadow>
            <circleGeometry args={[(geo.cupT + 1.6) * s, 96]} />
          </mesh>
        </group>
      )}
    </>
  );
}

/** Food / drink can: metal body, label between the rims. */
export function CanModel({ m, d, mm }: { m: Mats; d: Dims; mm: Size }) {
  const { W, H, s } = d;
  const r = W / 2;
  const { rim } = canParts(mm);
  const rimS = rim * s;
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: 0.9, roughness: 0.28 }), []);
  useDisposeOnChange(metal);
  return (
    <>
      <mesh material={metal} position={[0, H / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.985, r * 0.985, H, 96]} />
      </mesh>
      <group rotation={[0, Math.PI, 0]}>
        <mesh material={m.front} position={[0, H / 2, 0]}>
          <cylinderGeometry args={[r, r, H - 2 * rimS, 128, 1, true]} />
        </mesh>
      </group>
      {[rimS * 0.45, H - rimS * 0.45].map((y) => (
        <mesh key={y} material={metal} position={[0, y, 0]} rotation={[half, 0, 0]} castShadow>
          <torusGeometry args={[r * 0.97, rimS * 0.42, 16, 96]} />
        </mesh>
      ))}
    </>
  );
}

/** Cream jar: rounded body with a wrap label, and a screw lid that comes off. */
export function JarModel({ m, d, mm, capRef }: { m: Mats; d: Dims; mm: Size; capRef: React.RefObject<THREE.Group | null> }) {
  const { W, H, s } = d;
  const baseColor = useEditor((st) => st.baseColor);
  const finish = useEditor((st) => st.finish);
  const { lidH, labelGap, play } = jarParts(mm);
  const r = W / 2, lh = lidH * s, bodyH = H - lh, rl = r + play * s;
  const glass = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: baseColor, roughness: finish === "gloss" ? 0.12 : 0.45, clearcoat: 1, clearcoatRoughness: 0.08 }),
    [baseColor, finish]
  );
  useDisposeOnChange(glass);
  const body = useMemo(() => {
    // rounded bottom edge, straight wall, small shoulder up to a neck under the lid
    const fr = Math.min(r * 0.18, bodyH * 0.2);
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 8; i++) {
      const a = -half + (half * i) / 8;
      pts.push(new THREE.Vector2(r - fr + fr * Math.cos(a), fr + fr * Math.sin(a)));
    }
    pts.push(new THREE.Vector2(r, bodyH - 1.5 * s), new THREE.Vector2(r * 0.92, bodyH), new THREE.Vector2(r * 0.92, bodyH + lh * 0.6), new THREE.Vector2(0, bodyH + lh * 0.6));
    return new THREE.LatheGeometry(pts, 96);
  }, [r, bodyH, lh, s]);
  useEffect(() => () => body.dispose(), [body]);
  const labelH = Math.max(0.001, bodyH - 2 * labelGap * s);
  return (
    <>
      <mesh geometry={body} material={glass} castShadow receiveShadow />
      <group rotation={[0, Math.PI, 0]}>
        <mesh material={m.front} position={[0, labelGap * s + labelH / 2, 0]}>
          <cylinderGeometry args={[r * 1.004, r * 1.004, labelH, 128, 1, true]} />
        </mesh>
      </group>
      <group ref={capRef}>
        <mesh material={glass} position={[0, bodyH + lh / 2, 0]} castShadow>
          <cylinderGeometry args={[rl, rl, lh, 96]} />
        </mesh>
        <mesh material={m.top} position={[0, bodyH + lh + 0.002, 0]} rotation={[-half, 0, 0]}>
          <circleGeometry args={[rl * 0.98, 96]} />
        </mesh>
      </group>
    </>
  );
}

/** Aluminium drink can: necked top, domed base, artwork printed on the body. */
export function DrinkCanModel({ m, d, mm }: { m: Mats; d: Dims; mm: Size }) {
  const { s } = d;
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d4d7dc", metalness: 0.95, roughness: 0.22 }), []);
  useDisposeOnChange(metal);
  const { neck, base } = drinkCanParts(mm);
  const r = mm.width / 2, H = mm.height;
  const body = useMemo(() => {
    // profile in mm (radius, height), turned round the y axis
    const pts: [number, number][] = [
      [0, 4],
      [r * 0.62, 0],
      [r * 0.9, 0.6],
      [r, base],
      [r, H - neck],
      [r * 0.84, H - 2],
      [r * 0.85, H],
      [r * 0.8, H],
      [r * 0.78, H - 3],
      [0, H - 3],
    ];
    return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * s, y * s)), 96);
  }, [r, H, neck, base, s]);
  useEffect(() => () => body.dispose(), [body]);
  return (
    <>
      <mesh geometry={body} material={metal} castShadow receiveShadow />
      <group rotation={[0, Math.PI, 0]}>
        <mesh material={m.front} position={[0, ((base + H - neck) / 2) * s, 0]}>
          <cylinderGeometry args={[r * 1.003 * s, r * 1.003 * s, (H - neck - base) * s, 128, 1, true]} />
        </mesh>
      </group>
      {/* ring pull */}
      <mesh material={metal} position={[0, (H - 2.6) * s, r * 0.25 * s]} castShadow>
        <boxGeometry args={[r * 0.4 * s, 0.8 * s, r * 0.6 * s]} />
      </mesh>
    </>
  );
}

/** Round tin: printed body, and a printed lid (side + top) that lifts off. */
export function TinModel({ m, d, mm, capRef }: { m: Mats; d: Dims; mm: Size; capRef: React.RefObject<THREE.Group | null> }) {
  const { s } = d;
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: 0.9, roughness: 0.3 }), []);
  useDisposeOnChange(metal);
  const inMetal = useBackSide(metal);
  const { lidH, play } = tinParts(mm);
  const r = (mm.width / 2) * s, rl = (mm.width / 2 + play) * s, H = mm.height * s, lh = lidH * s;
  return (
    <>
      <group rotation={[0, Math.PI, 0]}>
        <mesh material={m.front} position={[0, H / 2 - s, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[r, r, H - 2 * s, 128, 1, true]} />
        </mesh>
      </group>
      <mesh material={inMetal} position={[0, H / 2 - s, 0]}>
        <cylinderGeometry args={[r * 0.99, r * 0.99, H - 2 * s, 64, 1, true]} />
      </mesh>
      <mesh material={metal} position={[0, 1.5 * s, 0]} rotation={[half, 0, 0]}>
        <torusGeometry args={[r, 1.2 * s, 10, 96]} />
      </mesh>
      <mesh material={metal} position={[0, 1 * s, 0]} rotation={[half, 0, 0]}>
        <circleGeometry args={[r, 64]} />
      </mesh>
      <group ref={capRef}>
        <group rotation={[0, Math.PI, 0]}>
          <mesh material={m.back} position={[0, H - lh / 2, 0]} castShadow>
            <cylinderGeometry args={[rl, rl, lh, 128, 1, true]} />
          </mesh>
        </group>
        <mesh material={inMetal} position={[0, H - lh / 2, 0]}>
          <cylinderGeometry args={[rl * 0.995, rl * 0.995, lh, 64, 1, true]} />
        </mesh>
        <mesh material={m.top} position={[0, H + 0.05 * s, 0]} rotation={[-half, 0, 0]} castShadow>
          <circleGeometry args={[rl, 96]} />
        </mesh>
        <mesh material={metal} position={[0, H - lh, 0]} rotation={[half, 0, 0]}>
          <torusGeometry args={[rl, 0.9 * s, 10, 96]} />
        </mesh>
      </group>
    </>
  );
}

/**
 * Squeeze tube standing on its cap: round at the shoulder, flattening into
 * the crimp seal at the top. Artwork wraps round it, front in the middle.
 */
export function SqueezeTubeModel({ m, d, mm }: { m: Mats; d: Dims; mm: Size }) {
  const { s } = d;
  const p = squeezeParts(mm);
  const baseColor = useEditor((st) => st.baseColor);
  const plastic = useMemo(() => new THREE.MeshPhysicalMaterial({ color: baseColor, roughness: 0.35, clearcoat: 0.6 }), [baseColor]);
  const capMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: "#f5f5f3", roughness: 0.3, clearcoat: 0.8 }), []);
  useDisposeOnChange(plastic);
  useDisposeOnChange(capMat);
  const geo = useMemo(() => {
    const nφ = 96, ny = 48;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const tc = 1 - p.crimp / p.length; // where the crimp seal starts
    for (let j = 0; j <= ny; j++) {
      const t = j / ny;
      const k = Math.min(1, Math.max(0, (t - 0.2) / (tc - 0.2)));
      const e = k * k * (3 - 2 * k);
      const a = p.R + ((Math.PI * p.R) / 2 - p.R) * e; // keeps the same girth as it flattens
      const b = Math.max(0.4, p.R * (1 - e));
      for (let i = 0; i <= nφ; i++) {
        const φ = -Math.PI + (2 * Math.PI * i) / nφ; // 0 = front, seam at the back
        pos.push(a * Math.sin(φ) * s, (p.bodyY + p.length * t) * s, b * Math.cos(φ) * s);
        uv.push(i / nφ, t);
      }
    }
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nφ; i++) {
        const a = j * (nφ + 1) + i, c = a + nφ + 2;
        idx.push(a, a + 1, c, a, c, a + nφ + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    // shoulder from the cap's neck out to the full tube
    const sh: THREE.Vector2[] = [new THREE.Vector2(0, p.capH * s)];
    for (let i = 0; i <= 10; i++) {
      const a = (Math.PI / 2) * (i / 10);
      sh.push(new THREE.Vector2((p.R * 0.55 + p.R * 0.45 * Math.sin(a)) * s, (p.capH + p.shoulder * (1 - Math.cos(a))) * s));
    }
    return { body: g, shoulder: new THREE.LatheGeometry(sh, 64) };
  }, [p, s]);
  useEffect(
    () => () => {
      geo.body.dispose();
      geo.shoulder.dispose();
    },
    [geo]
  );
  return (
    <>
      <mesh geometry={geo.body} material={m.front} castShadow receiveShadow />
      <mesh geometry={geo.shoulder} material={plastic} castShadow />
      {/* flip-top cap it stands on, with the lid seam */}
      <mesh material={capMat} position={[0, (p.capH / 2) * s, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[p.capR * 0.96 * s, p.capR * s, p.capH * s, 64]} />
      </mesh>
      <mesh position={[0, p.capH * 0.35 * s, 0]}>
        <cylinderGeometry args={[p.capR * 1.004 * s, p.capR * 1.004 * s, 0.5 * s, 64, 1, true]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.2} />
      </mesh>
    </>
  );
}
