import Link from "next/link";
import { brand } from "@/config/brand";
import BrandMark from "./BrandMark";

const COLUMNS = [
  { title: "Product", links: [{ href: "/editor", label: "Editor" }, { href: "/mockups", label: "Mockups" }, { href: "/dielines", label: "Dielines" }, { href: "/pricing", label: "Pricing" }] },
  { title: "Account", links: [{ href: "/login", label: "Log in" }, { href: "/signup", label: "Sign up" }, { href: "/workspace", label: "My workspace" }] },
  { title: "Project", links: [{ href: "/about", label: "About" }, ...(brand.github ? [{ href: brand.github, label: "GitHub" }] : [])] },
];

export default function SiteFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-neutral-50">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <BrandMark />
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-neutral-500">{brand.tagline}. Free and open source.</p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h3 className="text-sm font-semibold text-neutral-900">{c.title}</h3>
            <ul className="mt-3 grid gap-2">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-neutral-500 hover:text-neutral-900">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-neutral-200 py-5 text-center text-xs text-neutral-400">
        © {brand.name}. Open-source software.
      </div>
    </footer>
  );
}
