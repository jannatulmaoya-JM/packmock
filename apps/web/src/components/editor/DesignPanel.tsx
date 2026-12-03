"use client";

import { useRef } from "react";
import { useEditor } from "@/store/editor";
import { FONTS, Layer } from "@/lib/design/types";
import { UNITS, fromUnit, toUnit } from "@/lib/units";
import { ColorField, Section, Segmented } from "./ui";
import { addImage, addShape, addText, duplicateLayer, IMAGE_ACCEPT, IMAGE_MAX_MB } from "./designActions";
import MyUploads from "./MyUploads";

const input =
  "h-9 w-full rounded-md border border-neutral-300 bg-white px-2 text-[13px] outline-none focus:border-[var(--brand)]";

/** A length typed in the chosen unit, stored in mm. */
function LenField({ label, mm, onChange, disabled }: { label: string; mm: number; onChange: (mm: number) => void; disabled?: boolean }) {
  const unit = useEditor((s) => s.unit);
  return (
    <label className="grid gap-1 text-xs text-neutral-500">
      {label} ({UNITS[unit].label})
      <input
        type="number"
        className={input}
        step={UNITS[unit].step}
        value={toUnit(mm, unit)}
        disabled={disabled}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) onChange(fromUnit(v, unit));
        }}
      />
    </label>
  );
}

function KindIcon({ kind }: { kind: Layer["kind"] }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.4, "aria-hidden": true };
  if (kind === "text") return <svg {...common}><path d="M3 3.5h10M8 3.5V13" /></svg>;
  if (kind === "image") return <svg {...common}><rect x="2" y="3" width="12" height="10" rx="1.5" /><path d="m3 12 4-4 3 3 2-2 2 2" /></svg>;
  if (kind === "ellipse") return <svg {...common}><circle cx="8" cy="8" r="5.5" /></svg>;
  return <svg {...common}><rect x="2.5" y="4" width="11" height="8" rx="1" /></svg>;
}

