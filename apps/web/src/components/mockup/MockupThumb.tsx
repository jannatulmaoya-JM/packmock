"use client";

import { useEffect, useRef } from "react";
import { loadAssets, renderScene } from "@/lib/mockup/render";
import { sceneById } from "@/lib/mockup/scenes";

/** A scene drawn small, with the "your logo" stand-in, for the gallery. */
export default function MockupThumb({ id, className = "" }: { id: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    const scene = sceneById(id);
    if (!scene) return;
    loadAssets(scene, {}).then((assets) => {
      if (alive && ref.current) renderScene(ref.current, scene, assets, 0.4);
    });
    return () => {
      alive = false;
    };
  }, [id]);
  return <canvas ref={ref} width={640} height={480} className={`block h-auto w-full bg-neutral-100 ${className}`} aria-hidden />;
}
