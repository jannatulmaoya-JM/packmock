"use client";

import { useEffect, useRef, useState } from "react";
import type { DesignLayer, MockupLayer, Quad } from "@/lib/mockup/types";
import { UPLOADS_EVENT, getAsset, listUploads, putAsset, recordUpload } from "@/lib/design/persist";
import { Section } from "@/components/editor/ui";
import { newLayerId, useStudio } from "./studioStore";

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";

/** Check a picked picture, keep it in "My uploads", and give back a URL for it (or an error). */
export async function takeImage(file: File | undefined): Promise<{ url: string } | { error: string } | null> {
  if (!file) return null;
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) return { error: "Please choose a PNG, JPG, WebP or SVG image." };
  if (file.size > 20 * 1024 * 1024) return { error: "That image is bigger than 20 MB." };
  const id = newLayerId();
  await putAsset(id, file).catch(() => {});
  await recordUpload(id, file).catch(() => {});
  return { url: URL.createObjectURL(file) };
}

const Eye = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
    {on ? <circle cx="12" cy="12" r="3" /> : <path d="M4 4l16 16" />}
  </svg>
);
const Lock = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d={on ? "M8 11V7a4 4 0 0 1 8 0v4" : "M8 11V7a4 4 0 0 1 7.5-2"} />
  </svg>
);
const KIND: Record<MockupLayer["kind"], string> = { rect: "Shape", ellipse: "Oval", poly: "Shape", text: "Text", image: "Picture", noise: "Texture", design: "Your design" };

/** Pictures uploaded before, to drop straight into the mockup. */
function RecentUploads({ onPick }: { onPick: (url: string) => void }) {
  const [items, setItems] = useState<{ id: string; name: string; url: string }[]>([]);
  useEffect(() => {
    let alive = true;
    let urls: string[] = [];
    const load = async () => {
      const list = (await listUploads().catch(() => [])).slice(0, 12);
      const next: { id: string; name: string; url: string }[] = [];
      for (const u of list) {
        const b = await getAsset(u.id).catch(() => undefined);
        if (b) next.push({ id: u.id, name: u.name, url: URL.createObjectURL(b) });
      }
      if (!alive) return next.forEach((i) => URL.revokeObjectURL(i.url));
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls = next.map((i) => i.url);
      setItems(next);
    };
    load();
    window.addEventListener(UPLOADS_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(UPLOADS_EVENT, load);
    };
  }, []);
  if (!items.length) return null;
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs text-neutral-500">My uploads</p>
      <div className="grid grid-cols-4 gap-1.5">
        {items.map((u) => (
          <button
            key={u.id}
            type="button"
            title={u.name}
            onClick={() => {
              // a copy of its own: the list's URLs are freed when it refreshes
              fetch(u.url).then((r) => r.blob()).then((b) => onPick(URL.createObjectURL(b)));
            }}
            className="grid aspect-square place-items-center overflow-hidden rounded-md border border-neutral-200 bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:10px_10px] p-0.5 hover:border-[var(--brand)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
            <img src={u.url} alt={u.name} className="max-h-full max-w-full object-contain" />
          </button>
        ))}
      </div>
    </div>
  );
}

