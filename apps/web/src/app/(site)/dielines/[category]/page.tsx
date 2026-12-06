import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brand } from "@/config/brand";
import { DIELINE_NAMES } from "@/lib/dieline/boxes";
import { categories, findCategory, productImage } from "@/lib/catalog";
import DielineThumb from "@/components/site/DielineThumb";
import PageIntro from "@/components/site/PageIntro";

export function generateStaticParams() {
  return categories().map((c) => ({ category: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const c = findCategory((await params).category);
  return { title: `${c?.label ?? "Dielines"} — ${brand.name}` };
}

/** Dielines, step 2: every product in one group, as it looks made up; its dieline shows on hover. */
export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const c = findCategory((await params).category);
  if (!c) notFound();
  return (
    <>
      <PageIntro title={c.label}>
        <nav className="mb-3 text-sm text-neutral-500" aria-label="Breadcrumb">
          <Link href="/dielines" className="font-medium text-[var(--brand-dark)] hover:underline">
            Dielines
          </Link>{" "}
          / {c.label}
        </nav>
        {c.blurb}. Point at a product to see its flat dieline; open it to set your size, design it or download.
      </PageIntro>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {c.items.map((b, i) => (
            <Link
              key={b.id}
              href={`/dielines/${c.id}/${b.id}`}
              className="group flex flex-col rounded-2xl border border-neutral-200 p-4 transition hover:border-[var(--brand)] hover:shadow-lg hover:shadow-neutral-900/5"
            >
              <div className="relative aspect-[9/7] overflow-hidden rounded-xl bg-[#e9ecf1]">
                <Image src={productImage(b.id)} alt={b.name} fill loading={i < 3 ? "eager" : "lazy"} sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw" className="object-cover transition duration-300 group-hover:opacity-0" />
                <div className="absolute inset-0 grid place-items-center bg-white p-5 opacity-0 transition duration-300 group-hover:opacity-100">
                  <DielineThumb id={b.id} className="max-h-full w-full" />
                </div>
              </div>
              <h2 className="mt-4 text-lg font-semibold text-neutral-900">{b.name}</h2>
              <p className="text-sm text-neutral-500">{DIELINE_NAMES[b.id]}</p>
              <p className="mt-2 flex-1 text-sm text-neutral-600">{b.description}</p>
              <p className="mt-3 text-xs tabular-nums text-neutral-400">
                Standard {b.defaults.width} × {b.defaults.depth} × {b.defaults.height} mm
              </p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
