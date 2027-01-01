import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorldGame } from "@/components/world-game";
import { WORLDS } from "@/lib/worlds/list";

type Props = { params: Promise<{ world: string }> };
const find = async (params: Props["params"]) => { const { world } = await params; return WORLDS.find(w => w.slug === world); };

export const dynamicParams = false;
export const generateStaticParams = () => WORLDS.map(w => ({ world: w.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const world = await find(params);
  return { title: `${world?.title ?? "Games"} | Gera Anggara Putra`, description: world?.intro };
}
export default async function WorldPage({ params }: Props) {
  const world = await find(params);
  if (!world) notFound();
  return <WorldGame slug={world.slug} />;
}
