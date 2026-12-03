// Layered Photoshop file of the printed sheet: the background colour, every
// design layer on its own Photoshop layer, and the dieline lines on top (cut +
// fold visible, bleed + safe guides hidden) so a designer can carry on in PS.
import type { Layer as PsdLayer, Psd } from "ag-psd";
import type { Dieline, Pt } from "@/lib/dieline/geometry";
import { BLEED_COLOR, CREASE_COLOR, CUT_COLOR, SAFE_COLOR } from "@/lib/dieline/colors";
import { Design, Layer } from "./types";
import { drawLayer, loadImage, traceBleed } from "./bake";

const MM_PER_IN = 25.4;

type Box = { x: number; y: number; w: number; h: number };

/** Rotated layer's bounding box (mm), trimmed to the sheet. */
function layerBox(l: Layer, d: Dieline): Box | null {
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2;
  const t = (l.rotation * Math.PI) / 180;
  const pts: Pt[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    const dx = (sx * l.w) / 2, dy = (sy * l.h) / 2;
    return [cx + dx * Math.cos(t) - dy * Math.sin(t), cy + dx * Math.sin(t) + dy * Math.cos(t)];
  });
  const s = d.sheet;
  const x0 = Math.max(s.minX, Math.min(...pts.map((p) => p[0])));
  const y0 = Math.max(s.minY, Math.min(...pts.map((p) => p[1])));
  const x1 = Math.min(s.maxX, Math.max(...pts.map((p) => p[0])));
  const y1 = Math.min(s.maxY, Math.max(...pts.map((p) => p[1])));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** A canvas covering `box` (mm) at k px/mm, with its context already in mm. */
function areaCanvas(box: Box, k: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(box.w * k));
  c.height = Math.max(1, Math.ceil(box.h * k));
  const ctx = c.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
  return { c, ctx };
}

function strokeLines(ctx: CanvasRenderingContext2D, lines: Pt[][], color: string, widthMm: number, dash: number[]) {
  ctx.strokeStyle = color;
  ctx.lineWidth = widthMm;
  ctx.setLineDash(dash);
  ctx.lineJoin = "round";
  for (const l of lines) {
    ctx.beginPath();
    l.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

export async function designToPSD(d: Dieline, design: Design, baseColor: string, title: string, dpi = 300, maxPx = 5000): Promise<Blob> {
  const { writePsd } = await import("ag-psd");
  const sheet: Box = { x: d.sheet.minX, y: d.sheet.minY, w: d.sheet.width, h: d.sheet.height };
  const k = Math.min(dpi / MM_PER_IN, maxPx / Math.max(sheet.w, sheet.h));
  const at = (b: Box) => ({ left: Math.round((b.x - sheet.x) * k), top: Math.round((b.y - sheet.y) * k) });
  const imgs = await Promise.all(design.layers.map((l) => (l.kind === "image" && l.src ? loadImage(l.src).catch(() => undefined) : undefined)));

  // Background colour, trimmed to the bleed
  const bg = areaCanvas(sheet, k);
  traceBleed(bg.ctx, d);
  bg.ctx.fillStyle = design.bg ?? baseColor;
  bg.ctx.fill();

  // One Photoshop layer per design layer, each only as big as it needs to be
  const artLayers: PsdLayer[] = [];
  design.layers.forEach((l, i) => {
    const box = layerBox(l, d);
    if (!box) return;
    const { c, ctx } = areaCanvas(box, k);
    traceBleed(ctx, d);
    ctx.clip();
    drawLayer(ctx, { ...l, opacity: 1 }, imgs[i]);
    const name = l.kind === "text" ? `Text: ${(l.text ?? "").split("\n")[0].slice(0, 40)}` : l.name;
    artLayers.push({ name, canvas: c, opacity: l.opacity, ...at(box) });
  });

  // Dieline: cut + fold on, bleed + safe guides off
  const lines = areaCanvas(sheet, k);
  strokeLines(lines.ctx, d.cut, CUT_COLOR, 0.35, []);
  strokeLines(lines.ctx, d.crease.map(([a, b]) => [a, b]), CREASE_COLOR, 0.35, [3, 2]);
  const guides = areaCanvas(sheet, k);
  strokeLines(guides.ctx, d.bleed, BLEED_COLOR, 0.25, [2, 1.5]);
  strokeLines(guides.ctx, d.safe, SAFE_COLOR, 0.25, [0.6, 1]);

  // Flattened preview for apps that don't read layers
  const flat = areaCanvas(sheet, k);
  flat.ctx.setTransform(1, 0, 0, 1, 0, 0);
  flat.ctx.fillStyle = "#ffffff";
  flat.ctx.fillRect(0, 0, flat.c.width, flat.c.height);
  flat.ctx.drawImage(bg.c, 0, 0);
  for (const a of artLayers) {
    flat.ctx.globalAlpha = a.opacity ?? 1;
    flat.ctx.drawImage(a.canvas!, a.left ?? 0, a.top ?? 0);
  }
  flat.ctx.globalAlpha = 1;
  flat.ctx.drawImage(lines.c, 0, 0);

  const ppi = k * MM_PER_IN;
  const psd: Psd = {
    width: bg.c.width,
    height: bg.c.height,
    canvas: flat.c,
    imageResources: {
      resolutionInfo: {
        horizontalResolution: ppi,
        horizontalResolutionUnit: "PPI",
        widthUnit: "Centimeters",
        verticalResolution: ppi,
        verticalResolutionUnit: "PPI",
        heightUnit: "Centimeters",
      },
    },
    children: [
      { name: "Background colour", canvas: bg.c, left: 0, top: 0 },
      { name: "Artwork", opened: true, children: artLayers },
      {
        name: `Dieline — ${title}`,
        opened: true,
        children: [
          { name: "Bleed 3 mm + safe zone (guides)", canvas: guides.c, left: 0, top: 0, hidden: true },
          { name: "Cut (red) + fold (blue) — do not print", canvas: lines.c, left: 0, top: 0 },
        ],
      },
    ],
  };
  return new Blob([writePsd(psd, { generateThumbnail: true })], { type: "image/vnd.adobe.photoshop" });
}
