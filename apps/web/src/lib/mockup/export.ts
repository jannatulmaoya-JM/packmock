// Mockup downloads: PNG, JPG and PDF are the flat picture; SVG keeps shapes and text
// as vectors (pictures, designs and grain embedded as images); PSD keeps every layer
// as a Photoshop layer with its name, opacity, blend mode and visibility.
import type { MockupLayer, Paint, Scene } from "./types";
import { Assets, drawBackground, drawLayer, renderScene } from "./render";

export type MockupFormat = "png" | "jpg" | "svg" | "pdf" | "psd";

const toBlob = (c: HTMLCanvasElement, type: string, q?: number) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not make the picture"))), type, q));

/** One layer alone on a transparent artboard (for PSD layers and SVG pictures). */
function layerCanvas(scene: Scene, l: MockupLayer, assets: Assets, k: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(scene.w * k);
  c.height = Math.round(scene.h * k);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingQuality = "high";
  drawLayer(ctx, l, assets, scene);
  return c;
}

// ---------- SVG ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const n = (v: number) => +v.toFixed(2);

function svgPaint(p: Paint, box: { x: number; y: number; w: number; h: number }, defs: string[], gid: string) {
  if (typeof p === "string") return p === "none" ? "none" : p;
  const stops = p.stops.map(([o, c]) => `<stop offset="${n(o)}" stop-color="${esc(c)}"/>`).join("");
  if (p.type === "linear") {
    const t = (p.angle * Math.PI) / 180, cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const r = (Math.abs(Math.cos(t)) * box.w + Math.abs(Math.sin(t)) * box.h) / 2;
    defs.push(`<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${n(cx - Math.cos(t) * r)}" y1="${n(cy - Math.sin(t) * r)}" x2="${n(cx + Math.cos(t) * r)}" y2="${n(cy + Math.sin(t) * r)}">${stops}</linearGradient>`);
  } else {
    defs.push(`<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${n(box.x + p.cx * box.w)}" cy="${n(box.y + p.cy * box.h)}" r="${n(p.r * Math.max(box.w, box.h))}">${stops}</radialGradient>`);
  }
  return `url(#${gid})`;
}

