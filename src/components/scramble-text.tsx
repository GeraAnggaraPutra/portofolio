"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%!";

export function ScrambleText({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState(text);
  const ran = useRef(false);

  useEffect(() => {
    if (!inView || ran.current) return;
    ran.current = true;
    const frames = 28;
    let f = 0;
    const id = setInterval(() => {
      f++;
      const resolved = Math.floor((f / frames) * text.length);
      setDisplay(
        text
          .split("")
          .map((ch, i) => {
            if (ch === " ") return " ";
            if (i < resolved) return ch;
            return CHARS[Math.floor(Math.random() * CHARS.length)];
          })
          .join(""),
      );
      if (f >= frames) { setDisplay(text); clearInterval(id); }
    }, 38);
    return () => clearInterval(id);
  }, [inView, text]);

  return (
    <span ref={ref} className={className}>
      {display}
    </span>
  );
}

/**
 * Text that scrambles and resolves left to right when its closest link/button is hovered or focused.
 * Screen readers get the plain text; the moving glyphs are aria-hidden.
 */
export function HoverScramble({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(text);
  useEffect(() => {
    const host = ref.current?.closest("a,button") ?? ref.current;
    if (!host) return;
    let id = 0;
    const play = () => {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      clearInterval(id);
      let f = 0;
      const frames = 14;
      id = window.setInterval(() => {
        f++;
        const resolved = Math.floor((f / frames) * text.length);
        setDisplay(text.split("").map((ch, i) => ch === " " || i < resolved ? ch : CHARS[(Math.random() * CHARS.length) | 0]).join(""));
        if (f >= frames) { clearInterval(id); setDisplay(text); }
      }, 28);
    };
    host.addEventListener("mouseenter", play);
    host.addEventListener("focus", play);
    return () => { clearInterval(id); host.removeEventListener("mouseenter", play); host.removeEventListener("focus", play); };
  }, [text]);
  return <span ref={ref} className={className}><span className="sr-only">{text}</span><span aria-hidden="true">{display}</span></span>;
}
