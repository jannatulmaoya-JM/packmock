"use client";

import { useEffect } from "react";
import { useEditor } from "@/store/editor";
import { BOX_TYPES, BoxTypeId, getBoxType } from "@/lib/boxTypes";
import type { Layer } from "@/lib/design/types";
import { ProjectSnapshot, getAsset, lastProject, loadProject, newProjectId, pruneAssets, saveProject } from "@/lib/design/persist";
import { sceneRegistry } from "@/lib/sceneRegistry";
import { placeFaceImage } from "./designActions";

type S = ReturnType<typeof useEditor.getState>;
// designArt too: it changes once the artwork is baked, so the card picture shows it
const WATCH = ["boxType", "size", "unit", "thickness", "sizeMode", "baseColor", "finish", "board", "background", "design", "sizeLink", "clarity", "projectName", "designArt"] as const;

const snapshot = (s: S): ProjectSnapshot => ({
  v: 1,
  boxType: s.boxType,
  size: s.size,
  unit: s.unit,
  thickness: s.thickness,
  sizeMode: s.sizeMode,
  baseColor: s.baseColor,
  finish: s.finish,
  board: s.board,
  background: s.background,
  sizeLink: s.sizeLink,
  clarity: s.clarity,
  design: s.design,
});

/** A small JPEG of the 3D view for the Workspace card. */
function thumbnail(bg: string): string | undefined {
  const src = sceneRegistry.current.gl?.domElement;
  if (!src || !src.width || !src.height) return undefined;
  const W = 400, H = 300;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  if (!g) return undefined;
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // cover the card, centred
  const k = Math.max(W / src.width, H / src.height);
  const w = src.width * k, h = src.height * k;
  try {
    g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
    return c.toDataURL("image/jpeg", 0.82);
  } catch {
    return undefined;
  }
}

type Sample = {
  name?: string;
  boxType: string;
  size?: { width: number; depth: number; height: number };
  baseColor?: string;
  finish?: "matte" | "gloss";
  /** face → picture file in the same folder */
  faces: Record<string, string>;
};

/** Set up the editor from /samples/<name>/manifest.json (a shared design anyone can open by link). */
async function loadSample(name: string) {
  const base = `/samples/${name}/`;
  const m = (await (await fetch(`${base}manifest.json`)).json()) as Sample;
  if (!BOX_TYPES.some((b) => b.id === m.boxType)) return;
  const st = useEditor.getState();
  st.setBoxType(m.boxType as BoxTypeId);
  useEditor.setState({
    ...(m.size ? { size: m.size } : {}),
    ...(m.baseColor ? { baseColor: m.baseColor } : {}),
    ...(m.finish ? { finish: m.finish } : {}),
    projectName: m.name ?? getBoxType(m.boxType as BoxTypeId).name,
  });
  for (const [face, file] of Object.entries(m.faces)) {
    const res = await fetch(base + file);
    if (!res.ok) continue;
    const blob = await res.blob();
    await placeFaceImage([face], new File([blob], file, { type: blob.type || "image/jpeg" }), { library: false });
  }
}

/**
 * Opens the project named in the address (?project=…), or starts a new one,
 * then saves every change to it in this browser. Renders nothing.
 * /editor?type=mailer starts a new mailer project (saved once it changes);
 * add &create=1 to save it at once (the Workspace's Create button does).
 * &view=design or dieline opens that view.
 */
export default function ProjectAutosave() {
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unsub: (() => void) | undefined;
    let id: string | null = null;
    let named = false; // address already shows ?project=

    const save = async () => {
      if (!id) return;
      const st = useEditor.getState();
      await saveProject(id, snapshot(st), { name: st.projectName.trim() || "Untitled project", thumb: thumbnail(st.background) });
      st.setSavedAt(Date.now());
      if (!named) {
        named = true;
        const q = new URLSearchParams(window.location.search);
        q.delete("type");
        q.delete("create");
        q.set("project", id);
        window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
      }
    };

    (async () => {
      // wait a tick: if this mount is torn down at once (React's double mount in development),
      // stop here so a "Create" doesn't make the project twice
      await Promise.resolve();
      if (!alive) return;
      const q = new URLSearchParams(window.location.search);
      const want = q.get("project");
      const type = q.get("type");
      try {
        // a named project, or (with no product asked for) the one opened last
        const fresh = !!type || !!q.get("sample"); // a product or a sample asked for: start new
        const rec = want ? await loadProject(want) : !fresh ? await loadProject(lastProject() ?? "") : undefined;
        if (rec && alive && BOX_TYPES.some((b) => b.id === rec.snap.boxType)) {
          const p = rec.snap;
          // Saved images come back as fresh object URLs
          const layers = (
            await Promise.all(
              p.design.layers.map(async (l): Promise<Layer | null> => {
                if (l.kind !== "image") return l;
                const blob = l.asset ? await getAsset(l.asset) : undefined;
                return blob ? { ...l, src: URL.createObjectURL(blob) } : null;
              })
            )
          ).filter((l): l is Layer => !!l);
          if (!alive) return;
          useEditor.setState({
            boxType: p.boxType,
            size: p.size,
            unit: p.unit,
            thickness: p.thickness,
            sizeMode: p.sizeMode,
            baseColor: p.baseColor,
            finish: p.finish,
            board: p.board,
            background: p.background,
            ...(p.sizeLink ? { sizeLink: p.sizeLink } : {}),
            ...(p.clarity ? { clarity: p.clarity } : {}),
            design: { bg: p.design.bg, layers },
            past: [],
            future: [],
            savedAt: rec.meta.updatedAt,
            projectId: rec.meta.id,
            projectName: rec.meta.name,
          });
          id = rec.meta.id;
          named = want === id;
          pruneAssets().catch(() => {});
        }
      } catch {
        // storage blocked (private mode etc.) — the editor still works, it just won't remember
      }
      if (!alive) return;

      const st = useEditor.getState();
      if (!id) {
        // a new project
        if (type && BOX_TYPES.some((b) => b.id === type)) st.setBoxType(type as BoxTypeId);
        id = newProjectId();
        useEditor.setState({ projectId: id, projectName: getBoxType(useEditor.getState().boxType).name, savedAt: null });
        const sample = q.get("sample");
        if (sample && /^[a-z0-9-]+$/.test(sample)) {
          // a ready-made project from /samples/<name>/: product, size, colour and a picture per side
          await loadSample(sample).catch(() => {});
          if (!alive) return;
          save().catch(() => {});
        } else if (q.get("create")) save().catch(() => {});
      }
      const v = q.get("view");
      if (v === "dieline" || v === "design") st.setView(v);

      unsub = useEditor.subscribe((s, prev) => {
        if (!WATCH.some((k) => s[k] !== prev[k])) return;
        clearTimeout(timer);
        timer = setTimeout(() => save().catch(() => {}), 700);
      });
    })();

    // one last save (with a fresh picture) when leaving the page
    const leave = () => {
      if (timer) save().catch(() => {});
    };
    window.addEventListener("pagehide", leave);

    return () => {
      alive = false;
      unsub?.();
      clearTimeout(timer);
      window.removeEventListener("pagehide", leave);
    };
  }, []);

  return null;
}
