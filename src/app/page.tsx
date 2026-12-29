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
            <Link href="/games" className="group flex min-h-52 items-end justify-between rounded-2xl bg-[linear-gradient(90deg,#081a20ed,#081a2044),url(/games/lantern-lake.webp)] bg-cover bg-center p-6 text-4xl tracking-tight text-[#fff] sm:p-10 sm:text-6xl">Explore the arcade <span aria-hidden="true">→</span></Link>
          </section>
          <AskBackend />
          <ClosingLine />
        </main>
        <Footer />
      </div>
    </>
  );
}
