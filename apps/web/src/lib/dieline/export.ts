import { jsPDF } from "jspdf";
import type { Dieline, Pt } from "./geometry";
import { brand } from "@/config/brand";
import { Unit, formatLen } from "@/lib/units";
import { BLEED_COLOR, CREASE_COLOR, CUT_COLOR, SAFE_COLOR } from "./colors";

export { CREASE_COLOR, CUT_COLOR, BLEED_COLOR, SAFE_COLOR };
const MARGIN = 10; // mm of paper around the bleed
const HEAD = 12; // mm at the top for the title + legend

const f = (n: number) => Number(n.toFixed(3));

export type DielineMeta = {
  title: string;
  size: { width: number; depth: number; height: number };
  unit: Unit;
  thickness?: number;
  sizeMode?: "inside" | "outside";
};

const sizeText = ({ title, size, unit, thickness, sizeMode }: DielineMeta) =>
  `${title} — W ${formatLen(size.width, unit)} × D ${formatLen(size.depth, unit)} × H ${formatLen(size.height, unit)}` +
  (thickness ? ` (${sizeMode ?? "inside"}, board ${thickness} mm)` : "") +
  " · 1:1";
const LEGEND = "Red = cut · Blue dashed = fold · Green dashed = 3 mm bleed · Pink dotted = 3 mm safe zone";

/** Page size and offsets shared by every format. */
function layout(d: Dieline) {
  const { minX, minY, width, height } = d.sheet;
  return { W: width + MARGIN * 2, H: height + MARGIN * 2 + HEAD, ox: MARGIN - minX, oy: MARGIN + HEAD - minY };
}

