import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { brand } from "@/config/brand";
import { BOX_TYPES } from "@/lib/boxTypes";
import { categories, productImage } from "@/lib/catalog";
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

/** Dielines, step 1: pick a group. Each card shows what its products look like. */
export default function DielinesPage() {
  return (
    <>
      <PageIntro title={`${BOX_TYPES.length} packaging dielines`}>
        Pick a group to see its products. Every dieline is drawn for the exact size you type — in mm, cm or inches — with 3 mm bleed and a safe zone, and downloads as a print-ready PDF, a layered PSD, or a plain dieline in PDF, SVG or EPS.
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories().map((c, ci) => (
            <Link
              key={c.id}
              href={`/dielines/${c.id}`}
              className="group flex flex-col rounded-2xl border border-neutral-200 p-4 transition hover:border-[var(--brand)] hover:shadow-lg hover:shadow-neutral-900/5"
            >
              <div className="grid aspect-[4/3] grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden rounded-xl">
                {c.items.slice(0, 3).map((b, i) => (
                  <div key={b.id} className={`relative bg-[#e9ecf1] ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                    <Image src={productImage(b.id)} alt={b.name} fill loading={ci < 3 ? "eager" : "lazy"} sizes={i === 0 ? "(min-width: 1024px) 250px, 60vw" : "120px"} className="object-cover transition duration-300 group-hover:scale-[1.03]" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h2 className="font-semibold text-neutral-900">{c.label}</h2>
                <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-medium text-[var(--brand-dark)]">{c.items.length} styles</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-500">{c.blurb}</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-14 text-2xl font-bold tracking-tight text-neutral-900">Coming soon</h2>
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
