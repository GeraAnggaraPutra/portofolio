import { AmbientBackdrop } from "@/components/ambient-backdrop";
import Link from "next/link";
import { ArcadeArt } from "@/components/arcade-art";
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
            <Link href="/games" className="group relative isolate flex min-h-64 items-end justify-between overflow-hidden rounded-3xl bg-[#071535] p-6 text-[#fff] sm:items-center sm:p-10">
              <ArcadeArt />
              <span className="relative text-[clamp(1.65rem,5vw,4rem)] leading-tight tracking-[-.06em]">Explore the arcade</span>
              <span className="relative text-4xl transition-transform group-hover:translate-x-2" aria-hidden="true">→</span></Link>
          </section>
          <AskBackend />
          <ClosingLine />
        </main>
        <Footer />
      </div>
    </>
  );
}
