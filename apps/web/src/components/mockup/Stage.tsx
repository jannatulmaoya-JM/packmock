"use client";

import { useEffect, useRef, useState } from "react";
import type { MockupLayer, Pt, Quad } from "@/lib/mockup/types";
import { Assets, boxCorners, hitTest, layerOutline, renderScene } from "@/lib/mockup/render";
import { useStudio } from "./studioStore";

type Drag =
  | { mode: "move"; start: Pt; orig: MockupLayer }
  | { mode: "point"; index: number; orig: MockupLayer }
  | { mode: "resize"; index: number; orig: MockupLayer }
  | { mode: "rotate"; orig: MockupLayer };

const isBox = (l: MockupLayer): l is Extract<MockupLayer, { rotation: number }> => l.kind !== "poly" && l.kind !== "design";

function moved(l: MockupLayer, dx: number, dy: number): Partial<MockupLayer> {
  if (l.kind === "poly") return { points: l.points.map(([x, y]) => [x + dx, y + dy] as Pt) };
  if (l.kind === "design") return { quad: l.quad.map(([x, y]) => [x + dx, y + dy]) as Quad };
  return { x: l.x + dx, y: l.y + dy };
}

/** Drag corner `i` of a turned box; the opposite corner stays put. */
function resized(l: Extract<MockupLayer, { rotation: number }>, i: number, p: Pt): Partial<MockupLayer> {
  const c = boxCorners(l);
  const fixed = c[(i + 2) % 4];
  const t = (l.rotation * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t);
  const vx = p[0] - fixed[0], vy = p[1] - fixed[1];
  const lx = vx * cos + vy * sin, ly = -vx * sin + vy * cos;
  const sx = [-1, 1, 1, -1][i], sy = [-1, -1, 1, 1][i];
  const w = Math.max(6, lx * sx), h = Math.max(6, ly * sy);
  const ox = (sx * w) / 2, oy = (sy * h) / 2;
  const cx = fixed[0] + ox * cos - oy * sin, cy = fixed[1] + ox * sin + oy * cos;
  const patch: Partial<MockupLayer> = { x: cx - w / 2, y: cy - h / 2, w, h };
  // text grows by its type size
  if (l.kind === "text") (patch as { size: number }).size = Math.max(4, Math.round(l.size * (h / l.h)));
  return patch;
}

