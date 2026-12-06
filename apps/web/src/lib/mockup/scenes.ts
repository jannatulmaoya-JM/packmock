// The ready-made mockup scenes. Each is plain layers on a 1600 × 1200 artboard, drawn
// as vectors (no photo files), so every part can be moved, recoloured, hidden or deleted.
import type { DesignLayer, EllipseLayer, MockupLayer, NoiseLayer, Paint, PolyLayer, Pt, Quad, RectLayer, Scene, Shadow, TextLayer } from "./types";

const W = 1600, H = 1200;
const SANS = "Arial, Helvetica, sans-serif";
const BRAND = "#ff5a1f";

let n = 0;
const id = () => `m${(++n).toString(36)}`;
type Opt = Partial<{ opacity: number; blend: MockupLayer["blend"]; shadow: Shadow; locked: boolean }>;
const base = (name: string, o: Opt = {}) => ({ id: id(), name, visible: true, opacity: o.opacity ?? 1, blend: o.blend ?? "normal", shadow: o.shadow, locked: o.locked });

/** A box `w × h` whose centre sits at (dx, dy) from (cx, cy) in a frame turned `deg` degrees — things lying on a turned card. */
const on = (cx: number, cy: number, deg: number) => (dx: number, dy: number, w: number, h: number) => {
  const t = (deg * Math.PI) / 180;
  const x = cx + dx * Math.cos(t) - dy * Math.sin(t), y = cy + dx * Math.sin(t) + dy * Math.cos(t);
  return { x: x - w / 2, y: y - h / 2, w, h, rotation: deg };
};
type B = { x: number; y: number; w: number; h: number; rotation: number };
const corners = (b: B): Quad => {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, t = (b.rotation * Math.PI) / 180;
  const at = (dx: number, dy: number): Pt => [cx + dx * Math.cos(t) - dy * Math.sin(t), cy + dx * Math.sin(t) + dy * Math.cos(t)];
  return [at(-b.w / 2, -b.h / 2), at(b.w / 2, -b.h / 2), at(b.w / 2, b.h / 2), at(-b.w / 2, b.h / 2)];
};
const flat = (x: number, y: number, w: number, h: number): B => ({ x, y, w, h, rotation: 0 });

const rect = (name: string, b: B, fill: Paint, o: Opt & { radius?: number; stroke?: RectLayer["stroke"] } = {}): RectLayer => ({ ...base(name, o), kind: "rect", ...b, fill, radius: o.radius ?? 0, stroke: o.stroke });
const oval = (name: string, b: B, fill: Paint, o: Opt & { stroke?: EllipseLayer["stroke"] } = {}): EllipseLayer => ({ ...base(name, o), kind: "ellipse", ...b, fill, stroke: o.stroke });
const poly = (name: string, points: Pt[], fill: Paint, o: Opt = {}): PolyLayer => ({ ...base(name, o), kind: "poly", points, fill });
const grain = (name: string, b: B, amount: number, o: Opt = {}): NoiseLayer => ({ ...base(name, { blend: "overlay", opacity: 0.35, ...o }), kind: "noise", ...b, amount });
const text = (name: string, b: B, t: string, size: number, o: Opt & Partial<Pick<TextLayer, "weight" | "color" | "align" | "tracking" | "font">> = {}): TextLayer => ({
  ...base(name, o),
  kind: "text",
  ...b,
  text: t,
  size,
  font: o.font ?? SANS,
  weight: o.weight ?? 400,
  color: o.color ?? "#1b1d23",
  align: o.align ?? "left",
  tracking: o.tracking ?? 0,
});
const design = (name: string, quad: Quad, o: Opt & Partial<Omit<DesignLayer, "id" | "name" | "kind" | "quad">> = {}): DesignLayer => ({
  ...base(name, o),
  kind: "design",
  quad,
  slot: o.slot ?? "main",
  fit: o.fit ?? "contain",
  pad: o.pad ?? 0.08,
  backing: o.backing ?? "",
  tint: o.tint ?? "",
  grain: o.grain ?? 0,
  round: o.round ?? false,
  corner: o.corner ?? 0,
});
const lin = (angle: number, ...stops: [number, string][]): Paint => ({ type: "linear", angle, stops });
const rad = (cx: number, cy: number, r: number, ...stops: [number, string][]): Paint => ({ type: "radial", cx, cy, r, stops });
const soft = (a: number, blur: number, y: number, x = 0): Shadow => ({ color: `rgba(0,0,0,${a})`, blur, x, y });

