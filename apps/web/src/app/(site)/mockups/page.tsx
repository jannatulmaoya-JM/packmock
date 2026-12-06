import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { SCENE_LIST } from "@/lib/mockup/scenes";
import MockupThumb from "@/components/mockup/MockupThumb";
import PageIntro from "@/components/site/PageIntro";

export const metadata: Metadata = { title: `Mockups — ${brand.name}` };

/** Mockup Studio, step 1: pick a scene. */
export default function MockupsPage() {
  return (
    <>
      <PageIntro title="Mockups for your logo and designs">
        No PSD to download, no Photoshop needed. Pick a scene, drop in your logo or design, and arrange every part of it
        yourself — move, recolour, hide or add layers. Download a PNG, JPG, SVG, PDF or a layered PSD.
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SCENE_LIST.map((s) => (
            <Link
              key={s.id}
              href={`/studio/${s.id}`}
              className="group flex flex-col rounded-2xl border border-neutral-200 p-4 transition hover:border-[var(--brand)] hover:shadow-lg hover:shadow-neutral-900/5"
            >
              <div className="overflow-hidden rounded-xl">
                <MockupThumb id={s.id} className="transition duration-300 group-hover:scale-[1.03]" />
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h2 className="font-semibold text-neutral-900">{s.name}</h2>
                <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-medium text-[var(--brand-dark)]">{s.group}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-500">{s.blurb}</p>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl bg-neutral-50 p-6 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">Looking for 3D packaging?</h2>
            <p className="mt-1 text-sm text-neutral-600">Boxes, bottles, bags and more — in 3D, at your own size, with print-ready dielines.</p>
          </div>
          <Link href="/dielines" className="flex h-11 shrink-0 items-center rounded-xl bg-neutral-900 px-5 text-sm font-semibold text-white hover:bg-neutral-700">
            Browse packaging
          </Link>
        </div>
      </section>
    </>
  );
}
