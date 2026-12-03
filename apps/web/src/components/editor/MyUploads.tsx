"use client";

import { useEffect, useState } from "react";
import { UPLOADS_EVENT, UploadMeta, getAsset, hideUpload, listUploads } from "@/lib/design/persist";
import { UPLOAD_DRAG, addUploadToDesign } from "./designActions";

type Item = UploadMeta & { url: string };

/**
 * "My uploads": every picture the person has uploaded in this browser (any project),
 * newest first. Click one to put it on the design, or drag it to where it should go;
 * × takes it out of the list (designs that use it keep it).
 */
export default function MyUploads() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    let urls: string[] = [];
    const load = async () => {
      const list = await listUploads().catch(() => [] as UploadMeta[]);
      const next: Item[] = [];
      for (const u of list) {
        const blob = await getAsset(u.id).catch(() => undefined);
        if (blob) next.push({ ...u, url: URL.createObjectURL(blob) });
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
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  if (items === null) return <p className="text-xs text-neutral-400">Loading…</p>;
  if (!items.length)
    return <p className="text-xs leading-relaxed text-neutral-400">Pictures you upload show up here, so you can use them again in any design.</p>;

  return (
    <div className="grid max-h-[280px] grid-cols-3 gap-2 overflow-y-auto pr-1">
      {items.map((u) => (
        <div key={u.id} className="group relative">
          <button
            type="button"
            title={`${u.name} — click to add, or drag onto the design`}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(UPLOAD_DRAG, JSON.stringify({ id: u.id, name: u.name, size: u.size, addedAt: u.addedAt }));
              e.dataTransfer.effectAllowed = "copy";
            }}
            disabled={busy === u.id}
            onClick={async () => {
              setBusy(u.id);
              const err = await addUploadToDesign(u);
              setBusy(null);
              if (err) alert(err);
            }}
            className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:12px_12px] p-1 hover:border-[var(--brand)] disabled:opacity-50"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
            <img src={u.url} alt={u.name} className="max-h-full max-w-full object-contain" draggable={false} />
          </button>
          <button
            type="button"
            aria-label={`Remove ${u.name} from My uploads`}
            onClick={() => hideUpload(u)}
            className="absolute -right-1.5 -top-1.5 hidden h-5 w-5 items-center justify-center rounded-full bg-neutral-800 text-[11px] leading-none text-white group-hover:flex"
          >
            ×
          </button>
          <p className="mt-0.5 truncate text-[10px] text-neutral-500">{u.name}</p>
        </div>
      ))}
    </div>
  );
}
