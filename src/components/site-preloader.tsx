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
    // Each document load starts a fresh film; never persist a "seen" flag.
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
    delete element.dataset.ending;
    delete element.dataset.flight;
    delete element.dataset.ready;
    skip.current?.focus({ preventScroll: true });
    const finish = () => { if (!cancelled) setVisible(false); };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if (event.key === "Tab") { event.preventDefault(); skip.current?.focus(); }
    };
    const hidden = () => { if (document.hidden) finish(); };
    // A delayed chunk or failed renderer must never trap visitors.
    let watchdog: number | undefined;
    const startup = window.setTimeout(finish, 6000);
    document.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", hidden);
    motion.addEventListener("change", finish);
    import("./intro-flight").then(({ createIntroFlight }) => {
      if (cancelled) return;
      dispose = createIntroFlight(surface, element, finish);
      window.clearTimeout(startup);
      watchdog = window.setTimeout(finish, 11500);
    }).catch(finish);
    return () => {
      cancelled = true;
      window.clearTimeout(startup);
      window.clearTimeout(watchdog);
      document.removeEventListener("keydown", escape);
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
    <div id="opening-film" ref={root} className={styles.intro} role="dialog" aria-modal="true" aria-label="Opening film: One precise journey">
      <noscript><style>{"#opening-film{display:none!important}"}</style></noscript>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <div className={styles.vignette} aria-hidden="true" />
      <div className={styles.top}><span className={styles.brand}>GAP<span> / PORTFOLIO</span></span><button ref={skip} onClick={() => setVisible(false)}>Skip intro <span aria-hidden="true">↗</span></button></div>
      <div className={styles.caption}><span className={styles.eyebrow}>A study in precision</span><p>One direction.<br /><em>Every detail matters.</em></p></div>
      <div className={styles.bottom}><span>GERA ANGGARA PUTRA</span><span aria-hidden="true">DESIGNED TO ARRIVE.</span></div>
      <div className={styles.progress} aria-hidden="true"><i /></div>
    </div>
  );
}
