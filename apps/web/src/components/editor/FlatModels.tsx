"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { Dims, Mats, Panel, ShapePanel, half, polyShape, useBandMaterials } from "./parts";
import { blisterParts, envelopeBottomFlap, envelopeParts, envelopeTopFlap, takeoutParts } from "@/lib/dieline/cards";
import { useEditor } from "@/store/editor";
import { euroHole, roundRect } from "@/lib/dieline/boxes";

type Size = { width: number; depth: number; height: number };
type P = [number, number];

/**
 * Envelope standing upright, front facing the camera. The back shows the glued
 * bottom flap; the closing flap hinges on the top edge and swings up and back.
 */
export function EnvelopeModel({ m, d, mm, flapRef }: { m: Mats; d: Dims; mm: Size; flapRef: React.RefObject<THREE.Group | null> }) {
  const { W, H, s } = d;
  const tt = Math.max(0.4 * s, 0.003);
  const p = envelopeParts(mm);
  // sheet (mm, y down) → shape seen from the back (scene units, y up); the panels are then turned half a turn
  const bottom = useMemo(
    () => polyShape(envelopeBottomFlap(mm.width, mm.height, p.bottom).map(([x, y]) => [(mm.width / 2 - x) * s, (y - mm.height) * s] as P)),
    [mm.width, mm.height, p.bottom, s]
  );
  const top = useMemo(() => polyShape(envelopeTopFlap(mm.width, p.top).map(([x, y]) => [(mm.width / 2 - x) * s, y * s] as P)), [mm.width, p.top, s]);
  return (
    <group>
      <Panel w={W} h={H} t={tt} outer={m.front} inner={m.inner} position={[0, H / 2, tt]} />
      {/* side flaps showing between the bottom and closing flaps */}
      <Panel w={W} h={H} t={tt} outer={m.left} inner={m.inner} position={[0, H / 2, 0]} rotation={[0, Math.PI, 0]} />
      <ShapePanel shape={bottom} t={tt} outer={m.back} inner={m.inner} position={[0, 0, -tt]} rotation={[0, Math.PI, 0]} />
      <group ref={flapRef} position={[0, H, -tt * 2]}>
        <ShapePanel shape={top} t={tt} outer={m.top} inner={m.inner} rotation={[0, Math.PI, 0]} />
      </group>
    </group>
  );
}

/** Flat outline with holes, all given on the sheet (mm, y down, from the card's top-left). */
function cardShape(w: number, h: number, holes: P[][], s: number, mirror: boolean) {
  const map = ([x, y]: P): P => [(mirror ? w / 2 - x : x - w / 2) * s, (h / 2 - y) * s];
  const sh = polyShape([[0, 0], [w, 0], [w, h], [0, h]].map((q) => map(q as P)));
  for (const hole of holes) {
    // drop the repeated closing point: the triangulator can bridge across a hole that has one
    const last = hole[hole.length - 1], pts = Math.hypot(last[0] - hole[0][0], last[1] - hole[0][1]) < 1e-6 ? hole.slice(0, -1) : hole;
    const path = new THREE.Path();
    pts.map(map).forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    sh.holes.push(path);
  }
  return sh;
}

