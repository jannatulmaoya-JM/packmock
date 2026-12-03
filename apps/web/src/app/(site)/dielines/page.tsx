import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { BOX_TYPES, CATEGORIES, categoryOf } from "@/lib/boxTypes";
import { DIELINE_NAMES } from "@/lib/dieline/boxes";
import DielineThumb from "@/components/site/DielineThumb";
import PageIntro from "@/components/site/PageIntro";

export const metadata: Metadata = { title: `Dielines — ${brand.name}` };

// Styles we plan to add next (shown as "coming soon")
const COMING = [
  "Bottle carrier (4 and 6 pack)",
  "Card wallet (pocket folder)",
  "Five-panel book wrap",
  "Square-bottom (flat-bottom) pouch",
  "Rectangular hinged tin",
];

export default function DielinesPage() {
  return (
    <>
      <PageIntro title={`${BOX_TYPES.length} packaging dielines`}>
        Every dieline is drawn for the exact size you type — in mm, cm or inches — with 3 mm bleed and a safe zone, and downloads at 1:1 as a print-ready PDF with your artwork, a layered PSD, or a plain dieline in PDF, SVG or EPS. Red lines are cuts, dashed blue lines are folds.
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <nav className="mb-10 flex flex-wrap gap-2" aria-label="Dieline groups">
          {CATEGORIES.map((c) => (
            <a key={c.id} href={`#${c.id}`} className="rounded-full border border-neutral-300 px-3.5 py-1.5 text-sm font-medium text-neutral-700 hover:border-[var(--brand)] hover:text-[var(--brand-dark)]">
              {c.label} <span className="text-neutral-400">{c.ids.length}</span>
            </a>
          ))}
        </nav>

        {CATEGORIES.map((c) => (
          <div key={c.id} id={c.id} className="mb-14 scroll-mt-20">
            <h2 className="mb-5 text-2xl font-bold tracking-tight text-neutral-900">{c.label}</h2>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {BOX_TYPES.filter((b) => categoryOf(b.id) === c.id).map((b) => (
                <article key={b.id} className="flex flex-col rounded-2xl border border-neutral-200 p-5">
                  <div className="grid aspect-[4/3] place-items-center rounded-xl bg-neutral-50 p-4">
                    <DielineThumb id={b.id} className="max-h-full w-full" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-neutral-900">{b.name}</h3>
                  <p className="text-sm text-neutral-500">{DIELINE_NAMES[b.id]}</p>
                  <p className="mt-2 flex-1 text-sm text-neutral-600">{b.description}</p>
                  <p className="mt-3 text-xs tabular-nums text-neutral-400">
                    Default {b.defaults.width} × {b.defaults.depth} × {b.defaults.height} mm
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <Link href={`/editor?type=${b.id}&view=dieline`} className="flex h-10 items-center justify-center rounded-lg border border-neutral-300 text-sm font-medium hover:border-neutral-400">
                      Size &amp; download
                    </Link>
                    <Link href={`/editor?type=${b.id}&view=design`} className="flex h-10 items-center justify-center rounded-lg bg-[var(--brand)] text-sm font-semibold text-white hover:bg-[var(--brand-dark)]">
                      Design it
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))}

        <h2 className="mt-6 text-2xl font-bold tracking-tight text-neutral-900">Coming soon</h2>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COMING.map((name) => (
            <li key={name} className="rounded-xl border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-600">
              {name}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
