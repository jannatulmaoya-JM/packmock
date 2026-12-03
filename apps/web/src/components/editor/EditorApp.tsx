"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState } from "react";
import { draggingFiles, droppedFile, placeFaceImage } from "./designActions";
import { useEditor } from "@/store/editor";
import BrandMark from "@/components/site/BrandMark";
import { sceneRegistry } from "@/lib/sceneRegistry";
import LeftPanel from "./LeftPanel";
import RightPanel from "./RightPanel";
import ExportDialog from "./ExportDialog";
import DielineView from "./DielineView";
import DesignView from "./DesignView";
import DesignPanel from "./DesignPanel";
import DesignBaker from "./DesignBaker";
import ProjectAutosave from "./ProjectAutosave";
import { Segmented } from "./ui";

// The 3D view uses WebGL, so it only runs in the browser
const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-neutral-400">Loading 3D view…</div>,
});

// Handy for testing in the browser console during development
if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
  Object.assign(window, {
    __editor: useEditor,
    __scene: sceneRegistry,
    // lazy so these never reach the production bundle's main chunk
    __dev: { psd: () => import("@/lib/design/psd"), agpsd: () => import("ag-psd"), boxes: () => import("@/lib/dieline/boxes"), actions: () => import("./designActions") },
  });
}

export default function EditorApp() {
  const [dialog, setDialog] = useState<null | "image" | "video" | "dieline">(null);
  const exporting = useEditor((s) => s.exporting);
  const view = useEditor((s) => s.view);
  const setView = useEditor((s) => s.setView);
  // Which side panel is open as a drawer on smaller screens
  const [panel, setPanel] = useState<null | "left" | "right">(null);

  const savedAt = useEditor((s) => s.savedAt);
  const projectName = useEditor((s) => s.projectName);
  const setProjectName = useEditor((s) => s.setProjectName);
  const [dropNote, setDropNote] = useState<string | null>(null);

  // A file dropped anywhere that doesn't take it must not make the browser open it instead
  useEffect(() => {
    const stop = (e: DragEvent) => {
      if (draggingFiles(e)) e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);

  // Dropped on the 3D product: the picture goes on its front (a bottle's label)
  const dropOn3d = async (e: React.DragEvent) => {
    if (view !== "3d" || !draggingFiles(e)) return;
    e.preventDefault();
    const err = await placeFaceImage(["front"], droppedFile(e));
    setDropNote(err ?? "Added to the front — use Upload design on the right for the other sides.");
    setTimeout(() => setDropNote(null), 3500);
  };

  return (
    <div className="flex h-dvh flex-col bg-[var(--workspace)] text-neutral-900">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark />
          <Link
            href="/workspace"
            className="hidden h-9 items-center rounded-lg border border-neutral-300 px-3 text-[13px] font-medium text-neutral-700 hover:border-neutral-400 md:flex"
          >
            ← Workspace
          </Link>
          <input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            onBlur={(e) => !e.target.value.trim() && setProjectName("Untitled project")}
            aria-label="Project name"
            className="hidden h-9 w-56 min-w-0 rounded-lg border border-transparent px-2 text-[14px] font-semibold text-neutral-900 outline-none hover:border-neutral-300 focus:border-[var(--brand)] sm:block"
          />
          <span className="hidden text-[13px] text-neutral-400 lg:inline" title="Your work is kept in this browser until accounts arrive">
            {savedAt ? "Saved" : "Not saved yet"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDialog("dieline")}
            className="hidden h-9 rounded-lg border border-neutral-300 px-3.5 text-[13px] font-medium hover:border-neutral-400 sm:block"
          >
            Dieline
          </button>
          <button
            type="button"
            onClick={() => setDialog("image")}
            className="hidden h-9 rounded-lg border border-neutral-300 px-3.5 text-[13px] font-medium hover:border-neutral-400 sm:block"
          >
            Image
          </button>
          <button
            type="button"
            onClick={() => setDialog("video")}
            className="h-9 rounded-lg bg-[var(--brand)] px-3.5 text-[13px] font-semibold text-white hover:bg-[var(--brand-dark)]"
          >
            <span className="hidden sm:inline">Export video</span>
            <span className="sm:hidden">Download</span>
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Side panels: always visible on wide screens, slide-over drawers on smaller ones */}
        {panel && <button type="button" aria-label="Close panel" onClick={() => setPanel(null)} className="absolute inset-0 z-20 bg-black/20 lg:hidden" />}
        <div className={`${panel === "left" ? "flex" : "hidden"} absolute inset-y-0 left-0 z-30 shadow-2xl lg:static lg:flex lg:shadow-none`}>
          <LeftPanel />
        </div>
        <main
          className="relative min-w-0 flex-1"
          onDragOver={(e) => {
            if (view === "3d" && draggingFiles(e)) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          }}
          onDrop={dropOn3d}
        >
          {dropNote && (
            <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-full bg-neutral-900/85 px-4 py-2 text-[13px] text-white">
              {dropNote}
            </div>
          )}
          <Scene />
          <DesignBaker />
          <ProjectAutosave />
          {view === "dieline" && <DielineView />}
          {view === "design" && <DesignView />}
          <div className="absolute left-1/2 top-3 z-10 w-72 -translate-x-1/2 rounded-xl bg-white/90 shadow-sm backdrop-blur">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { id: "3d", label: "3D view" },
                { id: "design", label: "Design" },
                { id: "dieline", label: "Dieline" },
              ]}
            />
          </div>
          {exporting && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-neutral-900/80 px-3 py-1.5 text-xs text-white">
              Rendering…
            </div>
          )}
          {/* Panel buttons for smaller screens */}
          <div className={`absolute inset-x-3 z-10 flex justify-between gap-2 lg:hidden ${view === "3d" ? "bottom-3" : "top-16"}`}>
            <button type="button" onClick={() => setPanel("left")} className="h-11 rounded-xl bg-white px-4 text-[13px] font-semibold text-neutral-800 shadow-md ring-1 ring-neutral-200">
              Product &amp; size
            </button>
            {view !== "dieline" && (
              <button type="button" onClick={() => setPanel("right")} className="h-11 rounded-xl bg-white px-4 text-[13px] font-semibold text-neutral-800 shadow-md ring-1 ring-neutral-200">
                {view === "design" ? "Layers" : "Upload design"}
              </button>
            )}
          </div>
        </main>
        <div className={`${panel === "right" ? "flex" : "hidden"} absolute inset-y-0 right-0 z-30 shadow-2xl lg:static lg:flex lg:shadow-none`}>
          {view === "design" ? <DesignPanel /> : <RightPanel />}
        </div>
      </div>

      {dialog && <ExportDialog initialTab={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
