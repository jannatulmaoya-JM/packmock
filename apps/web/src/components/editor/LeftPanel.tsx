"use client";

import { useId, useRef, useState } from "react";
import { SIZE_LIMITS, categoryOf, CATEGORIES, getBoxType } from "@/lib/boxTypes";
import { CAP_SIZED, bottleShape, labelSize } from "@/lib/bottle";
import { UNITS, UNIT_OPTIONS, Unit, fromUnit, toUnit } from "@/lib/units";
import { useEditor } from "@/store/editor";
import ProductPicker, { ProductIcon } from "./ProductPicker";
import { ColorField, Section, Segmented } from "./ui";

// Common board thicknesses (mm)
const BOARDS = [
  { mm: 0, label: "Ignore (0 mm)" },
  { mm: 0.15, label: "Paper 0.15 mm" },
  { mm: 0.3, label: "Thin card 0.3 mm" },
  { mm: 0.4, label: "Folding card 0.4 mm" },
  { mm: 0.45, label: "Food board 0.45 mm" },
  { mm: 0.5, label: "Card 0.5 mm" },
  { mm: 0.6, label: "Thick card 0.6 mm" },
  { mm: 0.8, label: "Heavy card 0.8 mm" },
  { mm: 1.5, label: "E-flute 1.5 mm" },
  { mm: 3, label: "B-flute 3 mm" },
];

const SIZE_FIELDS = [
  { key: "width", label: "Width" },
  { key: "depth", label: "Depth" },
  { key: "height", label: "Height" },
] as const;

/** One size row: number box + slider, shown in the chosen unit, stored in mm. */
function SizeField({ label, mm, unit, onChange }: { label: string; mm: number; unit: Unit; onChange: (mm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null); // what the person is typing
  const id = useId();
  const { step } = UNITS[unit];
  const min = toUnit(SIZE_LIMITS.min, unit);
  const max = toUnit(SIZE_LIMITS.max, unit);
  const shown = toUnit(mm, unit);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label htmlFor={id} className="text-[13px] text-neutral-700">{label}</label>
        <span className="flex items-center gap-1.5">
          <input
            id={id}
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            max={max}
            value={draft ?? String(shown)}
            onChange={(e) => {
              setDraft(e.target.value);
              const v = Number(e.target.value);
              if (e.target.value !== "" && Number.isFinite(v) && v > 0) onChange(Math.min(SIZE_LIMITS.max, fromUnit(v, unit)));
            }}
            onBlur={() => {
              setDraft(null);
              onChange(Math.min(SIZE_LIMITS.max, Math.max(SIZE_LIMITS.min, mm)));
            }}
            className="h-8 w-20 rounded-md border border-neutral-300 px-2 text-right text-[13px] tabular-nums outline-none focus:border-[var(--brand)]"
          />
          <span className="w-6 text-xs text-neutral-400">{UNITS[unit].label}</span>
        </span>
      </div>
      <input
        type="range"
        aria-label={`${label} slider`}
        min={min}
        max={max}
        step={step}
        value={shown}
        onChange={(e) => onChange(fromUnit(Number(e.target.value), unit))}
        className="w-full accent-[var(--brand)]"
      />
    </div>
  );
}

/**
 * Bottle label size. Auto = it wraps all the way round the straight wall (size follows the
 * bottle). Custom = the person's own label (e.g. 5 × 2 in): it sits centred on the front and
 * covers only as far round as it reaches.
 */
