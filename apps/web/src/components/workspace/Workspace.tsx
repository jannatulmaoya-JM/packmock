"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BoxTypeId, getBoxType } from "@/lib/boxTypes";
import { ProjectMeta, deleteProject, duplicateProject, listProjects, updateMeta } from "@/lib/design/persist";
import ProductPicker, { ProductIcon } from "@/components/editor/ProductPicker";

type Shelf = "projects" | "favorites";
type Tab = "all" | "boxes" | "bottles" | "bags" | "cups" | "apparel";
type Sort = "saved" | "name" | "created";

const TABS: { id: Tab; label: string }[] = [
  { id: "all", label: "All projects" },
  { id: "boxes", label: "Boxes" },
  { id: "bottles", label: "Bottles & cans" },
  { id: "bags", label: "Bags & pouches" },
  { id: "cups", label: "Cups" },
  { id: "apparel", label: "Apparel" },
];

/** Which Workspace tab a product belongs to. */
function tabOf(id: BoxTypeId): Exclude<Tab, "all"> {
  const m = getBoxType(id).model;
  if (["bottle", "squarebottle", "squeeze", "can", "jar", "drinkcan", "tin"].includes(m)) return "bottles";
  if (m === "bag" || m === "pouch") return "bags";
  if (m === "cup") return "cups";
  if (m === "garment") return "apparel";
  return "boxes";
}

const when = (t: number) => new Date(t).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
const FOLDER = "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z";
const STAR = "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z";

/** One project: picture, name, last saved, and a ⋯ menu. */
function Card({ p, list, onOpen, onChanged }: { p: ProjectMeta; list: boolean; onOpen: () => void; onChanged: () => void }) {
  const [menu, setMenu] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(p.name);
  const box = useRef<HTMLDivElement>(null);

  // close the menu on any click outside the card
  useEffect(() => {
    if (!menu) return;
    const off = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setMenu(false);
    window.addEventListener("pointerdown", off);
    return () => window.removeEventListener("pointerdown", off);
  }, [menu]);

  const rename = async () => {
    setRenaming(false);
    const n = name.trim() || "Untitled project";
    if (n !== p.name) await updateMeta(p.id, { name: n });
    onChanged();
  };

  const actions = [
    { label: "Open", run: onOpen },
    {
      label: "Rename",
      run: () => {
        setName(p.name);
        setRenaming(true);
      },
    },
    {
      label: "Duplicate",
      run: async () => {
        await duplicateProject(p.id);
        onChanged();
      },
    },
    {
      label: p.favorite ? "Remove from favourites" : "Add to favourites",
      run: async () => {
        await updateMeta(p.id, { favorite: !p.favorite });
        onChanged();
      },
    },
    { label: "Open in a new tab", run: () => window.open(`/editor?project=${p.id}`, "_blank", "noopener") },
  ];

  return (
    <div ref={box} className={`group relative ${list ? "flex items-center gap-4 rounded-xl border border-neutral-200 p-2 pr-12 hover:border-neutral-300" : ""}`}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${p.name}`}
        className={`relative grid place-items-center overflow-hidden bg-neutral-100 text-neutral-400 ${
          list ? "h-16 w-20 shrink-0 rounded-lg" : "aspect-[4/3] w-full rounded-xl border border-neutral-200 transition group-hover:border-neutral-400 group-hover:shadow-md"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- picture saved in this browser */}
        {p.thumb ? <img src={p.thumb} alt="" className="h-full w-full object-cover" /> : <ProductIcon b={getBoxType(p.boxType)} />}
        {p.favorite && (
          <span className="absolute left-2 top-2 text-amber-400" title="Favourite">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
              <path d={STAR} />
            </svg>
          </span>
        )}
      </button>

      <div className={list ? "min-w-0 flex-1" : "mt-2 pr-9"}>
        {renaming ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={rename}
            onKeyDown={(e) => {
              if (e.key === "Enter") rename();
              if (e.key === "Escape") {
                setName(p.name);
                setRenaming(false);
              }
            }}
            aria-label="Project name"
            className="h-8 w-full rounded-md border border-[var(--brand)] px-2 text-[15px] font-medium outline-none"
          />
        ) : (
          <button type="button" onClick={onOpen} className="block w-full truncate text-left text-[15px] font-medium text-neutral-900 hover:underline">
            {p.name}
          </button>
        )}
        <p className="truncate text-[13px] text-neutral-500">
          {list ? `${getBoxType(p.boxType).name} · ` : ""}
          {when(p.updatedAt)}
        </p>
      </div>

      <div className={`absolute right-2 ${list ? "top-1/2 -translate-y-1/2" : "bottom-1 right-0"}`}>
        <button
          type="button"
          onClick={() => setMenu((m) => !m)}
          aria-label={`More for ${p.name}`}
          aria-expanded={menu}
          className="grid h-8 w-8 place-items-center rounded-lg text-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
        >
          ⋯
        </button>
        {menu && (
          <div className="absolute bottom-9 right-0 z-20 w-48 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 text-[13px] shadow-xl">
            {actions.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => {
                  setMenu(false);
                  a.run();
                }}
                className="block w-full px-3 py-2 text-left hover:bg-neutral-100"
              >
                {a.label}
              </button>
            ))}
            <button
              type="button"
              onClick={async () => {
                setMenu(false);
                if (!window.confirm(`Delete “${p.name}”? This can't be undone.`)) return;
                await deleteProject(p.id);
                onChanged();
              }}
              className="block w-full border-t border-neutral-100 px-3 py-2 text-left text-red-600 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The person's Workspace: every saved project, like Pacdora's. */
