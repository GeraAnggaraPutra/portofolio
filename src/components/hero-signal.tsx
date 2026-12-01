"use client";

import { useRef, useState } from "react";
import { useInView } from "framer-motion";
import styles from "./hero-signal.module.css";

export function HeroSignal() {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const [paused, setPaused] = useState(false);
  return <div ref={ref} className={styles.signal} data-paused={paused || !visible}>
    <div className={styles.caption}><span>Many moving parts. One clear direction.</span><button type="button" aria-pressed={paused} onClick={() => setPaused(p => !p)}>{paused ? "Resume motion" : "Pause motion"}</button></div>
    <svg viewBox="0 0 600 170" fill="none" aria-hidden="true">
      <defs><linearGradient id="hero-signal-gold"><stop stopColor="#f5d171" stopOpacity="0"/><stop offset=".5" stopColor="#f5d171"/><stop offset="1" stopColor="#90c4b2" stopOpacity=".5"/></linearGradient></defs>
      {[30,85,140].map((y,i) => <g key={y}><path d={`M 5 ${y} C 140 ${y}, 170 85, 280 85 S 450 ${y}, 595 ${y}`} stroke="#c9b36b" strokeOpacity=".17"/><path className={styles.stream} style={{animationDelay:`${i * -1.8}s`}} d={`M 5 ${y} C 140 ${y}, 170 85, 280 85 S 450 ${y}, 595 ${y}`} stroke="url(#hero-signal-gold)" strokeWidth="2" strokeDasharray="35 650"/></g>)}
      <circle className={styles.halo} cx="300" cy="85" r="36" stroke="#f6d577" strokeOpacity=".3"/>
      <circle cx="300" cy="85" r="22" fill="#211e14" stroke="#ad9252"/><path d="m289 85 7 7 15-15" stroke="#efd182" strokeWidth="2"/>
      {[30,85,140].map(y => <g key={y}><circle cx="20" cy={y} r="3" fill="#d6b86a"/><circle cx="580" cy={y} r="3" fill="#8bbbab"/></g>)}
    </svg>
  </div>;
}