export function sceneToSVG(scene: Scene, assets: Assets): string {
  const defs: string[] = [];
  const body: string[] = [];
  let g = 0;
  const bg = svgPaint(scene.background, { x: 0, y: 0, w: scene.w, h: scene.h }, defs, `g${g++}`);
  body.push(`<rect width="${scene.w}" height="${scene.h}" fill="${bg}"/>`);
  for (const l of scene.layers) {
    if (!l.visible) continue;
    const common = [`opacity="${l.opacity}"`, l.blend !== "normal" ? `style="mix-blend-mode:${l.blend}"` : ""];
    if (l.shadow && l.kind !== "design") {
      const fid = `s${g++}`;
      defs.push(`<filter id="${fid}" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${l.shadow.x}" dy="${l.shadow.y}" stdDeviation="${n(l.shadow.blur / 2)}" flood-color="${esc(l.shadow.color)}"/></filter>`);
      common.push(`filter="url(#${fid})"`);
    }
    const attrs = common.filter(Boolean).join(" ");
    const turn = (b: { x: number; y: number; w: number; h: number; rotation: number }) => (b.rotation ? ` transform="rotate(${n(b.rotation)} ${n(b.x + b.w / 2)} ${n(b.y + b.h / 2)})"` : "");
    const stroke = (s?: { color: string; width: number }) => (s && s.width > 0 ? ` stroke="${esc(s.color)}" stroke-width="${s.width}"` : "");
    switch (l.kind) {
      case "rect":
        body.push(`<g ${attrs}${turn(l)}><rect id="${esc(l.name)}" x="${n(l.x)}" y="${n(l.y)}" width="${n(l.w)}" height="${n(l.h)}" rx="${n(Math.min(l.radius, l.w / 2, l.h / 2))}" fill="${svgPaint(l.fill, l, defs, `g${g++}`)}"${stroke(l.stroke)}/></g>`);
        break;
      case "ellipse":
        body.push(`<g ${attrs}${turn(l)}><ellipse id="${esc(l.name)}" cx="${n(l.x + l.w / 2)}" cy="${n(l.y + l.h / 2)}" rx="${n(l.w / 2)}" ry="${n(l.h / 2)}" fill="${svgPaint(l.fill, l, defs, `g${g++}`)}"${stroke(l.stroke)}/></g>`);
        break;
      case "poly": {
        const xs = l.points.map((p) => p[0]), ys = l.points.map((p) => p[1]);
        const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        body.push(`<polygon id="${esc(l.name)}" ${attrs} points="${l.points.map((p) => `${n(p[0])},${n(p[1])}`).join(" ")}" fill="${svgPaint(l.fill, box, defs, `g${g++}`)}"/>`);
        break;
      }
      case "text": {
        const ax = l.align === "left" ? l.x : l.align === "center" ? l.x + l.w / 2 : l.x + l.w;
        const anchor = l.align === "left" ? "start" : l.align === "center" ? "middle" : "end";
        const lines = l.text.split("\n").map((t, i) => `<tspan x="${n(ax)}" y="${n(l.y + i * l.size * 1.25)}">${esc(t)}</tspan>`).join("");
        body.push(`<text id="${esc(l.name)}" ${attrs}${turn(l)} font-family="${esc(l.font)}" font-size="${l.size}" font-weight="${l.weight}" fill="${esc(l.color)}" text-anchor="${anchor}" dominant-baseline="hanging" letter-spacing="${l.tracking}">${lines}</text>`);
        break;
      }
      default: {
        // pictures, designs in perspective and grain: the layer drawn alone, embedded
        const c = layerCanvas(scene, { ...l, opacity: 1, blend: "normal" }, assets, 1);
        body.push(`<image id="${esc(l.name)}" ${common.filter((a) => !a.startsWith("filter")).join(" ")} x="0" y="0" width="${scene.w}" height="${scene.h}" href="${c.toDataURL("image/png")}"/>`);
      }
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${scene.w}" height="${scene.h}" viewBox="0 0 ${scene.w} ${scene.h}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
}

// ---------- PSD ----------

export async function sceneToPSD(scene: Scene, assets: Assets, k: number): Promise<Blob> {
  const { writePsd } = await import("ag-psd");
  const bg = document.createElement("canvas");
  bg.width = Math.round(scene.w * k);
  bg.height = Math.round(scene.h * k);
  const bx = bg.getContext("2d")!;
  bx.setTransform(k, 0, 0, k, 0, 0);
  drawBackground(bx, scene);
  // each layer drawn plain; opacity, blend and visibility become the Photoshop layer's own
  const children = scene.layers.map((l) => ({
    name: l.name,
    canvas: layerCanvas(scene, { ...l, visible: true, opacity: 1, blend: "normal" }, assets, k),
    left: 0,
    top: 0,
    opacity: l.opacity,
    blendMode: l.blend,
    hidden: !l.visible,
  }));
  const flat = renderScene(document.createElement("canvas"), scene, assets, k);
  const bytes = writePsd(
    { width: bg.width, height: bg.height, canvas: flat, children: [{ name: "Background", canvas: bg, left: 0, top: 0 }, ...children] },
    { generateThumbnail: true }
  );
  return new Blob([bytes], { type: "image/vnd.adobe.photoshop" });
}

// ---------- all formats ----------

/** Make the download. k = pixels per artboard px (1 = 1600 × 1200, 2 = 3200 × 2400). */
export async function exportMockup(scene: Scene, assets: Assets, format: MockupFormat, k: number): Promise<Blob> {
  if (format === "svg") return new Blob([sceneToSVG(scene, assets)], { type: "image/svg+xml" });
  if (format === "psd") return sceneToPSD(scene, assets, k);
  const c = renderScene(document.createElement("canvas"), scene, assets, k);
  if (format === "png") return toBlob(c, "image/png");
  if (format === "jpg") return toBlob(c, "image/jpeg", 0.92);
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "px", format: [scene.w, scene.h], orientation: scene.w > scene.h ? "landscape" : "portrait", hotfixes: ["px_scaling"] });
  doc.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, scene.w, scene.h, undefined, "FAST");
  return doc.output("blob");
}