/** The canvas the scene is drawn on, with the selected layer's outline and handles over it. */
export default function Stage({ assets }: { assets: Assets | null }) {
  const scene = useStudio((s) => s.scene);
  const selected = useStudio((s) => s.selected);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const recorded = useRef(false);
  const [box, setBox] = useState({ w: 800, h: 600 });

  // fit the artboard into the space we have
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const scale = scene ? Math.max(0.1, Math.min((box.w - 48) / scene.w, (box.h - 48) / scene.h)) : 1;

  // draw (once per frame at most)
  useEffect(() => {
    if (!scene || !assets || !canvas.current) return;
    const id = requestAnimationFrame(() => {
      if (canvas.current) renderScene(canvas.current, scene, assets, scale * Math.min(2, window.devicePixelRatio || 1));
    });
    return () => cancelAnimationFrame(id);
  }, [scene, assets, scale]);

  if (!scene) return <div ref={wrap} className="flex-1" />;
  const sel = scene.layers.find((l) => l.id === selected) ?? null;

  const toArt = (e: { clientX: number; clientY: number }): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * scene.w, ((e.clientY - r.top) / r.height) * scene.h];
  };

  const begin = (e: React.PointerEvent, d: Drag) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = d;
    recorded.current = false;
  };

  const onDown = (e: React.PointerEvent) => {
    const p = toArt(e);
    const hit = hitTest(scene, p[0], p[1]);
    useStudio.getState().select(hit?.id ?? null);
    if (hit) begin(e, { mode: "move", start: p, orig: hit });
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toArt(e);
    const st = useStudio.getState();
    const l = d.orig;
    // one undo step per drag, and none for a plain click
    if (!recorded.current) {
      st.checkpoint();
      recorded.current = true;
    }
    if (d.mode === "move") st.update(l.id, moved(l, p[0] - d.start[0], p[1] - d.start[1]), false);
    else if (d.mode === "point") {
      if (l.kind === "design") st.update(l.id, { quad: l.quad.map((q, i) => (i === d.index ? p : q)) as Quad }, false);
      else if (l.kind === "poly") st.update(l.id, { points: l.points.map((q, i) => (i === d.index ? p : q)) }, false);
    } else if (d.mode === "resize" && isBox(l)) st.update(l.id, resized(l, d.index, p), false);
    else if (d.mode === "rotate" && isBox(l)) {
      const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
      let deg = (Math.atan2(p[1] - cy, p[0] - cx) * 180) / Math.PI + 90;
      if (e.shiftKey) deg = Math.round(deg / 15) * 15;
      st.update(l.id, { rotation: Math.round(((deg + 540) % 360) - 180) }, false);
    }
  };
  const onUp = () => {
    drag.current = null;
  };

  const hs = 7 / scale; // handle radius in artboard px
  const outline = sel ? layerOutline(sel) : null;
  const corners = sel && isBox(sel) ? boxCorners(sel) : null;
  const top = corners ? ([(corners[0][0] + corners[1][0]) / 2, (corners[0][1] + corners[1][1]) / 2] as Pt) : null;
  const rot = sel && isBox(sel) && top ? ([top[0] + Math.sin((sel.rotation * Math.PI) / 180) * 34 / scale, top[1] - Math.cos((sel.rotation * Math.PI) / 180) * 34 / scale] as Pt) : null;
  const handle = "fill-white stroke-[var(--brand)]";

  return (
    <div ref={wrap} className="relative grid min-h-0 min-w-0 flex-1 place-items-center overflow-hidden bg-[#e7e9ee]">
      <div className="relative shadow-xl shadow-neutral-900/10" style={{ width: scene.w * scale, height: scene.h * scale }}>
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-label={`${scene.name} mockup`} />
        <svg
          ref={svg}
          viewBox={`0 0 ${scene.w} ${scene.h}`}
          className="absolute inset-0 h-full w-full touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          {outline && (
            <polygon points={outline.map((q) => q.join(",")).join(" ")} fill="none" stroke="var(--brand)" strokeWidth={1.5 / scale} strokeDasharray={sel?.locked ? `${4 / scale} ${4 / scale}` : undefined} pointerEvents="none" />
          )}
          {sel && !sel.locked && (sel.kind === "design" || sel.kind === "poly") &&
            (sel.kind === "design" ? sel.quad : sel.points).map((q, i) => (
              <circle key={i} cx={q[0]} cy={q[1]} r={hs} strokeWidth={2 / scale} className={`${handle} cursor-crosshair`} onPointerDown={(e) => begin(e, { mode: "point", index: i, orig: sel })} />
            ))}
          {sel && !sel.locked && corners && (
            <>
              {corners.map((q, i) => (
                <rect key={i} x={q[0] - hs} y={q[1] - hs} width={hs * 2} height={hs * 2} strokeWidth={2 / scale} className={`${handle} ${i % 2 ? "cursor-nesw-resize" : "cursor-nwse-resize"}`} onPointerDown={(e) => begin(e, { mode: "resize", index: i, orig: sel })} />
              ))}
              {top && rot && <line x1={top[0]} y1={top[1]} x2={rot[0]} y2={rot[1]} stroke="var(--brand)" strokeWidth={1.5 / scale} pointerEvents="none" />}
              {rot && <circle cx={rot[0]} cy={rot[1]} r={hs} strokeWidth={2 / scale} className={`${handle} cursor-grab`} onPointerDown={(e) => begin(e, { mode: "rotate", orig: sel })} />}
            </>
          )}
        </svg>
      </div>
      {!assets && <p className="absolute bottom-4 rounded-full bg-white/90 px-3 py-1 text-xs text-neutral-500">Loading…</p>}
    </div>
  );
}
