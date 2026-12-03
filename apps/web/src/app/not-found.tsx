import Link from "next/link";
import SiteHeader from "@/components/site/SiteHeader";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="grid flex-1 place-items-center px-4 py-24 text-center">
        <div>
          <p className="text-sm font-semibold text-[var(--brand-dark)]">404</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-neutral-900">This page doesn&apos;t exist</h1>
          <p className="mt-2 text-neutral-500">The link may be old, or the page has moved.</p>
          <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-xl bg-[var(--brand)] px-5 font-semibold text-white hover:bg-[var(--brand-dark)]">
            Go home
          </Link>
        </div>
      </main>
    </div>
  );
}
