// Draws a mockup scene on a 2D canvas: the live view, every download, and each PSD
// layer all come from these functions, so what you see is what you get.
import type { DesignLayer, MockupLayer, Paint, Pt, Quad, Scene } from "./types";

export type Img = HTMLImageElement | HTMLCanvasElement;
/** Pictures the scene needs, already loaded: layer files by src, and the design for each slot. */
export type Assets = { get: (src: string) => Img | undefined; design: (slot: DesignLayer["slot"]) => Img | undefined };

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Could not load ${src.slice(0, 60)}`));
    img.src = src;
  });
}

const size = (img: Img) => (img instanceof HTMLImageElement ? { w: img.naturalWidth || 1, h: img.naturalHeight || 1 } : { w: img.width || 1, h: img.height || 1 });

// ---------- geometry ----------

export type Box = { x: number; y: number; w: number; h: number };

export const polyBox = (pts: Pt[]): Box => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
};

/** The four corners of a turned box. */
export function boxCorners(l: { x: number; y: number; w: number; h: number; rotation: number }): Quad {
  const cx = l.x + l.w / 2, cy = l.y + l.h / 2, t = (l.rotation * Math.PI) / 180;
  const c = Math.cos(t), s = Math.sin(t);
  const at = (dx: number, dy: number): Pt => [cx + dx * c - dy * s, cy + dx * s + dy * c];
  return [at(-l.w / 2, -l.h / 2), at(l.w / 2, -l.h / 2), at(l.w / 2, l.h / 2), at(-l.w / 2, l.h / 2)];
}

/** The outline a layer is picked by, in artboard px. */
export function layerOutline(l: MockupLayer): Pt[] {
  if (l.kind === "poly") return l.points;
  if (l.kind === "design") return l.quad;
  return boxCorners(l);
}

export const layerBox = (l: MockupLayer) => polyBox(layerOutline(l));

function inside(pts: Pt[], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** The top visible, unlocked layer under a point. */
export function hitTest(scene: Scene, x: number, y: number): MockupLayer | null {
  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const l = scene.layers[i];
    if (!l.visible || l.locked) continue;
    if (inside(layerOutline(l), x, y)) return l;
  }
  return null;
}

/** Corners of a slot → a function mapping (u, v) in 0–1 onto them, in perspective. */
export function quadMap(q: Quad) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let a, b, c, d, e, f, g, h;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    a = x1 - x0; b = x2 - x1; c = x0; d = y1 - y0; e = y2 - y1; f = y0; g = 0; h = 0;
  } else {
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0;
    d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0;
  }
  return (u: number, v: number): Pt => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + c) / w, (d * u + e * v + f) / w];
  };
}

const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
/** width ÷ height of a slot, from its edges */
export const quadAspect = (q: Quad) => (dist(q[0], q[1]) + dist(q[3], q[2])) / Math.max(1, dist(q[0], q[3]) + dist(q[1], q[2]));

// ---------- paint ----------

export function paintStyle(ctx: CanvasRenderingContext2D, p: Paint, b: Box): string | CanvasGradient {
  if (typeof p === "string") return p;
  let gr: CanvasGradient;
  if (p.type === "linear") {
    const t = (p.angle * Math.PI) / 180, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const r = (Math.abs(Math.cos(t)) * b.w + Math.abs(Math.sin(t)) * b.h) / 2;
    gr = ctx.createLinearGradient(cx - Math.cos(t) * r, cy - Math.sin(t) * r, cx + Math.cos(t) * r, cy + Math.sin(t) * r);
  } else {
    const cx = b.x + p.cx * b.w, cy = b.y + p.cy * b.h;
    gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, p.r * Math.max(b.w, b.h));
  }
  for (const [o, c] of p.stops) gr.addColorStop(Math.min(1, Math.max(0, o)), c);
  return gr;
}

// ---------- generated textures ----------

let noise: HTMLCanvasElement | null = null;
/** Fine grey grain (paper, walls). */
function noiseTile() {
  if (noise) return noise;
  noise = document.createElement("canvas");
  noise.width = noise.height = 256;
  const x = noise.getContext("2d")!;
  const d = x.createImageData(256, 256);
  let s = 11;
  for (let i = 0; i < d.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = 96 + ((s % 1000) / 1000) * 64;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  return noise;
}

let specks: HTMLCanvasElement | null = null;
/** Blotchy dots where a stamp's ink didn't take. */
function speckTile() {
  if (specks) return specks;
  specks = document.createElement("canvas");
  specks.width = specks.height = 512;
  const x = specks.getContext("2d")!;
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) % 10000) / 10000;
  for (let i = 0; i < 2600; i++) {
    x.globalAlpha = 0.25 + r() * 0.75;
    x.beginPath();
    x.arc(r() * 512, r() * 512, 0.6 + r() * r() * 7, 0, Math.PI * 2);
    x.fill();
  }
  return specks;
}

let placeholder: HTMLCanvasElement | null = null;
/** "Your logo" stand-in until a design is uploaded. */
export function placeholderLogo(brandColor = "#ff5a1f") {
  if (placeholder) return placeholder;
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 600;
  const x = c.getContext("2d")!;
  x.fillStyle = brandColor;
  x.beginPath();
  x.roundRect(330, 40, 240, 240, 56);
  x.fill();
  x.fillStyle = "#ffffff";
  x.font = "800 170px Arial, Helvetica, sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText("L", 450, 168);
  x.fillStyle = "#1b1d23";
  x.font = "800 118px Arial, Helvetica, sans-serif";
  x.fillText("YOUR LOGO", 450, 430);
  x.fillStyle = "#6b7280";
  x.font = "500 44px Arial, Helvetica, sans-serif";
  x.fillText("upload your design", 450, 540);
  placeholder = c;
  return c;
}

// ---------- design slots ----------

const prepared = new Map<string, HTMLCanvasElement>();

/** The design as a flat picture the shape of its slot: fitted, padded, tinted, worn, cut round. */
function prepareDesign(img: Img, l: DesignLayer, srcKey: string): HTMLCanvasElement {
  const aspect = quadAspect(l.quad);
  const key = [srcKey, l.fit, l.pad, l.backing, l.tint, l.grain, l.round, l.corner, aspect.toFixed(3)].join("|");
  const hit = prepared.get(key);
  if (hit) return hit;
  const M = 1400;
  const cw = Math.round(aspect >= 1 ? M : M * aspect), ch = Math.round(aspect >= 1 ? M / aspect : M);
  const c = document.createElement("canvas");
  c.width = Math.max(1, cw);
  c.height = Math.max(1, ch);
  const x = c.getContext("2d")!;
  if (l.round) {
    x.beginPath();
    x.ellipse(cw / 2, ch / 2, cw / 2, ch / 2, 0, 0, Math.PI * 2);
    x.clip();
  } else if (l.corner > 0) {
    x.beginPath();
    x.roundRect(0, 0, cw, ch, Math.min(0.5, l.corner) * Math.min(cw, ch));
    x.clip();
  }
  if (l.backing) {
    x.fillStyle = l.backing;
    x.fillRect(0, 0, cw, ch);
  }
  // the design itself, on its own layer so tint and grain touch only it
  const art = document.createElement("canvas");
  art.width = cw;
  art.height = ch;
  const a = art.getContext("2d")!;
  const { w: iw, h: ih } = size(img);
  const pad = l.fit === "contain" ? Math.min(cw, ch) * Math.min(0.45, Math.max(0, l.pad)) : 0;
  const bw = cw - pad * 2, bh = ch - pad * 2;
  if (l.fit === "stretch") a.drawImage(img, 0, 0, cw, ch);
  else {
    const k = l.fit === "cover" ? Math.max(bw / iw, bh / ih) : Math.min(bw / iw, bh / ih);
    a.drawImage(img, (cw - iw * k) / 2, (ch - ih * k) / 2, iw * k, ih * k);
  }
  if (l.tint) {
    a.globalCompositeOperation = "source-in";
    a.fillStyle = l.tint;
    a.fillRect(0, 0, cw, ch);
  }
  if (l.grain > 0) {
    a.globalCompositeOperation = "destination-out";
    a.globalAlpha = Math.min(1, l.grain);
    a.fillStyle = a.createPattern(speckTile(), "repeat")!;
    a.fillRect(0, 0, cw, ch);
  }
  x.drawImage(art, 0, 0);
  if (prepared.size > 40) prepared.clear();
  prepared.set(key, c);
  return c;
}

/** Draw a flat picture into four corners, in perspective (a grid of small triangles). */
export function warp(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, q: Quad, n = 22) {
  const map = quadMap(q);
  const W = img.width, H = img.height;
  const tri = (s: Pt[], d: Pt[]) => {
    // grow the drawn triangle a hair so the seams don't show
    const cx = (d[0][0] + d[1][0] + d[2][0]) / 3, cy = (d[0][1] + d[1][1] + d[2][1]) / 3;
    const g = d.map(([x, y]): Pt => {
      const L = Math.hypot(x - cx, y - cy) || 1;
      return [x + ((x - cx) / L) * 0.7, y + ((y - cy) / L) * 0.7];
    });
    const [[sx0, sy0], [sx1, sy1], [sx2, sy2]] = s, [[dx0, dy0], [dx1, dy1], [dx2, dy2]] = d;
    const den = sx0 * (sy1 - sy2) + sx1 * (sy2 - sy0) + sx2 * (sy0 - sy1);
    if (Math.abs(den) < 1e-9) return;
    const a = (dx0 * (sy1 - sy2) + dx1 * (sy2 - sy0) + dx2 * (sy0 - sy1)) / den;
    const b = (dy0 * (sy1 - sy2) + dy1 * (sy2 - sy0) + dy2 * (sy0 - sy1)) / den;
    const c = (dx0 * (sx2 - sx1) + dx1 * (sx0 - sx2) + dx2 * (sx1 - sx0)) / den;
    const d2 = (dy0 * (sx2 - sx1) + dy1 * (sx0 - sx2) + dy2 * (sx1 - sx0)) / den;
    const e = (dx0 * (sx1 * sy2 - sx2 * sy1) + dx1 * (sx2 * sy0 - sx0 * sy2) + dx2 * (sx0 * sy1 - sx1 * sy0)) / den;
    const f = (dy0 * (sx1 * sy2 - sx2 * sy1) + dy1 * (sx2 * sy0 - sx0 * sy2) + dy2 * (sx0 * sy1 - sx1 * sy0)) / den;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g[0][0], g[0][1]);
    ctx.lineTo(g[1][0], g[1][1]);
    ctx.lineTo(g[2][0], g[2][1]);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d2, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
      const s00: Pt = [u0 * W, v0 * H], s10: Pt = [u1 * W, v0 * H], s11: Pt = [u1 * W, v1 * H], s01: Pt = [u0 * W, v1 * H];
      const d00 = map(u0, v0), d10 = map(u1, v0), d11 = map(u1, v1), d01 = map(u0, v1);
      tri([s00, s10, s11], [d00, d10, d11]);
      tri([s00, s11, s01], [d00, d11, d01]);
    }
}

// ---------- layers ----------

function shadowOn(ctx: CanvasRenderingContext2D, l: MockupLayer) {
  if (!l.shadow) return;
  ctx.shadowColor = l.shadow.color;
  ctx.shadowBlur = l.shadow.blur;
  ctx.shadowOffsetX = l.shadow.x;
  ctx.shadowOffsetY = l.shadow.y;
}

function inBox(ctx: CanvasRenderingContext2D, l: { x: number; y: number; w: number; h: number; rotation: number }, draw: () => void) {
  ctx.save();
  ctx.translate(l.x + l.w / 2, l.y + l.h / 2);
  ctx.rotate((l.rotation * Math.PI) / 180);
  ctx.translate(-l.w / 2, -l.h / 2);
  draw();
  ctx.restore();
}

const COMPOSITE: Record<MockupLayer["blend"], GlobalCompositeOperation> = { normal: "source-over", multiply: "multiply", screen: "screen", overlay: "overlay" };

/** Draw one layer (with its opacity, blend and shadow) at scale `k` px per artboard px is set by the caller. */
export function drawLayer(ctx: CanvasRenderingContext2D, l: MockupLayer, assets: Assets, scene: Scene) {
  if (!l.visible) return;
  ctx.save();
  ctx.globalAlpha = l.opacity;
  ctx.globalCompositeOperation = COMPOSITE[l.blend];
  switch (l.kind) {
    case "rect":
    case "ellipse": {
      inBox(ctx, l, () => {
        ctx.beginPath();
        if (l.kind === "rect") ctx.roundRect(0, 0, l.w, l.h, Math.min(l.radius, l.w / 2, l.h / 2));
        else ctx.ellipse(l.w / 2, l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
        if (l.fill !== "none") {
          shadowOn(ctx, l);
          ctx.fillStyle = paintStyle(ctx, l.fill, { x: 0, y: 0, w: l.w, h: l.h });
          ctx.fill();
        }
        if (l.stroke && l.stroke.width > 0) {
          if (l.fill === "none") shadowOn(ctx, l);
          else ctx.shadowColor = "transparent";
          ctx.strokeStyle = l.stroke.color;
          ctx.lineWidth = l.stroke.width;
          ctx.stroke();
        }
      });
      break;
    }
    case "poly": {
      shadowOn(ctx, l);
      ctx.beginPath();
      l.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = paintStyle(ctx, l.fill, polyBox(l.points));
      ctx.fill();
      break;
    }
    case "text": {
      inBox(ctx, l, () => {
        shadowOn(ctx, l);
        ctx.fillStyle = l.color;
        ctx.font = `${l.weight} ${l.size}px ${l.font}`;
        ctx.textBaseline = "top";
        ctx.textAlign = l.align;
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${l.tracking}px`;
        const ax = l.align === "left" ? 0 : l.align === "center" ? l.w / 2 : l.w;
        l.text.split("\n").forEach((line, i) => ctx.fillText(line, ax, i * l.size * 1.25));
      });
      break;
    }
    case "image": {
      const img = assets.get(l.src);
      if (!img) break;
      inBox(ctx, l, () => {
        shadowOn(ctx, l);
        const { w: iw, h: ih } = size(img);
        if (l.fit === "stretch") ctx.drawImage(img, 0, 0, l.w, l.h);
        else {
          const k = l.fit === "cover" ? Math.max(l.w / iw, l.h / ih) : Math.min(l.w / iw, l.h / ih);
          ctx.beginPath();
          ctx.rect(0, 0, l.w, l.h);
          ctx.clip();
          ctx.drawImage(img, (l.w - iw * k) / 2, (l.h - ih * k) / 2, iw * k, ih * k);
        }
      });
      break;
    }
    case "noise": {
      inBox(ctx, l, () => {
        ctx.globalAlpha = l.opacity * l.amount;
        ctx.fillStyle = ctx.createPattern(noiseTile(), "repeat")!;
        ctx.fillRect(0, 0, l.w, l.h);
      });
      break;
    }
    case "design": {
      const src = l.src ? assets.get(l.src) : assets.design(l.slot);
      const img = src ?? placeholderLogo();
      const flat = prepareDesign(img, l, l.src ?? `slot:${l.slot}:${src ? (src instanceof HTMLImageElement ? src.src : "c") : "placeholder"}`);
      if (l.shadow) {
        // warp onto a layer of its own first, so the shadow falls round the whole design
        const t = ctx.getTransform();
        const k = Math.hypot(t.a, t.b);
        const off = document.createElement("canvas");
        off.width = Math.ceil(scene.w * k);
        off.height = Math.ceil(scene.h * k);
        const o = off.getContext("2d")!;
        o.scale(k, k);
        warp(o, flat, l.quad);
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, t.e, t.f);
        ctx.shadowColor = l.shadow.color;
        ctx.shadowBlur = l.shadow.blur * k;
        ctx.shadowOffsetX = l.shadow.x * k;
        ctx.shadowOffsetY = l.shadow.y * k;
        ctx.drawImage(off, 0, 0);
        ctx.restore();
      } else warp(ctx, flat, l.quad);
      break;
    }
  }
  ctx.restore();
}

