"use client";

import Link from "next/link";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Hud, WorldApi } from "@/lib/worlds/stage";
import { WORLDS } from "@/lib/worlds/list";

type Load = (o: { host: HTMLElement; onHud(h: Hud): void; onProgress(p: number): void }) => Promise<WorldApi>;
const LOADERS: Record<string, () => Promise<{ create: Load }>> = {
  balong: () => import("@/lib/worlds/balong"), danau: () => import("@/lib/worlds/danau"), pulau: () => import("@/lib/worlds/pulau"),
  kosmos: () => import("@/lib/worlds/kosmos"), observatorium: () => import("@/lib/worlds/observatorium"),
};
const round = "pointer-events-auto grid size-11 place-items-center rounded-full bg-[#0d1016]/60 text-[#f5f3ee] backdrop-blur-md transition hover:bg-[#0d1016]/85 focus-visible:outline-2 focus-visible:outline-[#ffad66]";
const big = "pointer-events-auto inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ff8a2a] px-7 font-semibold text-[#1a0d02] transition hover:bg-[#ffa04f] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffad66]";
const quiet = "pointer-events-auto inline-flex min-h-11 items-center px-3 underline underline-offset-4";

/** Full-screen shell shared by the arcade worlds: loading, HUD, pause and touch controls.
 *  Colours are literal hex on purpose: the site theme inverts Tailwind's white/black tokens. */
