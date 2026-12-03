import DielineThumb from "./DielineThumb";

/** Hero picture: a flat dieline turning into a finished 3D box. */
export default function HeroArt() {
  return (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-[560px]">
      {/* Dieline sheet */}
      <div className="absolute left-0 top-[6%] w-[58%] -rotate-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl shadow-neutral-900/5">
        <div className="mb-2 flex items-center justify-between text-[11px] text-neutral-400">
          <span>Dieline · 1:1</span>
          <span className="flex gap-2">
            <span className="text-red-500">— cut</span>
            <span className="text-sky-500">- - fold</span>
          </span>
        </div>
        <DielineThumb id="tuck" className="h-auto w-full" />
      </div>

      {/* 3D box */}
      <svg viewBox="0 -30 300 350" className="absolute bottom-0 right-0 w-[58%] drop-shadow-2xl" aria-hidden>
        <ellipse cx="150" cy="292" rx="118" ry="18" fill="#000" opacity="0.08" />
        {/* open lid, hinged on the back edge */}
        <polygon points="150,62 236,92 236,8 150,-22" fill="#f3f0e8" stroke="#d6d1c4" />
        {/* top rim + inside */}
        <polygon points="64,92 150,62 236,92 150,122" fill="#e9e4d8" />
        {/* front (brand colour) */}
        <polygon points="64,92 150,122 150,292 64,262" fill="var(--brand)" />
        {/* side (darker) */}
        <polygon points="150,122 236,92 236,262 150,292" fill="var(--brand-dark)" />
        {/* label on front */}
        <polygon points="78,160 136,180 136,224 78,204" fill="#fff" opacity="0.92" />
        <polygon points="86,176 128,191 128,197 86,182" fill="var(--brand)" opacity="0.8" />
        <polygon points="86,189 116,199 116,204 86,194" fill="#bbb" />
        {/* side stripes */}
        <polygon points="158,150 228,126 228,134 158,158" fill="#fff" opacity="0.35" />
        <polygon points="158,166 210,148 210,154 158,172" fill="#fff" opacity="0.25" />
      </svg>

      {/* Arrow */}
      <svg viewBox="0 0 80 40" className="absolute left-[44%] top-[44%] w-[16%] text-neutral-400" aria-hidden>
        <path d="M4 30 C 26 4, 52 4, 70 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeDasharray="5 5" />
        <path d="M62 12 L72 21 L60 26" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}