/** Left side: the person's design, things to add, and the layer list. */
export default function LayersPanel() {
  const scene = useStudio((s) => s.scene);
  const selected = useStudio((s) => s.selected);
  const designs = useStudio((s) => s.designs);
  const st = useStudio.getState;
  const mainRef = useRef<HTMLInputElement>(null);
  const secondRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const [drop, setDrop] = useState(false);
  if (!scene) return <aside className="w-[290px] shrink-0 border-r border-neutral-200 bg-white" />;

  const hasSecond = scene.layers.some((l) => l.kind === "design" && l.slot === "second");
  const setMain = async (f?: File) => {
    const r = await takeImage(f);
    if (r && "error" in r) alert(r.error);
    else if (r) st().setDesign("main", r.url);
  };
  const cx = scene.w / 2, cy = scene.h / 2;
  const common = (name: string) => ({ id: newLayerId(), name, visible: true, opacity: 1, blend: "normal" as const });
  const addBtn = "h-9 rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-[var(--brand)] hover:text-[var(--brand-dark)]";

  return (
    <aside className="flex w-[290px] shrink-0 flex-col overflow-y-auto border-r border-neutral-200 bg-white">
      <Section title="Your design">
        <button
          type="button"
          onClick={() => mainRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrop(true);
          }}
          onDragLeave={() => setDrop(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrop(false);
            setMain(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-5 text-center transition ${drop ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-neutral-300 hover:border-[var(--brand)]"}`}
        >
          <span className="text-[13px] font-semibold text-neutral-900">{designs.main ? "Replace your logo / design" : "Upload your logo / design"}</span>
          <span className="text-xs text-neutral-500">PNG, JPG, SVG or WebP — or drop it here</span>
        </button>
        <input ref={mainRef} type="file" accept={IMAGE_ACCEPT} hidden onChange={(e) => { setMain(e.target.files?.[0]); e.target.value = ""; }} />
        {designs.main && (
          <button type="button" onClick={() => st().setDesign("main", undefined)} className="mt-2 text-xs font-medium text-neutral-500 hover:text-red-600">
            Remove design
          </button>
        )}
        {hasSecond && (
          <>
            <button type="button" onClick={() => secondRef.current?.click()} className={`mt-3 w-full ${addBtn}`}>
              {designs.second ? "Replace second design" : "Second design (optional)"}
            </button>
            <input
              ref={secondRef}
              type="file"
              accept={IMAGE_ACCEPT}
              hidden
              onChange={async (e) => {
                const r = await takeImage(e.target.files?.[0]);
                e.target.value = "";
                if (r && "error" in r) alert(r.error);
                else if (r) st().setDesign("second", r.url);
              }}
            />
          </>
        )}
        <RecentUploads onPick={(url) => st().setDesign("main", url)} />
      </Section>

      <Section title="Add">
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" className={addBtn} onClick={() => st().add({ ...common("Text"), kind: "text", x: cx - 300, y: cy - 40, w: 600, h: 80, rotation: 0, text: "Your text", font: "Arial, Helvetica, sans-serif", size: 64, weight: 700, color: "#1b1d23", align: "center", tracking: 0 })}>
            Text
          </button>
          <button type="button" className={addBtn} onClick={() => st().add({ ...common("Rectangle"), kind: "rect", x: cx - 200, y: cy - 130, w: 400, h: 260, rotation: 0, fill: "#ff5a1f", radius: 16 })}>
            Shape
          </button>
          <button type="button" className={addBtn} onClick={() => st().add({ ...common("Circle"), kind: "ellipse", x: cx - 150, y: cy - 150, w: 300, h: 300, rotation: 0, fill: "#1b1d23" })}>
            Circle
          </button>
          <button type="button" className={addBtn} onClick={() => imgRef.current?.click()}>
            Picture
          </button>
          <button
            type="button"
            className={`col-span-2 ${addBtn}`}
            onClick={() => {
              const q: Quad = [[cx - 250, cy - 170], [cx + 250, cy - 170], [cx + 250, cy + 170], [cx - 250, cy + 170]];
              const l: DesignLayer = { ...common("Logo spot"), kind: "design", quad: q, slot: "main", fit: "contain", pad: 0.08, backing: "", tint: "", grain: 0, round: false, corner: 0 };
              st().add(l);
            }}
          >
            Logo spot
          </button>
        </div>
        <input
          ref={imgRef}
          type="file"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            const r = await takeImage(f);
            if (r && "error" in r) return alert(r.error);
            if (!r || !f) return;
            const img = new Image();
            img.onload = () => {
              const k = Math.min(600 / img.naturalWidth, 600 / img.naturalHeight);
              const w = img.naturalWidth * k, h = img.naturalHeight * k;
              st().add({ ...common(f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Picture"), kind: "image", x: cx - w / 2, y: cy - h / 2, w, h, rotation: 0, src: r.url, fit: "contain" });
            };
            img.src = r.url;
          }}
        />
      </Section>

      <Section title={`Layers (${scene.layers.length})`}>
        <ul className="grid gap-0.5">
          {[...scene.layers].reverse().map((l) => (
            <li
              key={l.id}
              className={`group flex items-center gap-1 rounded-lg pr-1 text-[13px] ${l.id === selected ? "bg-[var(--brand-soft)] text-[var(--brand-dark)]" : "hover:bg-neutral-50"}`}
            >
              <button type="button" aria-label={l.visible ? `Hide ${l.name}` : `Show ${l.name}`} onClick={() => st().update(l.id, { visible: !l.visible })} className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${l.visible ? "text-neutral-600" : "text-neutral-300"} hover:bg-white`}>
                <Eye on={l.visible} />
              </button>
              <button type="button" onClick={() => st().select(l.id)} className={`min-w-0 flex-1 truncate py-1.5 text-left ${l.visible ? "" : "text-neutral-400"}`}>
                {l.name}
                <span className="ml-1.5 text-[11px] text-neutral-400">{KIND[l.kind]}</span>
              </button>
              <button type="button" aria-label={l.locked ? `Unlock ${l.name}` : `Lock ${l.name}`} onClick={() => st().update(l.id, { locked: !l.locked })} className={`grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-white ${l.locked ? "text-neutral-600" : "text-neutral-300 opacity-0 group-hover:opacity-100 focus:opacity-100"}`}>
                <Lock on={!!l.locked} />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-neutral-400">Locked layers (background, floor, walls) can&apos;t be clicked on the picture; pick them here or unlock them.</p>
      </Section>
    </aside>
  );
}
