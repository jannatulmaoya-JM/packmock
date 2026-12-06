import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@/config/brand";
import { DIELINE_NAMES } from "@/lib/dieline/boxes";
import { categories, findCategory, productImage } from "@/lib/catalog";
import DielineThumb from "@/components/site/DielineThumb";

type Params = { category: string; type: string };

// every group/product pair (both segments, so it never comes back empty — Cache Components needs one)
export function generateStaticParams() {
  return categories().flatMap((c) => c.items.map((b) => ({ category: c.id, type: b.id })));
}

const find = (p: Params) => {
  const c = findCategory(p.category);
  const b = c?.items.find((x) => x.id === p.type);
  return c && b ? { c, b } : null;
};

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const f = find(await params);
  return { title: `${f ? `${f.b.name} dieline` : "Dieline"} — ${brand.name}` };
}

/** Dielines, step 3: one product — how it looks, its flat dieline, its size, and where to go next. */
export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const f = find(await params);
  if (!f) notFound();
  const { c, b } = f;
  const more = c.items.filter((x) => x.id !== b.id).slice(0, 4);
  const btn = "flex h-12 items-center justify-center rounded-xl px-5 text-[15px] font-semibold";
  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <nav className="text-sm text-neutral-500" aria-label="Breadcrumb">
        <Link href="/dielines" className="font-medium text-[var(--brand-dark)] hover:underline">
          Dielines
        </Link>{" "}
        /{" "}
        <Link href={`/dielines/${c.id}`} className="font-medium text-[var(--brand-dark)] hover:underline">
          {c.label}
        </Link>{" "}
        / {b.name}
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <figure className="relative aspect-[9/7] overflow-hidden rounded-2xl bg-[#e9ecf1]">
            <Image src={productImage(b.id)} alt={`${b.name}, made up`} fill priority sizes="(min-width: 1024px) 620px, (min-width: 640px) 45vw, 92vw" className="object-cover" />
            <figcaption className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-neutral-700">Made up</figcaption>
          </figure>
          <figure className="relative grid aspect-[9/7] place-items-center rounded-2xl border border-neutral-200 bg-white p-6">
            <DielineThumb id={b.id} className="max-h-full w-full" />
            <figcaption className="absolute left-3 top-3 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">Flat dieline</figcaption>
          </figure>
        </div>

        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-[var(--brand-dark)]">{c.label}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">{b.name}</h1>
          <p className="mt-1 text-neutral-500">{DIELINE_NAMES[b.id]}</p>
          <p className="mt-4 text-[17px] leading-relaxed text-neutral-700">{b.description}.</p>

          <dl className="mt-6 flex justify-around gap-3 rounded-2xl bg-neutral-50 p-4 text-center">
            {(["width", "depth", "height"] as const).filter((k) => !b.hideSizes?.includes(k)).map((k) => (
              <div key={k}>
                <dt className="text-xs text-neutral-500">{b.sizeLabels?.[k] ?? k[0].toUpperCase() + k.slice(1)}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-neutral-900">{b.defaults[k]} mm</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-neutral-500">Standard size. Type any size in mm, cm or inches; the dieline is redrawn to match.</p>

          <div className="mt-6 grid gap-3">
            <Link href={`/editor?type=${b.id}&view=dieline`} className={`${btn} bg-[var(--brand)] text-white hover:bg-[var(--brand-dark)]`}>
              Set size &amp; download dieline
            </Link>
            <div className="grid grid-cols-2 gap-3">
              <Link href={`/editor?type=${b.id}`} className={`${btn} border border-neutral-300 text-neutral-800 hover:border-[var(--brand)]`}>
                3D mockup
              </Link>
              <Link href={`/editor?type=${b.id}&view=design`} className={`${btn} border border-neutral-300 text-neutral-800 hover:border-[var(--brand)]`}>
                Design online
              </Link>
            </div>
          </div>

          <ul className="mt-6 grid gap-2 text-sm text-neutral-600">
            <li>Red lines are cuts, dashed blue lines are folds</li>
            <li>3 mm bleed and a safe zone drawn in</li>
            <li>Download as print-ready PDF, layered PSD, or PDF / SVG / EPS dieline</li>
          </ul>
        </div>
      </div>

      {more.length > 0 && (
        <>
          <h2 className="mt-14 text-xl font-bold tracking-tight text-neutral-900">More {c.label.toLowerCase()}</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {more.map((x) => (
              <Link key={x.id} href={`/dielines/${c.id}/${x.id}`} className="group rounded-2xl border border-neutral-200 p-3 hover:border-[var(--brand)]">
                <div className="relative aspect-[9/7] overflow-hidden rounded-xl bg-[#e9ecf1]">
                  <Image src={productImage(x.id)} alt={x.name} fill sizes="(min-width: 1024px) 260px, 45vw" className="object-cover transition duration-300 group-hover:scale-[1.03]" />
                </div>
                <p className="mt-2 text-sm font-medium text-neutral-900">{x.name}</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
