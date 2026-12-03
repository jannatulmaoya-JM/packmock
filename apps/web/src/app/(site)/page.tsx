import Link from "next/link";
import { brand } from "@/config/brand";
import { BOX_TYPES, BoxTypeId, getBoxType } from "@/lib/boxTypes";
import HeroArt from "@/components/site/HeroArt";
import DielineThumb from "@/components/site/DielineThumb";

// A spread of popular styles for the home page; the rest are on /dielines
const FEATURED: BoxTypeId[] = ["tuck", "mailer", "pizza", "gable", "hexagon", "tube"];

const FEATURES = [
  { title: "Design on the dieline, see it in 3D", text: "Place text, logos and shapes on the flat dieline and watch every side of the 3D box update as you work." },
  { title: `${BOX_TYPES.length} print-ready dielines`, text: "Cut and fold lines at 1:1 for your exact size, with 3 mm bleed, a safe zone and board thickness built in." },
  { title: "Video in one click", text: "Render a 360° spin or an opening animation as MP4, up to 4K, for ads, product pages and client approvals." },
  { title: "Images up to 4K", text: "Export PNG mockups at HD, 2K or 4K — with a transparent background when you need it." },
  { title: "Photoshop & Illustrator", text: "Layered PSD for Photoshop, a print PDF for the printer, and dielines as editable PDF, SVG or EPS vectors." },
  { title: "Free and open source", text: "The editor is free to use and its code is open, so anyone can learn from it, run it or improve it." },
];

const STEPS = [
  { n: "1", title: "Pick a box", text: "Choose a box style and type in its size." },
  { n: "2", title: "Add your design", text: "Upload artwork for each side and choose card, kraft, matte or gloss." },
  { n: "3", title: "Download", text: "Get the dieline for printing, plus images and video to show the client." },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="overflow-hidden bg-gradient-to-b from-[var(--brand-soft)] to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 md:grid-cols-[1fr_1.05fr] md:py-20">
          <div>
            <p className="mb-4 inline-flex rounded-full border border-[var(--brand)]/20 bg-white px-3 py-1 text-xs font-medium text-[var(--brand-dark)]">
              Free · Open source · Runs in your browser
            </p>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight text-neutral-900 text-balance sm:text-5xl">
              Packaging mockups and dielines, in one place
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-neutral-600">{brand.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/editor" className="flex h-12 items-center rounded-xl bg-[var(--brand)] px-6 font-semibold text-white hover:bg-[var(--brand-dark)]">
                Start designing
              </Link>
              <Link href="/dielines" className="flex h-12 items-center rounded-xl border border-neutral-300 bg-white px-6 font-semibold text-neutral-800 hover:border-neutral-400">
                Browse dielines
              </Link>
            </div>
          </div>
          <HeroArt />
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="max-w-2xl text-3xl font-bold tracking-tight text-neutral-900 text-balance sm:text-4xl">Everything a packaging designer needs to show and ship a box</h2>
        <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title}>
              <h3 className="text-lg font-semibold text-neutral-900">{f.title}</h3>
              <p className="mt-2 leading-relaxed text-neutral-600">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-neutral-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--brand)] font-bold">{s.n}</span>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-neutral-300">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Box styles */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl">Start from a box style</h2>
          <Link href="/dielines" className="font-semibold text-[var(--brand-dark)] hover:underline">
            See all {BOX_TYPES.length} dielines →
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED.map((id) => getBoxType(id)).map((b) => (
            <Link key={b.id} href={`/editor?type=${b.id}`} className="group rounded-2xl border border-neutral-200 p-5 transition hover:border-[var(--brand)] hover:shadow-lg hover:shadow-neutral-900/5">
              <div className="grid aspect-[4/3] place-items-center rounded-xl bg-neutral-50 p-4">
                <DielineThumb id={b.id} className="max-h-full w-full" />
              </div>
              <h3 className="mt-4 font-semibold text-neutral-900 group-hover:text-[var(--brand-dark)]">{b.name}</h3>
              <p className="mt-1 text-sm text-neutral-500">{b.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Open source + CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <div className="grid gap-8 rounded-3xl bg-[var(--brand)] p-8 text-white sm:p-12 md:grid-cols-[1.4fr_1fr] md:items-center">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">Free to use. Open to everyone.</h2>
            <p className="mt-4 max-w-xl text-lg text-white/85">
              The editor, 3D preview and dielines are free. Pro features for studios — 4K video, cloud projects and premium templates — are coming.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/editor" className="flex h-12 items-center rounded-xl bg-white px-6 font-semibold text-[var(--brand-dark)] hover:bg-white/90">
              Open the editor
            </Link>
            <Link href="/pricing" className="flex h-12 items-center rounded-xl px-6 font-semibold text-white ring-1 ring-white/60 hover:bg-white/10">
              See pricing
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
