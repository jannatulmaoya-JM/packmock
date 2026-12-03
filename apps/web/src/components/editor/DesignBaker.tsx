"use client";

import { useEffect } from "react";
import { useEditor } from "@/store/editor";
import { buildDieline } from "@/lib/dieline/boxes";
import { bakeFaces } from "@/lib/design/bake";

/**
 * Keeps the 3D textures in step with the Design view: whenever the layers,
 * the box or its size change, the design is redrawn and cut into one image
 * per face. Renders nothing.
 */
export default function DesignBaker() {
  const design = useEditor((s) => s.design);
  const boxType = useEditor((s) => s.boxType);
  const size = useEditor((s) => s.size);
  const thickness = useEditor((s) => s.thickness);
  const sizeMode = useEditor((s) => s.sizeMode);
  const baseColor = useEditor((s) => s.baseColor);

  useEffect(() => {
    const store = useEditor.getState();
    if (!design.layers.length && !design.bg) {
      if (Object.keys(store.designArt).length) store.setDesignArt({});
      return;
    }
    let alive = true;
    // Wait for a short pause so dragging stays smooth
    const timer = setTimeout(async () => {
      const d = buildDieline(boxType, size, { thickness, sizeMode });
      const art = await bakeFaces(d, design, baseColor);
      if (alive) useEditor.getState().setDesignArt(art);
      else Object.values(art).forEach((u) => u && URL.revokeObjectURL(u));
    }, 180);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [design, boxType, size, thickness, sizeMode, baseColor]);

  return null;
}