// ---------------------------------------------------------------------------

function billboard(): Scene {
  const face: Quad = [[298, 228], [1298, 168], [1298, 690], [298, 644]];
  return {
    id: "billboard", name: "Roadside billboard", group: "Outdoor", blurb: "A big roadside board in perspective, under open sky",
    w: W, h: H, background: lin(90, [0, "#6fa8dc"], [0.6, "#bcd9f0"], [1, "#e6f1f8"]),
    layers: [
      oval("Sun glow", flat(1050, -260, 900, 700), rad(0.5, 0.5, 0.5, [0, "rgba(255,255,240,0.9)"], [1, "rgba(255,255,240,0)"]), { blend: "screen", opacity: 0.7, locked: true }),
      poly("Far hills", [[0, 760], [220, 690], [430, 730], [640, 660], [900, 720], [1120, 650], [1380, 710], [1600, 670], [1600, 900], [0, 900]], "#a9c7b0", { locked: true }),
      rect("Ground", flat(0, 880, W, 320), lin(90, [0, "#93b37e"], [1, "#6d8c5a"]), { locked: true }),
      oval("Ground shadow", flat(380, 960, 900, 80), rad(0.5, 0.5, 0.5, [0, "rgba(0,0,0,0.35)"], [1, "rgba(0,0,0,0)"])),
      poly("Post (left)", [[560, 642], [592, 640], [592, 1000], [560, 1000]], lin(0, [0, "#5b616b"], [1, "#3d4249"])),
      poly("Post (right)", [[1040, 618], [1072, 616], [1072, 990], [1040, 990]], lin(0, [0, "#5b616b"], [1, "#3d4249"])),
      poly("Cross beam", [[520, 700], [1110, 672], [1110, 692], [520, 720]], "#4a5059"),
      poly("Board side", [[1320, 140], [1346, 158], [1346, 698], [1320, 712]], "#22262c"),
      poly("Board frame", [[276, 204], [1320, 140], [1320, 712], [276, 664]], "#30353d", { shadow: soft(0.35, 40, 20, 10) }),
      poly("Board face", face, "#ffffff"),
      design("Your design", face, { pad: 0.1 }),
      poly("Light & shade", face, lin(0, [0, "rgba(0,0,0,0.10)"], [0.55, "rgba(0,0,0,0)"], [1, "rgba(255,255,255,0.10)"]), { locked: true }),
    ],
  };
}

function businessCards(): Scene {
  const backB = on(640, 700, -16)(0, 0, 720, 410);
  const f = on(930, 520, 9);
  return {
    id: "business-cards", name: "Business cards", group: "Stationery", blurb: "Front and back of a business card on a dark desk",
    w: W, h: H, background: rad(0.5, 0.45, 0.75, [0, "#454b57"], [1, "#1c1f25"]),
    layers: [
      grain("Desk grain", flat(0, 0, W, H), 0.6, { locked: true }),
      rect("Card back", backB, "#1f2a44", { radius: 10, shadow: soft(0.5, 40, 24) }),
      design("Logo (card back)", corners(backB), { pad: 0.28, tint: "#ffffff" }),
      rect("Card front", f(0, 0, 720, 410), "#fbfaf7", { radius: 10, shadow: soft(0.5, 40, 24) }),
      design("Logo (card front)", corners(f(-190, 0, 260, 330)), { pad: 0.1 }),
      rect("Divider", f(-25, 0, 3, 240), "#e3e0da"),
      text("Name", f(165, -110, 310, 56), "Your Name", 44, { weight: 700 }),
      text("Job title", f(165, -62, 310, 33), "Creative Director", 26, { color: BRAND, weight: 600 }),
      text("Contact", f(165, 45, 310, 90), "+880 1XXX-XXXXXX\nhello@yourbrand.com\nwww.yourbrand.com", 22, { color: "#4b5563" }),
      rect("Colour strip", f(0, 197, 720, 16), BRAND),
    ],
  };
}

