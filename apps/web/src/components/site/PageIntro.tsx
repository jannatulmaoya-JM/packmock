import type { ReactNode } from "react";

/** Title block at the top of inner pages. */
export default function PageIntro({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="border-b border-neutral-100 bg-[var(--brand-soft)]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 text-balance sm:text-[44px] sm:leading-[1.1]">{title}</h1>
        {children && <div className="mt-4 max-w-2xl text-[17px] leading-relaxed text-neutral-600">{children}</div>}
      </div>
    </section>
  );
}
