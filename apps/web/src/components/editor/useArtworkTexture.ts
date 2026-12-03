"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";

/** Load an uploaded image (object URL) as a texture. */
export function useArtworkTexture(url?: string) {
  const [loaded, setLoaded] = useState<{ url: string; tex: THREE.Texture } | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    new THREE.TextureLoader().load(url, (t) => {
      if (!alive) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setLoaded({ url, tex: t });
    });
    return () => {
      alive = false;
    };
  }, [url]);
  useEffect(() => () => loaded?.tex.dispose(), [loaded]);
  // Only use the texture if it belongs to the current image
  return loaded && loaded.url === url ? loaded.tex : null;
}
