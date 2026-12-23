"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowUpRight } from "lucide-react";
import { HoverScramble } from "./scramble-text";

const HEADLINE = ["Let's", "talk."];
const greetings = ["Hello", "Halo", "こんにちは", "Hola", "Bonjour", "Hallo", "Ciao", "안녕하세요"];
const ease = [0.22, 1, 0.36, 1] as const;

function useJakartaTime() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function ContactHero() {
  const reduced = useReducedMotion();
  const time = useJakartaTime();
  const [g, setG] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setG(i => (i + 1) % greetings.length), 1600);
    return () => clearInterval(id);
  }, [reduced]);
  const rise = (delay: number) => reduced ? {} : { initial: { y: "110%" }, animate: { y: 0 }, transition: { duration: 1.1, delay, ease } };
  const fade = (delay: number) => reduced ? {} : { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: .8, delay, ease } };

  return (
    <section className="container-x relative flex min-h-[100svh] flex-col justify-center pb-16 pt-32" aria-labelledby="contact-page-title">
      <motion.div {...fade(0)}>
        <Link href="/" aria-label="Back to home" className="group mb-10 inline-grid size-12 place-items-center rounded-full border border-white/20 text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
          <ArrowLeft size={20} className="transition-transform duration-300 group-hover:-translate-x-0.5" aria-hidden="true" />
        </Link>
      </motion.div>
      <h1 id="contact-page-title" className="text-[clamp(4.5rem,17vw,16rem)] font-normal leading-[0.88] tracking-[-0.07em] text-white">
        {HEADLINE.map((word, w) => (
          <span key={word} className="block overflow-hidden pb-[0.06em]">
            <span className="inline-flex">
              {word.split("").map((ch, i) => (
                <motion.span key={i} className="inline-block" {...rise(.25 + w * .18 + i * .045)}>{ch}</motion.span>
              ))}
              {w === 1 && (
                <motion.svg viewBox="0 0 64 40" aria-hidden="true" className="ml-[0.12em] h-[0.5em] w-auto self-center fill-none stroke-[#1f6feb]" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M2 20h56M40 3l18 17-18 17" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, delay: 1.1, ease }} />
                </motion.svg>
              )}
            </span>
          </span>
        ))}
      </h1>

      <div className="mt-12 grid gap-10 border-t border-white/15 pt-8 sm:grid-cols-3">
        <motion.div {...fade(.9)}>
          <p className="mono text-[0.65rem] uppercase tracking-[0.2em] text-zinc-500">Say</p>
          <p className="mt-3 h-10 overflow-hidden text-3xl tracking-tight text-white" aria-live="off">
            <motion.span key={g} className="block" initial={reduced ? false : { y: "100%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: .6, ease }}>{greetings[g]}</motion.span>
          </p>
        </motion.div>
        <motion.div {...fade(1)}>
          <p className="mono text-[0.65rem] uppercase tracking-[0.2em] text-zinc-500">Jakarta time</p>
          <p className="mono mt-3 flex gap-1.5 text-2xl text-white" aria-label={time ? `Jakarta time ${time}` : undefined}>
            {(time ?? "--:--:--").split("").map((ch, i) => ch === ":"
              ? <span key={i} className="px-0.5 text-zinc-500">:</span>
              : <span key={i} className="grid h-11 w-8 place-items-center rounded-md border border-white/15 tabular-nums">{ch}</span>)}
          </p>
        </motion.div>
        <motion.div {...fade(1.1)}>
          <p className="mono text-[0.65rem] uppercase tracking-[0.2em] text-zinc-500">Write to</p>
          <a href="mailto:anggaragera@gmail.com" className="group mt-3 inline-flex items-center gap-2 text-xl tracking-tight text-white sm:text-2xl">
            <HoverScramble text="anggaragera@gmail.com" />
            <ArrowUpRight size={20} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </motion.div>
      </div>

      <motion.a {...fade(1.3)} href="#contact" className="mono mt-14 inline-flex w-fit items-center gap-2 text-xs uppercase tracking-[0.2em] text-zinc-500 hover:text-white">
        <ArrowDown size={14} className="animate-bounce motion-reduce:animate-none" aria-hidden="true" /> Or send a message
      </motion.a>
    </section>
  );
}
