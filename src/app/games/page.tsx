import { ArcadeArt } from "@/components/arcade-art";
import Link from "next/link";
import { GameArcade } from "@/components/game-arcade";

export const metadata = { title: "Games | Gera Anggara Putra" };

export default function GamesPage() {
  return <main id="main-content" className="relative isolate min-h-screen">
    <ArcadeArt backdrop />
    <nav className="container-x pt-8"><Link href="/#unwind">← Portfolio</Link></nav>
    <GameArcade />
  </main>;
}
