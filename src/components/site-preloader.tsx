"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./site-preloader.module.css";

const steps = [
  "Resolving service boundaries",
  "Validating session at the gateway",
  "Loading company rules",
  "Replaying offline clock events",
  "Reconciling payroll results",
  "Warming read models",
] as const;
const GLYPHS = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&/<>";
const STEP_MS = 360;
const TOTAL_MS = steps.length * STEP_MS + 420;

/** DOM-only "thinking" opener: no WebGL, so nothing can stall it. */
export function SitePreloader() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [step, setStep] = useState(0);
  const [scrambled, setScrambled] = useState("");
  const [done, setDone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!visible || !root.current) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || performance.now() > 15000) { setVisible(false); return; }
    const element = root.current;
    const previousOverflow = document.body.style.overflow;
    const siblings = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== element);
    const inertStates = siblings.map(el => el.inert);
    siblings.forEach(el => { el.inert = true; });
    document.body.style.overflow = "hidden";
    element.dataset.active = "true";
    skip.current?.focus({ preventScroll: true });

    let frame = 0, ended = false;
    const timers: number[] = [];
    const leave = () => {
      if (ended) return; ended = true;
      setLeaving(true);
      timers.push(window.setTimeout(() => setVisible(false), 650));
    };
    const start = performance.now();
    let shown = -1;
    const tick = (now: number) => {
      const t = now - start;
      const p = Math.min(1, t / TOTAL_MS);
      const eased = 1 - Math.pow(1 - p, 2.2);
      if (percent.current) percent.current.textContent = String(Math.round(eased * 100)).padStart(2, "0");
      bar.current?.style.setProperty("transform", `scaleX(${eased})`);
      const current = Math.min(steps.length - 1, Math.floor(t / STEP_MS));
      if (current !== shown) { shown = current; setStep(current); }
      // Scramble the active line, resolving left to right across its time slot.
      const local = Math.min(1, (t - current * STEP_MS) / (STEP_MS * .8));
      const text = steps[current], fixed = Math.floor(text.length * local);
      setScrambled(text.slice(0, fixed) + Array.from(text.slice(fixed), c => c === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join(""));
      if (p < 1) frame = requestAnimationFrame(tick);
      else { setDone(true); timers.push(window.setTimeout(leave, 520)); }
    };
    frame = requestAnimationFrame(tick);
    // Even a throttled tab or a slow device must never be trapped.
    timers.push(window.setTimeout(leave, TOTAL_MS + 2500));
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
      if (e.key === "Tab") { e.preventDefault(); skip.current?.focus(); }
    };
    document.addEventListener("keydown", keys);
    element.addEventListener("leave", leave);
    return () => {
      cancelAnimationFrame(frame); timers.forEach(clearTimeout);
      document.removeEventListener("keydown", keys);
      element.removeEventListener("leave", leave);
      siblings.forEach((el, i) => { el.inert = inertStates[i]; });
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div id="opening-film" ref={root} className={styles.intro} data-leaving={leaving} role="dialog" aria-modal="true" aria-label="Loading portfolio">
      <noscript><style>{"#opening-film{display:none!important}"}</style></noscript>
      <i ref={bar} className={styles.bar} aria-hidden="true" />
      <div className={styles.top}>
        <span className={styles.brand}>Gera Anggara<span>/ Backend engineer</span></span>
        <button ref={skip} type="button" onClick={() => root.current?.dispatchEvent(new Event("leave"))}>Skip <span aria-hidden="true">↗</span></button>
      </div>
      <div className={styles.log} aria-hidden="true">
        <p className={styles.head}>{done ? <>Thought for {(TOTAL_MS / 1000).toFixed(1)}s</> : <><b className={styles.pulse} /> Thinking</>}</p>
        <ol>
          {steps.map((label, i) => i > step ? null : (
            <li key={label} data-state={i < step || done ? "done" : "active"}>
              <span className={styles.mark}>{i < step || done ? "✓" : "›"}</span>
              {i < step || done ? label : scrambled}
            </li>
          ))}
        </ol>
        {done && <p className={styles.ready}>Ready. Opening the work.</p>}
      </div>
      <p className="sr-only" role="status">{done ? "Portfolio ready" : "Loading portfolio"}</p>
      <div className={styles.counter} aria-hidden="true"><span ref={percent}>00</span>%</div>
    </div>
  );
}
