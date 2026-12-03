// Saves projects in this browser (IndexedDB), uploaded images included, so a
// reload or closing the tab doesn't lose work. Each mockup is its own project,
// listed in the Workspace. Accounts and cloud saving come with the backend: it
// only has to replace these functions, the Workspace and editor stay the same.
import type { BoxTypeId } from "@/lib/boxTypes";
import type { Unit } from "@/lib/units";
import type { Design } from "./types";

const DB_NAME = "packmock";
const PROJECTS = "projects";
const ASSETS = "assets";
/** Key of the single project saved by older versions */
const LEGACY = "current";
/** localStorage key: the project the editor opens when no project is named */
const LAST = "packmock:last-project";

export type ProjectSnapshot = {
  v: 1;
  boxType: BoxTypeId;
  size: { width: number; depth: number; height: number };
  unit: Unit;
  thickness: number;
  sizeMode: "inside" | "outside";
  baseColor: string;
  finish: "matte" | "gloss";
  board: "white" | "kraft";
  background: string;
  /** Size fields scale together (auto) or each on its own (custom); older saves have none */
  sizeLink?: "auto" | "custom";
  /** Bottle body: solid, clear or frosted */
  clarity?: "solid" | "clear" | "frosted";
  /** Image layers keep `asset`, never `src` */
  design: Design;
};

/** What the Workspace lists for each project. */
export type ProjectMeta = {
  id: string;
  name: string;
  boxType: BoxTypeId;
  createdAt: number;
  updatedAt: number;
  favorite: boolean;
  /** Small JPEG of the 3D view (data URL) */
  thumb?: string;
};

type ProjectRecord = { meta: ProjectMeta; snap: ProjectSnapshot };

let dbp: Promise<IDBDatabase> | null = null;

function db() {
  dbp ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(PROJECTS);
      req.result.createObjectStore(ASSETS);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(d.transaction(store, mode).objectStore(store));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

export const putAsset = (id: string, blob: Blob) => run(ASSETS, "readwrite", (s) => s.put(blob, id));
export const getAsset = (id: string) => run<Blob | undefined>(ASSETS, "readonly", (s) => s.get(id));

export const newProjectId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// object URLs die with the tab, so they are never stored
const clean = (p: ProjectSnapshot): ProjectSnapshot => ({ ...p, design: { ...p.design, layers: p.design.layers.map((l) => ({ ...l, src: undefined })) } });

/** The older single saved project becomes the first project in the list. */
let migrated: Promise<void> | null = null;
function migrate() {
  migrated ??= (async () => {
    const old = await run<ProjectSnapshot | undefined>(PROJECTS, "readonly", (s) => s.get(LEGACY));
    if (!old || old.v !== 1) return;
    const id = newProjectId();
    const now = Date.now();
    await run(PROJECTS, "readwrite", (s) => s.put({ meta: { id, name: "My first project", boxType: old.boxType, createdAt: now, updatedAt: now, favorite: false }, snap: old } satisfies ProjectRecord, id));
    await run(PROJECTS, "readwrite", (s) => s.delete(LEGACY));
    setLastProject(id);
  })().catch(() => {});
  return migrated;
}

/** Every project, newest change first. */
export async function listProjects(): Promise<ProjectMeta[]> {
  await migrate();
  const all = await run<ProjectRecord[]>(PROJECTS, "readonly", (s) => s.getAll());
  return all.filter((r) => r?.meta?.id).map((r) => r.meta).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadProject(id: string): Promise<ProjectRecord | undefined> {
  await migrate();
  const r = await run<ProjectRecord | undefined>(PROJECTS, "readonly", (s) => s.get(id));
  return r?.meta?.id ? r : undefined;
}

/** Save a project's content; name, dates and favourite are kept unless given. */
export async function saveProject(id: string, snap: ProjectSnapshot, patch: Partial<Omit<ProjectMeta, "id">> = {}) {
  const old = await run<ProjectRecord | undefined>(PROJECTS, "readonly", (s) => s.get(id));
  const now = Date.now();
  const meta: ProjectMeta = {
    id,
    name: old?.meta.name ?? "Untitled project",
    createdAt: old?.meta.createdAt ?? now,
    favorite: old?.meta.favorite ?? false,
    thumb: old?.meta.thumb,
    ...patch,
    boxType: snap.boxType,
    updatedAt: now,
  };
  await run(PROJECTS, "readwrite", (s) => s.put({ meta, snap: clean(snap) } satisfies ProjectRecord, id));
  setLastProject(id);
  return meta;
}

/** Change only the Workspace details (name, favourite) without touching the content. */
export async function updateMeta(id: string, patch: Partial<Pick<ProjectMeta, "name" | "favorite">>) {
  const r = await loadProject(id);
  if (!r) return;
  await run(PROJECTS, "readwrite", (s) => s.put({ ...r, meta: { ...r.meta, ...patch } } satisfies ProjectRecord, id));
}

export async function duplicateProject(id: string) {
  const r = await loadProject(id);
  if (!r) return;
  const copy = newProjectId();
  const now = Date.now();
  await run(PROJECTS, "readwrite", (s) => s.put({ snap: r.snap, meta: { ...r.meta, id: copy, name: `${r.meta.name} copy`, createdAt: now, updatedAt: now, favorite: false } } satisfies ProjectRecord, copy));
  return copy;
}

export async function deleteProject(id: string) {
  await run(PROJECTS, "readwrite", (s) => s.delete(id));
  if (lastProject() === id) localStorage.removeItem(LAST);
  await pruneAssets().catch(() => {});
}

export function lastProject() {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
}
function setLastProject(id: string) {
  try {
    localStorage.setItem(LAST, id);
  } catch {
    // private mode: the editor just won't reopen it by itself
  }
}

/** Delete saved images that no project uses any more. */
export async function pruneAssets() {
  const all = await run<ProjectRecord[]>(PROJECTS, "readonly", (s) => s.getAll());
  const keep = new Set<string>();
  for (const r of all) for (const l of r?.snap?.design.layers ?? []) if (l.asset) keep.add(l.asset);
  const keys = await run<IDBValidKey[]>(ASSETS, "readonly", (s) => s.getAllKeys());
  await Promise.all(keys.filter((k) => !keep.has(String(k))).map((k) => run(ASSETS, "readwrite", (s) => s.delete(k))));
}
