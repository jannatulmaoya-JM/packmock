"use client";

// Shared "add something to the design" actions for the Design view toolbar and panel.
import { useEditor } from "@/store/editor";
import { buildDieline } from "@/lib/dieline/boxes";
import { loadImage } from "@/lib/design/bake";
import { UploadMeta, getAsset, putAsset, recordUpload } from "@/lib/design/persist";
import { Layer, newId } from "@/lib/design/types";
import { brand } from "@/config/brand";

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/svg+xml";
export const IMAGE_MAX_MB = 20;

/** The area new layers land in: the front panel, or the whole sheet. */
function targetArea() {
  const s = useEditor.getState();
  const d = buildDieline(s.boxType, s.size, { thickness: s.thickness, sizeMode: s.sizeMode });
  const f = d.faces.front ?? d.faces.top;
  if (!f) return { x: d.bounds.minX, y: d.bounds.minY, w: d.bounds.width, h: d.bounds.height };
  // a turned face is stored as the flat rectangle, which is what we want here
  return { x: f.x, y: f.y, w: f.w, h: f.h };
}

const base = (kind: Layer["kind"], name: string): Pick<Layer, "id" | "kind" | "name" | "rotation" | "opacity"> => ({
  id: newId(),
  kind,
  name,
  rotation: 0,
  opacity: 1,
});

export function addText() {
  const a = targetArea();
  const size = Math.max(3, Math.min(30, a.w * 0.12, a.h * 0.1));
  // w = h = 0: the store fits the box to the text around this point
  useEditor.getState().addLayer({
    ...base("text", "Text"),
    x: a.x + a.w / 2,
    y: a.y + a.h * 0.3,
    w: 0,
    h: 0,
    fill: "#111111",
    text: "Your brand",
    fontFamily: "Arial",
    fontSize: size,
    bold: true,
    align: "center",
  });
}

export function addShape(kind: "rect" | "ellipse") {
  const a = targetArea();
  const w = a.w * 0.5;
  const h = kind === "ellipse" ? w : Math.max(4, a.h * 0.15);
  useEditor.getState().addLayer({
    ...base(kind, kind === "rect" ? "Rectangle" : "Circle"),
    x: a.x + (a.w - w) / 2,
    y: a.y + a.h * 0.6,
    w,
    h,
    fill: brand.primary,
  });
}

/** Check and add an uploaded image; returns an error message or null. */
export async function addImage(file: File | undefined): Promise<string | null> {
  if (!file) return null;
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) return "Please choose a PNG, JPG, WebP or SVG image.";
  if (file.size > IMAGE_MAX_MB * 1024 * 1024) return `That image is bigger than ${IMAGE_MAX_MB} MB.`;
  const src = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImage(src);
  } catch {
    URL.revokeObjectURL(src);
    return "That image could not be opened.";
  }
  // Keep the file in the browser so the design survives a reload, and in "My uploads"
  const asset = newId();
  await putAsset(asset, file).catch(() => {});
  await recordUpload(asset, file).catch(() => {});
  placeImageLayer(file.name, src, asset, img);
  return null;
}

/** Put a picture from "My uploads" on the design again (same file, no new copy). */
export async function addUploadToDesign(u: UploadMeta): Promise<string | null> {
  const blob = await getAsset(u.id).catch(() => undefined);
  if (!blob) return "That picture is no longer saved in this browser.";
  const src = URL.createObjectURL(blob);
  try {
    placeImageLayer(u.name, src, u.id, await loadImage(src));
  } catch {
    URL.revokeObjectURL(src);
    return "That image could not be opened.";
  }
  return null;
}

/** A new image layer, fitted inside the front panel and centred on it. */
function placeImageLayer(fileName: string, src: string, asset: string, img: HTMLImageElement) {
  const a = targetArea();
  const ratio = (img.naturalHeight || 1) / (img.naturalWidth || 1);
  let w = a.w * 0.7;
  let h = w * ratio;
  if (h > a.h * 0.7) {
    h = a.h * 0.7;
    w = h / ratio;
  }
  useEditor.getState().addLayer({
    ...base("image", fileName.replace(/\.[^.]+$/, "").slice(0, 40) || "Image"),
    x: a.x + (a.w - w) / 2,
    y: a.y + (a.h - h) / 2,
    w,
    h,
    fill: "#000000",
    src,
    asset,
  });
}

/** Copy a layer a little down and to the right. */
export function duplicateLayer(id: string) {
  const s = useEditor.getState();
  const l = s.design.layers.find((x) => x.id === id);
  if (!l) return;
  const off = Math.max(2, Math.min(l.w, l.h) * 0.08);
  s.addLayer({ ...l, id: newId(), name: `${l.name} copy`, x: l.x + off, y: l.y + off });
}

/** Layer id used for the picture uploaded onto one face (or the whole sheet). */
export const faceLayerId = (face: string) => `face-${face}`;

