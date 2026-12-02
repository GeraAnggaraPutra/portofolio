"use client";
import { useRef } from "react";
import { useInView } from "framer-motion";
import styles from "./hero-sculpture.module.css";
export function HeroSculpture() {
 const ref=useRef<HTMLDivElement>(null);
 const visible=useInView(ref);
 return <div ref={ref} className={styles.scene} data-paused={!visible}>
  <div className={styles.caption}><span>ORDER IN MOTION</span></div>
  <svg viewBox="0 -65 520 370" fill="none" aria-hidden="true">
   <defs><radialGradient id="sculpture-light"><stop stopColor="#d9ac45" stopOpacity=".2"/><stop offset="1" stopColor="#d9ac45" stopOpacity="0"/></radialGradient></defs>
   <ellipse cx="260" cy="120" rx="220" ry="120" fill="url(#sculpture-light)"/>
   {[0,1,2].map(i=><g key={i} transform={`translate(260 120) rotate(${i*60})`}><g className={styles.orbit} style={{animationDelay:`${i*-4}s`,animationDirection:i===1?'reverse':'normal'}}><ellipse rx="170" ry="52" stroke={i===1?'#8db8ad':'#d8ba72'} strokeOpacity=".7"/><circle cx="170" r="5" fill={i===1?'#b6dfce':'#ffe5a1'}/><circle cx="-170" r="3" fill="#ceaf65"/></g></g>)}
   <g className={styles.core}><path d="m260 82 33 19v38l-33 19-33-19v-38Z" fill="#272319" stroke="#d9bf7e"/><path d="m227 101 33 19 33-19m-33 19v38" stroke="#ac9159"/><path d="m260 82 33 19-33 19-33-19Z" fill="#e5c574" fillOpacity=".22"/></g>
  </svg>
  <p>Complexity, brought into balance.</p>
 </div>;
}
