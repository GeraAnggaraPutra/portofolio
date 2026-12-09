"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./site-preloader.module.css";

// The CSS timeline (2.7s, ~0.9s reduced) owns the pacing and hides the overlay even
// without JS; this is only the outer bound in case animations never report back.
const FALLBACK_MS = 4500;
const SKIP_MS = 380;

export function SitePreloader() {
  const [visible, setVisible] = useState(true);
  const [skipping, setSkipping] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const counter = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!visible || !root.current) return;
    const element = root.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Follow the overlay's own CSS animation, which starts at first paint, not navigation.
    const film = element.getAnimations()[0];
    if (!film || film.playState === "finished") { setVisible(false); return; }
    let alive = true;
    const end = () => { if (alive) setVisible(false); };
    // Rejection means the animation was swapped (skip fade); the skip path owns the exit then.
    film.finished.then(end, () => {});

    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const siblings = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== element);
    const inertStates = siblings.map(el => el.inert);
    siblings.forEach(el => { el.inert = true; });
    document.body.style.overflow = "hidden";
    skip.current?.focus({ preventScroll: true });

    const done = window.setTimeout(end, FALLBACK_MS);
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSkipping(true);
      if (event.key === "Tab") { event.preventDefault(); skip.current?.focus(); }
    };
    document.addEventListener("keydown", keys);

    let frame = 0, shown = -1;
    const tick = () => {
      // Counter completes with the progress rule (1.9s into the film).
      const value = Math.min(100, Math.round((Number(film.currentTime ?? 0) / 1900) * 100));
      if (value !== shown && counter.current) { shown = value; counter.current.textContent = String(value).padStart(3, "0"); }
      if (value < 100) frame = requestAnimationFrame(tick);
    };
    if (!reduced) frame = requestAnimationFrame(tick);

    return () => {
      alive = false;
      window.clearTimeout(done);
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", keys);
      siblings.forEach((el, i) => { el.inert = inertStates[i]; });
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  useEffect(() => {
    if (!skipping) return;
    const id = window.setTimeout(() => setVisible(false), SKIP_MS);
    return () => window.clearTimeout(id);
  }, [skipping]);

  if (!visible) return null;
  return (
    <div id="opening-film" ref={root} className={styles.intro} data-skip={skipping || undefined} role="dialog" aria-modal="true" aria-label="Opening: Gera Anggara Putra portfolio">
      <noscript><style>{"#opening-film{display:none!important}"}</style></noscript>
      <div className={`${styles.panel} ${styles.panelTop}`} aria-hidden="true" />
      <div className={`${styles.panel} ${styles.panelBottom}`} aria-hidden="true" />
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.halo} />
        <div className={`${styles.ring} ${styles.ringOuter}`} />
        <div className={`${styles.ring} ${styles.ringInner}`} />
        <i className={`${styles.rule} ${styles.ruleLeft}`} />
        <i className={`${styles.rule} ${styles.ruleRight}`} />
        <p className={styles.mark}>
          <span><b>G</b></span><span><b>A</b></span><span><b>P</b></span>
        </p>
        <p className={styles.name}>Gera Anggara Putra</p>
        <p className={styles.role}>Backend Engineer</p>
      </div>
      <div className={styles.top}>
        <span className={styles.meta}>Portfolio<span> / Selected work</span></span>
        <button ref={skip} type="button" onClick={() => setSkipping(true)}>Skip intro</button>
      </div>
      <div className={styles.bottom} aria-hidden="true">
        <span>Go · Distributed systems</span>
        <span className={styles.count}><span ref={counter}>000</span></span>
      </div>
      <div className={styles.progress} aria-hidden="true"><i /></div>
    </div>
  );
}
