"use client";

import { useEffect, useRef } from "react";

/**
 * A wireframe landscape seen from low altitude: rows of a height field drawn in perspective,
 * slowly flowing toward the viewer under a cool horizon glow. Runs only while visible.
 */
export function FooterTerrain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, running = false;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const height = (x: number, z: number, t: number) =>
      (Math.sin(x * 0.45 + z * 0.35) * 0.5 + Math.sin(x * 0.9 - z * 0.6 + t * 0.15) * 0.25 + Math.sin(z * 1.3 + x * 0.2) * 0.12) * Math.min(1, z / 6) + x * x * 0.012;
    const ROWS = 34, COLS = 90;
    const draw = (ms: number) => {
      const t = ms / 1000;
      ctx.clearRect(0, 0, w, h);
      const horizon = h * 0.34, fov = h * 0.9;
      const glow = ctx.createRadialGradient(w / 2, horizon, 0, w / 2, horizon, w * 0.45);
      glow.addColorStop(0, "rgba(31,111,235,0.14)");
      glow.addColorStop(1, "rgba(31,111,235,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
      const flow = (t * 0.35) % 1;
      for (let r = ROWS; r >= 1; r--) {
        const z = (r - flow) * 0.9 + 1.4;
        const depth = 1 - r / ROWS;
        ctx.beginPath();
        for (let c = 0; c <= COLS; c++) {
          const x = (c / COLS - 0.5) * z * 2.4;
          const y = 1.8 - height(x, z + t * 0.35, t);
          const sx = w / 2 + (x / z) * fov, sy = horizon + (y / z) * fov;
          if (c) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy);
        }
        ctx.strokeStyle = `rgba(10,10,10,${0.04 + depth * depth * 0.32})`;
        ctx.lineWidth = 0.6 + depth;
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(31,111,235,.9)";
      ctx.fillRect(w / 2 - 1, horizon - 1, 2, 2);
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
  return <canvas ref={ref} aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full [mask-image:linear-gradient(180deg,transparent,#000_30%)]" />;
}