export default function Workspace() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [shelf, setShelf] = useState<Shelf>("projects");
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("saved");
  const [list, setList] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);

  const reload = useCallback(() => {
    listProjects()
      .then(setProjects)
      .catch(() => {
        setProjects([]);
        setFailed(true);
      });
  }, []);
  // load on arrival, and again when the tab comes back (a project may have been saved meanwhile)
  useEffect(() => {
    let alive = true;
    listProjects()
      .then((p) => alive && setProjects(p))
      .catch(() => {
        if (!alive) return;
        setProjects([]);
        setFailed(true);
      });
    const back = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", back);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", back);
    };
  }, [reload]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = (projects ?? []).filter(
      (p) => (shelf === "projects" || p.favorite) && (tab === "all" || tabOf(p.boxType) === tab) && (!q || `${p.name} ${getBoxType(p.boxType).name}`.toLowerCase().includes(q))
    );
    return out.sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [projects, shelf, tab, sort, query]);

  const open = (id: string) => router.push(`/editor?project=${id}`);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="shrink-0 border-b border-neutral-200 p-4 md:min-h-[calc(100dvh-4rem)] md:w-64 md:border-b-0 md:border-r">
        <nav className="flex gap-2 md:flex-col" aria-label="Workspace">
          {(
            [
              { id: "projects", label: "Projects", icon: FOLDER },
              { id: "favorites", label: "Favourites", icon: STAR },
            ] as const
          ).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setShelf(n.id)}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition ${
                shelf === n.id ? "border-2 border-neutral-900 bg-white text-neutral-900 shadow-[2px_2px_0_#171717]" : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              <Icon d={n.icon} />
              {n.label}
            </button>
          ))}
        </nav>
        <div className="mt-6 hidden rounded-xl border border-neutral-200 p-4 md:block">
          <p className="text-[13px] font-semibold text-neutral-900">Saved in this browser</p>
          <p className="mt-1 text-xs leading-relaxed text-neutral-500">
            Your projects stay on this computer for now. Once accounts go live, log in and they&apos;ll follow you to any device.
          </p>
          <Link href="/login" className="mt-3 inline-flex h-8 items-center rounded-lg bg-[var(--brand)] px-3 text-xs font-semibold text-white hover:bg-[var(--brand-dark)]">
            Log in
          </Link>
        </div>
      </aside>

      {/* Main */}
      <section className="min-w-0 flex-1 px-4 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">{shelf === "favorites" ? "Favourites" : "My workspace"}</h1>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-5 text-[15px] font-semibold text-white hover:bg-[var(--brand-dark)]"
          >
            <span className="text-xl leading-none">+</span> Create
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200">
          <div className="-mb-px flex gap-5 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 border-b-[3px] pb-3 text-[15px] font-medium ${tab === t.id ? "border-neutral-900 text-neutral-900" : "border-transparent text-neutral-400 hover:text-neutral-700"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects"
              aria-label="Search projects"
              className="h-9 w-40 rounded-lg border border-neutral-300 px-3 text-[13px] outline-none focus:border-[var(--brand)]"
            />
            <label className="flex items-center gap-2 text-[13px] text-neutral-500">
              Sort
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="h-9 rounded-lg border border-neutral-300 bg-white px-2 text-[13px] text-neutral-800 outline-none focus:border-[var(--brand)]"
              >
                <option value="saved">Last saved</option>
                <option value="created">Newest first</option>
                <option value="name">Name</option>
              </select>
            </label>
            <div className="flex rounded-lg bg-neutral-100 p-0.5">
              {[false, true].map((l) => (
                <button
                  key={String(l)}
                  type="button"
                  onClick={() => setList(l)}
                  aria-label={l ? "List view" : "Grid view"}
                  className={`grid h-8 w-8 place-items-center rounded-md ${list === l ? "bg-white shadow-sm" : "text-neutral-500"}`}
                >
                  <Icon d={l ? "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" : "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"} />
                </button>
              ))}
            </div>
          </div>
        </div>

        {projects === null ? (
          <p className="py-16 text-center text-neutral-400">Loading your projects…</p>
        ) : shown.length === 0 ? (
          <div className="grid place-items-center py-16 text-center">
            <p className="text-lg font-medium text-neutral-800">
              {failed ? "This browser won't let us keep projects (private window?)." : shelf === "favorites" ? "No favourites yet" : projects.length ? "Nothing matches here" : "No projects yet"}
            </p>
            <p className="mt-1 max-w-md text-sm text-neutral-500">
              {shelf === "favorites" ? "Open a card's ⋯ menu and add it to your favourites." : "Pick a box, bottle, bag or T-shirt and start designing — every mockup is saved here as you go."}
            </p>
            <button type="button" onClick={() => setCreating(true)} className="mt-5 h-11 rounded-xl bg-[var(--brand)] px-5 font-semibold text-white hover:bg-[var(--brand-dark)]">
              + Create your first mockup
            </button>
          </div>
        ) : (
          <div className={list ? "mt-6 grid gap-2" : "mt-6 grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"}>
            {shown.map((p) => (
              <Card key={p.id} p={p} list={list} onOpen={() => open(p.id)} onChanged={reload} />
            ))}
          </div>
        )}
      </section>

      {creating && <ProductPicker title="What do you want to make?" onClose={() => setCreating(false)} onPick={(id) => router.push(`/editor?type=${id}&create=1`)} />}
    </div>
  );
}
