"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Clarity, useEditor } from "@/store/editor";
import { BottleShape, BottleShapeId, bottleShape } from "@/lib/bottle";
import { useArtworkTexture } from "./useArtworkTexture";

type V2 = [number, number];
const lathe = (pts: V2[], s: number, seg = 128) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x * s, y * s)), seg);

/** Cylinder whose side wall has vertical grip ridges (screw caps) or crimps (crown caps). */
function ridgedCylinder(r: number, h: number, ridges: number, depth: number) {
  const g = new THREE.CylinderGeometry(r, r, h, 240, 1, false);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const rr = Math.hypot(x, z);
    if (rr < r * 0.99) continue; // only the side wall
    const k = 1 + (depth / rr) * Math.cos(Math.atan2(z, x) * ridges);
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** The liquid inside a glass bottle: the body outline pulled in a little and cut off at the fill level. */
function liquidOutline(pts: V2[], level: number): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [r, y] = pts[i];
    if (y <= level) {
      out.push([r * 0.94, Math.max(y, 0.5)]);
      continue;
    }
    // where the outline crosses the fill level
    const [r0, y0] = pts[i - 1];
    const t = (level - y0) / (y - y0 || 1);
    out.push([(r0 + (r - r0) * t) * 0.94, level], [0, level]);
    break;
  }
  return out;
}

/** Everything above the neck: cap, crown, dropper, pump, sprayer or perfume cap. */
function Closure({ c, s, mat, topMat }: { c: BottleShape["closure"]; s: number; mat: THREE.Material; topMat: THREE.Material | null }) {
  const r = c.r * s, h = c.h * s, y0 = c.y0 * s;
  const geos = useMemo(() => {
    switch (c.kind) {
      case "ridged":
        return { main: ridgedCylinder(r, h, 80, r * 0.012) };
      case "screw":
        return { main: ridgedCylinder(r, h, 60, r * 0.02) };
      case "smooth": {
        // plain moulded cap: straight side, softly rounded top edge (it catches the light), built from the bottom up
        const e = Math.min(c.r * 0.12, c.h * 0.18);
        const prof: V2[] = [[0, 0], [c.r * 0.985, 0], [c.r, c.h * 0.03]];
        for (let i = 0; i <= 8; i++) {
          const a = (Math.PI / 2) * (i / 8);
          prof.push([c.r - e + e * Math.cos(a), c.h - e + e * Math.sin(a)]);
        }
        prof.push([0, c.h]);
        return { main: lathe(prof, s, 96) };
      }
      case "crown":
        return { main: ridgedCylinder(r, h, 21, r * 0.05) };
      case "dropper": {
        // ridged collar, then a rubber bulb with a rounded tip
        const collarH = h * 0.32;
        const bulb: V2[] = [[0, 0], [c.r * 0.62, 0], [c.r * 0.64, c.h * 0.12]];
        for (let i = 0; i <= 12; i++) {
          const a = (Math.PI / 2) * (i / 12);
          bulb.push([c.r * 0.64 * Math.cos(a), c.h * 0.42 + c.h * 0.26 * Math.sin(a)]);
        }
        return { main: ridgedCylinder(r, collarH, 60, r * 0.015), bulb: lathe(bulb, s, 64), collarH };
      }
      default:
        return { main: new THREE.CylinderGeometry(r, r, h, 96) };
    }
  }, [c, r, h, s]);
  useEffect(() => () => Object.values(geos).forEach((g) => (g as THREE.BufferGeometry).dispose?.()), [geos]);

  const top = topMat && (
    <mesh material={topMat} position={[0, y0 + h + 0.0008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[r * 0.9, 96]} />
    </mesh>
  );

  switch (c.kind) {
    case "smooth":
      // the turned profile already starts at the cap's bottom
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0, 0]} castShadow />
          {top}
        </>
      );
    case "dropper":
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0 + (geos.collarH as number) / 2, 0]} castShadow />
          <mesh geometry={geos.bulb as THREE.BufferGeometry} material={mat} position={[0, y0 + (geos.collarH as number), 0]} castShadow />
        </>
      );
    case "pump":
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0 + h * 0.09, 0]} scale={[1, 0.18, 1]} castShadow />
          <mesh material={mat} position={[0, y0 + h * 0.45, 0]}>
            <cylinderGeometry args={[r * 0.2, r * 0.2, h * 0.6, 24]} />
          </mesh>
          <mesh material={mat} position={[0, y0 + h * 0.88, 0]} castShadow>
            <cylinderGeometry args={[r * 0.62, r * 0.62, h * 0.24, 48]} />
          </mesh>
          {/* nozzle pointing to the front */}
          <mesh material={mat} position={[0, y0 + h * 0.93, r * 0.9]} castShadow>
            <boxGeometry args={[r * 0.32, h * 0.1, r * 1.2]} />
          </mesh>
        </>
      );
    case "spray":
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0 + h * 0.1, 0]} scale={[1, 0.2, 1]} castShadow />
          <mesh material={mat} position={[0, y0 + h * 0.5, 0]} castShadow>
            <cylinderGeometry args={[r * 0.78, r * 0.85, h * 0.6, 48]} />
          </mesh>
          <mesh material={mat} position={[0, y0 + h * 0.8, 0]} scale={[1, 0.5, 1]} castShadow>
            <sphereGeometry args={[r * 0.78, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
          {/* spray hole on the front */}
          <mesh position={[0, y0 + h * 0.65, r * 0.79]}>
            <circleGeometry args={[r * 0.08, 16]} />
            <meshBasicMaterial color="#111111" />
          </mesh>
        </>
      );
    case "flip":
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0 + h / 2, 0]} castShadow />
          {/* the hinge line and a thumb tab on the front */}
          <mesh position={[0, y0 + h * 0.62, 0]}>
            <cylinderGeometry args={[r * 1.003, r * 1.003, h * 0.03, 96, 1, true]} />
            <meshBasicMaterial color="#000000" transparent opacity={0.25} />
          </mesh>
          <mesh material={mat} position={[0, y0 + h * 0.75, r * 1.02]} castShadow>
            <boxGeometry args={[r * 0.5, h * 0.12, r * 0.12]} />
          </mesh>
          {top}
        </>
      );
    default:
      return (
        <>
          <mesh geometry={geos.main} material={mat} position={[0, y0 + h / 2, 0]} castShadow />
          {top}
        </>
      );
  }
}

