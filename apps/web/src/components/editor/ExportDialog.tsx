"use client";

import { useState } from "react";
import { ANIMATIONS, IMAGE_SIZES, VIDEO_SIZES, VideoAnimation, exportImage, exportVideo } from "@/lib/exporter";
import { Segmented } from "./ui";
import { DIELINE_FORMATS, downloadDieline } from "@/lib/dieline/download";

type Tab = "image" | "video" | "dieline";

export default function ExportDialog({ initialTab, onClose }: { initialTab: Tab; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [imgSize, setImgSize] = useState(0);
  const [transparent, setTransparent] = useState(false);
  const [vidSize, setVidSize] = useState(1);
  const [animation, setAnimation] = useState<VideoAnimation>("showcase");
  const [seconds, setSeconds] = useState(6);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = progress !== null;

  const run = async () => {
    setError(null);
    setProgress(0);
    try {
      if (tab === "image") await exportImage(IMAGE_SIZES[imgSize], transparent);
      else await exportVideo({ res: VIDEO_SIZES[vidSize], animation, seconds, fps: 30, onProgress: setProgress });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong while exporting.");
    } finally {
      setProgress(null);
    }
  };

  const optionBtn = (active: boolean) =>
    `h-10 rounded-lg border px-3 text-left text-[13px] transition ${
      active ? "border-[var(--brand)] bg-[var(--brand-soft)] font-medium text-neutral-900" : "border-neutral-200 text-neutral-600 hover:border-neutral-300"
    }`;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="export-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="export-title" className="text-base font-semibold text-neutral-900">Download</h2>
          <button type="button" onClick={onClose} disabled={busy} className="h-9 w-9 rounded-lg text-xl text-neutral-500 hover:bg-neutral-100 disabled:opacity-40" aria-label="Close">
            ×
          </button>
        </div>

        <Segmented
          value={tab}
          onChange={(t) => !busy && setTab(t)}
          options={[
            { id: "image", label: "Image" },
            { id: "video", label: "Video" },
            { id: "dieline", label: "Dieline" },
          ]}
        />

        {tab === "dieline" ? (
          <div className="mt-4 grid gap-2">
            <p className="text-[13px] text-neutral-600">Flat cut-and-fold layout at real size (1:1). Red = cut, dashed blue = fold.</p>
            {DIELINE_FORMATS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  downloadDieline(f.id);
                  onClose();
                }}
                className="flex h-12 items-center justify-between rounded-lg border border-neutral-200 px-3 text-left text-[13px] hover:border-[var(--brand)]"
              >
                <span className="font-semibold text-neutral-900">{f.label}</span>
                <span className="text-xs text-neutral-500">{f.note}</span>
              </button>
            ))}
          </div>
        ) : tab === "image" ? (
          <div className="mt-4 grid gap-2">
            {IMAGE_SIZES.map((r, i) => (
              <button key={r.label} type="button" className={optionBtn(i === imgSize)} onClick={() => setImgSize(i)}>
                {r.label}
              </button>
            ))}
            <label className="mt-1 flex items-center gap-2 text-[13px] text-neutral-700">
              <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
              Transparent background
            </label>
          </div>
        ) : (
          <div className="mt-4 grid gap-4">
            <div className="grid grid-cols-3 gap-2">
              {ANIMATIONS.map((a) => (
                <button key={a.id} type="button" className={optionBtn(a.id === animation)} onClick={() => setAnimation(a.id)}>
                  {a.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {VIDEO_SIZES.map((r, i) => (
                <button key={r.label} type="button" className={optionBtn(i === vidSize)} onClick={() => setVidSize(i)}>
                  {r.label}
                </button>
              ))}
            </div>
            <label className="text-[13px] text-neutral-700">
              Length: <span className="font-medium tabular-nums">{seconds} s</span>
              <input type="range" min={3} max={15} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="mt-1 w-full accent-[var(--brand)]" />
            </label>
          </div>
        )}

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[13px] text-red-700">{error}</p>}

        {busy && (
          <div className="mt-4">
            <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
              <div className="h-full bg-[var(--brand)] transition-[width]" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              {tab === "video" ? `Rendering video… ${Math.round((progress ?? 0) * 100)}%` : "Rendering image…"}
            </p>
          </div>
        )}

        {tab !== "dieline" && (
          <button
            type="button"
            onClick={run}
            disabled={busy}
            className="mt-5 h-11 w-full rounded-xl bg-[var(--brand)] text-sm font-semibold text-white hover:bg-[var(--brand-dark)] disabled:opacity-60"
          >
            {busy ? "Please wait…" : tab === "image" ? "Download PNG" : "Render & download MP4"}
          </button>
        )}
      </div>
    </div>
  );
}