/** Blister card: two card layers with the bubble's flange between them, hanging hole at the top. */
export function BlisterModel({ m, d, mm }: { m: Mats; d: Dims; mm: Size }) {
  const { H, s } = d;
  const tt = Math.max(0.5 * s, 0.003);
  const b = blisterParts(mm);
  const win = b.win;
  const shapes = useMemo(() => {
    const hole = euroHole(mm.width / 2, b.hangY, mm.width) as P[];
    const windowCut = roundRect(win.x, win.y, win.w, win.h, win.r) as P[];
    return {
      front: cardShape(mm.width, mm.height, [hole, windowCut], s, false),
      back: cardShape(mm.width, mm.height, [hole], s, true),
    };
  }, [mm.width, mm.height, b.hangY, win.x, win.y, win.w, win.h, win.r, s]);

  const plastic = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.22,
        roughness: 0.04,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );
  useEffect(() => () => plastic.dispose(), [plastic]);

  // window centre in scene units, from the card centre
  const cx = (win.x + win.w / 2 - mm.width / 2) * s;
  const cy = (mm.height / 2 - (win.y + win.h / 2)) * s;
  const bd = b.bubble.d * s;
  const radius = Math.min(6 * s, bd * 0.45, b.bubble.w * s * 0.2);
  return (
    <group position={[0, H / 2, 0]}>
      <ShapePanel shape={shapes.front} t={tt} outer={m.front} inner={m.inner} position={[0, 0, tt]} />
      <ShapePanel shape={shapes.back} t={tt} outer={m.back} inner={m.inner} position={[0, 0, -tt]} rotation={[0, Math.PI, 0]} />
      {/* flange caught between the layers, and the bubble standing proud of the front */}
      <mesh material={plastic} position={[cx, cy, 0]}>
        <boxGeometry args={[(win.w + b.flange * 2) * s, (win.h + b.flange * 2) * s, tt * 0.5]} />
      </mesh>
      <RoundedBox args={[b.bubble.w * s, b.bubble.h * s, bd]} radius={radius} smoothness={4} material={plastic} position={[cx, cy, tt * 1.5 + bd / 2 - radius * 0.5]} />
      {/* a plain stand-in product inside, so the bubble reads */}
      <RoundedBox
        args={[b.bubble.w * s * 0.6, b.bubble.h * s * 0.72, bd * 0.6]}
        radius={radius * 0.6}
        smoothness={3}
        position={[cx, cy, tt * 1.5 + bd * 0.3]}
        castShadow
      >
        <meshStandardMaterial color="#c9ced6" roughness={0.45} metalness={0.1} />
      </RoundedBox>
    </group>
  );
}

/**
 * Chinese takeout pail: the popcorn box's flared walls, a top flap hinged on
 * each wall (side flaps fold in first, a hair lower), and a wire handle.
 * Each wall's image holds its flap on top, so wall and flap share one band each.
 * `openRef` gets the function that sets the flaps for an open amount 0..1.
 */