function letterhead(): Scene {
  const p = on(760, 600, -5);
  const body: RectLayer[] = [];
  const widths = [580, 560, 590, 540, 575, 420, 0, 585, 560, 590, 470, 0, 300];
  widths.forEach((w, i) => {
    if (w) body.push(rect(`Text line ${i + 1}`, p(-290 + w / 2, -220 + i * 34, w, 9), "#d9dbe0", { radius: 4 }));
  });
  return {
    id: "letterhead", name: "Letterhead", group: "Stationery", blurb: "An A4 letter with your logo, a coffee and a pen",
    w: W, h: H, background: lin(90, [0, "#e9e4dc"], [1, "#d7d0c4"]),
    layers: [
      grain("Desk grain", flat(0, 0, W, H), 0.6, { locked: true, opacity: 0.3 }),
      rect("Paper", p(0, 0, 700, 990), "#ffffff", { radius: 2, shadow: soft(0.22, 40, 18, 8) }),
      design("Your logo", corners(p(-180, -375, 220, 120)), { pad: 0.02 }),
      text("Company details", p(180, -375, 300, 70), "Your Company Ltd.\nwww.yourbrand.com", 18, { align: "right", color: "#4b5563" }),
      rect("Header line", p(0, -300, 580, 3), BRAND),
      ...body,
      rect("Footer line", p(0, 420, 580, 2), "#e5e7eb"),
      text("Footer", p(0, 448, 580, 26), "Street address, City  ·  +880 1XXX-XXXXXX  ·  hello@yourbrand.com", 15, { align: "center", color: "#6b7280" }),
      oval("Coffee cup", flat(1190, 120, 250, 250), "#ffffff", { shadow: soft(0.25, 30, 14, 6) }),
      oval("Coffee", flat(1222, 152, 186, 186), rad(0.45, 0.4, 0.6, [0, "#7a4b2a"], [1, "#3f2414"])),
      rect("Pen", on(1300, 760, 32)(0, 0, 24, 520), lin(0, [0, "#2a2d33"], [0.5, "#4b5059"], [1, "#22252a"]), { radius: 12, shadow: soft(0.3, 14, 10, 6) }),
      rect("Pen clip", on(1300, 760, 32)(10, -170, 6, 150), "#c9ccd2", { radius: 3 }),
    ],
  };
}

function stamp(): Scene {
  const s = on(760, 560, -9);
  const ink = "#b3261e";
  return {
    id: "stamp", name: "Rubber stamp", group: "Print", blurb: "Your logo stamped in ink on paper, worn just like a real stamp",
    w: W, h: H, background: "#f3ece0",
    layers: [
      grain("Paper grain", flat(0, 0, W, H), 0.9, { blend: "multiply", opacity: 0.3, locked: true }),
      ...[0, 1, 2, 3, 4].map((i) => rect(`Document line ${i + 1}`, flat(180, 140 + i * 40, [520, 480, 540, 300, 450][i], 10), "#d8d0c2", { radius: 5 })),
      oval("Stamp ring (outer)", s(0, 0, 560, 560), "none", { stroke: { color: ink, width: 14 }, blend: "multiply", opacity: 0.85 }),
      oval("Stamp ring (inner)", s(0, 0, 500, 500), "none", { stroke: { color: ink, width: 5 }, blend: "multiply", opacity: 0.85 }),
      design("Your logo (ink)", corners(s(0, 0, 440, 440)), { round: true, pad: 0.12, tint: ink, grain: 0.35, blend: "multiply", opacity: 0.92 }),
      rect("Stamp base", flat(1180, 760, 300, 300), lin(135, [0, "#4a4f57"], [1, "#2c3036"]), { radius: 22, shadow: soft(0.35, 30, 18, 8) }),
      oval("Stamp handle", flat(1240, 820, 180, 180), rad(0.4, 0.35, 0.7, [0, "#d9a066"], [1, "#8a5a2b"]), { shadow: soft(0.3, 16, 8, 4) }),
    ],
  };
}

