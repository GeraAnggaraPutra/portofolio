"use client";

import Link from "next/link";
import { Cloud, CloudRain, Sun } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DriveApi, DriveCrash, DriveHud, DriveInput, DriveSign, TimeKey, WeatherKey } from "@/lib/drive-engine";
import type { Line } from "@/lib/drive-lines";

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
  const [toast, setToast] = useState<{ id: number; line: Line } | null>(null);
  const [chat, setChat] = useState<DriveHud["chat"]>(null);
  const [crash, setCrash] = useState<DriveCrash>(null);
  const [sound, setSound] = useState(true);
  const [mapOpen, setMapOpen] = useState(false);
  const [marked, setMarked] = useState(false);
  const bigMap = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let dead = false;
    let made: DriveApi | null = null;
    import("@/lib/drive-engine")
      .then(m => m.createDrive({
        host: host.current!, minimap: map.current!, time: "sore", weather: "cerah",
        onHud: h => { if (!dead) setHud(h); }, onProgress: (p, label) => { if (!dead) setLoad({ p, label }); }, onPause: p => { if (!dead) setPaused(p); }, onCrash: c => { if (!dead) setCrash(c); },
      }))
      .then(a => { made = a; if (dead) { a.dispose(); return; } api.current = a; setReady(true); })
      .catch(err => { console.error(err); if (!dead) setFailed(true); });
    return () => { dead = true; made?.dispose(); api.current = null; };
  }, []);

  useEffect(() => {
    if (!hud?.toastId) return;
    setToast({ id: hud.toastId, line: hud.toast });
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [hud?.toastId, hud?.toast]);

  useEffect(() => {
    if (!hud?.chatId || !hud.chat) return;
    setChat(hud.chat);
    const t = setTimeout(() => setChat(null), 5200);
    return () => clearTimeout(t);
  }, [hud?.chatId, hud?.chat]);

  const [showChoices, setShowChoices] = useState(false);
  useEffect(() => {
    if (!crash) return;
    const timer = window.setTimeout(() => setShowChoices(true), 950);
    return () => { window.clearTimeout(timer); setShowChoices(false); };
  }, [crash]);

  // Crash dialog: keys 1-3, and if nobody answers in 8 s the rider bolts.
  useEffect(() => {
    if (!crash) return;
    const key = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 3) api.current?.resolveCrash(n - 1); };
    const t = setTimeout(() => api.current?.resolveCrash(2), 8000);
    addEventListener("keydown", key);
    return () => { clearTimeout(t); removeEventListener("keydown", key); };
  }, [crash]);

  // Big map: redraw while open; M toggles it.
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key.toLowerCase() === "m" && started && !paused && !crash) toggleMap(); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!mapOpen) return;
    let raf = 0;
    const draw = () => {
      const c = bigMap.current;
      if (c) {
        const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2);
        if (c.width !== Math.round(r.width * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
        api.current?.drawMap(c);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [mapOpen]);

  const start = () => { api.current?.start(); setStarted(true); };
  const pickTime = (t: TimeKey) => { setTime(t); api.current?.setTime(t); };
  const WeatherIcon = weather === "cerah" ? Sun : weather === "hujan" ? CloudRain : Cloud;
  const pickWeather = (w: WeatherKey) => { setWeather(w); api.current?.setWeather(w); };
  const toggleWide = () => { setWide(v => { api.current?.setWide(!v); return !v; }); };
  const toggleSound = () => { setSound(v => { api.current?.setSound(!v); return !v; }); };
  function toggleMap() { setMapOpen(v => { api.current?.setHold(!v); if (!v) setMarked(!!hud?.waypoint); return !v; }); }
  const mapClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, r = c.getBoundingClientRect();
    api.current?.mapClick(c, (e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height));
    setMarked(true);
  };

  return (
    <div className="fixed inset-0 z-[5] select-none overflow-hidden bg-[#0d1016] font-[family-name:var(--font-manrope)] text-[#f5f3ee]">
      <div ref={host} className="absolute inset-0 touch-none" tabIndex={-1} aria-label="Ngurilingan Bandung, game naék motor 3D" role="application" />

      <p className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap text-[0.6rem] opacity-60">Peta: © OpenStreetMap contributors (ODbL)</p>

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link href="/games" className="relative z-[1] grid h-10 w-10 place-items-center rounded-full bg-[#0d1016]/55 text-lg backdrop-blur-md transition hover:bg-[#0d1016]/80" aria-label="Uih ka galéri kaulinan">←</Link>
          {started && hud && (
            <div className="hidden max-w-[16vw] truncate rounded-full bg-[#0d1016]/55 px-4 py-2 text-sm font-semibold tracking-tight backdrop-blur-md lg:block">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#2ecc71] align-middle" />{hud.street}
            </div>
          )}
        </div>
        {started && hud && (
          <div className="flex items-center gap-1 sm:gap-2">
            <div className="hidden sm:block"><Chip><span className="font-[family-name:var(--font-plex-mono)] tabular-nums">{hud.clock}</span></Chip></div>
            <Chip><b className="font-[family-name:var(--font-plex-mono)] tabular-nums text-[#ffb15e]">{hud.points}</b> <span className="text-xs opacity-70">poin</span></Chip>
            <label className="pointer-events-auto relative grid size-10 place-items-center rounded-full bg-[#0d1016]/70 focus-within:ring-2 focus-within:ring-[#ffad66]">
              <WeatherIcon size={19} aria-hidden="true" />
              <select aria-label="Ganti cuaca" value={weather} onChange={e => pickWeather(e.target.value as WeatherKey)}
                className="absolute inset-0 h-full w-full cursor-pointer text-base text-[#151922] opacity-0">
                {WEATHERS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <IconBtn label={sound ? "Pareuman sora" : "Hurungkeun sora"} onClick={toggleSound}>{sound ? "🔊" : "🔇"}</IconBtn>
            <IconBtn label={wide ? "Pandangan normal" : "Pandangan lebar"} onClick={toggleWide}>{wide ? "▣" : "⛶"}</IconBtn>
            <IconBtn label="Reureuh" onClick={() => api.current?.setPaused(true)}>❚❚</IconBtn>
          </div>
        )}
      </div>

      {/* Green road sign + mission */}
      {started && hud && (
        <div className="pointer-events-none absolute left-1/2 top-16 flex w-[min(560px,calc(100vw-1.5rem))] -translate-x-1/2 flex-col items-center gap-2 min-[1440px]:top-5">
          {hud.sign && <RoadSign sign={hud.sign} />}
          <div className="flex max-w-full items-center gap-3 rounded-2xl bg-[#0d1016]/60 px-4 py-2 backdrop-blur-md">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#ff8a2a] text-xs font-bold text-[#1a0d02]">!</span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold">{hud.mission.su}</p>
              <p className="truncate text-[0.72rem] italic opacity-70">{hud.mission.id} · {hud.distance} m{hud.waypoint ? " · tanda aktif" : ""}</p>
            </div>
          </div>
        </div>
      )}

      {/* People talking */}
      {started && chat && !crash && (
        <div key={`c${hud?.chatId}`} className="drive-rise pointer-events-none absolute left-3 top-[9.5rem] max-w-[min(340px,calc(100vw-1.5rem))] rounded-2xl bg-[#f5f3ee] px-4 py-3 text-[#14161b] shadow-[0_12px_40px_rgba(0,0,0,.35)] sm:left-5 sm:top-24">
          <p className="text-xs font-bold text-[#0f7a43]">{chat.who}</p>
          <p className="text-[0.95rem] font-semibold leading-snug">{chat.su}</p>
          <p className="mt-0.5 text-xs italic opacity-60">{chat.id}</p>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div key={`t${toast.id}`} className="drive-toast pointer-events-none absolute left-1/2 top-[40%] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-[#ff8a2a] px-5 py-2 text-center text-[#1a0d02] shadow-[0_10px_40px_rgba(255,138,42,.45)]">
          <p className="text-lg font-extrabold tracking-tight">{toast.line.su}</p>
          <p className="text-xs font-semibold italic opacity-75">{toast.line.id}</p>
        </div>
      )}

      {/* Minimap + speedometer */}
      <div className={`pointer-events-none absolute bottom-3 left-3 transition-opacity duration-500 sm:bottom-5 sm:left-5 [@media(hover:none)]:bottom-28 ${started ? "opacity-100" : "opacity-0"}`}>
        <canvas ref={map} onClick={() => { if (started && !paused && !crash) toggleMap(); }} role="button" title="Klik pikeun muka peta (M)"
          className={`h-[118px] w-[118px] cursor-pointer rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,.35)] transition hover:scale-[1.04] sm:h-[150px] sm:w-[150px] ${started ? "pointer-events-auto" : ""}`} aria-label="Peta leutik, klik pikeun muka peta gedé" />
        {started && <p className="mt-1 text-center text-[0.65rem] font-semibold opacity-70">Klik peta pikeun muka</p>}
      </div>
      {started && hud && (
        <div className="pointer-events-none absolute bottom-3 right-3 text-right sm:bottom-5 sm:right-5 [@media(hover:none)]:bottom-auto [@media(hover:none)]:top-[8.5rem]">
          <p className="font-[family-name:var(--font-plex-mono)] text-5xl font-semibold tabular-nums leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,.5)] sm:text-6xl">{hud.speed}</p>
          <p className="mt-1 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.2em] opacity-80">km/jam</p>
        </div>
      )}

      {/* Walk / buy flowers */}
      {started && hud && !crash && !mapOpen && (hud.canWalk || hud.shop) && (
        <div className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-2 [@media(hover:none)]:bottom-48">
          {hud.canWalk && (
            <button onClick={() => api.current?.toggleWalk()} className="drive-rise rounded-full bg-[#1e7bff] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(30,123,255,.45)] transition hover:brightness-110">
              {hud.onFoot ? "Naék motor (F)" : "Turun, leumpang (F)"}
            </button>
          )}
          {hud.shop && (
            <button onClick={() => api.current?.buyFlower()} className="drive-rise rounded-full bg-[#f72585] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(247,37,133,.45)] transition hover:brightness-110">
              💐 Meser kembang (E) · 10 poin
            </button>
          )}
        </div>
      )}

      {/* Touch controls */}
      {started && !paused && !crash && !mapOpen && <TouchControls input={api.current?.input} horn={() => api.current?.horn()} />}

      {/* Crash: pick how to handle it */}
      {crash && showChoices && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#0a0c12]/55 p-4 backdrop-blur-[3px]">
          <div className="drive-rise w-[min(460px,100%)] overflow-hidden rounded-3xl border-4 border-[#ffb15e] bg-[#fbf4e6] text-[#1b1d22] shadow-[0_30px_80px_rgba(0,0,0,.5)]">
            <div className="bg-[#7b2d26] px-5 py-2 text-xs font-bold uppercase tracking-[0.2em] text-[#ffd9a8]">{crash.who}</div>
            <div className="px-5 pb-5 pt-4 text-center">
              <p className="text-xl font-extrabold leading-tight">{crash.su}</p>
              <p className="mt-1 text-sm italic opacity-60">{crash.id}</p>
              <div className="mt-4 flex flex-col gap-2">
                {crash.options.map((op, i) => (
                  <button key={op.su} onClick={() => api.current?.resolveCrash(i)} className="flex items-center gap-3 rounded-2xl bg-[#8f2a22] px-3 py-2.5 text-left text-[#fbf4e6] transition hover:brightness-125 active:scale-[0.99]">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#ffc94a] font-extrabold text-[#5a1d14]">{i + 1}</span>
                    <span className="min-w-0 flex-1 leading-tight"><b className="block">{op.su}</b><span className="text-xs opacity-75">{op.id}</span></span>
                    <span className="text-xs font-bold opacity-80">{op.gamble ? "50:50" : `−${op.cost}`}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[#1b1d22]/10"><div className="drive-timer h-full bg-[#ff8a2a]" /></div>
            </div>
          </div>
        </div>
      )}

      {/* Big map: tap a street to set a destination */}
      {mapOpen && (
        <div className="absolute inset-0 flex flex-col bg-[#0a0c12]/80 p-3 backdrop-blur-md sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-lg font-extrabold tracking-tight">Peta Bandung</p>
              <p className="text-xs opacity-70">Toél jalan pikeun nandaan tujuan · <i>Ketuk jalan untuk menandai tujuan</i></p>
            </div>
            <div className="flex gap-2">
              {marked && <button onClick={() => { api.current?.clearWaypoint(); setMarked(false); }} className="rounded-full border border-[#f5f3ee]/30 px-4 py-2 text-sm font-semibold transition hover:bg-[#f5f3ee]/10">Hapus tanda</button>}
              <button onClick={toggleMap} className="rounded-full bg-[#ff8a2a] px-5 py-2 text-sm font-bold text-[#1a0d02] transition hover:brightness-110">Tutup</button>
            </div>
          </div>
          <canvas ref={bigMap} onPointerDown={mapClick} className="min-h-0 w-full flex-1 cursor-crosshair rounded-2xl touch-none" aria-label="Peta Bandung, toél pikeun nandaan tujuan" />
        </div>
      )}

      {/* Pause */}
      {paused && (
        <Overlay>
          <p className="font-[family-name:var(--font-plex-mono)] text-xs uppercase tracking-[0.3em] text-[#ffb15e]">Reureuh</p>
          <h2 className="mt-2 text-4xl font-extrabold tracking-tight">Reureuh heula, A.</h2>
          <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={() => api.current?.setPaused(false)} className="rounded-full bg-[#ff8a2a] px-7 py-3 font-bold text-[#1a0d02] transition hover:brightness-110">Teraskeun</button>
            <button onClick={() => { api.current?.reset(); api.current?.setPaused(false); }} className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10">Mimitian deui</button>
            <Link href="/games" className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10">Uih ka galéri kaulinan</Link>
          </div>
        </Overlay>
      )}

      {/* Title / loading */}
      {!started && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end bg-[linear-gradient(to_top,rgba(10,12,18,.88),rgba(10,12,18,.15)_55%,rgba(10,12,18,.35))] px-5 pb-10 text-center sm:pb-16 [@media(max-height:480px)]:pb-3">
          <div className="drive-title absolute inset-x-0 top-[14%] text-center [@media(max-height:480px)]:top-3">
            <h1 className="text-[clamp(2.2rem,10vw,8rem)] [@media(max-height:480px)]:text-[clamp(2rem,9vh,3rem)] font-extrabold leading-[0.85] tracking-[-0.05em] drop-shadow-[0_6px_40px_rgba(0,0,0,.45)]">
              NGURILINGAN<br /><span className="text-[#ff8a2a]">BANDUNG</span>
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
            <div className="drive-rise pointer-events-auto flex flex-col items-center">
              <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} />
              <button onClick={start} autoFocus className="group mt-7 rounded-full bg-[#ff8a2a] px-9 py-4 text-lg font-extrabold tracking-tight text-[#1a0d02] shadow-[0_12px_50px_rgba(255,138,42,.45)] transition hover:scale-[1.03] hover:brightness-110">
                Hayu, mangkat! <span className="inline-block transition group-hover:translate-x-1">→</span>
              </button>
              <p className="mt-5 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.16em] opacity-75 [@media(hover:none)]:hidden">W A S D / panah · Spasi rem · M peta · P reureuh · R mimitian deui</p>
              <p className="mt-5 hidden font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.16em] opacity-75 [@media(hover:none)]:block">Dorong stik ka luhur kanggo nambahan laju · geser kanggo mengkol · rem kanggo eureun</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const ARROWS: Record<DriveSign["dir"], string> = { S: "↑", L: "↰", R: "↱", U: "↶" };
const SIGN_WORD: Record<DriveSign["dir"], string> = { S: "Lempeng ka", L: "Belok kénca ka", R: "Belok katuhu ka", U: "" };
function RoadSign({ sign }: { sign: DriveSign }) {
  return (
    <div className="flex w-full items-center gap-3 rounded-xl border-2 border-[#f5f3ee] bg-[#0f7a43] px-4 py-2 shadow-[0_10px_30px_rgba(0,0,0,.35)] ring-2 ring-[#0f7a43]">
      <span className="text-3xl font-black leading-none">{ARROWS[sign.dir]}</span>
      <div className="min-w-0 flex-1 leading-tight">
        {SIGN_WORD[sign.dir] && <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] opacity-80">{SIGN_WORD[sign.dir]}</p>}
        <p className="truncate text-lg font-extrabold tracking-tight">{sign.text}</p>
      </div>
      {sign.dist > 0 && <span className="font-[family-name:var(--font-plex-mono)] text-lg font-bold tabular-nums">{sign.dist >= 1000 ? `${(sign.dist / 1000).toFixed(1)} km` : `${sign.dist} m`}</span>}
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
  return <div className="absolute inset-0 grid overflow-y-auto place-items-center bg-[#0a0c12]/60 p-5 text-center backdrop-blur-sm"><div className="drive-rise flex flex-col items-center">{children}</div></div>;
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

function TouchControls({ input, horn }: { input?: DriveInput; horn: () => void }) {
  const stick = useRef<HTMLSpanElement>(null);
  const pointer = useRef<number | null>(null);
  const power = useRef(0);
  const braking = useRef<number | null>(null);
  const clear = () => {
    pointer.current = braking.current = null;
    if (input) input.steer = input.throttle = input.brake = 0;
    if (stick.current) stick.current.style.transform = "";
  };
  useEffect(() => {
    window.addEventListener("blur", clear);
    return () => { window.removeEventListener("blur", clear); clear(); };
  }, [input]); // eslint-disable-line react-hooks/exhaustive-deps
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!input || pointer.current !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const scale = Math.max(1, Math.hypot(x,y) / 32);
    if (stick.current) stick.current.style.transform = `translate(${x/scale}px,${y/scale}px)`;
    input.steer = -Math.sign(x) * Math.min(1, Math.max(0, Math.abs(x)-4)/30);
    // Hold the centre to cruise. Push forward for extra speed, pull back to coast.
    power.current = Math.max(0, Math.min(.58, .32 - y * .008));
    input.throttle = input.brake ? 0 : power.current;
  };
  const release = (e: React.PointerEvent) => {
    if (!input) return;
    if (pointer.current === e.pointerId) {
      pointer.current = null;
      input.steer = input.throttle = 0;
      if (stick.current) stick.current.style.transform = "";
    }
    if (braking.current === e.pointerId) {
      braking.current = null;
      input.brake = 0;
      input.throttle = pointer.current === null ? 0 : power.current;
    }
  };
  const events = {onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release};
  return <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden items-end justify-between p-3 [@media(hover:none)]:flex" onContextMenu={e=>e.preventDefault()}>
    <button aria-label="Stik: tahan kanggo maju, geser kanggo mengkol" className="pointer-events-auto grid size-24 touch-none place-items-center rounded-full border border-[#ffffff66] bg-[#111824aa] shadow-inner"
      onPointerDown={e => {
        if (pointer.current !== null) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pointer.current = e.pointerId;
        move(e);
      }} onPointerMove={move} {...events}>
      <span ref={stick} className="pointer-events-none size-10 rounded-full border-2 border-[#fff6] bg-[radial-gradient(circle_at_40%_25%,#ffc178,#ed7023_68%)] shadow-lg"/>
    </button>
    <div className="pointer-events-auto flex items-end gap-2">
      <button className="h-16 touch-none rounded-full bg-[#242931] px-5 font-bold active:bg-[#943722]" onPointerDown={e => {
        if (!input || braking.current !== null) return;
        braking.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        input.brake = 1;
        input.throttle = 0;
      }} {...events}>Rem</button>
      <button className="h-16 touch-manipulation rounded-full bg-[#ff8a2a] px-4 font-bold text-[#24150d] active:scale-95" onClick={horn}>Klakson</button>
    </div>
  </div>;
}