/** Read a picked image and keep it in the browser; returns the layer image fields or an error. */
async function readImage(file: File, library = true): Promise<{ src: string; asset: string; ratio: number } | string> {
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) return "Please choose a PNG, JPG, WebP or SVG image.";
  if (file.size > IMAGE_MAX_MB * 1024 * 1024) return `That image is bigger than ${IMAGE_MAX_MB} MB.`;
  const src = URL.createObjectURL(file);
  let img: HTMLImageElement;
  try {
    img = await loadImage(src);
  } catch {
    URL.revokeObjectURL(src);
    return "That image could not be opened.";
  }
  const asset = newId();
  await putAsset(asset, file).catch(() => {});
  await recordUpload(asset, file, !library).catch(() => {});
  return { src, asset, ratio: (img.naturalHeight || 1) / (img.naturalWidth || 1) };
}

/**
 * Put a picture on one face of the product, filling that face — or on the whole
 * flat sheet (`"sheet"`, for a finished dieline artwork). It becomes a normal design
 * layer, turned so it reads upright on the folded product, and can be moved later
 * in the Design view. Uploading to the same face again replaces it.
 * Returns an error message or null.
 */
export async function placeFaceImage(faces: string[] | "sheet", file: File | undefined, opts: { library?: boolean } = {}): Promise<string | null> {
  if (!file) return null;
  // library: false = not the person's own upload (a shared sample), so it stays out of "My uploads"
  const pic = await readImage(file, opts.library ?? true);
  if (typeof pic === "string") return pic;
  const s = useEditor.getState();
  const d = buildDieline(s.boxType, s.size, { thickness: s.thickness, sizeMode: s.sizeMode });
  const name = file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Image";
  const put = (key: string, x: number, y: number, w: number, h: number, rotation: number) => {
    const id = faceLayerId(key);
    if (useEditor.getState().design.layers.some((l) => l.id === id)) useEditor.getState().removeLayer(id);
    useEditor.getState().addLayer({ id, kind: "image", name: `${name} · ${key}`, rotation, opacity: 1, x, y, w, h, fill: "#000000", src: pic.src, asset: pic.asset });
    // face pictures sit underneath the person's own text and shapes; a whole-sheet picture lowest of all
    const st = useEditor.getState();
    const rank = (lid: string) => (lid === faceLayerId("sheet") ? 0 : lid.startsWith("face-") ? 1 : 2);
    const layers = [...st.design.layers].sort((a, b) => rank(a.id) - rank(b.id));
    useEditor.setState({ design: { ...st.design, layers } });
  };
  if (faces === "sheet") {
    put("sheet", d.sheet.minX, d.sheet.minY, d.sheet.width, d.sheet.height, 0);
    return null;
  }
  const pad = 1.5; // a little past the folds, so no white hairline shows
  for (const key of faces) {
    const f = d.faces[key as keyof typeof d.faces];
    if (!f) continue;
    const turned = f.rot === 90 || f.rot === 270;
    const w = (turned ? f.h : f.w) + 2 * pad, h = (turned ? f.w : f.h) + 2 * pad;
    const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
    // the face image is the sheet turned by `rot`, so the picture goes on turned back
    put(key, cx - w / 2, cy - h / 2, w, h, (360 - f.rot) % 360);
  }
  return null;
}

/** Take the uploaded picture off a face (or the whole sheet). */
export function clearFaceImage(face: string) {
  const s = useEditor.getState();
  if (s.design.layers.some((l) => l.id === faceLayerId(face))) s.removeLayer(faceLayerId(face));
}

/** The file in a drag-and-drop from the computer, if there is one. */
export const droppedFile = (e: { dataTransfer: DataTransfer | null }) => e.dataTransfer?.files?.[0];

/** Is something from the computer (a file) being dragged? */
export const draggingFiles = (e: { dataTransfer: DataTransfer | null }) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files");

/** Drag payload for a picture dragged out of "My uploads". */
export const UPLOAD_DRAG = "application/x-packmock-upload";
export const draggingUpload = (e: { dataTransfer: DataTransfer | null }) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes(UPLOAD_DRAG);
export function droppedUpload(e: { dataTransfer: DataTransfer | null }): UploadMeta | null {
  try {
    const raw = e.dataTransfer?.getData(UPLOAD_DRAG);
    return raw ? (JSON.parse(raw) as UploadMeta) : null;
  } catch {
    return null;
  }
}

/** Which printed side of the product is under this point of the flat sheet (mm), if any. */
export function faceAt(x: number, y: number): string | null {
  const s = useEditor.getState();
  const d = buildDieline(s.boxType, s.size, { thickness: s.thickness, sizeMode: s.sizeMode });
  for (const [key, f] of Object.entries(d.faces)) {
    if (!f) continue;
    for (const r of [f, ...(f.more ?? [])]) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return key;
  }
  return null;
}

/** A picture dropped on the flat sheet: onto the side under the drop, or over the whole sheet. */
export function dropOnSheet(file: File | undefined, x: number, y: number) {
  const face = faceAt(x, y);
  return placeFaceImage(face ? [face] : "sheet", file);
}
