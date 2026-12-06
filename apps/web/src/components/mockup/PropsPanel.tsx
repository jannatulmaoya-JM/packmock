"use client";

import { useRef } from "react";
import type { Blend, DesignLayer, MockupLayer, Paint, Quad } from "@/lib/mockup/types";
import { polyBox } from "@/lib/mockup/render";
import { ColorField, Section, Segmented } from "@/components/editor/ui";
import { IMAGE_ACCEPT, takeImage } from "./LayersPanel";
import { useStudio } from "./studioStore";

const input = "h-9 w-full rounded-md border border-neutral-300 bg-white px-2 text-[13px] outline-none focus:border-[var(--brand)]";
const FONTS = [
  { id: "Arial, Helvetica, sans-serif", label: "Arial" },
  { id: "Verdana, Geneva, sans-serif", label: "Verdana" },
  { id: "'Trebuchet MS', sans-serif", label: "Trebuchet" },
  { id: "Georgia, serif", label: "Georgia" },
  { id: "'Times New Roman', Times, serif", label: "Times" },
  { id: "'Courier New', monospace", label: "Courier" },
  { id: "Impact, 'Arial Black', sans-serif", label: "Impact" },
];

/** #rgb / #rrggbb as #rrggbb for colour pickers; anything else → null (rgba stops stay as they are). */
function hex(c: string): string | null {
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`.toLowerCase();
  return null;
}

function Num({ label, value, onChange, step = 1, min, max }: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  return (
    <label className="grid gap-1 text-xs text-neutral-500">
      {label}
      <input
        type="number"
        className={input}
        value={Math.round(value * 100) / 100}
        step={step}
        min={min}
        max={max}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(v)) onChange(v);
        }}
      />
    </label>
  );
}

function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, shown }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; shown?: string }) {
  return (
    <label className="grid gap-1 text-[13px] text-neutral-700">
      <span className="flex justify-between">
        {label}
        <span className="tabular-nums text-neutral-400">{shown ?? `${Math.round(value * 100)}%`}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[var(--brand)]" />
    </label>
  );
}

/** A colour, or each solid stop of a gradient. */
function PaintField({ label, value, onChange }: { label: string; value: Paint; onChange: (p: Paint) => void }) {
  if (typeof value === "string") {
    if (value === "none")
      return (
        <div className="flex items-center justify-between py-1.5 text-[13px] text-neutral-700">
          {label}
          <button type="button" onClick={() => onChange("#ffffff")} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
            Add fill
          </button>
        </div>
      );
    const h = hex(value);
    return h ? <ColorField label={label} value={h} onChange={onChange} /> : <ColorField label={label} value="#000000" onChange={onChange} />;
  }
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between text-[13px] text-neutral-700">
        {label} (gradient)
        <button type="button" onClick={() => onChange(hex(value.stops[0][1]) ?? "#ffffff")} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
          Make solid
        </button>
      </div>
      {value.stops.map(([o, c], i) =>
        hex(c) ? (
          <ColorField key={i} label={`Colour ${i + 1}`} value={hex(c)!} onChange={(v) => onChange({ ...value, stops: value.stops.map((s, j) => (j === i ? [o, v] : s)) as [number, string][] })} />
        ) : null
      )}
    </div>
  );
}

const BLENDS: { id: Blend; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "multiply", label: "Multiply" },
  { id: "screen", label: "Screen" },
  { id: "overlay", label: "Overlay" },
];

function DesignProps({ l }: { l: DesignLayer }) {
  const up = (p: Partial<DesignLayer>) => useStudio.getState().update(l.id, p);
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Section title="Design in this spot">
        <div className="grid gap-2">
          <Segmented
            value={l.src ? "own" : l.slot}
            onChange={(v) => (v === "own" ? fileRef.current?.click() : up({ slot: v, src: undefined }))}
            options={[
              { id: "main", label: "Main" },
              { id: "second", label: "Second" },
              { id: "own", label: "Own picture" },
            ]}
          />
          <input
            ref={fileRef}
            type="file"
            accept={IMAGE_ACCEPT}
            hidden
            onChange={async (e) => {
              const r = await takeImage(e.target.files?.[0]);
              e.target.value = "";
              if (r && "error" in r) alert(r.error);
              else if (r) up({ src: r.url });
            }}
          />
          <Segmented
            value={l.fit}
            onChange={(v) => up({ fit: v })}
            options={[
              { id: "contain", label: "Fit" },
              { id: "cover", label: "Fill" },
              { id: "stretch", label: "Stretch" },
            ]}
          />
          {l.fit === "contain" && <Slider label="Space round it" value={l.pad} max={0.45} onChange={(v) => up({ pad: v })} />}
          <div className="flex items-center justify-between text-[13px] text-neutral-700">
            One-colour ink
            {l.tint ? (
              <span className="flex items-center gap-2">
                <input type="color" value={hex(l.tint) ?? "#000000"} onChange={(e) => up({ tint: e.target.value })} className="h-8 w-10 rounded border border-neutral-300 p-0.5" />
                <button type="button" onClick={() => up({ tint: "" })} className="text-xs text-neutral-500 hover:text-neutral-900">
                  Off
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => up({ tint: "#1b1d23" })} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
                Turn on
              </button>
            )}
          </div>
          <div className="flex items-center justify-between text-[13px] text-neutral-700">
            Background
            {l.backing ? (
              <span className="flex items-center gap-2">
                <input type="color" value={hex(l.backing) ?? "#ffffff"} onChange={(e) => up({ backing: e.target.value })} className="h-8 w-10 rounded border border-neutral-300 p-0.5" />
                <button type="button" onClick={() => up({ backing: "" })} className="text-xs text-neutral-500 hover:text-neutral-900">
                  None
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => up({ backing: "#ffffff" })} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
                Add
              </button>
            )}
          </div>
          <Slider label="Worn ink (stamps)" value={l.grain} onChange={(v) => up({ grain: v })} />
          <Segmented
            value={l.round ? "round" : "square"}
            onChange={(v) => up({ round: v === "round" })}
            options={[
              { id: "square", label: "Square" },
              { id: "round", label: "Round" },
            ]}
          />
          {!l.round && <Slider label="Rounded corners" value={l.corner} max={0.5} onChange={(v) => up({ corner: v })} />}
          <button
            type="button"
            onClick={() => {
              const b = polyBox(l.quad);
              up({ quad: [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]] as Quad });
            }}
            className="h-9 rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-[var(--brand)]"
          >
            Straighten (remove perspective)
          </button>
          <p className="text-xs leading-relaxed text-neutral-400">Drag the four round handles on the picture to put the design in perspective.</p>
        </div>
      </Section>
    </>
  );
}

/** Right side: settings of the selected layer, or of the scene. */
export default function PropsPanel() {
  const scene = useStudio((s) => s.scene);
  const selected = useStudio((s) => s.selected);
  const st = useStudio.getState;
  if (!scene) return <aside className="w-[290px] shrink-0 border-l border-neutral-200 bg-white" />;
  const l = scene.layers.find((x) => x.id === selected);

  if (!l)
    return (
      <aside className="w-[290px] shrink-0 overflow-y-auto border-l border-neutral-200 bg-white">
        <Section title="Scene">
          <PaintField label="Background" value={scene.background} onChange={(p) => st().setBackground(p)} />
          <p className="mt-3 text-xs leading-relaxed text-neutral-500">
            Click anything in the picture to change it. Drag to move; use the square handles to resize, the round one on top to turn. Delete removes the selected layer; Ctrl+Z undoes.
          </p>
          <button type="button" onClick={() => st().reset()} className="mt-4 h-9 w-full rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-[var(--brand)]">
            Start the scene over
          </button>
        </Section>
      </aside>
    );

  const up = (p: Partial<MockupLayer>) => st().update(l.id, p);
  const boxed = l.kind !== "poly" && l.kind !== "design";
  const btn = "h-9 rounded-lg border border-neutral-300 text-[13px] font-medium hover:border-[var(--brand)] disabled:opacity-40";

  return (
    <aside className="w-[290px] shrink-0 overflow-y-auto border-l border-neutral-200 bg-white">
      <Section title="Layer">
        <input className={input} value={l.name} aria-label="Layer name" onChange={(e) => up({ name: e.target.value })} />
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          <button type="button" className={btn} title="Bring forward" aria-label="Bring forward" onClick={() => st().move(l.id, 1)}>
            ↑
          </button>
          <button type="button" className={btn} title="Send backward" aria-label="Send backward" onClick={() => st().move(l.id, -1)}>
            ↓
          </button>
          <button type="button" className={btn} onClick={() => st().duplicate(l.id)}>
            Copy
          </button>
          <button type="button" className={`${btn} hover:border-red-400 hover:text-red-600`} onClick={() => st().remove(l.id)}>
            Delete
          </button>
        </div>
      </Section>

      {l.kind === "design" && <DesignProps l={l} />}

      {l.kind === "text" && (
        <Section title="Text">
          <div className="grid gap-2">
            <textarea className={`${input} h-20 py-1.5`} value={l.text} aria-label="Text" onChange={(e) => {
              const lines = e.target.value.split("\n").length;
              up({ text: e.target.value, h: lines * l.size * 1.25 });
            }} />
            <select className={input} value={l.font} aria-label="Font" onChange={(e) => up({ font: e.target.value })}>
              {FONTS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
              {!FONTS.some((f) => f.id === l.font) && <option value={l.font}>{l.font.split(",")[0]}</option>}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <Num label="Size" value={l.size} min={4} onChange={(v) => up({ size: Math.max(4, v), h: l.text.split("\n").length * Math.max(4, v) * 1.25 })} />
              <label className="grid gap-1 text-xs text-neutral-500">
                Weight
                <select className={input} value={l.weight} onChange={(e) => up({ weight: Number(e.target.value) })}>
                  {[300, 400, 500, 600, 700, 800, 900].map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </label>
              <Num label="Spacing" value={l.tracking} onChange={(v) => up({ tracking: v })} />
            </div>
            <Segmented
              value={l.align}
              onChange={(v) => up({ align: v })}
              options={[
                { id: "left", label: "Left" },
                { id: "center", label: "Centre" },
                { id: "right", label: "Right" },
              ]}
            />
            <ColorField label="Colour" value={hex(l.color) ?? "#000000"} onChange={(v) => up({ color: v })} />
          </div>
        </Section>
      )}

      {(l.kind === "rect" || l.kind === "ellipse" || l.kind === "poly") && (
        <Section title="Fill">
          <PaintField label="Fill" value={l.fill} onChange={(p) => up({ fill: p })} />
          {l.kind === "rect" && <Num label="Corner radius" value={l.radius} min={0} onChange={(v) => up({ radius: Math.max(0, v) })} />}
          {(l.kind === "rect" || l.kind === "ellipse") && (
            <div className="mt-2 flex items-center justify-between text-[13px] text-neutral-700">
              Outline
              {l.stroke ? (
                <span className="flex items-center gap-2">
                  <input type="number" aria-label="Outline width" className="h-8 w-14 rounded-md border border-neutral-300 px-1 text-xs" value={l.stroke.width} min={0} onChange={(e) => up({ stroke: { ...l.stroke!, width: Math.max(0, Number(e.target.value)) } })} />
                  <input type="color" aria-label="Outline colour" value={hex(l.stroke.color) ?? "#000000"} onChange={(e) => up({ stroke: { ...l.stroke!, color: e.target.value } })} className="h-8 w-10 rounded border border-neutral-300 p-0.5" />
                  <button type="button" onClick={() => up({ stroke: undefined })} className="text-xs text-neutral-500 hover:text-neutral-900">
                    Off
                  </button>
                </span>
              ) : (
                <button type="button" onClick={() => up({ stroke: { color: "#1b1d23", width: 6 } })} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
                  Add
                </button>
              )}
            </div>
          )}
        </Section>
      )}

      {l.kind === "image" && (
        <Section title="Picture">
          <Segmented
            value={l.fit}
            onChange={(v) => up({ fit: v })}
            options={[
              { id: "contain", label: "Fit" },
              { id: "cover", label: "Fill" },
              { id: "stretch", label: "Stretch" },
            ]}
          />
        </Section>
      )}

      {l.kind === "noise" && (
        <Section title="Texture">
          <Slider label="Strength" value={l.amount} onChange={(v) => up({ amount: v })} />
        </Section>
      )}

      {boxed && (
        <Section title="Position">
          <div className="grid grid-cols-2 gap-2">
            <Num label="X" value={l.x} onChange={(v) => up({ x: v })} />
            <Num label="Y" value={l.y} onChange={(v) => up({ y: v })} />
            <Num label="Width" value={l.w} min={1} onChange={(v) => up({ w: Math.max(1, v) })} />
            <Num label="Height" value={l.h} min={1} onChange={(v) => up({ h: Math.max(1, v) })} />
            <Num label="Turn (°)" value={l.rotation} onChange={(v) => up({ rotation: v })} />
          </div>
        </Section>
      )}

      <Section title="Look">
        <div className="grid gap-3">
          <Slider label="Opacity" value={l.opacity} onChange={(v) => up({ opacity: v })} />
          <label className="grid gap-1 text-xs text-neutral-500">
            Blend
            <select className={input} value={l.blend} onChange={(e) => up({ blend: e.target.value as Blend })}>
              {BLENDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-center justify-between text-[13px] text-neutral-700">
            Shadow
            {l.shadow ? (
              <button type="button" onClick={() => up({ shadow: undefined })} className="text-xs text-neutral-500 hover:text-neutral-900">
                Remove
              </button>
            ) : (
              <button type="button" onClick={() => up({ shadow: { color: "rgba(0,0,0,0.3)", blur: 30, x: 0, y: 16 } })} className="text-xs font-medium text-[var(--brand-dark)] hover:underline">
                Add
              </button>
            )}
          </div>
          {l.shadow && (
            <>
              <Slider label="Softness" value={l.shadow.blur} min={0} max={120} step={1} shown={`${l.shadow.blur}`} onChange={(v) => up({ shadow: { ...l.shadow!, blur: v } })} />
              <Slider label="Distance" value={l.shadow.y} min={-60} max={80} step={1} shown={`${l.shadow.y}`} onChange={(v) => up({ shadow: { ...l.shadow!, y: v } })} />
            </>
          )}
        </div>
      </Section>
    </aside>
  );
}
