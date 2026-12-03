import Link from "next/link";
import BrandMark from "./BrandMark";

export const NAV = [
  { href: "/mockups", label: "Mockups" },
  { href: "/dielines", label: "Dielines" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <BrandMark />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden h-10 items-center rounded-lg px-3 text-sm font-medium text-neutral-700 hover:bg-neutral-100 sm:flex">
            Log in
          </Link>
          <Link href="/workspace" className="flex h-10 items-center rounded-lg bg-neutral-900 px-4 text-sm font-semibold text-white hover:bg-neutral-700">
            Workspace
          </Link>
        </div>
      </div>
      {/* Phone: nav as a scrolling row */}
      <nav aria-label="Main mobile" className="flex gap-1 overflow-x-auto border-t border-neutral-100 px-3 py-1.5 md:hidden">
        {[...NAV, { href: "/login", label: "Log in" }].map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-lg px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
