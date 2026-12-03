"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Guides, snapMove, snapTargets, SnapTargets } from "@/lib/design/snap";
import { useEditor } from "@/store/editor";
import { buildDieline } from "@/lib/dieline/boxes";
import { CREASE_COLOR, CUT_COLOR, SAFE_COLOR } from "@/lib/dieline/colors";
import { LINE, Layer, textLines } from "@/lib/design/types";
import { addImage, addShape, addText, addUploadToDesign, draggingFiles, draggingUpload, droppedFile, droppedUpload, IMAGE_ACCEPT } from "./designActions";

type Pt = [number, number];
type Drag = { mode: "move" | "resize" | "rotate"; start: Pt; orig: Layer; corner?: Pt; targets?: SnapTargets };

const SNAP_PX = 7; // how close (screen pixels) before a layer sticks to a guide
const GUIDE_COLOR = "#10b981"; // green, so it can't be mistaken for the pink safe line

const rad = (deg: number) => (deg * Math.PI) / 180;

/** One layer as SVG, matching how the baker draws it on the canvas. */
export function LayerShape({ l }: { l: Layer }) {
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  const tf = l.rotation ? `rotate(${l.rotation} ${cx} ${cy})` : undefined;
  if (l.kind === "rect") return <rect x={l.x} y={l.y} width={l.w} height={l.h} fill={l.fill} opacity={l.opacity} transform={tf} />;
  if (l.kind === "ellipse") return <ellipse cx={cx} cy={cy} rx={l.w / 2} ry={l.h / 2} fill={l.fill} opacity={l.opacity} transform={tf} />;
  if (l.kind === "image")
    return <image href={l.src} x={l.x} y={l.y} width={l.w} height={l.h} preserveAspectRatio="none" opacity={l.opacity} transform={tf} />;
  const size = l.fontSize ?? 10;
  const ax = l.align === "left" ? l.x : l.align === "right" ? l.x + l.w : cx;
  return (
    <text
      fontFamily={`"${l.fontFamily ?? "Arial"}", sans-serif`}
      fontSize={size}
      fontWeight={l.bold ? 700 : 400}
      fontStyle={l.italic ? "italic" : undefined}
      fill={l.fill}
      opacity={l.opacity}
      textAnchor={l.align === "left" ? "start" : l.align === "right" ? "end" : "middle"}
      dominantBaseline="text-before-edge"
      transform={tf}
    >
      {textLines(l.text).map((line, i) => (
        <tspan key={i} x={ax} y={l.y + i * size * LINE + (size * (LINE - 1)) / 2}>
          {line || " "}
        </tspan>
      ))}
    </text>
  );
}

/**
 * The flat dieline as a canvas you design on: text, images and shapes,
 * dragged, resized and turned with the mouse. Everything outside the 3 mm
 * bleed is hidden, just like in print.
 */