/**
 * Bottle body material. Clear = glass / PET you see straight through (liquid
 * shows); frosted = milky see-through; solid = opaque plastic or painted glass.
 */
export function bodyMaterial(clarity: Clarity, color: string, gloss: boolean, doubleSide = true) {
  if (clarity === "solid")
    return new THREE.MeshPhysicalMaterial({
      color,
      roughness: gloss ? 0.16 : 0.5,
      clearcoat: gloss ? 1 : 0.25,
      clearcoatRoughness: 0.08,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
  const frosted = clarity === "frosted";
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: frosted ? 0.55 : gloss ? 0.05 : 0.3,
    clearcoat: frosted ? 0.2 : 1,
    clearcoatRoughness: 0.04,
    specularIntensity: 1,
    transparent: true,
    opacity: frosted ? 0.72 : 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Any turned bottle: body (plastic or glass), wrap-around label, closure. */
export default function BottleModel({ s, capRef, shape = "pill" }: { s: number; capRef: React.RefObject<THREE.Group | null>; shape?: BottleShapeId }) {
  const size = useEditor((st) => st.size);
  const baseColor = useEditor((st) => st.baseColor);
  const finish = useEditor((st) => st.finish);
  const labelTex = useArtworkTexture(useEditor((st) => st.designArt.front ?? st.artwork.front));
  const capTex = useArtworkTexture(useEditor((st) => st.designArt.top ?? st.artwork.top));
  const neckTex = useArtworkTexture(useEditor((st) => st.designArt.back ?? st.artwork.back));
  const b = useMemo(() => bottleShape(shape, size), [shape, size]);
  const clarity = useEditor((st) => st.clarity);
  const see = clarity !== "solid"; // clear or frosted: the body is see-through

  const bodyGeo = useMemo(() => lathe(b.pts, s), [b, s]);
  const liquidGeo = useMemo(() => (see && b.liquid ? lathe(liquidOutline(b.pts, b.liquid.level), s, 96) : null), [see, b, s]);
  const labelGeo = useMemo(() => {
    // all the way round, or just the label's own width centred on the angle that ends up at the front
    const len = 2 * Math.PI * Math.min(1, b.label.arc ?? 1);
    const r = b.label.r * s * 1.004;
    return new THREE.CylinderGeometry(r, r, (b.label.top - b.label.bottom) * s, 128, 1, true, Math.PI - len / 2, len);
  }, [b, s]);

  const gloss = finish === "gloss";
  const body = useMemo(() => bodyMaterial(clarity, baseColor, gloss), [clarity, baseColor, gloss]);
  const liquid = useMemo(() => (b.liquid ? new THREE.MeshPhysicalMaterial({ color: b.liquid.color, roughness: 0.25, clearcoat: 0.5 }) : null), [b.liquid]);
  const metalCap = b.closure.kind === "crown" || b.closure.kind === "capsule" || b.closure.kind === "overcap";
  const capMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: b.capColor ?? baseColor,
        // moulded caps are shiny plastic whatever the label finish
        roughness: metalCap ? 0.25 : 0.18,
        metalness: metalCap ? 0.4 : 0,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
      }),
    [b.capColor, baseColor, metalCap]
  );
  const labelMat = useMemo(
    () =>
      labelTex
        ? new THREE.MeshPhysicalMaterial({
            map: labelTex,
            transparent: true,
            // gloss: a laminated label with a crisp highlight; matte: paper, light spread out
            roughness: gloss ? 0.18 : 0.8,
            specularIntensity: gloss ? 1 : 0.3,
            clearcoat: gloss ? 1 : 0,
            clearcoatRoughness: 0.06,
          })
        : null,
    [labelTex, gloss]
  );
  const capTopMat = useMemo(
    () => (capTex && b.capTop ? new THREE.MeshStandardMaterial({ map: capTex, transparent: true, roughness: 0.5 }) : null),
    [capTex, b.capTop]
  );
  const neck = b.neckLabel;
  const neckMat = useMemo(
    () => (neckTex && neck ? new THREE.MeshPhysicalMaterial({ map: neckTex, transparent: true, roughness: gloss ? 0.25 : 0.7, clearcoat: gloss ? 0.6 : 0 }) : null),
    [neckTex, neck, gloss]
  );
  useEffect(() => () => neckMat?.dispose(), [neckMat]);
  useEffect(() => () => [bodyGeo, liquidGeo, labelGeo].forEach((g) => g?.dispose()), [bodyGeo, liquidGeo, labelGeo]);
  useEffect(() => () => [body, liquid, capMat, labelMat, capTopMat].forEach((m) => m?.dispose()), [body, liquid, capMat, labelMat, capTopMat]);

  return (
    <>
      {liquidGeo && liquid && <mesh geometry={liquidGeo} material={liquid} />}
      <mesh geometry={bodyGeo} material={body} castShadow receiveShadow />
      {labelMat && (
        // Rotated half a turn so the label's middle faces the front and the seam is at the back
        <mesh geometry={labelGeo} material={labelMat} position={[0, ((b.label.bottom + b.label.top) / 2) * s, 0]} rotation={[0, Math.PI, 0]} />
      )}
      {neck && neckMat && (
        <mesh material={neckMat} position={[0, ((neck.bottom + neck.top) / 2) * s, 0]} rotation={[0, Math.PI, 0]}>
          <cylinderGeometry args={[neck.r * s, neck.r * s, (neck.top - neck.bottom) * s, 96, 1, true]} />
        </mesh>
      )}
      {/* The closure lives in its own group so it can come off */}
      <group ref={capRef}>
        <Closure c={b.closure} s={s} mat={capMat} topMat={capTopMat} />
      </group>
    </>
  );
}
