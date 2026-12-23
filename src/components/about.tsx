import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "./reveal";
import { HoverScramble } from "./scramble-text";

const principles = [
  {
    number: "01",
    title: "Rules have an owner.",
    detail: "I separate reference data, business rules, and transaction processing so each service has a clear responsibility.",
  },
  {
    number: "02",
    title: "Retries need a plan.",
    detail: "Signed requests, idempotency, and transactional updates protect workflows from duplicate or partial outcomes.",
  },
  {
    number: "03",
    title: "Investigate from evidence.",
    detail: "Request IDs, structured logs, metrics, and dashboards turn incidents into questions the team can answer.",
  },
];

const keywords = ["Idempotency", "Transactions", "Queues", "Observability", "API design", "PostgreSQL", "Concurrency", "Service boundaries", "Caching", "Testing"];
const facts = [
  { value: "3+", label: "Years shipping Go" },
  { value: "4", label: "Product domains" },
  { value: "Go", label: "Primary language" },
];

export function About() {
  return (
    <section id="about" className="container-x border-t border-white/[0.07] py-20 sm:py-28">
      <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-20">
        <Reveal>
          <div>
            <p className="mono mb-5 text-xs font-medium uppercase tracking-[0.22em] text-zinc-500">About the engineer</p>
            <h2 className="max-w-xl text-balance text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">Backend first.<br /><span className="text-zinc-400">People and outcomes always.</span></h2>
            <div className="mt-7 max-w-xl space-y-5 text-base leading-8 text-zinc-400">
              <p>I learned Go during my internship at PLABS.ID in 2023. Over the next two years, I progressed to Software Engineer and built backend systems for client operations, including travel requests and warehouse inventory.</p>
              <p>Today I work on backend services at Nusapala across HRIS, parking membership, asset tracking, and observability. My focus is the part users rarely see: rules that stay correct, integrations that recover, and behavior the team can investigate.</p>
            </div>
            <dl className="mt-9 grid max-w-xl grid-cols-3 border-y border-white/10">
              {facts.map((f, i) => (
                <div key={f.label} className={`py-5 ${i ? "border-l border-white/10 pl-5" : ""}`}>
                  <dt className="mono text-[0.6rem] uppercase tracking-[0.18em] text-zinc-500">{f.label}</dt>
                  <dd className="mt-2 text-3xl font-medium tracking-[-0.04em] text-white sm:text-4xl">{f.value}</dd>
                </div>
              ))}
            </dl>
            <Link href="/#projects" className="group mt-7 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><HoverScramble text="See them in real systems" /> <ArrowUpRight size={16} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" /></Link>
          </div>
        </Reveal>

        <Reveal delay={0.1}>
          <div className="overflow-hidden rounded-[1.7rem] border border-white/10 bg-[#ececec]/90">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
              <p className="mono text-[0.65rem] uppercase tracking-[0.2em] text-white">Working principles</p>
              <span className="mono text-[0.6rem] text-zinc-400">GO / SYSTEMS</span>
            </div>
            <ol className="divide-y divide-white/[0.07]">
              {principles.map((item) => (
                <li key={item.number} className="group relative grid grid-cols-[3.5rem_1fr] gap-4 overflow-hidden px-6 py-6 transition-colors duration-500 hover:bg-white sm:gap-5">
                  <span className="text-4xl font-light leading-none tracking-[-0.06em] text-zinc-600 transition-colors duration-500 group-hover:text-black/30">{item.number}</span>
                  <div>
                    <h3 className="text-lg font-semibold text-white transition-colors duration-500 group-hover:text-black">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-400 transition-colors duration-500 group-hover:text-black/70">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </div>
      <div className="marquee-wrap mt-16 overflow-hidden border-y border-white/10 py-5 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]" aria-hidden="true">
        <div className="marquee">
          {[0, 1].map(copy => keywords.map(word => (
            <span key={`${copy}-${word}`} className="flex items-center gap-8 pr-8 text-[clamp(1.6rem,3.4vw,2.8rem)] font-light tracking-[-0.04em] text-white">{word}<span className="size-1.5 rounded-full bg-zinc-500" /></span>
          )))}
        </div>
      </div>
    </section>
  );
}
