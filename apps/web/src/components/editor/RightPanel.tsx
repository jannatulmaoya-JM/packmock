"use client";

import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FACES, FaceId, getBoxType } from "@/lib/boxTypes";
import { buildDieline } from "@/lib/dieline/boxes";
import { CREASE_COLOR, CUT_COLOR } from "@/lib/dieline/colors";
import { useEditor } from "@/store/editor";
import { LayerShape } from "./DesignView";
import { IMAGE_ACCEPT, IMAGE_MAX_MB, clearFaceImage, draggingFiles, droppedFile, faceAt, faceLayerId, placeFaceImage } from "./designActions";
import { Section } from "./ui";

type Target = FaceId[] | "sheet";
const noop = () => () => {};
/** True once running in the browser (the flat layout is drawn there only: its long decimal numbers can differ by a hair from the server's) */
const useInBrowser = () => useSyncExternalStore(noop, () => true, () => false);
const poly = (l: [number, number][]) => l.map((p) => p.join(",")).join(" ");

/**
 * The product laid flat, Pacdora style: every printed side is a spot you can
 * click to put a picture on it. What's already placed shows in place.
 */
function FlatLayout({
  faces,
  onPick,
  onDropFile,
  hover,
  setHover,
}: {
  faces: { id: FaceId; label: string }[];
  onPick: (f: FaceId) => void;
  onDropFile: (f: FaceId | null, file: File | undefined) => void;
  hover: FaceId | null;
  setHover: (f: FaceId | null) => void;
}) {
  const s = useEditor();
  const d = useMemo(() => buildDieline(s.boxType, s.size, { thickness: s.thickness, sizeMode: s.sizeMode }), [s.boxType, s.size, s.thickness, s.sizeMode]);
  const { minX, minY, width, height } = d.sheet;
  const k = Math.max(width, height);
  const pad = k * 0.02;
  const ref = useRef<SVGSVGElement>(null);
  // the side under a dragged file (sheet mm from the mouse position)
  const faceUnder = (e: React.DragEvent): FaceId | null => {
    const m = ref.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const f = faceAt(p.x, p.y) as FaceId | null;
    return f && faces.some((x) => x.id === f) ? f : null;
  };
  return (
    <svg
      ref={ref}
      viewBox={`${minX - pad} ${minY - pad} ${width + 2 * pad} ${height + 2 * pad}`}
      className="w-full select-none"
      style={{ maxHeight: 360 }}
      role="group"
      aria-label="Flat layout — click a side, or drop a picture on it"
      onDragOver={(e) => {
        if (!draggingFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        setHover(faceUnder(e));
      }}
      onDragLeave={() => setHover(null)}
      onDrop={(e) => {
        if (!draggingFiles(e)) return;
        e.preventDefault();
        setHover(null);
        onDropFile(faceUnder(e), droppedFile(e));
      }}
    >
      <defs>
        <clipPath id="pm-flat-bleed">
          {d.bleed.map((l, i) => (
            <polygon key={i} points={poly(l)} />
          ))}
        </clipPath>
      </defs>
      {/* paper and artwork */}
      <g clipPath="url(#pm-flat-bleed)">
        <rect x={minX} y={minY} width={width} height={height} fill={s.design.bg ?? s.baseColor} />
        {s.design.layers.map((l) => (
          <LayerShape key={l.id} l={l} />
        ))}
      </g>
      <g fill="none" pointerEvents="none">
        {d.cut.map((l, i) => (
          <polyline key={i} points={poly(l)} stroke={CUT_COLOR} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {d.crease.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={CREASE_COLOR} strokeWidth={1} strokeDasharray="4 3" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
      {/* click targets */}
      {faces.map(({ id, label }) => {
        const f = d.faces[id];
        if (!f) return null;
        const on = hover === id;
        const fs = Math.max(k * 0.028, Math.min(f.w, f.h) * 0.13);
        return (
          <g
            key={id}
            role="button"
            tabIndex={0}
            aria-label={`Add artwork to ${label}`}
            onClick={() => onPick(id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick(id)}
            onPointerEnter={() => setHover(id)}
            onPointerLeave={() => setHover(null)}
            style={{ cursor: "pointer", outline: "none" }}
          >
            <rect
              x={f.x}
              y={f.y}
              width={f.w}
              height={f.h}
              fill="var(--brand)"
              fillOpacity={on ? 0.22 : 0}
              stroke="var(--brand)"
              strokeWidth={on ? 2 : 0}
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={f.x + f.w / 2}
              y={f.y + f.h / 2}
              fontSize={fs}
              textAnchor="middle"
              dominantBaseline="middle"
              fontFamily="var(--font-geist-sans), sans-serif"
              fontWeight={on ? 700 : 500}
              fill={on ? "var(--brand-dark)" : "#9ca3af"}
              pointerEvents="none"
            >
              {on ? `+ ${label}` : label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Upload artwork onto the product: per side, every side, or a finished dieline file. */
export default function RightPanel() {
  const s = useEditor();
  const bt = getBoxType(s.boxType);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<Target>("sheet");
  const [hover, setHover] = useState<FaceId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inBrowser = useInBrowser();

  const d = useMemo(() => buildDieline(s.boxType, s.size, { thickness: s.thickness, sizeMode: s.sizeMode }), [s.boxType, s.size, s.thickness, s.sizeMode]);
  // the sides this product really has on its sheet
  const faces = (bt.faces ?? FACES).filter((f) => d.faces[f.id]);
  const has = (key: string) => s.design.layers.some((l) => l.id === faceLayerId(key));
  const others = s.design.layers.filter((l) => !l.id.startsWith("face-")).length;

  const pick = (t: Target) => {
    target.current = t;
    setError(null);
    input.current?.click();
  };
  const place = async (t: Target, file: File | undefined) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    const err = await placeFaceImage(t, file);
    setBusy(false);
    setError(err);
  };

  return (
    <aside className="flex w-[320px] shrink-0 flex-col overflow-y-auto border-l border-neutral-200 bg-white">
      <Section title="Upload design">
        <p className="mb-2 text-xs leading-relaxed text-neutral-500">Click a side — or drag a picture from your computer onto it. Dropped outside the sides, it covers the whole dieline.</p>
        <div className="min-h-40 rounded-xl border border-neutral-200 bg-neutral-50 p-2">
          {inBrowser && (
            <FlatLayout faces={faces} onPick={(f) => pick([f])} onDropFile={(f, file) => place(f ? [f] : "sheet", file)} hover={hover} setHover={setHover} />
          )}
        </div>

        <ul className="mt-3 grid gap-1">
          {faces.map((f) => (
            <li
              key={f.id}
              onPointerEnter={() => setHover(f.id)}
              onPointerLeave={() => setHover(null)}
              onDragOver={(e) => {
                if (!draggingFiles(e)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "copy";
                setHover(f.id);
              }}
              onDragLeave={() => setHover(null)}
              onDrop={(e) => {
                if (!draggingFiles(e)) return;
                e.preventDefault();
                setHover(null);
                place([f.id], droppedFile(e));
              }}
              className={`flex items-center gap-2.5 rounded-lg px-1.5 py-1 ${hover === f.id ? "bg-[var(--brand-soft)]" : ""}`}
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-md border border-neutral-200 bg-white text-neutral-300">
                {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the baked face */}
                {s.designArt[f.id] ? <img src={s.designArt[f.id]} alt="" className="h-full w-full object-cover" /> : "—"}
              </span>
              <span className="flex-1 truncate text-[13px] text-neutral-800">{f.label}</span>
              <button type="button" onClick={() => pick([f.id])} className="h-7 rounded-md px-2 text-xs font-medium text-[var(--brand-dark)] hover:bg-[var(--brand-soft)]">
                {has(f.id) ? "Replace" : "Upload"}
              </button>
              {has(f.id) && (
                <button type="button" onClick={() => clearFaceImage(f.id)} className="h-7 rounded-md px-2 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-3 grid gap-2">
          <button
            type="button"
            onClick={() => pick("sheet")}
            className="h-10 rounded-lg bg-[var(--brand)] text-[13px] font-semibold text-white hover:bg-[var(--brand-dark)]"
          >
            {has("sheet") ? "Replace full dieline artwork" : "Upload full dieline artwork"}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => pick(faces.map((f) => f.id))}
              className="h-9 rounded-lg border border-neutral-300 text-[12px] font-medium text-neutral-800 hover:border-neutral-400"
            >
              Same on every side
            </button>
            <button
              type="button"
              onClick={() => s.setView("design")}
              className="h-9 rounded-lg border border-neutral-300 text-[12px] font-medium text-neutral-800 hover:border-neutral-400"
            >
              Design online
            </button>
          </div>
          {has("sheet") && (
            <button type="button" onClick={() => clearFaceImage("sheet")} className="justify-self-start text-xs text-neutral-500 hover:text-neutral-900 hover:underline">
              Remove full dieline artwork
            </button>
          )}
        </div>

        {busy && <p className="mt-2 text-xs text-neutral-500">Adding your picture…</p>}
        {error && <p className="mt-2 rounded-md bg-red-50 px-2 py-1.5 text-xs text-red-700">{error}</p>}
        <p className="mt-3 text-xs leading-relaxed text-neutral-400">
          PNG, JPG, WebP or SVG up to {IMAGE_MAX_MB} MB. A side&apos;s picture fills that side. For a full dieline artwork, make it at the flat size
          ({Math.round(d.bounds.width)} × {Math.round(d.bounds.height)} mm + 3 mm bleed) — get the template from the Dieline button above.
          {others > 0 && " Your text and shapes from Design online stay on top."}
        </p>
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            place(target.current, file);
          }}
        />
      </Section>
    </aside>
  );
}