function Properties({ l }: { l: Layer }) {
  const update = useEditor((s) => s.updateLayer);
  const remove = useEditor((s) => s.removeLayer);
  const set = (patch: Partial<Layer>) => update(l.id, patch);
  const isText = l.kind === "text";
  return (
    <div className="grid gap-3">
      {isText && (
        <>
          <textarea
            value={l.text}
            rows={2}
            onChange={(e) => set({ text: e.target.value })}
            className="w-full resize-y rounded-md border border-neutral-300 px-2 py-1.5 text-[13px] outline-none focus:border-[var(--brand)]"
            aria-label="Text"
          />
          <div className="grid grid-cols-[1fr_90px] gap-2">
            <label className="grid gap-1 text-xs text-neutral-500">
              Font
              <select value={l.fontFamily} onChange={(e) => set({ fontFamily: e.target.value })} className={input}>
                {FONTS.map((f) => (
                  <option key={f} value={f} style={{ fontFamily: f }}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-neutral-500">
              Size (mm)
              <input
                type="number"
                min={1}
                step={0.5}
                className={input}
                value={Math.round((l.fontSize ?? 10) * 10) / 10}
                onChange={(e) => Number(e.target.value) > 0 && set({ fontSize: Number(e.target.value) })}
              />
            </label>
          </div>
          <div className="grid grid-cols-[auto_auto_1fr] gap-2">
            <button
              type="button"
              onClick={() => set({ bold: !l.bold })}
              className={`h-9 w-9 rounded-md border text-[13px] font-bold ${l.bold ? "border-[var(--brand)] text-[var(--brand-dark)]" : "border-neutral-300"}`}
              aria-pressed={!!l.bold}
              aria-label="Bold"
            >
              B
            </button>
            <button
              type="button"
              onClick={() => set({ italic: !l.italic })}
              className={`h-9 w-9 rounded-md border text-[13px] italic ${l.italic ? "border-[var(--brand)] text-[var(--brand-dark)]" : "border-neutral-300"}`}
              aria-pressed={!!l.italic}
              aria-label="Italic"
            >
              I
            </button>
            <Segmented
              value={l.align ?? "center"}
              onChange={(v) => set({ align: v })}
              options={[
                { id: "left", label: "Left" },
                { id: "center", label: "Mid" },
                { id: "right", label: "Right" },
              ]}
            />
          </div>
        </>
      )}
      {l.kind !== "image" && <ColorField label="Colour" value={l.fill} onChange={(c) => set({ fill: c })} />}

      <div className="grid grid-cols-2 gap-2">
        <LenField label="X" mm={l.x} onChange={(v) => set({ x: v })} />
        <LenField label="Y" mm={l.y} onChange={(v) => set({ y: v })} />
        <LenField
          label="Width"
          mm={l.w}
          disabled={isText}
          onChange={(v) => v > 0 && set(l.kind === "image" ? { w: v, h: (l.h / l.w) * v } : { w: v })}
        />
        <LenField
          label="Height"
          mm={l.h}
          disabled={isText}
          onChange={(v) => v > 0 && set(l.kind === "image" ? { h: v, w: (l.w / l.h) * v } : { h: v })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid gap-1 text-xs text-neutral-500">
          Turn (°)
          <input type="number" className={input} value={Math.round(l.rotation)} onChange={(e) => set({ rotation: Number(e.target.value) || 0 })} />
        </label>
        <label className="grid gap-1 text-xs text-neutral-500">
          Opacity {Math.round(l.opacity * 100)}%
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.05}
            value={l.opacity}
            onChange={(e) => set({ opacity: Number(e.target.value) })}
            className="h-9 accent-[var(--brand)]"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => duplicateLayer(l.id)} className="h-9 rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-neutral-400">
          Duplicate
        </button>
        <button type="button" onClick={() => remove(l.id)} className="h-9 rounded-lg border border-red-200 text-[13px] font-medium text-red-600 hover:bg-red-50">
          Delete
        </button>
      </div>
    </div>
  );
}

/** Right-hand panel in the Design view: add things, the layer list, and the selected layer's settings. */
export default function DesignPanel() {
  const design = useEditor((s) => s.design);
  const selected = useEditor((s) => s.selected);
  const select = useEditor((s) => s.select);
  const moveLayer = useEditor((s) => s.moveLayer);
  const removeLayer = useEditor((s) => s.removeLayer);
  const setDesignBg = useEditor((s) => s.setDesignBg);
  const clearDesign = useEditor((s) => s.clearDesign);
  const baseColor = useEditor((s) => s.baseColor);
  const fileRef = useRef<HTMLInputElement>(null);
  const sel = design.layers.find((l) => l.id === selected);
  const tool = "h-10 rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-[var(--brand)] hover:text-[var(--brand-dark)]";

  return (
    <aside className="flex w-[300px] shrink-0 flex-col overflow-y-auto border-l border-neutral-200 bg-white">
      <Section title="Add to your design">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={tool} onClick={addText}>
            Text
          </button>
          <button type="button" className={tool} onClick={() => fileRef.current?.click()}>
            Image / logo
          </button>
          <button type="button" className={tool} onClick={() => addShape("rect")}>
            Rectangle
          </button>
          <button type="button" className={tool} onClick={() => addShape("ellipse")}>
            Circle
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_ACCEPT}
          hidden
          onChange={async (e) => {
            const err = await addImage(e.target.files?.[0]);
            if (err) alert(err);
            e.target.value = "";
          }}
        />
        <p className="mt-2 text-xs text-neutral-400">PNG, JPG, WebP or SVG up to {IMAGE_MAX_MB} MB. Everything shows on the 3D box straight away.</p>
      </Section>

      <Section title="My uploads">
        <MyUploads />
      </Section>

      <Section title="Background">
        <div className="grid gap-2">
          <Segmented
            value={design.bg === null ? "box" : "custom"}
            onChange={(v) => setDesignBg(v === "box" ? null : design.bg ?? baseColor)}
            options={[
              { id: "box", label: "Box colour" },
              { id: "custom", label: "Print a colour" },
            ]}
          />
          {design.bg !== null && <ColorField label="Printed colour" value={design.bg} onChange={setDesignBg} />}
        </div>
      </Section>

      {sel && (
        <Section title={`Selected: ${sel.name}`}>
          <Properties l={sel} />
        </Section>
      )}

      <Section
        title={`Layers (${design.layers.length})`}
        aside={
          design.layers.length > 0 && (
            <button
              type="button"
              onClick={() => confirm("Remove everything from the design?") && clearDesign()}
              className="text-xs font-medium text-neutral-500 hover:text-red-600"
            >
              Clear all
            </button>
          )
        }
      >
        {design.layers.length === 0 ? (
          <p className="text-xs leading-relaxed text-neutral-400">Nothing here yet. Add text, a logo or a shape — the top of this list is drawn on top.</p>
        ) : (
          <ul className="grid gap-1">
            {[...design.layers].reverse().map((l) => (
              <li key={l.id}>
                <div
                  className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${l.id === selected ? "bg-[var(--brand)]/10 ring-1 ring-[var(--brand)]/40" : "hover:bg-neutral-50"}`}
                >
                  <button type="button" onClick={() => select(l.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-[13px] text-neutral-800">
                    <span className="text-neutral-500">
                      <KindIcon kind={l.kind} />
                    </span>
                    <span className="truncate">{l.kind === "text" ? l.text?.split("\n")[0] || "Text" : l.name}</span>
                  </button>
                  <button type="button" onClick={() => moveLayer(l.id, 1)} className="h-7 w-7 rounded text-neutral-500 hover:bg-neutral-100" aria-label="Bring forward" title="Bring forward">
                    ↑
                  </button>
                  <button type="button" onClick={() => moveLayer(l.id, -1)} className="h-7 w-7 rounded text-neutral-500 hover:bg-neutral-100" aria-label="Send backward" title="Send backward">
                    ↓
                  </button>
                  <button type="button" onClick={() => removeLayer(l.id)} className="h-7 w-7 rounded text-neutral-400 hover:bg-red-50 hover:text-red-600" aria-label="Delete layer" title="Delete">
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <p className="px-4 py-3 text-xs leading-relaxed text-neutral-400">
        Drag to move, corners to resize, the top dot to turn (hold Shift to snap). Arrow keys nudge, Delete removes. Keep text inside the pink safe lines; colour can run out to the green bleed.
      </p>
    </aside>
  );
}
