// Draw a design onto a canvas in dieline millimetres, then cut it into one
// image per 3D face (or keep the whole sheet for the print PDF).
import type { Dieline, FaceKey, FaceRegion } from "@/lib/dieline/geometry";
import { Design, LINE, Layer, fontCss, textLines } from "./types";

const images = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string) {
  let p = images.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
    images.set(src, p);
  }
  return p;
}

/** Outline the bleed (union of the sheet's outer loops) as the current path. */
export function traceBleed(ctx: CanvasRenderingContext2D, d: Dieline) {
  ctx.beginPath();
  for (const loop of d.bleed) loop.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}

/** Draw one layer; the context must already be scaled to mm. */
export function drawLayer(ctx: CanvasRenderingContext2D, l: Layer, img?: HTMLImageElement) {
  ctx.save();
  ctx.globalAlpha = l.opacity;
  ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.fillStyle = l.fill;
  const { w, h } = l;
  if (l.kind === "rect") ctx.fillRect(-w / 2, -h / 2, w, h);
  if (l.kind === "ellipse") {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (l.kind === "image" && img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  if (l.kind === "text") {
    const size = l.fontSize ?? 10;
    ctx.font = fontCss(l);
    ctx.textBaseline = "top";
    ctx.textAlign = l.align ?? "center";
    const x = l.align === "left" ? -w / 2 : l.align === "right" ? w / 2 : 0;
    textLines(l.text).forEach((line, i) => ctx.fillText(line, x, -h / 2 + i * size * LINE + size * (LINE - 1) / 2));
  }
  ctx.restore();
}

/** Paint the design (clipped to the bleed outline) onto a context already scaled to mm. */
export async function paintDesign(ctx: CanvasRenderingContext2D, d: Dieline, design: Design, baseColor: string) {
  const imgs = await Promise.all(design.layers.map((l) => (l.kind === "image" && l.src ? loadImage(l.src).catch(() => undefined) : undefined)));
  ctx.save();
  traceBleed(ctx, d);
  ctx.clip();
  ctx.fillStyle = design.bg ?? baseColor;
  ctx.fillRect(d.sheet.minX, d.sheet.minY, d.sheet.width, d.sheet.height);
  design.layers.forEach((l, i) => drawLayer(ctx, l, imgs[i]));
  ctx.restore();
}

/** The whole printed sheet as a canvas, at up to pxPerMm (and never wider than maxPx). */
export async function bakeSheet(d: Dieline, design: Design, baseColor: string, pxPerMm = 8, maxPx = 4096) {
  const k = Math.min(pxPerMm, maxPx / Math.max(d.sheet.width, d.sheet.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(d.sheet.width * k);
  canvas.height = Math.ceil(d.sheet.height * k);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, -d.sheet.minX * k, -d.sheet.minY * k);
  await paintDesign(ctx, d, design, baseColor);
  return { canvas, k };
}

/** Cut one region out of the sheet and turn it upright. */
function cropRegion(src: HTMLCanvasElement, r: Omit<FaceRegion, "more" | "moreDir">, d: Dieline, k: number) {
  const sx = (r.x - d.sheet.minX) * k, sy = (r.y - d.sheet.minY) * k;
  const sw = r.w * k, sh = r.h * k;
  const turned = r.rot === 90 || r.rot === 270;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(turned ? sh : sw));
  c.height = Math.max(1, Math.round(turned ? sw : sh));
  const ctx = c.getContext("2d")!;
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((r.rot * Math.PI) / 180);
  ctx.drawImage(src, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  return c;
}

/** A face's image: its region, with any extra parts stacked underneath. */
function cropFace(src: HTMLCanvasElement, r: FaceRegion, d: Dieline, k: number): Promise<string | null> {
  const parts = [r, ...(r.more ?? [])].map((p) => cropRegion(src, p, d, k));
  let c = parts[0];
  if (parts.length > 1) {
    const right = r.moreDir === "right";
    c = document.createElement("canvas");
    c.width = right ? parts.reduce((n, p) => n + p.width, 0) : Math.max(...parts.map((p) => p.width));
    c.height = right ? Math.max(...parts.map((p) => p.height)) : parts.reduce((n, p) => n + p.height, 0);
    const ctx = c.getContext("2d")!;
    let at = 0;
    for (const p of parts) {
      if (right) ctx.drawImage(p, at, 0, p.width, c.height);
      else ctx.drawImage(p, 0, at, c.width, p.height);
      at += right ? p.width : p.height;
    }
  }
  return new Promise((resolve) => c.toBlob((b) => resolve(b ? URL.createObjectURL(b) : null), "image/png"));
}

/** One image (object URL) per 3D face. */
export async function bakeFaces(d: Dieline, design: Design, baseColor: string) {
  const { canvas, k } = await bakeSheet(d, design, baseColor);
  const out: Partial<Record<FaceKey, string>> = {};
  for (const [key, region] of Object.entries(d.faces) as [FaceKey, FaceRegion][]) {
    const url = await cropFace(canvas, region, d, k);
    if (url) out[key] = url;
  }
  return out;
}