export function WorldGame({ slug }: { slug: string }) {
  const world = WORLDS.find(w => w.slug === slug)!;
  const host = useRef<HTMLDivElement>(null), api = useRef<WorldApi | null>(null);
  const [progress, setProgress] = useState(0), [failed, setFailed] = useState(false), [hud, setHud] = useState<Hud | null>(null);
  const [started, setStarted] = useState(false), [paused, setPaused] = useState(false), [sound, setSound] = useState(true);
  useEffect(() => {
    let dead = false, made: WorldApi | null = null;
    LOADERS[slug]().then(m => dead ? null : m.create({ host: host.current!, onHud: h => { if (!dead) setHud(h); }, onProgress: p => { if (!dead) setProgress(p); } }))
      .then(a => { made = a; if (dead) a?.dispose(); else api.current = a; }).catch(e => { console.error(e); if (!dead) setFailed(true); });
    return () => { dead = true; made?.dispose(); api.current = null; };
  }, [slug]);
  const done = started && !!hud?.done, playing = started && !paused && !done;
  useEffect(() => { if (started) api.current?.setPaused(paused || done); }, [paused, done, started]);
  useEffect(() => {
    if (!started) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key.toLowerCase() === "p") setPaused(v => !v); }, blur = () => { if (document.hidden) setPaused(true); };
    addEventListener("keydown", key); document.addEventListener("visibilitychange", blur);
    return () => { removeEventListener("keydown", key); document.removeEventListener("visibilitychange", blur); };
  }, [started]);
  const start = () => { api.current?.start(); setStarted(true); }, again = () => { api.current?.restart(); setPaused(false); };
  const ready = progress >= 1 && !failed;

  return <main id="main-content" className="fixed inset-0 z-[5] select-none overflow-hidden bg-[#0d1016] font-[family-name:var(--font-manrope)] text-[#f5f3ee]">
    <h1 className="sr-only">{world.title}</h1>
    <div ref={host} className="absolute inset-0" />
    <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start justify-between gap-2 p-3 sm:p-5">
      <Link href="/games" aria-label="Kembali ke daftar game" className={round}>←</Link>
      {started && <div className="flex gap-2">
        <button type="button" className={round} aria-label={sound ? "Matikan suara" : "Nyalakan suara"} onClick={() => { api.current?.setSound(!sound); setSound(!sound); }}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
        <button type="button" className={round} aria-label={paused ? "Lanjutkan" : "Jeda"} onClick={() => setPaused(!paused)}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>
      </div>}
    </div>

    {playing && hud && <>
      <div className="pointer-events-none absolute left-[4.1rem] right-[7.1rem] top-3 flex flex-col items-center gap-2 sm:left-1/2 sm:right-auto sm:top-5 sm:w-[min(34rem,calc(100vw-20rem))] sm:-translate-x-1/2">
        <p aria-live="polite" className="rounded-2xl bg-[#0d1016]/60 px-3 py-2 text-center text-xs font-medium backdrop-blur-md sm:px-4 sm:text-base">{hud.goal}</p>
        {hud.bar && <div className="w-full max-w-[19rem] rounded-xl bg-[#0d1016]/60 px-3 py-2 backdrop-blur-md">
          <p className="mb-1 text-center text-xs">{hud.bar.label}</p>
          <div className="relative h-3 overflow-hidden rounded-full bg-[#ffffff26]">
            {hud.bar.to !== undefined && <span className="absolute inset-y-0 bg-[#4cc27a88]" style={{ left: `${hud.bar.from! * 100}%`, right: `${(1 - hud.bar.to) * 100}%` }} />}
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(1, hud.bar.value) * 100}%`, background: hud.bar.to !== undefined && hud.bar.value > hud.bar.to ? "#ff5a3c" : "#ffb057", opacity: .9 }} />
          </div>
        </div>}
        {hud.pointer && <p className="flex items-center gap-2 rounded-full bg-[#0d1016]/60 px-3 py-1.5 text-xs backdrop-blur-md"><svg viewBox="0 0 20 20" className="size-5" style={{ transform: `rotate(${hud.pointer.angle}rad)` }} aria-hidden="true"><path d="M10 1 17 18 10 14 3 18Z" fill="#ffb057" /></svg>{hud.pointer.label}</p>}
      </div>
      <dl className="pointer-events-none absolute left-3 top-[4.6rem] grid gap-1 rounded-2xl bg-[#0d1016]/55 px-3 py-2 text-xs backdrop-blur-md sm:left-5 sm:top-20 sm:text-sm">
        {hud.stats.map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="opacity-75">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>)}
      </dl>
      {hud.aim && <svg aria-hidden="true" viewBox="0 0 60 60" className="pointer-events-none absolute left-1/2 top-[44%] size-14 -translate-x-1/2 -translate-y-1/2 opacity-85" fill="none" stroke="#aef1ff" strokeWidth="1.6"><circle cx="30" cy="30" r="17" strokeDasharray="17 9.7" /><path d="M30 26v8M26 30h8" /></svg>}
      {hud.toast && <p key={hud.toast.id} style={{ animationDuration: "3s" }} className="drive-toast pointer-events-none absolute left-1/2 top-[27%] w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-[#ff8a2a] px-5 py-2 text-center font-medium text-[#1a0d02] shadow-lg">{hud.toast.text}</p>}
      <div className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2 text-sm [@media(hover:none)]:hidden">
        {hud.prompt && <span className="whitespace-nowrap rounded-full bg-[#0d1016]/65 px-4 py-2 backdrop-blur-md"><kbd className="mr-2 rounded bg-[#f5f3ee] px-1.5 text-[#14161b]">Spasi</kbd>{hud.prompt}</span>}
        {hud.alt && <span className="whitespace-nowrap rounded-full bg-[#0d1016]/65 px-4 py-2 backdrop-blur-md"><kbd className="mr-2 rounded bg-[#f5f3ee] px-1.5 text-[#14161b]">F</kbd>{hud.alt}</span>}
      </div>
      <Touch api={api.current} act={hud.prompt ?? world.act} alt={hud.alt ?? world.alt} canAct={!!hud.prompt} canAlt={!!hud.alt} />
    </>}

    {(!playing || !hud) && <div className="absolute inset-0 z-30 flex flex-col items-center justify-end overflow-y-auto bg-[linear-gradient(to_top,rgba(8,11,17,.94),rgba(8,11,17,.35)_60%,rgba(8,11,17,.25))] px-5 pb-10 pt-20 text-center sm:pb-14">
      <p className="text-sm text-[#ffc48c]">{world.region}</p>
      <h2 className="mt-2 text-4xl font-semibold tracking-tight sm:text-6xl">{done ? hud.done!.title : paused ? "Jeda" : world.title}</h2>
      <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed opacity-90 sm:text-base">{failed ? "Dunia ini gagal dimuat. Peramban mungkin tidak mendukung WebGL." : done ? hud.done!.text : world.intro}</p>
      {!done && !failed && <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm [@media(hover:none)]:hidden">{world.keys.map(([k, v]) => <span key={k}><kbd className="mr-1.5 rounded bg-[#f5f3ee] px-1.5 text-[#14161b]">{k}</kbd>{v}</span>)}</p>}
      {!done && !failed && <p className="mt-4 hidden text-sm [@media(hover:none)]:block">Stik kiri untuk bergerak, tombol kanan untuk aksi.</p>}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {failed ? <button type="button" className={big} onClick={() => location.reload()}>Coba lagi</button>
          : !ready ? <div role="progressbar" aria-label="Memuat dunia" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-56 overflow-hidden rounded-full bg-[#ffffff33]"><div className="h-full bg-[#ff8a2a] transition-[width]" style={{ width: `${progress * 100}%` }} /></div>
          : !started ? <button type="button" className={big} onClick={start}><Play size={16} fill="currentColor" />Mulai</button>
          : done ? <button type="button" className={big} onClick={again}><RotateCcw size={16} />Main lagi</button>
          : <><button type="button" className={big} onClick={() => setPaused(false)}><Play size={16} fill="currentColor" />Lanjut</button><button type="button" className={quiet} onClick={again}>Ulang dari awal</button></>}
        {(started || failed) && <Link href="/games" className={quiet}>Game lain</Link>}
        {slug === "observatorium" && <a href="/solar-system.html" className={quiet}>Versi tenang, tanpa alien</a>}
      </div>
    </div>}
  </main>;
}

/** Floating stick: it centres where the thumb lands, with a dead zone and a soft response curve. */
function Touch({ api, act, alt, canAct, canAlt }: { api: WorldApi | null; act: string; alt: string; canAct: boolean; canAlt: boolean }) {
  const knob = useRef<HTMLSpanElement>(null), base = useRef<HTMLSpanElement>(null), from = useRef<{ id: number; x: number; y: number } | null>(null);
  const R = 52;
  const end = () => { from.current = null; api?.stick(0, 0); if (knob.current) knob.current.style.transform = ""; if (base.current) base.current.style.transform = ""; };
  const move = (e: PointerEvent) => {
    const f = from.current; if (!f || f.id !== e.pointerId) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, Math.max(0, (d - 7) / (R - 7))), v = k * (0.45 + 0.55 * k);
    api?.stick(dx / d * v, -dy / d * v); if (knob.current) knob.current.style.transform = `translate(${dx / d * Math.min(d, R)}px,${dy / d * Math.min(d, R)}px)`;
  };
  const hold = (key: "act" | "alt") => ({
    onPointerDown: (e: PointerEvent) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } api?.press(key, true); },
    onPointerUp: () => api?.press(key, false), onPointerCancel: () => api?.press(key, false), onLostPointerCapture: () => api?.press(key, false),
  });
  const button = "pointer-events-auto grid touch-none place-items-center rounded-full border border-[#ffffff44] p-1 text-center text-xs font-semibold leading-tight transition active:scale-95";
  return <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden items-end justify-between [@media(hover:none)]:flex" onContextMenu={e => e.preventDefault()}>
    <div role="group" aria-label="Stik gerak" className="pointer-events-auto relative h-56 w-[55%] touch-none" onPointerDown={e => {
      if (from.current) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      from.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; const b = base.current, r = b?.getBoundingClientRect(); if (b && r) b.style.transform = `translate(${e.clientX - r.left - r.width / 2}px,${e.clientY - r.top - r.height / 2}px)`;
    }} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <span ref={base} className="pointer-events-none absolute bottom-7 left-6 grid size-28 place-items-center rounded-full border border-[#ffffff55] bg-[#11182477]"><span ref={knob} className="size-12 rounded-full bg-[#f5f3ee] opacity-85 shadow-lg" /></span>
    </div>
    <div className="flex items-end gap-3 p-4 pb-8">
      <button type="button" {...hold("alt")} className={`${button} size-[4.6rem] bg-[#0d1016]/65 ${canAlt ? "" : "opacity-40"}`}>{alt}</button>
      <button type="button" {...hold("act")} className={`${button} mb-5 size-24 bg-[#ff8a2a]/90 text-[#1a0d02] ${canAct ? "" : "opacity-50"}`}>{act}</button>
    </div>
  </div>;
}
