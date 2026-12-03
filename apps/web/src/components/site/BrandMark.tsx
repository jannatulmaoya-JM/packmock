import Link from "next/link";
import { brand } from "@/config/brand";

/** Logo + name, links home. Uses brand.logo when set, otherwise a letter mark. */
export default function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={`${brand.name} home`}>
      {brand.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo can be SVG from /public
        <img src={brand.logo} alt="" width={size} height={size} className="rounded-lg" />
      ) : (
        <span
          className="grid place-items-center rounded-lg bg-[var(--brand)] font-bold text-white"
          style={{ width: size, height: size, fontSize: size * 0.45 }}
        >
          {brand.name[0]}
        </span>
      )}
      <span className="text-[15px] font-semibold text-neutral-900">{brand.name}</span>
    </Link>
  );
}
