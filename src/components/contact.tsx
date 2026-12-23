"use client";

import { ArrowUpRight, Download, Mail } from "lucide-react";
import { ContactForm } from "./contact-form";
import { HoverScramble } from "./scramble-text";
import { motion, useReducedMotion } from "framer-motion";

const channels = [
  { label: "Email", href: "mailto:anggaragera@gmail.com" },
  { label: "GitHub", href: "https://github.com/GeraAnggaraPutra", external: true },
  { label: "LinkedIn", href: "https://linkedin.com/in/gera-anggara-putra", external: true },
  { label: "Instagram", href: "https://www.instagram.com/anggaragera", external: true },
] as const;

export function Contact() {
  const reduceMotion = useReducedMotion();
  const enter = (delay: number) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-60px" },
    transition: { duration: reduceMotion ? 0 : 0.65, delay: reduceMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <section id="contact" className="container-x pb-12 pt-24 sm:pb-16 sm:pt-32" aria-labelledby="contact-heading">
      <div className="grid overflow-hidden rounded-[1.75rem] border border-white/15 bg-black lg:grid-cols-[0.98fr_1.02fr]">
        <div className="flex flex-col justify-center bg-white px-7 py-9 text-black sm:px-10 sm:py-12 lg:min-h-[35rem] lg:px-12 lg:py-11">
          <div>
            <motion.p {...enter(0)} className="mono text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-neutral-500">Let&apos;s connect</motion.p>
            <motion.h2 {...enter(0.09)} id="contact-heading" className="mt-10 max-w-[11ch] text-balance text-[clamp(2.75rem,5.2vw,5.4rem)] font-semibold leading-[0.98] tracking-[-0.065em] sm:mt-14 lg:mt-12">
              Let&apos;s make the complex feel clear.
            </motion.h2>
          </div>
          <motion.div {...enter(0.2)} className="mt-12 lg:mt-8">
            <div className="h-px w-full bg-black/15" />
            <p className="mt-5 max-w-md text-sm leading-7 text-neutral-600 sm:text-base">Go backend engineer. Open to teams building reliable product systems.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="mailto:anggaragera@gmail.com" className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-black px-5 text-sm font-semibold !text-white transition-[background-color,transform] duration-300 hover:-translate-y-0.5 hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-black">
                <Mail size={16} aria-hidden="true" /> <HoverScramble text="Email me" /> <ArrowUpRight size={17} className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </a>
              <a href="/gera-anggara-putra-cv.pdf" download="gera-anggara-putra-cv.pdf" className="group inline-flex min-h-12 items-center gap-2 rounded-full border border-black/25 px-5 text-sm font-semibold text-black transition-[background-color,border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-black hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-black">
                <Download size={16} className="transition-transform duration-300 group-hover:translate-y-0.5" aria-hidden="true" /> <HoverScramble text="Download CV" />
              </a>
            </div>
          </motion.div>
        </div>

        <div className="px-7 py-9 sm:px-10 sm:py-12 lg:px-12 lg:py-11">
          <ContactForm />
          <motion.p {...enter(0.08)} className="mono mb-4 text-[0.68rem] font-medium uppercase tracking-[0.22em] text-white">Direct channels</motion.p>
          <ul className="border-t border-white/15">
            {channels.map((channel, index) => (
              <motion.li key={channel.label} {...enter(0.15 + index * 0.06)}>
                <a href={channel.href} {...("external" in channel ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  aria-label={`${channel.label}${"external" in channel ? " (opens in a new tab)" : ""}`}
                  className="group flex min-h-16 items-center justify-between gap-4 border-b border-white/15 px-1 py-4 transition-[background-color,padding] duration-300 hover:bg-white hover:px-4 focus-visible:bg-white focus-visible:px-4 focus-visible:outline-none">
                  <span className="text-xl font-medium tracking-tight text-white transition-colors group-hover:text-black group-focus-visible:text-black sm:text-2xl"><HoverScramble text={channel.label} /></span>
                  <ArrowUpRight size={20} className="text-white transition-[transform,color] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-black group-focus-visible:text-black" aria-hidden="true" />
                </a>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>
      <div className="relative mt-10 h-px bg-white/15 sm:mt-12" aria-hidden="true">
        <motion.span initial={reduceMotion ? false : { scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: reduceMotion ? 0 : 1.15, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 origin-left bg-white/70" />
        <span className="absolute -top-1 right-0 size-2 rounded-full bg-white" />
      </div>
    </section>
  );
}
