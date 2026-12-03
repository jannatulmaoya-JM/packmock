"use client";

import { useEffect } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { useEditor } from "@/store/editor";
import { sceneRegistry } from "@/lib/sceneRegistry";
import BoxModel from "./BoxModel";
import { sceneScale, standingHeight } from "@/lib/dieline/boxes";

/** Hands the renderer, scene and camera to the exporter. */
function RegistryBridge() {
  const { gl, scene, camera, setFrameloop, advance, get } = useThree();
  useEffect(() => {
    Object.assign(sceneRegistry.current, { gl, scene, camera, setFrameloop, advance, getState: get });
  }, [gl, scene, camera, setFrameloop, advance, get]);
  return null;
}

/** The Light slider (Preview) sets how bright the whole studio renders. */
function Exposure() {
  const get = useThree((s) => s.get);
  const light = useEditor((s) => s.light);
  useEffect(() => {
    // read the renderer from the store (not a hook value) so it can be set
    const { gl, invalidate } = get();
    gl.toneMappingExposure = light;
    invalidate();
  }, [get, light]);
  return null;
}

/**
 * Studio lighting built from light panels — no files to download. A big soft key from the
 * camera side keeps labels bright; two tall strip lights either side give glossy surfaces the
 * long white highlight a product photo has (matte surfaces just spread it out).
 */
function Studio() {
  return (
    <Environment resolution={512}>
      <Lightformer form="rect" intensity={1.8} position={[0, 5, 2]} scale={[10, 4, 1]} />
      <Lightformer form="rect" intensity={0.8} position={[1.5, 1.5, 7]} scale={[8, 5, 1]} />
      <Lightformer form="rect" intensity={5} position={[-3.6, 1.2, 2.4]} scale={[0.35, 8, 1]} />
      <Lightformer form="rect" intensity={4} position={[-4.5, 1, -1.2]} scale={[0.8, 8, 1]} />
      <Lightformer form="rect" intensity={3} position={[1.6, 1, -4.5]} scale={[0.8, 8, 1]} />
      <Lightformer form="rect" intensity={1.1} position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer form="rect" intensity={1.1} position={[5, 1, -2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
      <Lightformer form="ring" intensity={1.5} position={[2, 3, -4]} scale={2} />
    </Environment>
  );
}

export default function Scene() {
  const background = useEditor((s) => s.background);
  const autoRotate = useEditor((s) => s.autoRotate);
  const exporting = useEditor((s) => s.exporting);
  const size = useEditor((s) => s.size);
  const boxType = useEditor((s) => s.boxType);
  const tall = standingHeight(boxType, size);
  const floorY = -(tall * sceneScale(boxType, size)) / 2;

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [3.4, 2.3, 4.4], fov: 32, near: 0.05, far: 100 }}
      gl={{ preserveDrawingBuffer: true, antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping }}
    >
      <color attach="background" args={[background]} />
      <RegistryBridge />
      <Exposure />
      <ambientLight intensity={0.45} />
      <directionalLight position={[4, 6, 5]} intensity={1.5} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight position={[-4, 2, 4]} intensity={0.25} />
      <Studio />
      <BoxModel />
      <ContactShadows position={[0, floorY - 0.002, 0]} opacity={0.6} scale={8} blur={2} far={3} />
      <OrbitControls
        makeDefault
        enableDamping
        autoRotate={autoRotate && !exporting}
        autoRotateSpeed={1.6}
        minDistance={2}
        maxDistance={12}
        enabled={!exporting}
      />
    </Canvas>
  );
}