/** Plain SVG in real millimetres with layers: Bleed, Safe, Cut, Crease, Labels. */
export function dielineToSVG(d: Dieline, meta: DielineMeta) {
  const { W, H, ox, oy } = layout(d);
  const P = ([x, y]: Pt) => `${f(x + ox)},${f(y + oy)}`;
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const poly = (lines: Pt[][]) => lines.map((l) => `<polyline points="${l.map(P).join(" ")}"/>`).join("\n    ");
  const crease = d.crease.map(([a, b]) => `<line x1="${f(a[0] + ox)}" y1="${f(a[1] + oy)}" x2="${f(b[0] + ox)}" y2="${f(b[1] + oy)}"/>`).join("\n    ");
  const labels = d.labels
    .map((l) => `<text x="${f(l.at[0] + ox)}" y="${f(l.at[1] + oy)}" font-size="${f(4 * (l.size ?? 1))}" text-anchor="middle" dominant-baseline="middle">${esc(l.text)}</text>`)
    .join("\n    ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${f(W)}mm" height="${f(H)}mm" viewBox="0 0 ${f(W)} ${f(H)}">
  <title>${esc(sizeText(meta))}</title>
  <g id="Info" font-family="Arial, sans-serif" fill="#555">
    <text x="${MARGIN}" y="${MARGIN}" font-size="3.5">${esc(sizeText(meta))}</text>
    <text x="${MARGIN}" y="${MARGIN + 5}" font-size="2.6" fill="#888">${esc(LEGEND)}</text>
  </g>
  <g id="Bleed" fill="none" stroke="${BLEED_COLOR}" stroke-width="0.25" stroke-dasharray="2 1.5">
    ${poly(d.bleed)}
  </g>
  <g id="Safe" fill="none" stroke="${SAFE_COLOR}" stroke-width="0.25" stroke-dasharray="0.6 1">
    ${poly(d.safe)}
  </g>
  <g id="Cut" fill="none" stroke="${CUT_COLOR}" stroke-width="0.35" stroke-linejoin="round">
    ${poly(d.cut)}
  </g>
  <g id="Crease" fill="none" stroke="${CREASE_COLOR}" stroke-width="0.35" stroke-dasharray="3 2">
    ${crease}
  </g>
  <g id="Labels" font-family="Arial, sans-serif" fill="#9a9a9a">
    ${labels}
  </g>
</svg>`;
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/**
 * Vector PDF at 1:1 scale — opens in Illustrator, CorelDRAW, Acrobat.
 * With `art` (the baked design sheet) it becomes a print file: artwork
 * underneath, the dieline lines on top.
 */
export function dielineToPDF(d: Dieline, meta: DielineMeta, art?: HTMLCanvasElement): Blob {
  const { W, H, ox, oy } = layout(d);
  const doc = new jsPDF({ unit: "mm", format: [W, H], orientation: W > H ? "landscape" : "portrait" });
  doc.setProperties({ title: sizeText(meta), creator: brand.name });
  if (art) {
    const s = d.sheet;
    doc.addImage(art.toDataURL("image/jpeg", 0.92), "JPEG", s.minX + ox, s.minY + oy, s.width, s.height, undefined, "FAST");
  }
  doc.setFontSize(10);
  doc.setTextColor(85, 85, 85);
  doc.text(sizeText(meta), MARGIN, MARGIN);
  doc.setFontSize(7.5);
  doc.setTextColor(136, 136, 136);
  doc.text(LEGEND, MARGIN, MARGIN + 5);

  const lines = (ls: Pt[][], color: string, width: number, dash: number[]) => {
    doc.setDrawColor(...rgb(color));
    doc.setLineWidth(width);
    doc.setLineDashPattern(dash, 0);
    for (const l of ls) for (let i = 1; i < l.length; i++) doc.line(l[i - 1][0] + ox, l[i - 1][1] + oy, l[i][0] + ox, l[i][1] + oy);
  };
  lines(d.bleed, BLEED_COLOR, 0.25, [2, 1.5]);
  lines(d.safe, SAFE_COLOR, 0.25, [0.6, 1]);
  lines(d.cut, CUT_COLOR, 0.35, []);
  lines(d.crease, CREASE_COLOR, 0.35, [3, 2]);
  doc.setLineDashPattern([], 0);

  doc.setTextColor(154, 154, 154);
  for (const l of d.labels) {
    doc.setFontSize(11 * (l.size ?? 1));
    doc.text(l.text, l.at[0] + ox, l.at[1] + oy, { align: "center", baseline: "middle" });
  }
  return doc.output("blob");
}

/** EPS (PostScript) — the classic format print shops and cutting plotters accept. */
export function dielineToEPS(d: Dieline, meta: DielineMeta): string {
  const k = 72 / 25.4; // mm → points
  const { W, H, ox, oy } = layout(d);
  const X = (x: number) => f((x + ox) * k);
  const Y = (y: number) => f((H - (y + oy)) * k); // PostScript y goes up
  const out: string[] = [
    "%!PS-Adobe-3.0 EPSF-3.0",
    `%%BoundingBox: 0 0 ${Math.ceil(W * k)} ${Math.ceil(H * k)}`,
    `%%Title: ${sizeText(meta).replace(/[()\\]/g, "")}`,
    `%%Creator: ${brand.name}`,
    "%%EndComments",
    "1 setlinejoin 1 setlinecap",
  ];
  const layer = (name: string, ls: Pt[][], color: string, width: number, dash: string) => {
    const [r, g, b] = rgb(color).map((v) => f(v / 255));
    out.push(`% --- ${name}`, `${r} ${g} ${b} setrgbcolor ${f(width * k)} setlinewidth [${dash}] 0 setdash`);
    for (const l of ls) {
      out.push(`newpath ${X(l[0][0])} ${Y(l[0][1])} moveto`);
      for (let i = 1; i < l.length; i++) out.push(`${X(l[i][0])} ${Y(l[i][1])} lineto`);
      out.push("stroke");
    }
  };
  layer("Bleed (green, dashed)", d.bleed, BLEED_COLOR, 0.25, "5.7 4.3");
  layer("Safe zone (pink, dotted)", d.safe, SAFE_COLOR, 0.25, "1.7 2.8");
  layer("Cut (red, solid)", d.cut, CUT_COLOR, 0.35, "");
  layer("Crease (blue, dashed)", d.crease, CREASE_COLOR, 0.35, "8.5 5.7");
  out.push("showpage", "%%EOF");
  return out.join("\n");
}
