import * as THREE from "three";
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { sceneRegistry, setLidAngle } from "./sceneRegistry";
import { useEditor } from "@/store/editor";

export type Resolution = { label: string; width: number; height: number };

export const IMAGE_SIZES: Resolution[] = [
  { label: "HD 1920×1080", width: 1920, height: 1080 },
  { label: "Square 2048×2048", width: 2048, height: 2048 },
  { label: "4K 3840×2160", width: 3840, height: 2160 },
];

export const VIDEO_SIZES: Resolution[] = [
  { label: "720p", width: 1280, height: 720 },
  { label: "1080p", width: 1920, height: 1080 },
  { label: "Square 1080", width: 1080, height: 1080 },
  { label: "Vertical 1080×1920", width: 1080, height: 1920 },
  { label: "4K", width: 3840, height: 2160 },
];

export type VideoAnimation = "spin" | "open" | "showcase";

export const ANIMATIONS: { id: VideoAnimation; label: string }[] = [
  { id: "spin", label: "360° spin" },
  { id: "open", label: "Open & close" },
  { id: "showcase", label: "Spin + open" },
];

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Pause the live view, resize the renderer to the export size,
 * run `work`, then put everything back the way it was.
 */
async function withRenderSize<T>(
  width: number,
  height: number,
  opts: { transparent?: boolean },
  work: (h: { renderAt: (timeMs: number) => void; canvas: HTMLCanvasElement }) => Promise<T>
): Promise<T> {
  const r = sceneRegistry.current;
  if (!r.gl || !r.scene || !r.camera || !r.advance || !r.setFrameloop || !r.getState) {
    throw new Error("The 3D view is not ready yet.");
  }
  const { gl, scene, advance, setFrameloop, getState } = r;
  const camera = r.camera as THREE.PerspectiveCamera;
  const root = r.root;
  const prev = {
    rotY: root?.rotation.y ?? 0,
    background: scene.background,
    aspect: camera.aspect,
    lid: useEditor.getState().lidOpen,
  };

  useEditor.getState().setExporting(true);
  setFrameloop("never");
  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (opts.transparent) {
      scene.background = null;
      gl.setClearColor(0x000000, 0);
    }
    return await work({ renderAt: (t) => advance(t, true), canvas: gl.domElement });
  } finally {
    // Restore the live view
    if (root) root.rotation.y = prev.rotY;
    setLidAngle(prev.lid);
    scene.background = prev.background;
    const { size, viewport } = getState();
    gl.setPixelRatio(viewport.dpr);
    gl.setSize(size.width, size.height, false);
    camera.aspect = prev.aspect;
    camera.updateProjectionMatrix();
    setFrameloop("always");
    useEditor.getState().setExporting(false);
  }
}

/** Render one still image (PNG) of the current view. */
export async function exportImage(res: Resolution, transparent: boolean) {
  const blob = await withRenderSize(res.width, res.height, { transparent }, async ({ renderAt, canvas }) => {
    renderAt(performance.now());
    renderAt(performance.now()); // second pass lets contact shadows settle
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create image"))), "image/png")
    );
  });
  downloadBlob(blob, `packaging-${res.width}x${res.height}.png`);
}

/** Box pose for a moment in the animation (p goes 0 → 1). */
function poseAt(anim: VideoAnimation, p: number) {
  switch (anim) {
    case "spin":
      return { spin: p * Math.PI * 2, lid: 0 };
    case "open": {
      // hold closed → open → hold open → close
      const lid = p < 0.15 ? 0 : p < 0.45 ? smooth((p - 0.15) / 0.3) : p < 0.7 ? 1 : smooth(1 - (p - 0.7) / 0.3);
      return { spin: Math.sin(p * Math.PI * 2) * 0.35, lid: clamp01(lid) };
    }
    case "showcase": {
      const lid = p < 0.35 ? 0 : p < 0.55 ? smooth((p - 0.35) / 0.2) : p < 0.75 ? 1 : smooth(1 - (p - 0.75) / 0.2);
      return { spin: smooth(p) * Math.PI * 2, lid: clamp01(lid) };
    }
  }
}

/** Find an H.264 setting this browser can encode at this size. */
async function pickCodec(width: number, height: number, fps: number) {
  if (typeof VideoEncoder === "undefined") return null;
  const bitrate = Math.round(width * height * fps * 0.12);
  for (const codec of ["avc1.640033", "avc1.4d0033", "avc1.420033", "avc1.640028", "avc1.42001f"]) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate, framerate: fps };
    try {
      const { supported } = await VideoEncoder.isConfigSupported(config);
      if (supported) return config;
    } catch {
      /* try the next one */
    }
  }
  return null;
}

export type VideoOptions = {
  res: Resolution;
  animation: VideoAnimation;
  seconds: number;
  fps: number;
  onProgress?: (p: number) => void;
};

/** Render the animation frame by frame and save it as an MP4 file. */
export async function exportVideo({ res, animation, seconds, fps, onProgress }: VideoOptions) {
  const width = res.width - (res.width % 2);
  const height = res.height - (res.height % 2);
  const config = await pickCodec(width, height, fps);
  if (!config) {
    throw new Error("This browser can't make MP4 video at this size. Try Chrome or Edge, or a smaller size.");
  }

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: { codec: "avc", width, height, frameRate: fps },
    fastStart: "in-memory",
  });
  let encodeError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => {
      encodeError = e instanceof Error ? e : new Error(String(e));
    },
  });
  encoder.configure(config);

  const total = Math.round(seconds * fps);
  const frameUs = 1_000_000 / fps;

  await withRenderSize(width, height, {}, async ({ renderAt, canvas }) => {
    const root = sceneRegistry.current.root;
    const startRot = root?.rotation.y ?? 0;
    for (let i = 0; i < total; i++) {
      if (encodeError) throw encodeError;
      const pose = poseAt(animation, i / total);
      if (root) root.rotation.y = startRot + pose.spin;
      setLidAngle(pose.lid);
      renderAt(i * (1000 / fps));
      const frame = new VideoFrame(canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
      encoder.encode(frame, { keyFrame: i % (fps * 2) === 0 });
      frame.close();
      // Let the encoder catch up and keep the page responsive
      while (encoder.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
      if (i % 5 === 0) {
        onProgress?.(i / total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  });

  await encoder.flush();
  encoder.close();
  if (encodeError) throw encodeError;
  muxer.finalize();
  onProgress?.(1);
  const blob = new Blob([muxer.target.buffer], { type: "video/mp4" });
  downloadBlob(blob, `packaging-${animation}-${width}x${height}.mp4`);
}
