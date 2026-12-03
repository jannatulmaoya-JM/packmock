import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import PageIntro from "@/components/site/PageIntro";

export const metadata: Metadata = { title: `Pricing — ${brand.name}` };

// Prices are not set yet — fill in when the plans go live.
const PLANS = [
  {
    name: "Free",
    price: "$0",
    note: "For everyone, forever",
    cta: { href: "/editor", label: "Start designing" },
    highlight: false,
    features: [
      "3D box editor and live preview",
      "All box styles and sizes",
      "Dielines as PDF, SVG and EPS",
      "PNG images up to HD",
      "MP4 video up to 720p",
      "Small watermark on images and video",
    ],
  },
  {
    name: "Pro",
    price: "Coming soon",
    note: "For designers and studios",
    cta: { href: "/signup", label: "Join the waitlist" },
    highlight: true,
    features: [
      "Everything in Free",
      "Images and video up to 4K",
      "No watermark",
      "Save projects in the cloud",
      "Layered PSD export for Photoshop",
      "Premium templates and mockup scenes",
    ],
  },
  {
    name: "Team",
    price: "Coming soon",
    note: "For agencies and print shops",
    cta: { href: "/signup", label: "Join the waitlist" },
    highlight: false,
    features: ["Everything in Pro", "Shared team projects", "Your brand colours and fonts", "Client review links", "Priority support"],
  },
];

export default function PricingPage() {
  return (
    <>
      <PageIntro title="Simple pricing">
        The editor and dielines are free and open source. Paid plans for professionals are coming — join the waitlist to hear first.
      </PageIntro>
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((p) => (
            <article key={p.name} className={`flex flex-col rounded-2xl p-6 ${p.highlight ? "bg-neutral-950 text-white ring-2 ring-[var(--brand)]" : "border border-neutral-200"}`}>
              <h2 className="text-lg font-semibold">{p.name}</h2>
              <p className={`text-sm ${p.highlight ? "text-neutral-400" : "text-neutral-500"}`}>{p.note}</p>
              <p className="mt-5 text-3xl font-bold tracking-tight">{p.price}</p>
              <ul className="mt-6 grid flex-1 gap-3">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-3 text-sm">
                    <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                      <path d="m4 10 4 4 8-8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
              <Link
                href={p.cta.href}
                className={`mt-8 flex h-11 items-center justify-center rounded-xl font-semibold ${p.highlight ? "bg-[var(--brand)] text-white hover:bg-[var(--brand-dark)]" : "border border-neutral-300 hover:border-neutral-400"}`}
              >
                {p.cta.label}
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-8 text-sm text-neutral-500">Plan contents may change before launch.</p>
      </section>
    </>
  );
}
