"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";

const EN_LINE = "Have a system in mind? Let's talk.";

/** A plabs-style closing statement: types itself in when reached, then draws its arrow. */
export function ClosingLine() {
  const t = useT();
  const LINE = t(EN_LINE);
  const ref = useRef<HTMLAnchorElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(LINE.length); return; }
    let id = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      id = window.setInterval(() => setShown(n => { if (n >= LINE.length) { clearInterval(id); return n; } return n + 1; }), 42);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); clearInterval(id); };
  }, [LINE.length]);
  const done = shown >= LINE.length;
  return (
    <section className="container-x flex min-h-[70vh] items-center justify-center py-24" aria-label="Closing">
      <Link ref={ref} href="/contact" aria-label={t(`${EN_LINE} Open the contact page`)} className="group flex flex-wrap items-center justify-center gap-x-[0.3em] text-center text-[clamp(2.4rem,6vw,6rem)] font-normal leading-[1.05] tracking-[-0.05em] text-white">
        <span aria-hidden="true">{LINE.slice(0, shown)}<i className={`ml-1 inline-block h-[0.85em] w-[0.05em] translate-y-[0.1em] bg-current ${done ? "opacity-0" : "animate-pulse"}`} /></span>
        <svg viewBox="0 0 64 40" aria-hidden="true" className="h-[0.55em] w-auto fill-none stroke-[#1f6feb] transition-transform duration-500 group-hover:translate-x-3" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 20h56M40 3l18 17-18 17" pathLength={1} strokeDasharray="1" strokeDashoffset={done ? 0 : 1} style={{ transition: "stroke-dashoffset .8s cubic-bezier(.22,1,.36,1)" }} />
        </svg>
      </Link>
    </section>
  );
}
