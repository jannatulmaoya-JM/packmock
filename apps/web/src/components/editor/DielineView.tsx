"use client";

import { useMemo, useRef, useState } from "react";
import { useEditor } from "@/store/editor";
import { FACES, getBoxType } from "@/lib/boxTypes";
import { draggingFiles, dropOnSheet, droppedFile, faceAt } from "./designActions";
import { DIELINE_NAMES, buildDieline } from "@/lib/dieline/boxes";
import { BLEED_COLOR, CREASE_COLOR, CUT_COLOR, SAFE_COLOR } from "@/lib/dieline/colors";
import { DIELINE_FORMATS, downloadDieline } from "@/lib/dieline/download";
import { formatLen } from "@/lib/units";


/** Flat 2D view of the current box: cut lines, fold lines, panel names and flat size. */
export default function DielineView() {
  const boxType = useEditor((s) => s.boxType);
  const size = useEditor((s) => s.size);
  const unit = useEditor((s) => s.unit);
  const thickness = useEditor((s) => s.thickness);
  const sizeMode = useEditor((s) => s.sizeMode);
  const d = useMemo(() => buildDieline(boxType, size, { thickness, sizeMode }), [boxType, size, thickness, sizeMode]);
  const { minX, minY, maxX, maxY, width, height } = d.bounds;
  const pad = Math.max(width, height) * 0.12; // room for the bleed and dimension lines
  const poly = (l: [number, number][]) => l.map((p) => p.join(",")).join(" ");
  const dim = pad * 0.55; // where the dimension lines sit (outside the 3 mm bleed)
  const fs = Math.max(width, height) * 0.026; // label size in mm

  // Drag a picture from the computer onto a side to put it there (anywhere else: the whole sheet)
  const svgRef = useRef<SVGSVGElement>(null);
  const [drop, setDrop] = useState<string | null | undefined>(undefined); // face under the drag; null = whole sheet; undefined = not dragging
  const [note, setNote] = useState<string | null>(null);
  const faceLabel = (k: string | null) => (k ? ((getBoxType(boxType).faces ?? FACES).find((f) => f.id === k)?.label ?? k) : "the whole sheet");
  const toMm = (e: React.DragEvent): [number, number] => {
    const m = svgRef.current?.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [p.x, p.y];
  };
  const over = (e: React.DragEvent) => {
    if (!draggingFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    const [x, y] = toMm(e);
    setDrop(faceAt(x, y));
  };
  const onDrop = async (e: React.DragEvent) => {
    if (!draggingFiles(e)) return;
    e.preventDefault();
    const [x, y] = toMm(e);
    const where = faceAt(x, y);
    setDrop(undefined);
    const err = await dropOnSheet(droppedFile(e), x, y);
    setNote(err ?? `Added to ${faceLabel(where)} — see it in the 3D view.`);
    setTimeout(() => setNote(null), 3500);
  };
  const hit = drop ? d.faces[drop as keyof typeof d.faces] : null;

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      <div className="relative min-h-0 flex-1 p-6" onDragOver={over} onDragLeave={() => setDrop(undefined)} onDrop={onDrop}>
        {(drop !== undefined || note) && (
          <div className="pointer-events-none absolute left-1/2 top-16 z-10 -translate-x-1/2 rounded-full bg-neutral-900/85 px-4 py-2 text-[13px] text-white">
            {note ?? `Drop to put your picture on ${faceLabel(drop ?? null)}`}
          </div>
        )}
        <svg
          ref={svgRef}
          className="h-full w-full"
          viewBox={`${minX - pad} ${minY - pad} ${width + pad * 2} ${height + pad * 2}`}
          role="img"
          aria-label={`Dieline for ${DIELINE_NAMES[boxType]}`}
        >
          {hit && <rect x={hit.x} y={hit.y} width={hit.w} height={hit.h} fill="var(--brand)" fillOpacity={0.18} stroke="var(--brand)" strokeWidth={2} vectorEffect="non-scaling-stroke" />}
          <g fill="none" strokeLinejoin="round">
            {d.bleed.map((l, i) => (
              <polyline key={`b${i}`} points={poly(l)} stroke={BLEED_COLOR} strokeWidth={1} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
            ))}
            {d.safe.map((l, i) => (
              <polyline key={`s${i}`} points={poly(l)} stroke={SAFE_COLOR} strokeWidth={1} strokeDasharray="1.5 3" vectorEffect="non-scaling-stroke" opacity={0.8} />
            ))}
            {d.cut.map((line, i) => (
              <polyline key={i} points={line.map((p) => p.join(",")).join(" ")} stroke={CUT_COLOR} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
            ))}
            {d.crease.map(([a, b], i) => (
              <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={CREASE_COLOR} strokeWidth={1.4} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <g fill="#a3a3a3" fontFamily="var(--font-geist-sans), sans-serif" textAnchor="middle" dominantBaseline="middle">
            {d.labels.map((l, i) => (
              <text key={i} x={l.at[0]} y={l.at[1]} fontSize={fs * (l.size ?? 1)}>
                {l.text}
              </text>
            ))}
          </g>
          {/* Overall flat size */}
          <g stroke="#737373" strokeWidth={1} vectorEffect="non-scaling-stroke" fill="#525252" fontSize={fs * 0.9} textAnchor="middle">
            <line x1={minX} y1={maxY + dim} x2={maxX} y2={maxY + dim} vectorEffect="non-scaling-stroke" />
            <text x={(minX + maxX) / 2} y={maxY + dim + fs * 1.1} stroke="none">{formatLen(width, unit)}</text>
            <line x1={maxX + dim} y1={minY} x2={maxX + dim} y2={maxY} vectorEffect="non-scaling-stroke" />
            <text x={maxX + dim + fs * 0.9} y={(minY + maxY) / 2} stroke="none" transform={`rotate(90 ${maxX + dim + fs * 0.9} ${(minY + maxY) / 2})`}>
              {formatLen(height, unit)}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-neutral-600">
          <span className="font-medium text-neutral-900">{DIELINE_NAMES[boxType]}</span>
          <span className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={CUT_COLOR} strokeWidth="2" /></svg>
            Cut
          </span>
          <span className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={CREASE_COLOR} strokeWidth="2" strokeDasharray="5 3" /></svg>
            Fold
          </span>
          <span className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={BLEED_COLOR} strokeWidth="2" strokeDasharray="4 3" /></svg>
            Bleed 3 mm
          </span>
          <span className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden><line x1="0" y1="3" x2="22" y2="3" stroke={SAFE_COLOR} strokeWidth="2" strokeDasharray="1.5 3" /></svg>
            Safe zone
          </span>
          <span className="tabular-nums">Flat size {formatLen(width, unit)} × {formatLen(height, unit)}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-neutral-500">Download</span>
          {DIELINE_FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              title={f.note}
              onClick={() => downloadDieline(f.id)}
              className="h-9 rounded-lg border border-neutral-300 px-3 text-[13px] font-medium hover:border-[var(--brand)] hover:text-[var(--brand-dark)]"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
