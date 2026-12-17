"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./site-preloader.module.css";

export function SitePreloader() {
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!visible || !root.current || !canvas.current) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    // Each document load plays the film; very late hydration skips it.
    if (motion.matches || performance.now() > 15000) { setVisible(false); return; }
    let cancelled = false;
    let dispose: (() => void) | undefined;
    const element = root.current;
    const surface = canvas.current;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const siblings = Array.from(document.body.children).filter((el): el is HTMLElement => el instanceof HTMLElement && el !== element);
    const inertStates = siblings.map(el => el.inert);
    siblings.forEach(el => { el.inert = true; });
    document.body.style.overflow = "hidden";
    element.dataset.active = "true";
    skip.current?.focus({ preventScroll: true });
    const finish = () => { if (!cancelled) setVisible(false); };
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if (event.key === "Tab") { event.preventDefault(); skip.current?.focus(); }
    };
    const hidden = () => { if (document.hidden) finish(); };
    // A slow chunk, failed WebGL or stalled renderer must never trap visitors.
    let watchdog: number | undefined;
    const startup = window.setTimeout(finish, 6000);
    document.addEventListener("keydown", keys);
    document.addEventListener("visibilitychange", hidden);
    motion.addEventListener("change", finish);
    import("./intro-datacore")
      .then(({ createDataCore }) => cancelled ? undefined : createDataCore(surface, element, finish))
      .then(stop => {
        if (!stop) return;
        if (cancelled) { stop(); return; }
        dispose = stop;
        window.clearTimeout(startup);
        watchdog = window.setTimeout(finish, 11000);
      })
      .catch(finish);
    return () => {
      cancelled = true;
      window.clearTimeout(startup);
      window.clearTimeout(watchdog);
      document.removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", hidden);
      motion.removeEventListener("change", finish);
      dispose?.();
      siblings.forEach((el, i) => { el.inert = inertStates[i]; });
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div id="opening-film" ref={root} className={styles.intro} role="dialog" aria-modal="true" aria-label="Opening film: Data Core">
      <noscript><style>{"#opening-film{display:none!important}"}</style></noscript>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div className={styles.lock} aria-hidden="true">
        <div className={styles.dial}>
          <span>GAP</span>
        </div>
      </div>
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />
      <div className={`${styles.bar} ${styles.barTop}`} aria-hidden="true" />
      <div className={`${styles.bar} ${styles.barBottom}`} aria-hidden="true" />
      <div className={styles.top}>
        <span className={styles.brand}>GAP<span> / Portfolio</span></span>
        <button ref={skip} type="button" onClick={() => setVisible(false)}>Skip intro <span aria-hidden="true">↗</span></button>
      </div>
      <div className={styles.title} aria-hidden="true">
        <span className={styles.eyebrow}>Backend Engineer · Go</span>
        <p>Gera Anggara Putra</p>
      </div>
      <div className={styles.progress} aria-hidden="true"><i /></div>
    </div>
  );
}
