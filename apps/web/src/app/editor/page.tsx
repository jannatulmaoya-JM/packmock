import type { Metadata } from "next";
import EditorApp from "@/components/editor/EditorApp";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: `Editor — ${brand.name}` };

export default function EditorPage() {
  return <EditorApp />;
}
