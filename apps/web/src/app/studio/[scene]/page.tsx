import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { SCENE_LIST } from "@/lib/mockup/scenes";
import Studio from "@/components/mockup/Studio";

export function generateStaticParams() {
  return SCENE_LIST.map((s) => ({ scene: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ scene: string }> }): Promise<Metadata> {
  const { scene } = await params;
  const s = SCENE_LIST.find((x) => x.id === scene);
  return { title: `${s ? `${s.name} mockup` : "Mockup"} — ${brand.name}` };
}

/** Mockup Studio, step 2: edit one scene. */
export default async function StudioPage({ params }: { params: Promise<{ scene: string }> }) {
  const { scene } = await params;
  return <Studio sceneId={scene} />;
}