/** The scene's background paint over the whole artboard. */
export function drawBackground(ctx: CanvasRenderingContext2D, scene: Scene) {
  ctx.fillStyle = paintStyle(ctx, scene.background, { x: 0, y: 0, w: scene.w, h: scene.h });
  ctx.fillRect(0, 0, scene.w, scene.h);
}

/** The whole scene into a canvas `k` times the artboard size. */
export function renderScene(canvas: HTMLCanvasElement, scene: Scene, assets: Assets, k = 1, transparent = false) {
  canvas.width = Math.round(scene.w * k);
  canvas.height = Math.round(scene.h * k);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingQuality = "high";
  if (!transparent) drawBackground(ctx, scene);
  for (const l of scene.layers) drawLayer(ctx, l, assets, scene);
  return canvas;
}

/** Load every picture a scene uses; designs per slot come from the caller. */
export async function loadAssets(scene: Scene, designs: Partial<Record<DesignLayer["slot"], string>>): Promise<Assets> {
  const srcs = new Set<string>();
  for (const l of scene.layers) if ((l.kind === "image" || l.kind === "design") && l.src) srcs.add(l.src);
  for (const s of Object.values(designs)) if (s) srcs.add(s);
  const map = new Map<string, HTMLImageElement>();
  await Promise.all([...srcs].map((s) => loadImage(s).then((img) => map.set(s, img)).catch(() => undefined)));
  return {
    get: (s) => map.get(s),
    design: (slot) => {
      const s = designs[slot] ?? designs.main;
      return s ? map.get(s) : undefined;
    },
  };
}