function LabelSizeFields() {
  const s = useEditor();
  const bt = getBoxType(s.boxType);
  const custom = !!(s.size.labelW || s.size.labelH);
  const auto = labelSize({ width: s.size.width, depth: s.size.depth, height: s.size.height }, bt.bottle ?? "pill");
  const mine = labelSize(s.size, bt.bottle ?? "pill");
  const fmt = (mm: number) => `${Math.round(toUnit(mm, s.unit) * 100) / 100}`;
  const round = 2 * Math.PI * (s.size.width / 2);
  return (
    <div className="mt-4 grid gap-3 border-t border-neutral-100 pt-4">
      <div>
        <p className="mb-1.5 text-[13px] text-neutral-700">Label size</p>
        <Segmented
          value={custom ? "custom" : "auto"}
          onChange={(v) => s.setLabelSize(v === "auto" ? null : { w: Math.round(Math.min(auto.width - 6, round * 0.75)), h: Math.round(auto.height) })}
          options={[
            { id: "auto", label: "Wrap around" },
            { id: "custom", label: "My label" },
          ]}
        />
        <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
          {custom
            ? `Centred on the front. The bottle is ${fmt(round)} ${UNITS[s.unit].label} round, so this label covers ${Math.round(Math.min(1, (s.size.labelW ?? round) / round) * 100)}% of it.`
            : `Goes all the way round: ${fmt(mine.width)} × ${fmt(mine.height)} ${UNITS[s.unit].label} (with ${fmt(6)} ${UNITS[s.unit].label} glue overlap).`}
        </p>
      </div>
      {custom && (
        <>
          <SizeField key={`lw-${s.unit}`} label="Label width" mm={s.size.labelW ?? mine.width} unit={s.unit} onChange={(mm) => s.setLabelSize({ w: mm, h: s.size.labelH ?? mine.height })} />
          <SizeField key={`lh-${s.unit}`} label="Label height" mm={s.size.labelH ?? mine.height} unit={s.unit} onChange={(mm) => s.setLabelSize({ w: s.size.labelW ?? mine.width, h: mm })} />
        </>
      )}
    </div>
  );
}

/** Cap height and width for bottles that have them (the pill bottle's height is its own size field). */
function CapSizeFields() {
  const s = useEditor();
  const bt = getBoxType(s.boxType);
  const shape = bt.bottle ?? "pill";
  if (!CAP_SIZED.includes(shape)) return null;
  const c = bottleShape(shape, s.size).closure;
  return (
    <div className="mt-4 grid gap-3 border-t border-neutral-100 pt-4">
      <p className="text-[13px] text-neutral-700">Cap</p>
      {shape !== "pill" && (
        <SizeField key={`ch-${s.unit}`} label="Cap height" mm={Math.round(c.h * 10) / 10} unit={s.unit} onChange={(mm) => s.setCap({ capH: mm })} />
      )}
      <SizeField key={`cw-${s.unit}`} label="Cap width" mm={Math.round(c.r * 20) / 10} unit={s.unit} onChange={(mm) => s.setCap({ capW: Math.min(mm, s.size.width * 1.1) })} />
    </div>
  );
}