export function TakeoutModel({ m, d, mm, openRef }: { m: Mats; d: Dims; mm: Size; openRef: React.RefObject<((v: number) => void) | null> }) {
  const { t, s } = d;
  const p = takeoutParts(mm);
  const Wb = p.Wb * s, Db = p.Db * s, Wt = p.Wt * s, Dt = p.Dt * s, hF = p.hF * s, hS = p.hS * s;
  const fd = p.fd * s, tab = p.tab * s, tabW = p.tabW * s, fs = p.fs * s, c = p.chamfer * s;
  const k = Math.min(p.fs * 0.7, p.Dt * 0.3) * s;
  const aF = Math.atan2(p.oy, p.H), aS = Math.atan2(p.ox, p.H); // how far the walls lean out

  const shapes = useMemo(() => {
    const wall = (b: number, top: number, h: number) => polyShape([[-b / 2, 0], [b / 2, 0], [top / 2, h], [-top / 2, h]]);
    const hw = Wt / 2, n = 3 * s;
    return {
      fb: wall(Wb, Wt, hF),
      side: wall(Db, Dt, hS),
      front: polyShape([[-hw, 0], [hw, 0], [hw - c, fd], [tabW / 2, fd], [tabW / 2 - n, fd + tab], [-tabW / 2 + n, fd + tab], [-tabW / 2, fd], [-hw + c, fd]]),
      back: polyShape([[-hw, 0], [hw, 0], [hw - c, fd], [-hw + c, fd]]),
      flapS: polyShape([[-Dt / 2, 0], [Dt / 2, 0], [Dt / 2 - k, fs], [-Dt / 2 + k, fs]]),
    };
  }, [Wb, Wt, hF, Db, Dt, hS, fd, tab, tabW, fs, c, k, s]);

  // each face image: flap band on top, wall band below
  const fF = (p.fd + p.tab) / (p.hF + p.fd + p.tab), bF = p.fd / (p.hF + p.fd), sF = p.fs / (p.hS + p.fs);
  const [fW, fFl, bW, bFl, rW, rFl, lW, lFl] = useBandMaterials([
    { mat: m.front, top: fF, bottom: 1 },
    { mat: m.front, top: 0, bottom: fF },
    { mat: m.back, top: bF, bottom: 1 },
    { mat: m.back, top: 0, bottom: bF },
    { mat: m.right, top: sF, bottom: 1 },
    { mat: m.right, top: 0, bottom: sF },
    { mat: m.left, top: sF, bottom: 1 },
    { mat: m.left, top: 0, bottom: sF },
  ]);

  const fRef = useRef<THREE.Group>(null), bRef = useRef<THREE.Group>(null);
  const rRef = useRef<THREE.Group>(null), lRef = useRef<THREE.Group>(null);
  useEffect(() => {
    const set = (v: number) => {
      const shut = 1 - v, out = 0.3 * v; // open = flaps lean out a little
      // the front flap rides a touch high so its tab lies over the back flap
      if (fRef.current) fRef.current.rotation.x = -(half + aF - 0.03) * shut + out;
      if (bRef.current) bRef.current.rotation.x = -(half + aF) * shut + out;
      // side flaps fold first and sit a touch lower
      if (rRef.current) rRef.current.rotation.z = (half + aS + 0.06) * shut - out;
      if (lRef.current) lRef.current.rotation.z = -(half + aS + 0.06) * shut + out;
    };
    openRef.current = set;
    set(useEditor.getState().lidOpen);
    return () => {
      openRef.current = null;
    };
  }, [openRef, aF, aS]);

  // wire handle: hooked into the side walls near the top, arching over the middle
  const wire = useMemo(() => {
    const ya = p.H * 0.82 * s;
    const xa = Wb / 2 + p.ox * 0.82 * s + t;
    const top = (p.H + p.rise) * s;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = (Math.PI * i) / 24;
      pts.push(new THREE.Vector3(xa * Math.cos(a), ya + (top - ya) * Math.sin(a), 0));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, Math.max(1.1 * s, 0.004), 8, false);
  }, [p.H, p.ox, p.rise, Wb, s, t]);
  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b9bec5", metalness: 0.85, roughness: 0.3 }), []);
  useEffect(() => () => wire.dispose(), [wire]);
  useEffect(() => () => metal.dispose(), [metal]);

  return (
    <>
      <Panel w={Wb} h={Db} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <group position={[0, 0, Db / 2]} rotation={[aF, 0, 0]}>
        <ShapePanel shape={shapes.fb} t={t} outer={fW} inner={m.inner} position={[0, 0, -t / 2]} />
        <group ref={fRef} position={[0, hF, -t / 2]}>
          <ShapePanel shape={shapes.front} t={t} outer={fFl} inner={m.inner} />
        </group>
      </group>
      <group position={[0, 0, -Db / 2]} rotation={[-aF, Math.PI, 0]}>
        <ShapePanel shape={shapes.fb} t={t} outer={bW} inner={m.inner} position={[0, 0, -t / 2]} />
        <group ref={bRef} position={[0, hF, -t / 2]}>
          <ShapePanel shape={shapes.back} t={t} outer={bFl} inner={m.inner} />
        </group>
      </group>
      <group position={[Wb / 2, 0, 0]} rotation={[0, 0, -aS]}>
        <ShapePanel shape={shapes.side} t={t} outer={rW} inner={m.inner} position={[-t / 2, 0, 0]} rotation={[0, half, 0]} />
        <group ref={rRef} position={[-t / 2, hS, 0]}>
          <ShapePanel shape={shapes.flapS} t={t} outer={rFl} inner={m.inner} rotation={[0, half, 0]} />
        </group>
      </group>
      <group position={[-Wb / 2, 0, 0]} rotation={[0, 0, aS]}>
        <ShapePanel shape={shapes.side} t={t} outer={lW} inner={m.inner} position={[t / 2, 0, 0]} rotation={[0, -half, 0]} />
        <group ref={lRef} position={[t / 2, hS, 0]}>
          <ShapePanel shape={shapes.flapS} t={t} outer={lFl} inner={m.inner} rotation={[0, -half, 0]} />
        </group>
      </group>
      <mesh geometry={wire} material={metal} castShadow />
    </>
  );
}
