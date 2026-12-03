"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BOX_TYPES, BoxType, BoxTypeId, CATEGORIES, CategoryId, categoryOf } from "@/lib/boxTypes";
import { BottleShapeId, bottleShape } from "@/lib/bottle";
import { useEditor } from "@/store/editor";

/** Silhouette of a bottle, drawn from the same outline as its 3D model. */
function BottleIcon({ id, size }: { id: BottleShapeId; size: { width: number; depth: number; height: number } }) {
  const b = bottleShape(id, size);
  const k = 44 / Math.max(size.height, size.width * 1.4);
  const cx = 24, base = 48;
  const P = (r: number, y: number) => `${(cx + r * k).toFixed(1)},${(base - y * k).toFixed(1)}`;
  const right = b.pts.map(([r, y]) => P(r, y));
  const left = [...b.pts].reverse().map(([r, y]) => P(-r, y));
  const c = b.closure;
  return (
    <svg viewBox="0 0 48 52" className="h-12 w-12 shrink-0" aria-hidden>
      <polygon points={[...right, ...left].join(" ")} fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <rect x={cx - b.label.r * k} y={base - b.label.top * k} width={2 * b.label.r * k} height={(b.label.top - b.label.bottom) * k} fill="#f1f1f1" stroke="currentColor" strokeWidth="0.8" />
      <rect x={cx - c.r * k} y={base - (c.y0 + c.h) * k} width={2 * c.r * k} height={c.h * k} rx="1" fill="#e7e7e7" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

/** Little line drawing of a box for the picker. */
function BoxIcon({ w, d, h }: { w: number; d: number; h: number }) {
  const m = Math.max(w, d, h);
  const W = (w / m) * 30, D = (d / m) * 16, H = (h / m) * 30;
  const x = 24 - (W + D) / 2, y = 26 + H / 2;
  const p = (pts: number[][]) => pts.map((q) => q.join(",")).join(" ");
  return (
    <svg viewBox="0 0 48 52" className="h-12 w-12 shrink-0" aria-hidden>
      <polygon points={p([[x, y], [x + W, y], [x + W, y - H], [x, y - H]])} fill="#fff" stroke="currentColor" strokeWidth="1.5" />
      <polygon points={p([[x + W, y], [x + W + D, y - D * 0.6], [x + W + D, y - H - D * 0.6], [x + W, y - H]])} fill="#f1f1f1" stroke="currentColor" strokeWidth="1.5" />
      <polygon points={p([[x, y - H], [x + W, y - H], [x + W + D, y - H - D * 0.6], [x + D, y - H - D * 0.6]])} fill="#e7e7e7" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** The right little drawing for any product type. */
export function ProductIcon({ b }: { b: BoxType }) {
  if (b.model === "bottle") return <BottleIcon id={b.bottle ?? "pill"} size={b.defaults} />;
  if (b.model === "garment")
    return (
      <svg viewBox="0 0 48 52" className="h-12 w-12 shrink-0" aria-hidden>
        <path d="M18 8c2 3 10 3 12 0l9 4 6 10-7 4-3-4v26H13V22l-3 4-7-4 6-10Z" fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        {b.garment === "polo" && <path d="M18 8l6 7 6-7M24 15v8" fill="none" stroke="currentColor" strokeWidth="1.2" />}
        <rect x="17" y="24" width="14" height="12" fill="#f1f1f1" stroke="currentColor" strokeWidth="0.8" />
      </svg>
    );
  if (b.model === "squeeze")
    return (
      <svg viewBox="0 0 48 52" className="h-12 w-12 shrink-0" aria-hidden>
        <path d="M15 6h18l-2 36H17Z" fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        <rect x="17" y="42" width="14" height="6" rx="1" fill="#e7e7e7" stroke="currentColor" strokeWidth="1.3" />
        <path d="M15 10h18" stroke="currentColor" strokeWidth="0.8" />
      </svg>
    );
  if (b.model === "squarebottle")
    return (
      <svg viewBox="0 0 48 52" className="h-12 w-12 shrink-0" aria-hidden>
        {b.squareBottle === "jug" ? (
          <>
            <path d="M10 48V24c0-4 6-8 10-10h8c4 2 10 6 10 10v24Z" fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M30 15c6 0 8 3 8 8" fill="none" stroke="currentColor" strokeWidth="2" />
            <rect x="19" y="7" width="10" height="7" rx="1" fill="#e7e7e7" stroke="currentColor" strokeWidth="1.3" />
            <rect x="14" y="28" width="20" height="12" fill="#f1f1f1" stroke="currentColor" strokeWidth="0.8" />
          </>
        ) : (
          <>
            <path d="M14 48V22c0-2 4-4 7-5v-7h6v7c3 1 7 3 7 5v26Z" fill="#fff" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            <rect x="19" y="4" width="10" height="7" rx="1" fill="#e7e7e7" stroke="currentColor" strokeWidth="1.3" />
            <rect x="17" y="28" width="14" height="12" fill="#f1f1f1" stroke="currentColor" strokeWidth="0.8" />
          </>
        )}
      </svg>
    );
  return <BoxIcon w={b.defaults.width} d={b.defaults.depth} h={b.defaults.height} />;
}

/** Full-screen chooser for the product type: search, groups, and a grid of cards. */
export default function ProductPicker({ onClose, onPick, title = "Choose a product" }: { onClose: () => void; onPick?: (id: BoxTypeId) => void; title?: string }) {
  const editorType = useEditor((s) => s.boxType);
  const setBoxType = useEditor((s) => s.setBoxType);
  // outside the editor (Workspace "Create") nothing is picked yet
  const boxType = onPick ? null : editorType;
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<CategoryId | "all">(() => (boxType ? categoryOf(boxType) : "all"));
  const q = query.trim().toLowerCase();
  // a search looks through every group
  const shown = BOX_TYPES.filter((b) => (q ? `${b.name} ${b.description} ${b.id}`.toLowerCase().includes(q) : cat === "all" || categoryOf(b.id) === cat));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // drawn on <body> so no side panel can sit on top of it
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-3 sm:p-8" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a product"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 p-4">
          <h2 className="text-base font-semibold">
            {title} ({BOX_TYPES.length})
          </h2>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search: pizza, mailer, bottle, hoodie…"
            aria-label="Search products"
            className="h-9 flex-1 rounded-lg border border-neutral-300 px-3 text-[13px] outline-none focus:border-[var(--brand)]"
          />
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg text-xl text-neutral-500 hover:bg-neutral-100">
            ×
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5 border-b border-neutral-100 px-4 py-3">
          {[{ id: "all", label: "All" }, ...CATEGORIES].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setCat(c.id as CategoryId | "all");
                setQuery("");
              }}
              className={`h-7 rounded-full border px-2.5 text-xs font-medium ${
                !q && cat === c.id ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)]" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto p-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.length === 0 && <p className="text-sm text-neutral-400">Nothing matches “{query}”.</p>}
          {shown.map((b) => {
            const active = b.id === boxType;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  if (onPick) onPick(b.id);
                  else setBoxType(b.id);
                  onClose();
                }}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                  active ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand-dark)]" : "border-neutral-200 text-neutral-500 hover:border-neutral-300"
                }`}
              >
                <ProductIcon b={b} />
                <span>
                  <span className="block text-[13px] font-semibold text-neutral-900">{b.name}</span>
                  <span className="block text-xs leading-snug text-neutral-500">{b.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
