import { AmbientBackdrop } from "@/components/ambient-backdrop";
import Link from "next/link";
import { About } from "@/components/about";
import { AskBackend } from "@/components/ai-thinking";
import { CareerTimeline } from "@/components/career-timeline";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Navbar } from "@/components/navbar";
import { Projects } from "@/components/projects";
import { TechStack } from "@/components/stack";
import { Education } from "@/components/education";
import { MotionLayer } from "@/components/motion-layer";
import { ClosingLine } from "@/components/closing-line";

export default function Home() {
  return (
    <>
      <AmbientBackdrop />
      <MotionLayer />
      <div className="relative" style={{ zIndex: 2 }}>
        <Navbar />
        <main id="main-content">
          <Hero />
          <About />
          <Projects />
          <CareerTimeline />
          <TechStack />
          <Education />
          <section id="unwind" className="container-x py-16">
            <Link href="/games" className="flex items-center justify-between border-y border-current py-7 text-4xl tracking-tight sm:text-6xl">Pick a world. <span aria-hidden="true">→</span></Link>
          </section>
          <AskBackend />
          <ClosingLine />
        </main>
        <Footer />
      </div>
    </>
  );
}
