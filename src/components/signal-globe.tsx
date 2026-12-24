"use client";

import { useEffect, useRef } from "react";

/**
 * A slowly turning 3D globe of points with request arcs travelling between nodes,
 * drawn on canvas with a tilted perspective. Pauses off-screen; static for reduced motion.
 */
export function SignalGlobe() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, running = false;
    const pts: [number, number, number][] = [];
    const N = 520, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = golden * i;
      pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    const hubs = [12, 88, 140, 205, 260, 333, 391, 450, 497];
    const arcs = hubs.flatMap((a, i) => [[a, hubs[(i + 3) % hubs.length]]]);
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const tilt = 0.38;
    const project = ([x, y, z]: number[], rot: number) => {
      const cx = x * Math.cos(rot) - z * Math.sin(rot), cz = x * Math.sin(rot) + z * Math.cos(rot);
      const ty = y * Math.cos(tilt) - cz * Math.sin(tilt), tz = y * Math.sin(tilt) + cz * Math.cos(tilt);
      const R = Math.min(w, h) * 0.38, p = 3 / (3 - tz);
      return { x: w / 2 + cx * R * p, y: h / 2 + ty * R * p, z: tz };
    };
    const draw = (ms: number) => {
      const t = ms / 1000, rot = t * 0.18;
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.38;
      const halo = ctx.createRadialGradient(w / 2, h / 2, R * 0.6, w / 2, h / 2, R * 1.4);
      halo.addColorStop(0, "rgba(31,111,235,0.10)"); halo.addColorStop(1, "rgba(31,111,235,0)");
      ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      for (const p of pts) {
        const q = project(p, rot);
        const front = (q.z + 1) / 2;
        ctx.fillStyle = `rgba(10,10,10,${0.08 + front * 0.6})`;
        ctx.fillRect(q.x, q.y, 1 + front * 1.4, 1 + front * 1.4);
      }
      arcs.forEach(([a, b], i) => {
        const A = pts[a], B = pts[b];
        const phase = ((t * 0.35 + i / arcs.length) % 1);
        ctx.beginPath();
        let head: { x: number; y: number; z: number } | null = null;
        for (let s = 0; s <= 40; s++) {
          const k = s / 40;
          let v = A.map((c, j) => c * (1 - k) + B[j] * k);
          const len = Math.hypot(...v), lift = 1 + Math.sin(k * Math.PI) * 0.28;
          v = v.map(c => (c / len) * lift);
          const q = project(v, rot);
          if (s) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
          if (Math.abs(k - phase) < 0.025) head = q;
        }
        ctx.strokeStyle = "rgba(31,111,235,0.35)"; ctx.lineWidth = 1; ctx.stroke();
        if (head) {
          ctx.fillStyle = "#1f6feb";
          ctx.beginPath(); ctx.arc(head.x, head.y, 2.6, 0, Math.PI * 2); ctx.fill();
        }
      });
      hubs.forEach(i => {
        const q = project(pts[i], rot);
        if (q.z < -0.1) return;
        ctx.strokeStyle = "rgba(10,10,10,.7)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(q.x, q.y, 3.5 + Math.sin(t * 3 + i) * 1.2, 0, Math.PI * 2); ctx.stroke();
      });
    };
    const loop = (ms: number) => { draw(ms); if (running) raf = requestAnimationFrame(loop); };
    resize();
    const ro = new ResizeObserver(() => { resize(); if (!running) draw(performance.now()); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      running = e.isIntersecting && !still;
      cancelAnimationFrame(raf);
      if (running) raf = requestAnimationFrame(loop); else draw(performance.now());
    });
    io.observe(canvas);
    return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="block h-[22rem] w-full sm:h-[26rem]" />;
}
