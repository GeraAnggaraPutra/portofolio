"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DriveApi, DriveHud, DriveInput, TimeKey, WeatherKey } from "@/lib/drive-engine";

const TIMES: [TimeKey, string][] = [["pagi", "Isuk"], ["siang", "Beurang"], ["sore", "Sore"], ["malam", "Peuting"]];
const WEATHERS: [WeatherKey, string][] = [["cerah", "Caang"], ["berawan", "Mendung"], ["hujan", "Hujan"]];

/** Full-screen HUD and controls around the procedural driving engine. Colours are literal hex
 *  values on purpose: the site theme inverts Tailwind's white/black tokens. */
export function DriveGame() {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<HTMLCanvasElement>(null);
  const api = useRef<DriveApi | null>(null);
  const [load, setLoad] = useState({ p: 0, label: "Nyiapkeun dayeuh…" });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<DriveHud | null>(null);
  const [time, setTime] = useState<TimeKey>("sore");
  const [weather, setWeather] = useState<WeatherKey>("cerah");
  const [wide, setWide] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    let dead = false;
    let made: DriveApi | null = null;
    import("@/lib/drive-engine")
      .then(m => m.createDrive({
        host: host.current!, minimap: map.current!, time: "sore", weather: "cerah",
        onHud: h => { if (!dead) setHud(h); }, onProgress: (p, label) => { if (!dead) setLoad({ p, label }); }, onPause: p => { if (!dead) setPaused(p); },
      }))
      .then(a => { made = a; if (dead) { a.dispose(); return; } api.current = a; setReady(true); })
      .catch(() => { if (!dead) setFailed(true); });
    return () => { dead = true; made?.dispose(); api.current = null; };
  }, []);

  useEffect(() => {
    if (!hud?.toastId) return;
    setToast({ id: hud.toastId, text: hud.toast });
    const t = setTimeout(() => setToast(null), 1800);
    return () => clearTimeout(t);
  }, [hud?.toastId, hud?.toast]);

  const start = () => { api.current?.start(); setStarted(true); };
  const pickTime = (t: TimeKey) => { setTime(t); api.current?.setTime(t); };
  const pickWeather = (w: WeatherKey) => { setWeather(w); api.current?.setWeather(w); };
  const toggleWide = () => { setWide(v => { api.current?.setWide(!v); return !v; }); };

  return (
    <div className="fixed inset-0 z-[5] select-none overflow-hidden bg-[#0d1016] font-[family-name:var(--font-manrope)] text-[#f5f3ee]">
      <div ref={host} className="absolute inset-0" tabIndex={-1} aria-label="Muter Bandung, game naék motor 3D" role="application" />

      <p className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.6rem] opacity-60">Peta: © OpenStreetMap contributors (ODbL)</p>

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link href="/" className="grid h-10 w-10 place-items-center rounded-full bg-[#0d1016]/55 text-lg backdrop-blur-md transition hover:bg-[#0d1016]/80" aria-label="Uih ka portfolio">←</Link>
          {started && hud && (
            <div className="hidden whitespace-nowrap rounded-full bg-[#0d1016]/55 px-4 py-2 text-sm font-semibold tracking-tight backdrop-blur-md sm:block">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#2ecc71] align-middle" />{hud.street}
            </div>
          )}
        </div>
        {started && hud && (
          <div className="flex items-center gap-2">
            <Chip><span className="font-[family-name:var(--font-plex-mono)] tabular-nums">{hud.clock}</span></Chip>
            <Chip><b className="font-[family-name:var(--font-plex-mono)] tabular-nums text-[#ffb15e]">{hud.points}</b> <span className="text-xs opacity-70">poin</span></Chip>
            <IconBtn label={wide ? "Pandangan normal" : "Pandangan lebar"} onClick={toggleWide}>{wide ? "▣" : "⛶"}</IconBtn>
            <IconBtn label="Reureuh" onClick={() => api.current?.setPaused(true)}>❚❚</IconBtn>
          </div>
        )}
      </div>

      {/* Mission card */}
      {started && hud && (
        <div className="pointer-events-none absolute left-1/2 top-16 w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 sm:top-5">
          <div className="flex items-center gap-3 rounded-2xl bg-[#0d1016]/60 px-4 py-2.5 backdrop-blur-md">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#ff8a2a] text-xs font-bold text-[#1a0d02]">!</span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">{hud.mission}</p>
              <p className="font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.14em] opacity-70">{hud.place} · {hud.distance} m<span className="sm:hidden"> · {hud.street}</span></p>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div key={toast.id} className="drive-toast pointer-events-none absolute left-1/2 top-[38%] -translate-x-1/2 rounded-full bg-[#ff8a2a] px-5 py-2 text-lg font-extrabold tracking-tight text-[#1a0d02] shadow-[0_10px_40px_rgba(255,138,42,.45)]">
          {toast.text}
        </div>
      )}

      {/* Minimap + speedometer */}
      <div className={`pointer-events-none absolute bottom-3 left-3 transition-opacity duration-500 sm:bottom-5 sm:left-5 [@media(hover:none)]:bottom-28 ${started ? "opacity-100" : "opacity-0"}`}>
        <canvas ref={map} className="h-[118px] w-[118px] rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,.35)] sm:h-[150px] sm:w-[150px]" aria-label="Peta leutik" />
      </div>
      {started && hud && (
        <div className="pointer-events-none absolute bottom-3 right-3 text-right sm:bottom-5 sm:right-5 [@media(hover:none)]:bottom-auto [@media(hover:none)]:top-[8.5rem]">
          <p className="font-[family-name:var(--font-plex-mono)] text-5xl font-semibold tabular-nums leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,.5)] sm:text-6xl">{hud.speed}</p>
          <p className="mt-1 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.2em] opacity-80">km/jam</p>
        </div>
      )}

      {/* Touch controls */}
      {started && !paused && <TouchControls input={() => api.current?.input} />}

      {/* Pause */}
      {paused && (
        <Overlay>
          <p className="font-[family-name:var(--font-plex-mono)] text-xs uppercase tracking-[0.3em] text-[#ffb15e]">Reureuh</p>
          <h2 className="mt-2 text-4xl font-extrabold tracking-tight">Reureuh heula, A.</h2>
          <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={() => api.current?.setPaused(false)} className="rounded-full bg-[#ff8a2a] px-7 py-3 font-bold text-[#1a0d02] transition hover:brightness-110">Teraskeun</button>
            <button onClick={() => { api.current?.reset(); api.current?.setPaused(false); }} className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10">Mimitian deui</button>
            <Link href="/" className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10">Uih ka portfolio</Link>
          </div>
        </Overlay>
      )}

      {/* Title / loading */}
      {!started && (
        <div className="absolute inset-0 flex flex-col items-center justify-end bg-[linear-gradient(to_top,rgba(10,12,18,.88),rgba(10,12,18,.15)_55%,rgba(10,12,18,.35))] px-5 pb-10 text-center sm:pb-16">
          <div className="drive-title absolute inset-x-0 top-[14%] text-center">
            <h1 className="text-[clamp(3.2rem,12vw,9rem)] font-extrabold leading-[0.85] tracking-[-0.05em] drop-shadow-[0_6px_40px_rgba(0,0,0,.45)]">
              MUTER<br /><span className="text-[#ff8a2a]">BANDUNG</span>
            </h1>
            <p className="mt-4 font-[family-name:var(--font-plex-mono)] text-[0.72rem] uppercase tracking-[0.32em] opacity-85">Ngurilingan dayeuh Bandung kana motor</p>
          </div>
          {failed ? (
            <p className="max-w-sm text-sm opacity-90">Punten, browser ieu teu acan tiasa ngajalankeun grafis 3D (WebGL). Cobian buka di Chrome, Edge, atanapi Safari nu panganyarna.</p>
          ) : !ready ? (
            <div className="w-[min(320px,80vw)]">
              <div className="flex justify-between font-[family-name:var(--font-plex-mono)] text-xs uppercase tracking-[0.18em] opacity-85"><span>{load.label}</span><span>{Math.round(load.p * 100)}%</span></div>
              <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-[#f5f3ee]/20"><div className="h-full bg-[#ff8a2a] transition-[width] duration-300" style={{ width: `${load.p * 100}%` }} /></div>
            </div>
          ) : (
            <div className="drive-rise flex flex-col items-center">
              <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} />
              <button onClick={start} autoFocus className="group mt-7 rounded-full bg-[#ff8a2a] px-9 py-4 text-lg font-extrabold tracking-tight text-[#1a0d02] shadow-[0_12px_50px_rgba(255,138,42,.45)] transition hover:scale-[1.03] hover:brightness-110">
                Hayu, mangkat! <span className="inline-block transition group-hover:translate-x-1">→</span>
              </button>
              <p className="mt-5 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.16em] opacity-75 [@media(hover:none)]:hidden">W A S D / panah · Spasi rem · P reureuh · R mimitian deui</p>
              <p className="mt-5 hidden font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.16em] opacity-75 [@media(hover:none)]:block">Pake tombol di layar kanggo belok, gas, sareng rem</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Chip({ children }: { children: ReactNode }) {
  return <div className="whitespace-nowrap rounded-full bg-[#0d1016]/55 px-3.5 py-2 text-sm backdrop-blur-md">{children}</div>;
}
function IconBtn({ label, onClick, children }: { label: string; onClick(): void; children: ReactNode }) {
  return <button onClick={onClick} aria-label={label} title={label} className="pointer-events-auto grid h-10 w-10 place-items-center rounded-full bg-[#0d1016]/55 text-sm backdrop-blur-md transition hover:bg-[#0d1016]/85">{children}</button>;
}
function Overlay({ children }: { children: ReactNode }) {
  return <div className="absolute inset-0 grid place-items-center bg-[#0a0c12]/60 p-5 text-center backdrop-blur-sm"><div className="drive-rise flex flex-col items-center">{children}</div></div>;
}
function Segmented<T extends string>({ label, value, items, onPick }: { label: string; value: T; items: [T, string][]; onPick(v: T): void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-[#0d1016]/55 p-1 backdrop-blur-md">
      {items.map(([k, text]) => (
        <button key={k} role="radio" aria-checked={value === k} onClick={() => onPick(k)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${value === k ? "bg-[#f5f3ee] text-[#111]" : "opacity-80 hover:opacity-100"}`}>{text}</button>
      ))}
    </div>
  );
}
function Settings(p: { time: TimeKey; weather: WeatherKey; onTime(t: TimeKey): void; onWeather(w: WeatherKey): void }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <Segmented label="Waktu" value={p.time} items={TIMES} onPick={p.onTime} />
      <Segmented label="Cuaca" value={p.weather} items={WEATHERS} onPick={p.onWeather} />
    </div>
  );
}

function TouchControls({ input }: { input: () => DriveInput | undefined }) {
  const hold = (key: keyof DriveInput, value: number | boolean) => ({
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); const i = input(); if (i) (i as Record<string, number | boolean>)[key] = value; },
    onPointerUp: () => { const i = input(); if (i) (i as Record<string, number | boolean>)[key] = typeof value === "boolean" ? false : 0; },
    onPointerCancel: () => { const i = input(); if (i) (i as Record<string, number | boolean>)[key] = typeof value === "boolean" ? false : 0; },
  });
  const btn = "grid h-16 w-16 place-items-center rounded-full bg-[#0d1016]/45 text-2xl backdrop-blur-md active:scale-95 active:bg-[#0d1016]/75 touch-none";
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden justify-between p-4 pb-6 [@media(hover:none)]:flex">
      <div className="pointer-events-auto flex gap-3">
        <button aria-label="Belok kénca" className={btn} {...hold("steer", 1)}>◀</button>
        <button aria-label="Belok katuhu" className={btn} {...hold("steer", -1)}>▶</button>
      </div>
      <div className="pointer-events-auto flex items-end gap-3">
        <button aria-label="Rem" className={`${btn} h-14 w-14 text-base font-bold`} {...hold("brake", 1)}>REM</button>
        <button aria-label="Gas" className={`${btn} h-20 w-20 bg-[#ff8a2a]/85 text-base font-extrabold text-[#1a0d02] active:bg-[#ff8a2a]`} {...hold("throttle", 1)}>GAS</button>
      </div>
    </div>
  );
}
