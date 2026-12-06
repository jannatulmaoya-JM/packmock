"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Assets, loadAssets } from "@/lib/mockup/render";
import { MockupFormat, exportMockup } from "@/lib/mockup/export";
import { downloadBlob } from "@/lib/exporter";
import { SCENE_LIST } from "@/lib/mockup/scenes";
import { brand } from "@/config/brand";
import LayersPanel from "./LayersPanel";
import PropsPanel from "./PropsPanel";
import Stage from "./Stage";
import { useStudio } from "./studioStore";

const FORMATS: { id: MockupFormat; label: string; note: string }[] = [
  { id: "png", label: "PNG", note: "Picture, sharp edges" },
  { id: "jpg", label: "JPG", note: "Smaller picture" },
  { id: "pdf", label: "PDF", note: "To print or send" },
  { id: "svg", label: "SVG", note: "Shapes and text stay vector" },
  { id: "psd", label: "PSD", note: "Every layer, for Photoshop" },
];

function Download() {
  const scene = useStudio((s) => s.scene);
  const designs = useStudio((s) => s.designs);
  const [open, setOpen] = useState(false);
  const [k, setK] = useState(1);
  const [busy, setBusy] = useState<MockupFormat | null>(null);
  if (!scene) return null;
  const go = async (f: MockupFormat) => {
    setBusy(f);
    try {
      const assets = await loadAssets(scene, designs);
      const blob = await exportMockup(scene, assets, f, k);
      downloadBlob(blob, `${brand.name.toLowerCase()}-${scene.id}.${f}`);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Download failed");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex h-9 items-center rounded-lg bg-[var(--brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-dark)]">
        Download
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-30 w-72 rounded-xl border border-neutral-200 bg-white p-3 shadow-xl">
          <p className="mb-1.5 text-xs font-medium text-neutral-500">Size</p>
          <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
            {[1, 2].map((v) => (
              <button key={v} type="button" onClick={() => setK(v)} className={`h-8 rounded-md text-xs font-medium ${k === v ? "bg-white shadow-sm" : "text-neutral-500"}`}>
                {scene.w * v} × {scene.h * v}
              </button>
            ))}
          </div>
          <ul className="grid gap-1">
            {FORMATS.map((f) => (
              <li key={f.id}>
                <button type="button" disabled={!!busy} onClick={() => go(f.id)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-neutral-50 disabled:opacity-50">
                  <span className="text-sm font-semibold text-neutral-900">{f.label}</span>
                  <span className="text-xs text-neutral-500">{busy === f.id ? "Making…" : f.note}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The Mockup Studio: design and layers on the left, the picture in the middle, settings on the right. */
export default function Studio({ sceneId }: { sceneId: string }) {
  const scene = useStudio((s) => s.scene);
  const designs = useStudio((s) => s.designs);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const [assets, setAssets] = useState<Assets | null>(null);
  const missing = !SCENE_LIST.some((s) => s.id === sceneId);

  useEffect(() => {
    useStudio.getState().init(sceneId);
    // development only: hooks for testing downloads without the save dialog
    if (process.env.NODE_ENV === "development") Object.assign(window, { __mockup: { useStudio, loadAssets, exportMockup } });
  }, [sceneId]);

  // (re)load pictures only when the set of pictures changes, not on every move
  const srcKey = useMemo(() => {
    const s = new Set<string>();
    for (const l of scene?.layers ?? []) if ((l.kind === "image" || l.kind === "design") && l.src) s.add(l.src);
    return [...s, designs.main ?? "", designs.second ?? ""].join("|");
  }, [scene?.layers, designs]);
  useEffect(() => {
    const sc = useStudio.getState().scene;
    if (!sc) return;
    let alive = true;
    loadAssets(sc, useStudio.getState().designs).then((a) => alive && setAssets(a));
    return () => {
      alive = false;
    };
  }, [srcKey, scene?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const st = useStudio.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        st.redo();
        return;
      }
      const sel = st.scene?.layers.find((l) => l.id === st.selected);
      if (!sel) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        st.remove(sel.id);
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        st.duplicate(sel.id);
      } else if (e.key === "Escape") st.select(null);
      else if (e.key.startsWith("Arrow") && !sel.locked) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0;
        const dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
        if (sel.kind === "poly") st.update(sel.id, { points: sel.points.map(([x, y]) => [x + dx, y + dy]) });
        else if (sel.kind === "design") st.update(sel.id, { quad: sel.quad.map(([x, y]) => [x + dx, y + dy]) as typeof sel.quad });
        else st.update(sel.id, { x: sel.x + dx, y: sel.y + dy });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (missing)
    return (
      <main className="grid h-dvh place-items-center p-6 text-center">
        <div>
          <p className="text-lg font-semibold">That mockup doesn&apos;t exist.</p>
          <Link href="/mockups" className="mt-3 inline-block font-medium text-[var(--brand-dark)] hover:underline">
            See all mockups
          </Link>
        </div>
      </main>
    );

  const st = useStudio.getState;
  const ghost = "flex h-9 items-center rounded-lg border border-neutral-300 px-3 text-sm font-medium text-neutral-800 hover:border-neutral-400 disabled:opacity-40";
  return (
    <div className="flex h-dvh min-w-[960px] flex-col bg-white text-neutral-900">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-neutral-200 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/mockups" className={ghost}>
            ← Mockups
          </Link>
          <h1 className="truncate text-[15px] font-semibold">{scene?.name ?? "Loading…"}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={ghost} disabled={!canUndo} onClick={() => st().undo()}>
            Undo
          </button>
          <button type="button" className={ghost} disabled={!canRedo} onClick={() => st().redo()}>
            Redo
          </button>
          <Download />
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <LayersPanel />
        <Stage assets={assets} />
        <PropsPanel />
      </div>
    </div>
  );
}
