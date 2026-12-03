import type { Metadata } from "next";
import Workspace from "@/components/workspace/Workspace";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: `My workspace — ${brand.name}` };

// TODO(backend): once accounts exist, list the signed-in person's projects from the API
// (persist.ts is the only file that needs to change).
export default function WorkspacePage() {
  return <Workspace />;
}
