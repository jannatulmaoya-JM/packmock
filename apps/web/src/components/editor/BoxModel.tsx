"use client";

import { useEffect, useMemo, useRef } from "react";
import { useArtworkTexture } from "./useArtworkTexture";
import BottleModel from "./BottleModel";
import { bottleShape, squareBottle } from "@/lib/bottle";
import {
  BagModel,
  DisplayModel,
  GableModel,
  HingedModel,
  OpenBoxModel,
  PillowModel,
  PolygonModel,
  ShoulderModel,
  TaperModel,
  TubeModel,
  TwoPieceModel,
} from "./ShapedModels";
import { CanModel, CupModel, DrinkCanModel, JarModel, SqueezeTubeModel, TinModel } from "./RoundModels";
import SquareBottleModel from "./SquareBottleModel";
import GarmentModel from "./GarmentModel";
import PouchModel from "./PouchModel";
import { BlisterModel, EnvelopeModel, TakeoutModel } from "./FlatModels";
import { Dims, Mats, Panel, ShapePanel, half, holedRect, rectWithHole, useFilmMaterial } from "./parts";
import * as THREE from "three";
import { useEditor } from "@/store/editor";
import { FaceId, getBoxType } from "@/lib/boxTypes";
import {
  DRAWER_GAP,
  euroHole,
  hangHeight,
  jarParts,
  lidWindowRect,
  sceneScale,
  shoulderParts,
  standingHeight,
  tissueHole,
  tubeParts,
  windowRect,
} from "@/lib/dieline/boxes";
import { tinParts } from "@/lib/dieline/flexible";
import { sceneRegistry, setLidAngle } from "@/lib/sceneRegistry";

const MAX_LID_ANGLE = THREE.MathUtils.degToRad(110);
const BOARD_COLORS = { white: "#f3f0e8", kraft: "#c49a63" } as const;

let paperGrain: THREE.DataTexture | null = null;
/** A faint paper-fibre texture (made once, shared): breaks up the plastic-smooth highlight. */
function paperGrainTexture() {
  if (paperGrain) return paperGrain;
  const n = 256;
  const data = new Uint8Array(n * n * 4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    // fine speckle plus short horizontal fibres
    const v = 200 + rnd() * 40 + (rnd() < 0.04 ? 15 : 0);
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  paperGrain = new THREE.DataTexture(data, n, n);
  paperGrain.wrapS = paperGrain.wrapT = THREE.RepeatWrapping;
  paperGrain.repeat.set(6, 6);
  paperGrain.needsUpdate = true;
  return paperGrain;
}

/**
 * Printed outside material for one face. Matte = uncoated paperboard: rough, a weak broad
 * highlight and a little fibre texture, so it reads as card, not plastic. Gloss = laminated
 * board: a thin clear coat over the same paper.
 */
function useOuterMaterial(face: FaceId) {
  // A baked design wins over a quick per-face upload
  const url = useEditor((s) => s.designArt[face] ?? s.artwork[face]);
  const baseColor = useEditor((s) => s.baseColor);
  const finish = useEditor((s) => s.finish);
  const map = useArtworkTexture(url);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: map ? "#ffffff" : baseColor,
        map,
        // matte paper scatters light: no sheen (that satin rim reads as plastic), a weak broad highlight
        roughness: finish === "gloss" ? 0.5 : 1,
        roughnessMap: paperGrainTexture(),
        bumpMap: paperGrainTexture(),
        bumpScale: finish === "gloss" ? 0.15 : 0.8,
        specularIntensity: finish === "gloss" ? 0.55 : 0.12,
        clearcoat: finish === "gloss" ? 0.35 : 0,
        clearcoatRoughness: 0.28,
        envMapIntensity: finish === "gloss" ? 0.85 : 0.4,
        side: THREE.FrontSide,
      }),
    [map, baseColor, finish]
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

