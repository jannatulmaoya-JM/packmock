import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "@/config/brand";
import PageIntro from "@/components/site/PageIntro";

export const metadata: Metadata = { title: `About — ${brand.name}` };

export default function AboutPage() {
  return (
    <>
      <PageIntro title={`About ${brand.name}`}>
        {brand.name} is a free, open-source tool for packaging designers: see a box in 3D, get its dieline at the exact size, and export images and video — all in the browser.
      </PageIntro>
      <section className="mx-auto grid max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-2">
        <div className="space-y-4 text-[17px] leading-relaxed text-neutral-700">
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Why we are building it</h2>
          <p>Good packaging tools are often expensive or locked to one company. We want designers, small brands and print shops anywhere to be able to make a box, check it in 3D and send a correct dieline to print — without paying first.</p>
          <p>The core editor stays free and its code is open. Paid plans will cover the costly parts, like cloud rendering and storage, so the project can keep growing.</p>
        </div>
        <div className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-neutral-900">Get involved</h2>
          <ul className="grid gap-3 text-neutral-700">
            <li className="rounded-xl border border-neutral-200 p-4">
              <strong className="block text-neutral-900">Use it</strong>
              <Link href="/editor" className="text-[var(--brand-dark)] hover:underline">Open the editor</Link> and tell us what is missing.
            </li>
            <li className="rounded-xl border border-neutral-200 p-4">
              <strong className="block text-neutral-900">Read the code</strong>
              {brand.github ? (
                <a href={brand.github} className="text-[var(--brand-dark)] hover:underline">See the project on GitHub</a>
              ) : (
                <span>The GitHub repository will be linked here soon.</span>
              )}
            </li>
            <li className="rounded-xl border border-neutral-200 p-4">
              <strong className="block text-neutral-900">Say hello</strong>
              {brand.email ? <span>Write to {brand.email}</span> : <span>A contact address will be added soon.</span>}
            </li>
          </ul>
        </div>
      </section>
    </>
  );
}
