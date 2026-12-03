import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import { BOX_TYPES } from "@/lib/boxTypes";
import PageIntro from "@/components/site/PageIntro";

export const metadata: Metadata = { title: `Mockups — ${brand.name}` };

/** Simple outline icons for each packaging family. */
const ICONS: Record<string, React.ReactNode> = {
  box: <path d="M8 18 32 8l24 10v28L32 56 8 46Z M8 18l24 10 24-10 M32 28v28" />,
  bottle: <path d="M27 6h10v8l4 6v32a4 4 0 0 1-4 4H27a4 4 0 0 1-4-4V20l4-6Z M23 30h18" />,
  bag: <path d="M14 20h36l-3 36H17Z M24 20v-4a8 8 0 0 1 16 0v4" />,
  can: <path d="M18 12c0-3 28-3 28 0v40c0 3-28 3-28 0Z M18 12c0 3 28 3 28 0" />,
  pouch: <path d="M16 10h32l-2 8 2 34c0 3-32 3-32 0l2-34Z M18 18h28" />,
  cup: <path d="M14 14h36l-5 42H19Z M12 14h40 M18 24h28" />,
  supplement: <path d="M22 8h20v8H22Z M20 18h24v36a3 3 0 0 1-3 3H23a3 3 0 0 1-3-3Z M20 28h24 M20 44h24" />,
  apparel: <path d="M24 8c2 4 14 4 16 0l12 5 8 13-9 5-4-5v31H17V26l-4 5-9-5 8-13Z" />,
};

const FAMILIES: { id: string; name: string; ready: boolean; note: string; href?: string }[] = [
  { id: "box", name: "Boxes", ready: true, note: `${BOX_TYPES.filter((b) => (b.family ?? "box") === "box" && !["bag", "cup", "garment"].includes(b.model)).length} styles ready`, href: "/editor" },
  { id: "bottle", name: "Bottles & jars", ready: true, note: "Water, wine, whiskey, beer, milk jug, dropper, pump, spray, tube…", href: "/editor?type=bottle" },
  { id: "bag", name: "Paper & shopping bags", ready: true, note: "Rope, flat, die-cut handle and grocery bags", href: "/editor?type=bag" },
  { id: "can", name: "Cans & tins", ready: true, note: "Drink can, food can, round tin", href: "/editor?type=drinkcan" },
  { id: "pouch", name: "Pouches & sachets", ready: true, note: "Stand-up, flat, sachet, chips bag", href: "/editor?type=standup" },
  { id: "cup", name: "Cups & tubs", ready: true, note: "Coffee cups with lids, cold cup, tub, bucket", href: "/editor?type=cuplid" },
  { id: "supplement", name: "Supplements", ready: true, note: "Capsule bottle, protein tub, tablet tube, box", href: "/editor?type=supplement" },
  { id: "apparel", name: "T-shirts & apparel", ready: true, note: "T-shirt and polo, print front and back", href: "/editor?type=tshirt" },
];

export default function MockupsPage() {
  return (
    <>
      <PageIntro title="3D packaging mockups">
        Put your design on real packaging shapes, turn them in 3D and export images up to 4K or MP4 video. Every shape takes your own size — tall, short, wide or slim.
      </PageIntro>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FAMILIES.map((f) => {
            const card = (
              <>
                <div className={`grid aspect-[4/3] place-items-center rounded-xl ${f.ready ? "bg-[var(--brand-soft)] text-[var(--brand-dark)]" : "bg-neutral-50 text-neutral-300"}`}>
                  <svg viewBox="0 0 64 64" className="h-24 w-24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden>
                    {ICONS[f.id]}
                  </svg>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-neutral-900">{f.name}</h2>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${f.ready ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{f.note}</span>
                </div>
              </>
            );
            return f.ready ? (
              <Link key={f.id} href={f.href ?? "/editor"} className="rounded-2xl border border-neutral-200 p-5 transition hover:border-[var(--brand)] hover:shadow-lg hover:shadow-neutral-900/5">
                {card}
              </Link>
            ) : (
              <div key={f.id} className="rounded-2xl border border-neutral-200 p-5 opacity-80">
                {card}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
