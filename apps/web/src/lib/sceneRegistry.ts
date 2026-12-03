import type { Camera, Group, Scene, WebGLRenderer } from "three";
import type { RootState } from "@react-three/fiber";

/**
 * Live handles to the 3D scene, filled in by the canvas.
 * The exporter uses these to render images and video frames
 * at any size, frame by frame.
 */
export type SceneHandles = {
  gl: WebGLRenderer;
  scene: Scene;
  camera: Camera;
  setFrameloop: RootState["setFrameloop"];
  /** Runs one frame (all useFrame hooks + render) while the loop is paused */
  advance: RootState["advance"];
  getState: () => RootState;
  /** Root group of the box — rotate it for turntable shots */
  root: Group | null;
  /** Set by the active 3D model: 0 = closed, 1 = fully open (lid or drawer) */
  applyOpen: ((open01: number) => void) | null;
};

export const sceneRegistry: { current: Partial<SceneHandles> } = { current: {} };

/** Open or close whatever the current box is (lid, drawer…). */
export const setLidAngle = (open01: number) => sceneRegistry.current.applyOpen?.(open01);