function wallSign(): Scene {
  const cone = (x: number): PolyLayer =>
    poly(`Light beam ${x < 800 ? "(left)" : "(right)"}`, [[x - 20, 205], [x + 20, 205], [x + 200, 720], [x - 200, 720]], lin(90, [0, "rgba(255,246,220,0.55)"], [1, "rgba(255,246,220,0)"]), { blend: "screen", locked: true });
  return {
    id: "wall-sign", name: "Office wall sign", group: "Branding", blurb: "Your logo on a sign on the reception wall, lit from above",
    w: W, h: H, background: lin(90, [0, "#eeebe6"], [1, "#dcd6cd"]),
    layers: [
      grain("Wall texture", flat(0, 0, W, 1000), 0.7, { opacity: 0.4, locked: true }),
      rect("Floor", flat(0, 1000, W, 200), lin(90, [0, "#b9a58a"], [1, "#9c876b"]), { locked: true }),
      rect("Skirting", flat(0, 985, W, 18), "#f7f5f1", { locked: true }),
      rect("Lamp arm (left)", flat(516, 120, 8, 70), "#2f3237"),
      oval("Lamp (left)", flat(485, 180, 70, 34), "#2f3237"),
      rect("Lamp arm (right)", flat(1076, 120, 8, 70), "#2f3237"),
      oval("Lamp (right)", flat(1045, 180, 70, 34), "#2f3237"),
      rect("Sign plate", flat(310, 240, 980, 460), "#ffffff", { radius: 22, shadow: soft(0.25, 50, 30) }),
      design("Your logo", corners(flat(370, 290, 860, 360)), { pad: 0.08, shadow: soft(0.18, 6, 4, 2) }),
      cone(520),
      cone(1080),
      rect("Plant pot", flat(1290, 830, 160, 190), lin(0, [0, "#e9e4db"], [1, "#cfc8bc"]), { radius: 16, shadow: soft(0.2, 20, 10) }),
      oval("Leaf 1", on(1330, 760, -30)(0, 0, 70, 190), "#4f7d4a"),
      oval("Leaf 2", on(1400, 750, 25)(0, 0, 70, 200), "#5f9158"),
      oval("Leaf 3", on(1368, 700, 0)(0, 0, 60, 220), "#46703f"),
    ],
  };
}

function poster(): Scene {
  return {
    id: "poster-frame", name: "Framed poster", group: "Print", blurb: "A framed poster on the wall above a wooden shelf",
    w: W, h: H, background: lin(90, [0, "#f2efe9"], [1, "#e4dfd6"]),
    layers: [
      grain("Wall texture", flat(0, 0, W, 1010), 0.5, { locked: true }),
      rect("Shelf top", flat(0, 1010, W, 24), "#b39e80", { locked: true }),
      rect("Shelf", flat(0, 1034, W, 166), lin(90, [0, "#c9b79c"], [1, "#ad9a7f"]), { locked: true }),
      rect("Frame", flat(500, 160, 600, 800), "#1d1d1f", { radius: 4, shadow: soft(0.3, 45, 28) }),
      rect("Mat", flat(530, 190, 540, 740), "#fbfaf7"),
      design("Your poster", corners(flat(580, 240, 440, 640)), { pad: 0.08, backing: "#ffffff" }),
      poly("Glass glare", [[530, 190], [800, 190], [530, 520]], lin(45, [0, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]), { blend: "screen", opacity: 0.6, locked: true }),
      rect("Vase", flat(1250, 820, 110, 190), lin(0, [0, "#dfe5ea"], [1, "#b9c3cc"]), { radius: 40, shadow: soft(0.2, 20, 10) }),
      rect("Stem", flat(1302, 640, 6, 190), "#6b8f5e"),
      oval("Flower", flat(1270, 590, 72, 72), "#f2a65a"),
    ],
  };
}

