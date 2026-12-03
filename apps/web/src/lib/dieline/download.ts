import { downloadBlob } from "@/lib/exporter";
import { useEditor } from "@/store/editor";
import { toUnit } from "@/lib/units";
import { getBoxType } from "@/lib/boxTypes";
import { bakeSheet } from "@/lib/design/bake";
import { DIELINE_NAMES, buildDieline } from "./boxes";
import { dielineToEPS, dielineToPDF, dielineToSVG } from "./export";

export type DielineFormat = "print" | "psd" | "svg" | "pdf" | "eps";

export const DIELINE_FORMATS: { id: DielineFormat; label: string; note: string }[] = [
  { id: "print", label: "Print PDF", note: "Your design with the dieline on top — send this to the printer" },
  { id: "psd", label: "PSD", note: "Photoshop file: every layer separate, dieline on its own layers" },
  { id: "pdf", label: "PDF", note: "Dieline only — Illustrator, CorelDRAW, print shop" },
  { id: "svg", label: "SVG", note: "Dieline only — Illustrator, Figma, Inkscape, web" },
  { id: "eps", label: "EPS", note: "Dieline only — older Illustrator, cutting plotters" },
];

/** Build the current box's dieline and download it in the chosen format. */
export async function downloadDieline(format: DielineFormat) {
  const { boxType, size, unit, thickness, sizeMode, design, baseColor } = useEditor.getState();
  const d = buildDieline(boxType, size, { thickness, sizeMode });
  // board thickness only means something for paperboard packs
  const isBox = getBoxType(boxType).usesBoard !== false;
  const meta = { title: DIELINE_NAMES[boxType], size, unit, ...(isBox ? { thickness, sizeMode } : {}) };
  const dims = [size.width, size.depth, size.height].map((v) => toUnit(v, unit)).join("x");
  const base = `dieline-${boxType}-${dims}${unit}`;
  if (format === "print") {
    // about 300 dpi, capped so very big boxes still fit in browser memory
    const { canvas } = await bakeSheet(d, design, baseColor, 12, 8000);
    downloadBlob(dielineToPDF(d, meta, canvas), `print-${boxType}-${dims}${unit}.pdf`);
  }
  if (format === "psd") {
    const { designToPSD } = await import("@/lib/design/psd");
    downloadBlob(await designToPSD(d, design, baseColor, DIELINE_NAMES[boxType]), `design-${boxType}-${dims}${unit}.psd`);
  }
  if (format === "svg") downloadBlob(new Blob([dielineToSVG(d, meta)], { type: "image/svg+xml" }), `${base}.svg`);
  if (format === "pdf") downloadBlob(dielineToPDF(d, meta), `${base}.pdf`);
  if (format === "eps") downloadBlob(new Blob([dielineToEPS(d, meta)], { type: "application/postscript" }), `${base}.eps`);
}