/** Product, size, material and preview controls. */
export default function LeftPanel() {
  const s = useEditor();
  const bt = getBoxType(s.boxType);
  const anim = useRef<number | null>(null);
  const [picking, setPicking] = useState(false);
  const noun = bt.noun ?? "Box";
  const isBottle = bt.model === "bottle" || bt.model === "squarebottle";
  const group = CATEGORIES.find((c) => c.id === categoryOf(bt.id))?.label;

  // Smoothly open or close the lid
  const toggleLid = () => {
    if (anim.current) cancelAnimationFrame(anim.current);
    const from = useEditor.getState().lidOpen;
    const to = from > 0.5 ? 0 : 1;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 700);
      const e = p * p * (3 - 2 * p);
      s.setLidOpen(from + (to - from) * e);
      if (p < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  };

  return (
    <aside className="flex w-[300px] shrink-0 flex-col overflow-y-auto border-r border-neutral-200 bg-white">
      <Section title="Product">
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 p-2.5 text-neutral-500">
          <ProductIcon b={bt} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold text-neutral-900">{bt.name}</span>
            <span className="block text-xs text-neutral-500">{group}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="mt-2 h-9 w-full rounded-lg border border-neutral-300 text-[13px] font-medium text-neutral-800 hover:border-[var(--brand)] hover:text-[var(--brand-dark)]"
        >
          Change product
        </button>
      </Section>

      <Section title="Size">
        <div className="grid gap-3">
          <Segmented value={s.unit} onChange={s.setUnit} options={UNIT_OPTIONS} />
          <div>
            <Segmented
              value={s.sizeLink}
              onChange={s.setSizeLink}
              options={[
                { id: "auto", label: "Auto" },
                { id: "custom", label: "Custom" },
              ]}
            />
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
              {s.sizeLink === "auto" ? "Change one size and the others follow, so the shape stays the same." : "Every size is set on its own — for any custom size."}
            </p>
          </div>
          {SIZE_FIELDS.filter(({ key }) => !bt.hideSizes?.includes(key)).map(({ key, label }) => (
            <SizeField key={`${key}-${s.unit}`} label={bt.sizeLabels?.[key] ?? label} mm={s.size[key]} unit={s.unit} onChange={(mm) => s.setSize(key, mm)} />
          ))}
          <button
            type="button"
            onClick={() => useEditor.setState({ size: { ...bt.defaults } })}
            className="justify-self-start text-xs font-medium text-[var(--brand-dark)] hover:underline"
          >
            Back to the standard size
          </button>
        </div>
        {bt.model === "bottle" && <CapSizeFields />}
        {bt.model === "bottle" && <LabelSizeFields />}
        {bt.usesBoard !== false && (
          <div className="mt-4 grid gap-3 border-t border-neutral-100 pt-4">
            <div>
              <p className="mb-1.5 text-[13px] text-neutral-700">The size above is measured</p>
              <Segmented
                value={s.sizeMode}
                onChange={s.setSizeMode}
                options={[
                  { id: "inside", label: "Inside" },
                  { id: "outside", label: "Outside" },
                ]}
              />
            </div>
            <label className="flex items-center justify-between gap-3 text-[13px] text-neutral-700">
              Board thickness
              <select
                value={s.thickness}
                onChange={(e) => s.setThickness(Number(e.target.value))}
                className="h-9 rounded-md border border-neutral-300 bg-white px-2 text-[13px] outline-none focus:border-[var(--brand)]"
              >
                {BOARDS.some((b) => b.mm === s.thickness) ? null : <option value={s.thickness}>{s.thickness} mm</option>}
                {BOARDS.map((b) => (
                  <option key={b.mm} value={b.mm}>
                    {b.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </Section>

      <Section title="Material">
        <div className="grid gap-3">
          {bt.usesBoard !== false && (
            <Segmented
              value={s.board}
              onChange={s.setBoard}
              options={[
                { id: "white", label: "White card" },
                { id: "kraft", label: "Kraft" },
              ]}
            />
          )}
          {isBottle && (
            <div>
              <p className="mb-1.5 text-[13px] text-neutral-700">Body</p>
              <Segmented
                value={s.clarity}
                onChange={s.setClarity}
                options={[
                  { id: "solid", label: "Solid" },
                  { id: "clear", label: "Clear" },
                  { id: "frosted", label: "Frosted" },
                ]}
              />
            </div>
          )}
          <Segmented
            value={s.finish}
            onChange={s.setFinish}
            options={[
              { id: "matte", label: "Matte" },
              { id: "gloss", label: "Gloss" },
            ]}
          />
          <ColorField label={isBottle && s.clarity !== "solid" ? "Glass tint" : `${noun} colour`} value={s.baseColor} onChange={s.setBaseColor} />
        </div>
      </Section>

      <Section title="Preview">
        <div className="grid gap-3">
          {bt.opens !== false && (
            <>
              <button
                type="button"
                onClick={toggleLid}
                className="h-10 rounded-lg border border-neutral-300 text-[13px] font-medium text-neutral-800 hover:border-neutral-400"
              >
                {s.lidOpen > 0.5
                  ? ({ drawer: "Close the drawer", bottle: "Screw the cap on" } as Record<string, string>)[bt.model] ?? "Close it"
                  : bt.openLabel}
              </button>
              <label className="text-[13px] text-neutral-700">
                Opening
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.lidOpen}
                  onChange={(e) => s.setLidOpen(Number(e.target.value))}
                  className="mt-1 w-full accent-[var(--brand)]"
                />
              </label>
            </>
          )}
          <label className="flex items-center justify-between text-[13px] text-neutral-700">
            Turn slowly
            <input type="checkbox" checked={s.autoRotate} onChange={(e) => s.setAutoRotate(e.target.checked)} className="h-4 w-4 accent-[var(--brand)]" />
          </label>
          <label className="block text-[13px] text-neutral-700">
            <span className="flex items-center justify-between">
              Light
              <button type="button" onClick={() => s.setLight(1)} className="text-xs text-neutral-400 hover:text-[var(--brand)]">
                {Math.round(s.light * 100)}%{s.light !== 1 ? " · reset" : ""}
              </button>
            </span>
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.05}
              value={s.light}
              onChange={(e) => s.setLight(Number(e.target.value))}
              className="mt-1 w-full accent-[var(--brand)]"
            />
          </label>
          <ColorField label="Background" value={s.background} onChange={s.setBackground} />
        </div>
      </Section>
      <p className="px-4 py-3 text-xs leading-relaxed text-neutral-400">Drag to rotate · scroll to zoom · right-drag to move</p>

      {picking && <ProductPicker onClose={() => setPicking(false)} />}
    </aside>
  );
}