export default function DesignView() {
  const boxType = useEditor((s) => s.boxType);
  const size = useEditor((s) => s.size);
  const thickness = useEditor((s) => s.thickness);
  const sizeMode = useEditor((s) => s.sizeMode);
  const baseColor = useEditor((s) => s.baseColor);
  const design = useEditor((s) => s.design);
  const selected = useEditor((s) => s.selected);
  const select = useEditor((s) => s.select);
  const updateLayer = useEditor((s) => s.updateLayer);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const d = useMemo(() => buildDieline(boxType, size, { thickness, sizeMode }), [boxType, size, thickness, sizeMode]);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [guides, setGuides] = useState<Guides | null>(null);
  const [dropping, setDropping] = useState(false);

  const { minX, minY, width, height } = d.sheet;
  const pad = Math.max(width, height) * 0.05;
  const hs = Math.max(width, height) * 0.011; // handle size (mm)
  const sel = design.layers.find((l) => l.id === selected) ?? null;

  const toMm = (e: { clientX: number; clientY: number }): Pt => {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x, p.y];
  };

  const begin = (e: React.PointerEvent, mode: Drag["mode"], l: Layer, corner?: Pt) => {
    e.stopPropagation();
    select(l.id);
    svgRef.current?.setPointerCapture(e.pointerId);
    // snap lines are worked out once per drag: sheet centre, faces, other layers
    const targets = mode === "move" ? snapTargets(d, useEditor.getState().design.layers, l.id) : undefined;
    drag.current = { mode, start: toMm(e), orig: l, corner, targets };
  };

  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g) return;
    const p = toMm(e);
    const o = g.orig;
    const dx = p[0] - g.start[0], dy = p[1] - g.start[1];
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    if (g.mode === "move") {
      // Alt turns snapping off for fine placement
      if (!g.targets || e.altKey) {
        setGuides(null);
        updateLayer(o.id, { x: o.x + dx, y: o.y + dy });
        return;
      }
      const scale = svgRef.current?.getScreenCTM()?.a || 1; // screen px per mm
      const r = snapMove(o, o.x + dx, o.y + dy, g.targets, SNAP_PX / scale);
      setGuides(r.guides.xs.length || r.guides.ys.length ? r.guides : null);
      updateLayer(o.id, { x: r.x, y: r.y });
    } else if (g.mode === "rotate") {
      let a = (Math.atan2(p[1] - cy, p[0] - cx) * 180) / Math.PI + 90;
      a = e.shiftKey ? Math.round(a / 15) * 15 : Math.round(a);
      updateLayer(o.id, { rotation: ((a % 360) + 360) % 360 });
    } else if (g.corner) {
      // work in the layer's own (unrotated) frame
      const t = rad(o.rotation);
      const lx = dx * Math.cos(t) + dy * Math.sin(t);
      const ly = -dx * Math.sin(t) + dy * Math.cos(t);
      const [sx, sy] = g.corner;
      let w = Math.max(1, o.w + sx * lx);
      let h = Math.max(1, o.h + sy * ly);
      if (o.kind === "image" || o.kind === "text" || e.shiftKey) {
        const k = Math.max(w / o.w, h / o.h);
        w = o.w * k;
        h = o.h * k;
      }
      // the corner opposite the handle stays put
      const gx = (sx * (w - o.w)) / 2, gy = (sy * (h - o.h)) / 2;
      const ncx = cx + gx * Math.cos(t) - gy * Math.sin(t);
      const ncy = cy + gx * Math.sin(t) + gy * Math.cos(t);
      const patch: Partial<Layer> = { x: ncx - w / 2, y: ncy - h / 2, w, h };
      if (o.kind === "text") patch.fontSize = Math.max(1, (o.fontSize ?? 10) * (w / o.w));
      updateLayer(o.id, patch);
    }
  };

  const end = () => {
    drag.current = null;
    setGuides(null);
  };

  const quickAdd = (id: "text" | "image" | "rect" | "ellipse") => {
    if (id === "text") addText();
    else if (id === "image") fileRef.current?.click();
    else addShape(id);
  };

  // Delete removes the selected layer; arrows nudge it (Shift = 10 mm)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const s = useEditor.getState();
      // Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z or Ctrl+Y redo
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
        return;
      }
      const l = s.design.layers.find((x) => x.id === s.selected);
      if (!l) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        s.removeLayer(l.id);
      }
      const step = e.shiftKey ? 10 : 1;
      const move: Record<string, Pt> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (move[e.key]) {
        e.preventDefault();
        s.updateLayer(l.id, { x: l.x + move[e.key][0], y: l.y + move[e.key][1] });
      }
      if (e.key === "Escape") s.select(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const poly = (l: Pt[]) => l.map((p) => p.join(",")).join(" ");

  // Drop a picture from the computer or from "My uploads": it lands where it was dropped
  const dragging = (e: React.DragEvent) => draggingFiles(e) || draggingUpload(e);
  const onDropFile = async (e: React.DragEvent) => {
    if (!dragging(e)) return;
    e.preventDefault();
    setDropping(false);
    const at = toMm(e);
    const upload = droppedUpload(e);
    const err = upload ? await addUploadToDesign(upload) : await addImage(droppedFile(e));
    if (err) return alert(err);
    const st = useEditor.getState();
    const l = st.design.layers.find((x) => x.id === st.selected);
    if (l) st.updateLayer(l.id, { x: at[0] - l.w / 2, y: at[1] - l.h / 2 });
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-neutral-100">
      <div
        className="relative min-h-0 flex-1 px-4 pb-2 pt-16"
        onDragOver={(e) => {
          if (!dragging(e)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
          setDropping(true);
        }}
        onDragLeave={() => setDropping(false)}
        onDrop={onDropFile}
      >
        {dropping && (
          <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-full bg-neutral-900/85 px-4 py-2 text-[13px] text-white">
            Drop to place your picture here
          </div>
        )}
        <svg
          ref={svgRef}
          className="h-full w-full touch-none select-none"
          viewBox={`${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`}
          onPointerDown={() => select(null)}
          onPointerMove={onMove}
          onPointerUp={end}
          onPointerCancel={end}
          role="application"
          aria-label="Design canvas"
        >
          <defs>
            <clipPath id="pm-bleed">
              {d.bleed.map((l, i) => (
                <polygon key={i} points={poly(l)} />
              ))}
            </clipPath>
            <filter id="pm-paper" x="-5%" y="-5%" width="110%" height="110%">
              <feDropShadow dx="0" dy={hs * 0.3} stdDeviation={hs * 0.6} floodOpacity="0.18" />
            </filter>
          </defs>

          {/* Paper */}
          <g filter="url(#pm-paper)">
            {d.bleed.map((l, i) => (
              <polygon key={i} points={poly(l)} fill="#fff" />
            ))}
          </g>
          {/* Artwork, trimmed to the bleed */}
          <g clipPath="url(#pm-bleed)">
            <rect x={minX} y={minY} width={width} height={height} fill={design.bg ?? baseColor} />
            {design.layers.map((l) => (
              <g key={l.id} onPointerDown={(e) => begin(e, "move", l)} style={{ cursor: "move" }}>
                <LayerShape l={l} />
              </g>
            ))}
          </g>

          {/* Dieline on top, so you can see where things fold and get cut */}
          <g fill="none" pointerEvents="none" strokeLinejoin="round">
            {d.safe.map((l, i) => (
              <polyline key={`s${i}`} points={poly(l)} stroke={SAFE_COLOR} strokeWidth={1} strokeDasharray="1.5 3" vectorEffect="non-scaling-stroke" opacity={0.7} />
            ))}
            {d.cut.map((l, i) => (
              <polyline key={`c${i}`} points={poly(l)} stroke={CUT_COLOR} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
            ))}
            {d.crease.map(([a, b], i) => (
              <line key={`f${i}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={CREASE_COLOR} strokeWidth={1.2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          {!design.layers.length && (
            <g fill="#a3a3a3" fontFamily="var(--font-geist-sans), sans-serif" textAnchor="middle" dominantBaseline="middle" pointerEvents="none">
              {d.labels.map((l, i) => (
                <text key={i} x={l.at[0]} y={l.at[1]} fontSize={Math.max(width, height) * 0.024 * (l.size ?? 1)}>
                  {l.text}
                </text>
              ))}
            </g>
          )}

          {/* Snap guides while dragging */}
          {guides && (
            <g pointerEvents="none" stroke={GUIDE_COLOR} strokeWidth={1} vectorEffect="non-scaling-stroke">
              {guides.xs.map((x) => (
                <line key={`gx${x}`} x1={x} y1={minY - pad} x2={x} y2={minY + height + pad} vectorEffect="non-scaling-stroke" />
              ))}
              {guides.ys.map((y) => (
                <line key={`gy${y}`} x1={minX - pad} y1={y} x2={minX + width + pad} y2={y} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
          )}

          {/* Selection box with resize corners and a turn handle */}
          {sel && (
            <g transform={`rotate(${sel.rotation} ${sel.x + sel.w / 2} ${sel.y + sel.h / 2})`}>
              <rect x={sel.x} y={sel.y} width={sel.w} height={sel.h} fill="none" stroke="var(--brand)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" pointerEvents="none" />
              <line x1={sel.x + sel.w / 2} y1={sel.y} x2={sel.x + sel.w / 2} y2={sel.y - hs * 3} stroke="var(--brand)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <circle
                cx={sel.x + sel.w / 2}
                cy={sel.y - hs * 3}
                r={hs * 0.6}
                fill="#fff"
                stroke="var(--brand)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
                style={{ cursor: "grab" }}
                onPointerDown={(e) => begin(e, "rotate", sel)}
              />
              {([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Pt[]).map(([sx, sy]) => (
                <rect
                  key={`${sx}${sy}`}
                  x={sel.x + ((sx + 1) / 2) * sel.w - hs / 2}
                  y={sel.y + ((sy + 1) / 2) * sel.h - hs / 2}
                  width={hs}
                  height={hs}
                  fill="#fff"
                  stroke="var(--brand)"
                  strokeWidth={1.5}
                  vectorEffect="non-scaling-stroke"
                  style={{ cursor: sx === sy ? "nwse-resize" : "nesw-resize" }}
                  onPointerDown={(e) => begin(e, "resize", sel, [sx, sy])}
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Quick add bar */}
      <div className="flex flex-wrap items-center justify-center gap-2 border-t border-neutral-200 bg-white px-3 py-2.5">
        <span className="mr-1 hidden text-xs text-neutral-500 sm:inline">Add</span>
        {(
          [
            { id: "text", label: "Text" },
            { id: "image", label: "Image / logo" },
            { id: "rect", label: "Rectangle" },
            { id: "ellipse", label: "Circle" },
          ] as const
        ).map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => quickAdd(b.id)}
            className="h-9 rounded-lg border border-neutral-300 px-3 text-[13px] font-medium hover:border-[var(--brand)] hover:text-[var(--brand-dark)]"
          >
            {b.label}
          </button>
        ))}
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={async (e) => {
            const err = await addImage(e.target.files?.[0]);
            if (err) alert(err);
            e.target.value = "";
          }}
        />
        <span className="mx-1 h-6 w-px bg-neutral-200" aria-hidden />
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="h-9 rounded-lg border border-neutral-300 px-3 text-[13px] font-medium hover:border-neutral-400 disabled:opacity-40"
        >
          Undo
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="h-9 rounded-lg border border-neutral-300 px-3 text-[13px] font-medium hover:border-neutral-400 disabled:opacity-40"
        >
          Redo
        </button>
        <span className="ml-2 hidden text-xs text-neutral-400 xl:inline">Drag to move (snaps to centres and edges, hold Alt to place freely) · corners resize · top dot turns · keep text inside the pink lines</span>
      </div>
    </div>
  );
}