type LiddedProps = {
  m: Mats;
  d: Dims;
  tuck: number;
  /** Height of a lid front flap that folds down outside the front wall (0 = tuck flap inside) */
  lidFlap: number;
  hasWindow: boolean;
  lidWindow: boolean;
  /** Oval tissue opening in the lid (no film) */
  tissue?: boolean;
  /** Hang tab above the back wall; the lid then hinges at the front */
  hang?: { h: number; hole: [number, number][] } | null;
  hingeRef: React.RefObject<THREE.Group | null>;
};

type Rect = { x: number; y: number; w: number; h: number; r: number };
const scaleRect = (r: Rect, s: number): Rect => ({ x: r.x * s, y: r.y * s, w: r.w * s, h: r.h * s, r: r.r * s });

/** Tuck end, mailer, pizza and cake boxes: four walls + bottom, lid hinged on the back edge. Optional windows. */
function LiddedBox({ m, d, tuck, lidFlap, hasWindow, lidWindow, tissue, hang, hingeRef }: LiddedProps) {
  const { W, D, H, t, s } = d;
  const film = useFilmMaterial();
  const tissueMat = useMemo(() => new THREE.MeshStandardMaterial({ color: "#fbfbf8", roughness: 1 }), []);
  useEffect(() => () => tissueMat.dispose(), [tissueMat]);
  const win = useMemo(() => (hasWindow ? scaleRect(windowRect(W / s, H / s), s) : null), [hasWindow, W, H, s]);
  const frontShape = useMemo(() => (win ? holedRect(W, H, win) : null), [W, H, win]);
  const lidWin = useMemo(
    () => (tissue ? scaleRect(tissueHole(W / s, D / s), s) : lidWindow ? scaleRect(lidWindowRect(W / s, D / s), s) : null),
    [tissue, lidWindow, W, D, s]
  );
  const lidShape = useMemo(() => (lidWin ? holedRect(W, D, lidWin) : null), [W, D, lidWin]);
  // When the lid flap covers the whole front wall, the wall under it stays plain
  const plainFront = lidFlap >= H * 0.9;
  const tabShape = useMemo(() => (hang ? rectWithHole(W, hang.h, hang.hole) : null), [hang, W]);

  return (
    <>
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      {frontShape && win ? (
        <>
          <ShapePanel shape={frontShape} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
          {/* clear film glued behind the window */}
          <mesh position={[0, H - (win.y + win.h / 2), D / 2 - t * 1.6]} material={film}>
            <planeGeometry args={[win.w + 2 * t, win.h + 2 * t]} />
          </mesh>
        </>
      ) : (
        <Panel w={W} h={H} t={t} outer={plainFront ? m.inner : m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
      )}
      <Panel w={W} h={H} t={t} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.right} inner={m.inner} position={[W / 2 - t / 2, H / 2, 0]} rotation={[0, half, 0]} />
      <Panel w={D - 2 * t} h={H} t={t} outer={m.left} inner={m.inner} position={[-W / 2 + t / 2, H / 2, 0]} rotation={[0, -half, 0]} />
      {hang && tabShape ? (
        // A hang tab stands up from the back wall, so the lid hinges at the front instead
        <>
          <ShapePanel shape={tabShape} t={t} outer={m.back} inner={m.inner} position={[0, H + hang.h / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
          <group position={[0, H, D / 2]} rotation={[0, Math.PI, 0]}>
            <group ref={hingeRef}>
              {/* turned so the artwork's top still points to the back */}
              <Panel w={W} h={D} t={t} outer={m.top} inner={m.inner} position={[0, t / 2, D / 2]} rotation={[-half, 0, Math.PI]} />
              {tuck > 0 && <Panel w={W - 4 * t} h={tuck} t={t * 0.8} outer={m.inner} inner={m.inner} position={[0, -tuck / 2, D - t * 1.6]} />}
            </group>
          </group>
        </>
      ) : (
        <group position={[0, H, -D / 2]} ref={hingeRef}>
          {lidShape && lidWin ? (
            <>
              <ShapePanel shape={lidShape} t={t} outer={m.top} inner={m.inner} position={[0, t / 2, D / 2]} rotation={[-half, 0, 0]} />
              {tissue ? (
                // a tissue puffing out of the opening
                <mesh position={[0, t, D / 2]} scale={[lidWin.w * 0.3, lidWin.h * 0.8, lidWin.h * 0.16]} material={tissueMat} castShadow>
                  <sphereGeometry args={[1, 32, 16]} />
                </mesh>
              ) : (
                <mesh position={[0, -t * 0.6, D / 2]} rotation={[-half, 0, 0]} material={film}>
                  <planeGeometry args={[lidWin.w + 2 * t, lidWin.h + 2 * t]} />
                </mesh>
              )}
            </>
          ) : (
            <Panel w={W} h={D} t={t} outer={m.top} inner={m.inner} position={[0, t / 2, D / 2]} rotation={[-half, 0, 0]} />
          )}
          {lidFlap > 0 ? (
            // Lid front flap folds down over the outside of the front wall
            <Panel w={W} h={lidFlap} t={t} outer={m.front} inner={m.inner} position={[0, t - lidFlap / 2, D + t / 2]} />
          ) : (
            tuck > 0 && <Panel w={W - 4 * t} h={tuck} t={t * 0.8} outer={m.inner} inner={m.inner} position={[0, -tuck / 2, D - t * 1.6]} />
          )}
        </group>
      )}
    </>
  );
}

/** Drawer box: a sleeve open at the left and right, with a tray that slides out to the right. Without the tray it is a plain sleeve. */
function DrawerBox({ m, d, trayRef, withTray = true }: { m: Mats; d: Dims; trayRef: React.RefObject<THREE.Group | null>; withTray?: boolean }) {
  const { W, D, H, t, s } = d;
  const c = DRAWER_GAP * s;
  const Wt = W - c, Dt = D - 2 * t - 2 * c, Ht = H - 2 * t - 2 * c;
  return (
    <>
      {/* Sleeve */}
      <Panel w={W} h={D} t={t} outer={m.top} inner={m.inner} position={[0, H - t / 2, 0]} rotation={[-half, 0, 0]} />
      <Panel w={W} h={D} t={t} outer={m.bottom} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
      <Panel w={W} h={H - 2 * t} t={t} outer={m.front} inner={m.inner} position={[0, H / 2, D / 2 - t / 2]} />
      <Panel w={W} h={H - 2 * t} t={t} outer={m.back} inner={m.inner} position={[0, H / 2, -D / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
      {/* Tray — its two ends show through the sleeve openings */}
      <group ref={trayRef} position={[0, t + c, 0]} visible={withTray}>
        <Panel w={Wt} h={Dt} t={t} outer={m.inner} inner={m.inner} position={[0, t / 2, 0]} rotation={[half, 0, 0]} />
        <Panel w={Wt} h={Ht} t={t} outer={m.inner} inner={m.inner} position={[0, Ht / 2, Dt / 2 - t / 2]} />
        <Panel w={Wt} h={Ht} t={t} outer={m.inner} inner={m.inner} position={[0, Ht / 2, -Dt / 2 + t / 2]} rotation={[0, Math.PI, 0]} />
        <Panel w={Dt - 2 * t} h={Ht} t={t} outer={m.right} inner={m.inner} position={[Wt / 2 - t / 2, Ht / 2, 0]} rotation={[0, half, 0]} />
        <Panel w={Dt - 2 * t} h={Ht} t={t} outer={m.left} inner={m.inner} position={[-Wt / 2 + t / 2, Ht / 2, 0]} rotation={[0, -half, 0]} />
      </group>
    </>
  );
}

export default function BoxModel() {
  const boxTypeId = useEditor((s) => s.boxType);
  const size = useEditor((s) => s.size);
  const board = useEditor((s) => s.board);
  const lidOpen = useEditor((s) => s.lidOpen);
  const boxType = getBoxType(boxTypeId);
  const hingeRef = useRef<THREE.Group>(null);
  const trayRef = useRef<THREE.Group>(null);
  const capRef = useRef<THREE.Group>(null);
  // models with several moving parts hand over their own "open by v" function
  const openFnRef = useRef<((v: number) => void) | null>(null);

  const front = useOuterMaterial("front");
  const back = useOuterMaterial("back");
  const left = useOuterMaterial("left");
  const right = useOuterMaterial("right");
  const top = useOuterMaterial("top");
  const bottom = useOuterMaterial("bottom");
  const inner = useMemo(() => new THREE.MeshStandardMaterial({ color: BOARD_COLORS[board], roughness: 0.92 }), [board]);
  useEffect(() => () => inner.dispose(), [inner]);
  const m: Mats = { front, back, left, right, top, bottom, inner };
  const thickness = useEditor((st) => st.thickness);

  // Real millimetres → scene units, measured against the type's default size,
  // so changing one side grows only that side (see sceneScale).
  const model = boxType.model;
  const bottleId = boxType.bottle ?? "pill";
  const squareId = boxType.squareBottle ?? "whiskey";
  // Gable boxes stand taller than their walls: roof + handle
  const tall = standingHeight(boxTypeId, size);
  const s = sceneScale(boxTypeId, size);
  // The walls are as thick as the chosen board (folding card ≈ 0.4 mm, E-flute ≈ 1.5 mm), not a
  // fixed 1.5 mm — a thick wall on a carton reads as foam or PVC board. 0.35 mm at the least so
  // "ignore thickness" still draws a wall.
  const d: Dims = { W: size.width * s, D: size.depth * s, H: size.height * s, t: Math.max(Math.max(thickness, 0.35) * s, 0.003), s };
  const tuck = Math.min(d.D * boxType.tuckRatio, d.H * 0.6);

  // Tell the exporter how to open this box, and follow the slider
  useEffect(() => {
    const slide = (d.W - DRAWER_GAP * s) * 0.75;
    const capLift = Math.min(bottleShape(bottleId, size).closure.h, size.height * 0.45) * s * 1.4;
    const tubeLift = tubeParts(size).lidH * s * 1.5;
    sceneRegistry.current.applyOpen = (v: number) => {
      if (model === "squarebottle") {
        // cork or cap lifts straight up
        if (capRef.current) capRef.current.position.y = v * squareBottle(squareId, size).closure.h * s * 1.3;
      } else if (model === "tin") {
        // lift clear of the body, then a little more
        if (capRef.current) capRef.current.position.y = v * (tinParts(size).lidH + 12) * s * 1.3;
      } else if (model === "cup") {
        // tub lid lifts and tips back
        if (capRef.current) {
          capRef.current.position.y = v * size.height * s * 0.45;
          capRef.current.position.z = -v * size.width * s * 0.25;
          capRef.current.rotation.x = -v * 0.5;
        }
      } else if (model === "jar") {
        // unscrew one and a half turns while lifting
        if (capRef.current) {
          capRef.current.position.y = v * jarParts(size).lidH * s * 1.1;
          capRef.current.rotation.y = -v * Math.PI * 3;
        }
      } else if (model === "shoulder") {
        if (hingeRef.current) {
          hingeRef.current.position.y = v * shoulderParts(size).lid * s * 1.1;
          hingeRef.current.rotation.x = -v * 0.25;
        }
      } else if (model === "bottle") {
        // unscrew: two turns while lifting
        if (capRef.current) {
          capRef.current.position.y = v * capLift;
          capRef.current.rotation.y = -v * Math.PI * 4;
        }
      } else if (model === "takeout") {
        openFnRef.current?.(v);
      } else if (model === "envelope") {
        // the closing flap swings up and over to the back
        if (hingeRef.current) hingeRef.current.rotation.x = v * Math.PI * 0.92;
      } else if (model === "drawer") {
        if (trayRef.current) trayRef.current.position.x = v * slide;
      } else if (model === "tube") {
        // the lid lifts straight off
        if (hingeRef.current) hingeRef.current.position.y = v * tubeLift;
      } else if (model === "twopiece") {
        // lift the lid straight up, then tip it back a little
        if (hingeRef.current) {
          hingeRef.current.position.y = v * d.H * 0.9;
          hingeRef.current.rotation.x = -v * 0.35;
        }
      } else if (hingeRef.current) {
        hingeRef.current.rotation.x = -v * MAX_LID_ANGLE;
      }
    };
    setLidAngle(lidOpen);
  }, [lidOpen, model, d.W, d.H, s, size, bottleId, squareId]);

  // Hang tab with its euro hole, in scene units
  const hangTab = boxType.hangTab;
  const hang = useMemo(() => {
    if (!hangTab) return null;
    const Ht = hangHeight(size);
    const hole = euroHole(size.width / 2, Ht * 0.45, size.width).map(([x, y]) => [x * s, y * s] as [number, number]);
    return { h: Ht * s, hole };
  }, [hangTab, size, s]);

  const body = () => {
    switch (model) {
      case "bottle":
        return <BottleModel s={s} capRef={capRef} shape={boxType.bottle} />;
      case "squarebottle":
        return <SquareBottleModel s={s} capRef={capRef} kind={boxType.squareBottle ?? "whiskey"} />;
      case "squeeze":
        return <SqueezeTubeModel m={m} d={d} mm={size} />;
      case "garment":
        return <GarmentModel m={m} d={d} mm={size} kind={boxType.garment ?? "tshirt"} />;
      case "drawer":
        return <DrawerBox m={m} d={d} trayRef={trayRef} />;
      case "pillow":
        return <PillowModel m={m} d={d} mm={size} />;
      case "gable":
        return <GableModel m={m} d={d} mm={size} withWindow={!!boxType.window} />;
      case "polygon":
        return <PolygonModel m={m} d={d} n={boxType.sides ?? 6} hingeRef={hingeRef} />;
      case "tray":
        return <OpenBoxModel m={m} d={d} />;
      case "sleeve":
        return <DrawerBox m={m} d={d} trayRef={trayRef} withTray={false} />;
      case "tube":
        return <TubeModel m={m} d={d} mm={size} lidRef={hingeRef} />;
      case "cup":
        return <CupModel m={m} d={d} mm={size} sleeveOnly={boxType.sleeveOnly} lid={boxType.cupLid} capRef={capRef} />;
      case "pouch":
        return <PouchModel m={m} d={d} mm={size} kind={boxType.pouch ?? "standup"} />;
      case "drinkcan":
        return <DrinkCanModel m={m} d={d} mm={size} />;
      case "tin":
        return <TinModel m={m} d={d} mm={size} capRef={capRef} />;
      case "taper":
        return <TaperModel m={m} d={d} mm={size} kind={boxType.taper ?? "popcorn"} />;
      case "hinged":
        return <HingedModel m={m} d={d} mm={size} lidShare={boxType.lidShare ?? 0.5} lidRef={hingeRef} />;
      case "bag":
        return <BagModel m={m} d={d} mm={size} style={boxType.bagStyle} />;
      case "shoulder":
        return <ShoulderModel m={m} d={d} mm={size} lidRef={hingeRef} />;
      case "can":
        return <CanModel m={m} d={d} mm={size} />;
      case "jar":
        return <JarModel m={m} d={d} mm={size} capRef={capRef} />;
      case "twopiece":
        return <TwoPieceModel m={m} d={d} mm={size} lidRef={hingeRef} />;
      case "display":
        return <DisplayModel m={m} d={d} />;
      case "envelope":
        return <EnvelopeModel m={m} d={d} mm={size} flapRef={hingeRef} />;
      case "blister":
        return <BlisterModel m={m} d={d} mm={size} />;
      case "takeout":
        return <TakeoutModel m={m} d={d} mm={size} openRef={openFnRef} />;
      default:
        return (
          <LiddedBox
            m={m}
            d={d}
            tuck={tuck}
            lidFlap={model === "mailer" ? (boxType.lidFlapRatio ?? 1) * d.H : 0}
            hasWindow={!!boxType.window}
            lidWindow={!!boxType.lidWindow}
            tissue={!!boxType.tissue}
            hang={hang}
            hingeRef={hingeRef}
          />
        );
    }
  };

  return (
    <group
      ref={(g) => {
        sceneRegistry.current.root = g;
      }}
    >
      {/* Bottom of the box sits at y = 0 inside this group; the group centres it. */}
      <group position={[0, (-tall * s) / 2, 0]}>{body()}</group>
    </group>
  );
}