function phone(): Scene {
  const p = on(800, 600, -8);
  return {
    id: "phone-screen", name: "Phone screen", group: "Digital", blurb: "Your app screen, post or story on a phone",
    w: W, h: H, background: lin(135, [0, "#ffe3d6"], [1, "#dfe7fb"]),
    layers: [
      oval("Soft shape (left)", flat(-200, 600, 800, 800), "#ffd0bd", { opacity: 0.6 }),
      oval("Soft shape (right)", flat(1150, -250, 700, 700), "#cad7f7", { opacity: 0.6 }),
      rect("Phone body", p(0, 0, 440, 880), "#1b1d23", { radius: 70, shadow: soft(0.35, 60, 40, 20) }),
      rect("Side button", p(222, -200, 6, 90), "#2c2f36", { radius: 3 }),
      rect("Screen", p(0, 0, 404, 844), "#000000", { radius: 52 }),
      design("Your screen", corners(p(0, 0, 404, 844)), { pad: 0.1, backing: "#ffffff", corner: 0.13 }),
      rect("Camera island", p(0, -392, 120, 30), "#000000", { radius: 15 }),
      poly("Screen glare", corners(p(-90, -150, 220, 540)).slice(0, 3) as Pt[], lin(45, [0, "rgba(255,255,255,0.18)"], [1, "rgba(255,255,255,0)"]), { blend: "screen", locked: true }),
    ],
  };
}

function laptopStickers(): Scene {
  const sq = on(1060, 700, 12);
  return {
    id: "laptop-stickers", name: "Laptop stickers", group: "Branding", blurb: "A round and a square sticker on a laptop lid",
    w: W, h: H, background: lin(90, [0, "#cfd5dc"], [1, "#b9c1ca"]),
    layers: [
      rect("Laptop lid", flat(210, 200, 1180, 800), lin(135, [0, "#7c838c"], [1, "#5b6169"]), { radius: 36, shadow: soft(0.35, 50, 25), locked: true }),
      grain("Brushed metal", flat(210, 200, 1180, 800), 0.4, { opacity: 0.25, locked: true }),
      oval("Round sticker", flat(450, 310, 420, 420), "#ffffff", { shadow: soft(0.28, 12, 6, 3) }),
      design("Logo (round sticker)", corners(flat(470, 330, 380, 380)), { round: true, pad: 0.14, backing: "#ffffff" }),
      rect("Square sticker", sq(0, 0, 300, 300), BRAND, { radius: 40, shadow: soft(0.28, 12, 6, 3) }),
      design("Logo (square sticker)", corners(sq(0, 0, 300, 300)), { slot: "second", pad: 0.16, corner: 0.13, tint: "#ffffff" }),
      oval("Sticker sheen", flat(480, 330, 220, 160), rad(0.5, 0.5, 0.5, [0, "rgba(255,255,255,0.5)"], [1, "rgba(255,255,255,0)"]), { blend: "screen", opacity: 0.5, locked: true }),
    ],
  };
}

const BUILDERS = [billboard, businessCards, letterhead, stamp, wallSign, poster, phone, laptopStickers];

/** Every scene, freshly built (callers may change their copy freely). */
export const allScenes = (): Scene[] => BUILDERS.map((b) => b());

export const sceneById = (sid: string): Scene | undefined => allScenes().find((s) => s.id === sid);

/** Ids and names only — for pages that list the scenes. */
export const SCENE_LIST = allScenes().map(({ id: sid, name, group, blurb }) => ({ id: sid, name, group, blurb }));
