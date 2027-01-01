"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./site-preloader.module.css";
import { getLang, id as ID } from "@/lib/i18n";

// Each thought is typed like a model reasoning out loud, then folds into the log above.
const thoughts = [
  "Reading the problem first.",
  "Who owns this rule?",
  "Make every retry safe.",
  "Measure before tuning.",
] as const;
const FINAL = "Build calm systems.";
const TYPE_MS = 34;
const HOLD_MS = 260;

const schedule = (() => {
  let at = 250;
  const plan = thoughts.map(text => { const start = at; at += text.length * TYPE_MS + HOLD_MS; return { text, start }; });
  return { plan, finalAt: at, end: at + FINAL.length * TYPE_MS + 900 };
})();

/** DOM-only "thinking" opener on white: no WebGL, so it cannot stall. */
export function SitePreloader() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState("");
  const [final, setFinal] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!visible || !root.current) return;
    // Plays on every open and refresh; only the reload caused by switching language skips it.
    const skip = sessionStorage.getItem("skip-intro");
    sessionStorage.removeItem("skip-intro");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || performance.now() > 15000 || skip || /^\/(drive|games\/)/.test(location.pathname)) { setVisible(false); return; }
    const tr = (x: string) => getLang() === "id" ? ID[x] ?? x : x;
    const element = root.current;
    const previousOverflow = document.body.style.overflow;
    const siblings = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== element);
    const inertStates = siblings.map(el => el.inert);
    siblings.forEach(el => { el.inert = true; });
    document.body.style.overflow = "hidden";
    element.dataset.active = "true";
    element.focus({ preventScroll: true });

    let frame = 0, ended = false, last = "";
    const timers: number[] = [];
    const leave = () => {
      if (ended) return; ended = true;
      setLeaving(true);
      timers.push(window.setTimeout(() => setVisible(false), 750));
    };
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, now - start);
      const p = Math.min(1, t / schedule.end);
      if (clock.current) clock.current.textContent = `${(t / 1000).toFixed(1)}s`;
      if (percent.current) percent.current.textContent = String(Math.round(p * 100));
      bar.current?.style.setProperty("transform", `scaleX(${p})`);
      let text: string;
      if (t >= schedule.finalAt) {
        const f = tr(FINAL);
        text = f.slice(0, Math.ceil(Math.min(1, (t - schedule.finalAt) / (FINAL.length * TYPE_MS)) * f.length));
        setFinal(true);
      } else {
        let k = 0;
        while (k + 1 < schedule.plan.length && t >= schedule.plan[k + 1].start) k++;
        setIndex(k);
        const { text: en, start: s } = schedule.plan[k];
        const full = tr(en);
        text = full.slice(0, Math.ceil(Math.max(0, Math.min(1, (t - s) / (en.length * TYPE_MS))) * full.length));
      }
      if (text !== last) { last = text; setTyped(text); }
      if (p < 1) frame = requestAnimationFrame(tick);
      else leave();
    };
    frame = requestAnimationFrame(tick);
    // A throttled tab or slow device must never be trapped.
    timers.push(window.setTimeout(leave, schedule.end + 2500));
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
      if (e.key === "Tab") e.preventDefault();
    };
    document.addEventListener("keydown", keys);
    return () => {
      cancelAnimationFrame(frame); timers.forEach(clearTimeout);
      document.removeEventListener("keydown", keys);
      siblings.forEach((el, i) => { el.inert = inertStates[i]; });
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;
  const log = final ? thoughts : thoughts.slice(0, index);
  return (
    <div id="opening-film" ref={root} tabIndex={-1} className={styles.intro} data-leaving={leaving} data-final={final} role="dialog" aria-modal="true" aria-label="Loading portfolio">
      <noscript><style>{"#opening-film{display:none!important}"}</style></noscript>
      <div className={styles.top}>
        <span className={styles.brand}>Gera Anggara<sup>®</sup></span>
        <span className={styles.status}><b className={styles.pulse} />{final ? "Thought for" : "Thinking"} <span ref={clock}>0.0s</span></span>
      </div>
      <div className={styles.stage} aria-hidden="true">
        <ol className={styles.log}>{log.map(text => <li key={text}><span>✓</span>{text}</li>)}</ol>
        <p className={styles.thought}>
          {typed}<i className={styles.caret} />
          {final && <svg className={styles.arrow} viewBox="0 0 64 40" aria-hidden="true"><path d="M2 20h56M40 3l18 17-18 17" /></svg>}
        </p>
      </div>
      <p className="sr-only" role="status">{final ? "Portfolio ready" : "Loading portfolio"}</p>
      <div className={styles.bottom} aria-hidden="true">
        <span>Backend engineering · Go</span>
        <span><span ref={percent}>0</span>%</span>
      </div>
      <i ref={bar} className={styles.bar} aria-hidden="true" />
    </div>
  );
}
