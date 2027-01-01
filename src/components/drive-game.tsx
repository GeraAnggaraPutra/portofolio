"use client";

import Link from "next/link";
import { Cloud, CloudRain, Headphones, Sun } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DriveApi, DriveCrash, DriveHud, DriveInput, DriveSign, TimeKey, WeatherKey } from "@/lib/drive-engine";
import { GFX_KEYS, isLite, type GfxKey } from "@/lib/drive-gfx";
import type { Line } from "@/lib/drive-lines";
import { loadSave, PAINTS, rankOf, RANKS, type Save } from "@/lib/drive-progress";

const tracks = [
  {src:"/drive/senja.mp3",title:"Senja Bandung"},
  {src:"/drive/braga.mp3",title:"Peuting di Braga"},
  {src:"/drive/dago.mp3",title:"Isuk di Dago"},
];

const TIMES: [TimeKey, string][] = [["pagi", "Isuk"], ["siang", "Beurang"], ["sore", "Sore"], ["malam", "Peuting"]];
const WEATHERS: [WeatherKey, string][] = [["cerah", "Caang"], ["berawan", "Mendung"], ["hujan", "Hujan"]];

const GFX: [GfxKey, string, string][] = [
  ["auto", "Otomatis", "Nyaluyukeun sorangan kana HP. Menyesuaikan sendiri dengan HP-mu."],
  ["hemat", "Hémat", "Paling énténg, kanggo HP kentang. Tanpa bayangan."],
  ["sedang", "Sedeng", "Gambar seukeut jeung bayangan. Pas untuk kebanyakan HP."],
  ["tinggi", "Luhur", "Tambah cahaya ngempur, sinar panonpoé, pantulan. Untuk HP kencang."],
  ["ultra", "Ultra", "Kota lengkep jeung sadaya éfék. Berat, untuk HP flagship atau laptop."],
];
const isTouch = () => matchMedia("(hover: none), (max-width: 760px)").matches;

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
  const startedRef = useRef(false);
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
  const [shot, setShot] = useState<string | null>(null);
  const snap = (side: "north" | "south") => { const url = api.current?.photo(side); if (url) { setShot(url); api.current?.setHold(true); } };
  const closeShot = () => { setShot(null); api.current?.setHold(false); };
  const [saved, setSaved] = useState<Save | null>(null);
  useEffect(() => setSaved(loadSave()), []);
  const save = hud && started ? hud.save : saved;
  const [feel, setFeel] = useState(FEELS[0][0]);
  useEffect(() => { try { const v = localStorage.getItem("drive-steer"); if (v && FEELS.some(f => f[0] === v)) setFeel(v); } catch { /* storage blocked */ } }, []);
  useEffect(() => { if (ready) api.current?.setSteer(FEELS.find(f => f[0] === feel)![2]); }, [feel, ready]);
  const pickFeel = (v: string) => { setFeel(v); try { localStorage.setItem("drive-steer", v); } catch { /* storage blocked */ } };
  const bigMap = useRef<HTMLCanvasElement>(null);

  // Graphics preset: most of it switches live, but a lighter or fuller city has to be built again, in place.
  const [gfx, setGfx] = useState<GfxKey | null>(null);
  const wanted = useRef<GfxKey | null>(null); // the latest pick, which may land while a city is still being built
  const [lite, setLite] = useState<boolean | null>(null);
  const resume = useRef<{ at: ReturnType<DriveApi["where"]>; time: TimeKey; weather: WeatherKey; sound: boolean } | null>(null);
  useEffect(() => {
    let k: GfxKey = "auto"; try { const v = localStorage.getItem("drive-gfx") as GfxKey; if (GFX_KEYS.includes(v)) k = v; } catch { /* storage blocked */ }
    setGfx(k); setLite(isLite(k, isTouch()));
  }, []);
  const pickGfx = (k: GfxKey) => {
    setGfx(k); wanted.current = k; try { localStorage.setItem("drive-gfx", k); } catch { /* storage blocked */ }
    const next = isLite(k, isTouch());
    if (next === lite) { api.current?.setGfx(k); return; }
    if (api.current) resume.current = { at: api.current.where(), time, weather, sound };
    setReady(false); setLoad({ p: 0, label: "Ngawangun deui dayeuh…" }); setLite(next);
  };

  useEffect(() => {
    if (lite === null || !gfx) return;
    let dead = false;
    let made: DriveApi | null = null;
    const back = resume.current;
    import("@/lib/drive-engine")
      .then(m => m.createDrive({
        host: host.current!, minimap: map.current!, time: back?.time ?? "sore", weather: back?.weather ?? "cerah", gfx, at: back?.at,
        onHud: h => { if (!dead) setHud(h); }, onProgress: (p, label) => { if (!dead) setLoad({ p, label }); }, onPause: p => { if (!dead) setPaused(p); }, onCrash: c => { if (!dead) setCrash(c); },
      }))
      .then(a => { made = a; if (dead) { a.dispose(); return; } api.current = a; if (wanted.current && wanted.current !== gfx) a.setGfx(wanted.current); if (back && startedRef.current) { a.setSound(back.sound); a.start(); a.setPaused(true); } setReady(true); })
      .catch(err => { console.error(err); if (!dead) setFailed(true); });
    return () => { dead = true; made?.dispose(); api.current = null; };
    // `gfx` is read once here: later changes go through setGfx, or through `lite` when the city itself differs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lite]);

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
        if (c.width !== Math.round(r.width * d) || c.height !== Math.round(r.height * d)) { c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); }
        api.current?.drawMap(c);
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [mapOpen]);

  const player = useRef<HTMLAudioElement>(null);
  const [music, setMusic] = useState(false);
  const [track, setTrack] = useState(tracks[0].src);
  const local = track.startsWith("blob:");
  const nextTrack = () => setTrack(tracks[(tracks.findIndex(t=>t.src===track)+1)%tracks.length].src);
  useEffect(() => () => {
    if (track.startsWith("blob:")) URL.revokeObjectURL(track);
  }, [track]);
  useEffect(() => {
    const el = player.current;
    if (!el) return;
    el.volume = .42;
    if (music && started && !paused && !crash) {
      void el.play().catch(error => { if (error.name !== "AbortError") setMusic(false); });
    } else el.pause();
    return () => el.pause();
  }, [music, started, paused, crash, track]);
  useEffect(() => {
    if (!started || paused || crash) return;
    const pause = () => {
      player.current?.pause();
      api.current?.setHold(false);
      setMapOpen(false);
      api.current?.setPaused(true);
    };
    const visibility = () => { if (document.hidden) pause(); };
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [started, paused, crash]);
  const start = () => { api.current?.start(); startedRef.current = true; setStarted(true); };
  const pickTime = (t: TimeKey) => { setTime(t); api.current?.setTime(t); };
  const WeatherIcon = weather === "cerah" ? Sun : weather === "hujan" ? CloudRain : Cloud;
  const pickWeather = (w: WeatherKey) => { setWeather(w); api.current?.setWeather(w); };
  const toggleWide = () => { setWide(v => { api.current?.setWide(!v); return !v; }); };
  const toggleSound = () => { setSound(v => { api.current?.setSound(!v); return !v; }); };
  function toggleMap() { setMapOpen(v => { api.current?.setHold(!v); if (!v) setMarked(!!hud?.waypoint); return !v; }); }
  const fingers = useRef(new Map<number, { x:number; y:number }>());
  const moved = useRef(false);
  const zoom = (factor:number) => api.current?.mapView(factor, .5, .5, 0, 0);
  const panMap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const points = fingers.current;
    const old = points.get(e.pointerId);
    if (!old) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX-old.x, dy = e.clientY-old.y;
    if (!moved.current && Math.hypot(dx,dy)<5) return;
    moved.current = true;
    const other = Array.from(points.entries()).find(([id])=>id!==e.pointerId)?.[1];
    const x = other ? (old.x+other.x)/2 : old.x;
    const y = other ? (old.y+other.y)/2 : old.y;
    const factor = other ? Math.max(1,Math.hypot(e.clientX-other.x,e.clientY-other.y))/Math.max(1,Math.hypot(old.x-other.x,old.y-other.y)) : 1;
    api.current?.mapView(factor,(x-rect.left)/rect.width,(y-rect.top)/rect.height,dx/rect.width/points.size,dy/rect.height/points.size);
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  };
  const mapClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget, r = c.getBoundingClientRect();
    api.current?.mapClick(c, (e.clientX - r.left) * (c.width / r.width), (e.clientY - r.top) * (c.height / r.height));
    setMarked(true);
  };

  return (
    <div className="fixed inset-0 z-[5] select-none overflow-hidden bg-[#0d1016] font-[family-name:var(--font-manrope)] text-[#f5f3ee]">
      <audio ref={player} src={track} loop={local} onEnded={nextTrack} preload="none" />
      <div ref={host} className="absolute inset-0 touch-none" tabIndex={-1} aria-label="Ngurilingan Bandung, game naék motor 3D" role="application" />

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
            <div className="hidden min-[410px]:block"><Chip><b className="font-[family-name:var(--font-plex-mono)] tabular-nums text-[#ffb15e]">{hud.points}</b> <span className="text-xs opacity-70">poin</span></Chip></div>
            <button aria-label="TWS" aria-pressed={music} onClick={()=>setMusic(v=>!v)}
              className="pointer-events-auto grid size-10 place-items-center rounded-full bg-[#0d1016]/70 aria-pressed:bg-[#ff8a2a] aria-pressed:text-black">
              <Headphones size={18}/>
            </button>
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
          {chat && !crash && (
            <div className="mr-20 max-w-[calc(100%-5rem)] rounded-xl bg-[#f5f3ee] px-3 py-2 text-xs text-[#14161b] min-[1320px]:hidden">
              <p className="font-semibold"><b className="text-[#0f7a43]">{chat.who} · </b>{chat.su}</p>
              <p className="italic opacity-70">{chat.id}</p>
            </div>
          )}
          <div className={`${chat && !crash ? "hidden min-[1320px]:flex" : "flex"} max-w-full items-center gap-3 rounded-2xl bg-[#0d1016]/60 px-4 py-2 backdrop-blur-md [@media(hover:none)]:mr-20 [@media(hover:none)]:max-w-[calc(100%-5rem)]`}>
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#ff8a2a] text-xs font-bold text-[#1a0d02]">!</span>
            <div className="min-w-0 leading-tight">
              <p className="flex items-center gap-2 text-sm font-bold"><span className="truncate">{hud.mission.su}</span>
                <span className={`shrink-0 font-[family-name:var(--font-plex-mono)] text-xs tabular-nums ${hud.left > 0 ? "text-[#ffd27a]" : "opacity-50"}`} title="Sésa waktu pikeun tilu béntang">★★★ {hud.left > 0 ? `${Math.floor(hud.left / 60)}:${String(hud.left % 60).padStart(2, "0")}` : "béak"}</span>
                {hud.combo > 1 && <span className="shrink-0 rounded-full bg-[#ff8a2a] px-1.5 text-xs text-[#1a0d02]" title="Runtuyan tanpa nabrak">×{hud.combo}</span>}</p>
              <p className="truncate text-[0.72rem] italic opacity-70">{hud.mission.id} · {hud.distance} m{hud.waypoint ? " · tanda aktif" : ""}</p>
            </div>
          </div>
        </div>
      )}

      {/* People talking */}
      {started && chat && !crash && (
        <div key={`c${hud?.chatId}`} className="drive-rise hidden min-[1320px]:block pointer-events-none absolute left-3 top-[9.5rem] max-w-[min(340px,calc(100vw-1.5rem))] rounded-2xl bg-[#f5f3ee] px-4 py-3 text-[#14161b] shadow-[0_12px_40px_rgba(0,0,0,.35)] sm:left-5 sm:top-24">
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
      <div className={`pointer-events-none absolute bottom-3 left-3 transition-opacity duration-500 sm:bottom-5 sm:left-5 [@media(hover:none)]:bottom-40 ${started ? "opacity-100" : "opacity-0"}`}>
        <canvas ref={map} onClick={() => { if (started && !paused && !crash) toggleMap(); }} role="button" title="Klik pikeun muka peta (M)"
          className={`h-[118px] w-[118px] cursor-pointer rounded-2xl shadow-[0_10px_30px_rgba(0,0,0,.35)] transition hover:scale-[1.04] sm:h-[150px] sm:w-[150px] ${started ? "pointer-events-auto" : ""}`} aria-label="Peta leutik, klik pikeun muka peta gedé" />
        {started && <p className="mt-1 text-center text-[0.65rem] font-semibold opacity-70">Klik peta pikeun muka</p>}
      </div>
      {started && hud && (
        <div className="pointer-events-none absolute bottom-3 right-3 text-right sm:bottom-5 sm:right-5 [@media(hover:none)]:bottom-auto [@media(hover:none)]:top-[8.5rem]">
          <p className="font-[family-name:var(--font-plex-mono)] text-5xl font-semibold tabular-nums leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,.5)] sm:text-6xl">{hud.speed}</p>
          <p className="mt-1 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.2em] opacity-80">km/jam</p>
          <p className="text-xs min-[410px]:hidden">{hud.points} poin</p>
        </div>
      )}

      {/* Walk / buy flowers */}
      {started && hud && !crash && !mapOpen && !shot && (hud.canWalk || hud.shop || hud.photo) && (
        <div className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-2 whitespace-nowrap [@media(hover:none)]:bottom-36 [@media(hover:none)]:left-auto [@media(hover:none)]:right-3 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:flex-col [@media(hover:none)]:items-end">
          {hud.canWalk && (
            <button onClick={() => api.current?.toggleWalk()} className="drive-rise rounded-full bg-[#1e7bff] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(30,123,255,.45)] transition hover:brightness-110">
              {hud.onFoot ? "Naék motor (F)" : "Turun, leumpang (F)"}
            </button>
          )}
          {hud.photo && ([["north", "Dinding Pidi Baiq", "kalér"], ["south", "Dinding Brouwer", "kidul"]] as const).map(([side, name, dir]) => (
            <button key={side} onClick={() => snap(side)} className="drive-rise rounded-2xl bg-[#f5f3ee] px-4 py-2 text-left text-sm font-extrabold leading-tight text-[#14161b] shadow-[0_10px_30px_rgba(0,0,0,.4)] transition hover:brightness-95">
              📸 {name}<span className="block text-[0.65rem] font-semibold opacity-60">Poto di sisi {dir}</span>
            </button>
          ))}
          {hud.shop && (
            <button onClick={() => api.current?.buyFlower()} className="drive-rise rounded-full bg-[#f72585] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(247,37,133,.45)] transition hover:brightness-110">
              💐 Meser kembang (E) · 10 poin
            </button>
          )}
        </div>
      )}

      {/* Photo from under the JPO */}
      {shot && (
        <div role="dialog" aria-modal="true" aria-label="Poto JPO Asia Afrika" className="absolute inset-0 z-30 grid place-items-center overflow-y-auto bg-[#0a0c12]/80 p-4 backdrop-blur-sm">
          <div className="drive-rise flex w-[min(860px,100%)] flex-col items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made on the spot */}
            <img src={shot} alt="Poto anjeun di handapeun JPO Asia Afrika" className="max-h-[72dvh] w-auto max-w-full -rotate-1 rounded-sm shadow-[0_30px_80px_rgba(0,0,0,.6)]" />
            <div className="flex flex-wrap justify-center gap-3">
              <a href={shot} download="jpo-asia-afrika.jpg" className="rounded-full bg-[#ff8a2a] px-6 py-3 font-bold text-[#1a0d02] transition hover:brightness-110">Simpen poto</a>
              <button autoFocus onClick={closeShot} className="rounded-full border border-[#f5f3ee]/40 px-6 py-3 font-semibold text-[#f5f3ee] transition hover:bg-[#f5f3ee]/10">Teraskeun</button>
            </div>
          </div>
        </div>
      )}

      {/* Touch controls */}
      {started && !paused && !crash && !mapOpen && !shot && <TouchControls input={api.current?.input} horn={() => api.current?.horn()} />}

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
        <div className="absolute inset-0 z-20 bg-[#eef0ea] text-[#14161b]">
          <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2 sm:inset-x-5 sm:top-5">
            <div className="rounded-2xl bg-[#ffffff] px-4 py-2 shadow-[0_6px_24px_rgba(0,0,0,.22)]">
              <p className="font-extrabold leading-tight tracking-tight">Peta Bandung</p>
              <p className="text-xs opacity-70">{marked ? "Tujuan tos ditandaan" : "Toél jalan pikeun nandaan"}</p>
            </div>
            <button onClick={toggleMap} className="pointer-events-auto h-11 rounded-full bg-[#14161b] px-5 text-sm font-bold text-[#ffffff] shadow-[0_6px_24px_rgba(0,0,0,.3)] transition hover:brightness-150">Tutup</button>
          </div>
          <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col divide-y divide-[#14161b]/10 rounded-2xl bg-[#ffffff] text-xl font-bold shadow-[0_6px_24px_rgba(0,0,0,.22)] sm:right-5">
            <button className="size-11" aria-label="Zoom in" onClick={()=>zoom(1.6)}>+</button>
            <button className="size-11" aria-label="Zoom out" onClick={()=>zoom(1/1.6)}>−</button>
            <button className="size-11" aria-label="Reset map" onClick={()=>zoom(0)}>⟲</button>
          </div>
          {marked && (
            <div className="drive-rise pointer-events-none absolute inset-x-3 bottom-4 z-10 flex flex-wrap justify-center gap-2 sm:bottom-6">
              <button onClick={() => { if (api.current?.spawnAt()) { setMarked(false); toggleMap(); } }} className="pointer-events-auto rounded-full bg-[#e63946] px-6 py-3 text-sm font-extrabold text-[#ffffff] shadow-[0_8px_26px_rgba(230,57,70,.45)] transition hover:brightness-110">Spawn di dieu</button>
              <button onClick={toggleMap} className="pointer-events-auto rounded-full bg-[#1e7bff] px-6 py-3 text-sm font-extrabold text-[#ffffff] shadow-[0_8px_26px_rgba(30,123,255,.4)] transition hover:brightness-110">Tuturkeun jalurna</button>
              <button onClick={() => { api.current?.clearWaypoint(); setMarked(false); }} className="pointer-events-auto rounded-full bg-[#ffffff] px-5 py-3 text-sm font-bold shadow-[0_6px_24px_rgba(0,0,0,.22)] transition hover:bg-[#f0f0f0]">Hapus tanda</button>
            </div>
          )}
          <canvas ref={bigMap}
            onPointerDown={e=>{
              e.currentTarget.setPointerCapture(e.pointerId);
              moved.current=fingers.current.size>0;
              fingers.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
            }}
            onPointerMove={panMap}
            onLostPointerCapture={e=>fingers.current.delete(e.pointerId)}
            onPointerCancel={e=>fingers.current.delete(e.pointerId)}
            onPointerUp={e=>{if(fingers.current.delete(e.pointerId) && !moved.current)mapClick(e);}}
            onWheel={e=>{
              const rect=e.currentTarget.getBoundingClientRect();
              api.current?.mapView(Math.exp(-e.deltaY*.002),(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height,0,0);
            }} className="absolute inset-0 h-full w-full cursor-crosshair touch-none" aria-label="Peta Bandung, toél pikeun nandaan tujuan" />
        </div>
      )}

      {/* Pause */}
      {paused && (
        <Overlay>
          <p className="font-[family-name:var(--font-plex-mono)] text-xs uppercase tracking-[0.3em] text-[#ffb15e]">Reureuh</p>
          <h2 className="mt-2 text-4xl font-extrabold tracking-tight">Reureuh heula, A.</h2>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-sm">
            <button aria-pressed={music} onClick={()=>setMusic(v=>!v)} className="rounded-full border border-white/30 px-4 py-2">TWS {music ? "On" : "Off"}</button>
            <select aria-label="Pilih musik" value={track} onChange={e=>{setTrack(e.target.value);setMusic(true);}}
              className="max-w-44 rounded-full bg-[#232936] px-3 py-2 text-sm text-[#fff]">
              {local && <option value={track}>Lagu lokal</option>}
              {tracks.map(t=><option key={t.src} value={t.src}>{t.title}</option>)}
            </select>
            <label className="cursor-pointer underline focus-within:outline">Pilih lagu lokal
              <input type="file" accept="audio/*" className="sr-only" onChange={e=>{
                const file=e.target.files?.[0];
                if(file){ setTrack(URL.createObjectURL(file)); setMusic(true); }
              }}/>
            </label>

          </div>
          {save && <Progress save={save} places={api.current?.places ?? []} onPaint={i => { api.current?.setPaint(i); setHud(h => h && { ...h, save: { ...h.save, paint: i } }); }} />}
          <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} feel={feel} onFeel={pickFeel} gfx={gfx ?? "auto"} onGfx={pickGfx} />
          {!ready && <p role="status" className="mt-6 text-sm font-semibold text-[#ffb15e]">{load.label} {Math.round(load.p * 100)}%</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button disabled={!ready} onClick={() => api.current?.setPaused(false)} className="rounded-full bg-[#ff8a2a] px-7 py-3 font-bold text-[#1a0d02] transition hover:brightness-110 disabled:opacity-40">Teraskeun</button>
            <button disabled={!ready} onClick={() => { api.current?.reset(); api.current?.setPaused(false); }} className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10 disabled:opacity-40">Mimitian deui</button>
            <Link href="/games" className="rounded-full border border-[#f5f3ee]/30 px-6 py-3 font-semibold transition hover:bg-[#f5f3ee]/10">Kaluar · Galéri kaulinan</Link>
          </div>
          <p className="mt-6 text-[0.65rem] opacity-50">Kredit data jalan: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a> (ODbL)</p>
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
              {save && save.xp > 0 && <p className="text-sm font-semibold">{RANKS[rankOf(save.xp)].name} · <span className="text-[#ffb15e]">{save.points} poin</span> · {save.trips} anteuran · {save.stamps.length} cap</p>}
              <Settings time={time} weather={weather} onTime={pickTime} onWeather={pickWeather} feel={feel} onFeel={pickFeel} gfx={gfx ?? "auto"} onGfx={pickGfx} />
              <button onClick={start} autoFocus className="group mt-7 rounded-full bg-[#ff8a2a] px-9 py-4 text-lg font-extrabold tracking-tight text-[#1a0d02] shadow-[0_12px_50px_rgba(255,138,42,.45)] transition hover:scale-[1.03] hover:brightness-110">
                Hayu, mangkat! <span className="inline-block transition group-hover:translate-x-1">→</span>
              </button>
              <p className="mt-5 font-[family-name:var(--font-plex-mono)] text-[0.7rem] uppercase tracking-[0.16em] opacity-75 [@media(hover:none)]:hidden">W A S D / panah · Spasi rem · M peta · H klakson · P reureuh · R mimitian deui</p>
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

/** Rank, paint shop and the city stamp book, shown while resting. */
function Progress({ save, places, onPaint }: { save: Save; places: string[]; onPaint(i: number): void }) {
  const rank = rankOf(save.xp), next = RANKS[rank + 1], done = next ? (save.xp - RANKS[rank].at) / (next.at - RANKS[rank].at) : 1;
  return (
    <div className="mt-5 w-[min(560px,calc(100vw-2.5rem))] rounded-2xl bg-[#0d1016]/60 p-4 text-left">
      <div className="flex items-baseline justify-between gap-3"><b className="text-lg tracking-tight">{RANKS[rank].name}</b><span className="text-xs opacity-75">{next ? `${next.at - save.xp} deui ka ${next.name}` : "Pangkat pangluhurna"} · {save.trips} anteuran</span></div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#f5f3ee]/15"><div className="h-full bg-[#ff8a2a]" style={{ width: `${Math.min(1, done) * 100}%` }} /></div>
      <div role="radiogroup" aria-label="Warna motor" className="mt-3 flex flex-wrap items-center gap-2 text-xs"><span className="mr-1 opacity-75">Warna motor</span>
        {PAINTS.map(([name, hex], i) => (
          <button key={name} role="radio" aria-checked={save.paint === i} aria-label={i > rank ? `${name}, kabuka di pangkat ${RANKS[i].name}` : name} title={i > rank ? `Kabuka di pangkat ${RANKS[i].name}` : name} disabled={i > rank} onClick={() => onPaint(i)}
            className="grid size-9 place-items-center rounded-full border-2 border-[#f5f3ee]/25 text-[0.7rem] aria-checked:border-[#ffb15e] disabled:opacity-35" style={{ background: hex }}>{i > rank ? "🔒" : ""}</button>
        ))}
      </div>
      <p className="mt-3 text-xs opacity-75">Buku cap · {save.stamps.length}/{places.length}</p>
      <ul className="mt-1.5 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto text-[0.68rem] font-semibold">
        {places.map(n => { const got = save.stamps.includes(n); return <li key={n} className={`rounded-full px-2 py-0.5 ${got ? "bg-[#ffb15e] text-[#1a0d02]" : "border border-[#f5f3ee]/20 opacity-55"}`}>{got ? "✓ " : ""}{n}</li>; })}
      </ul>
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
  return <div className="absolute inset-0 z-30 grid overflow-y-auto place-items-center bg-[#0a0c12]/60 p-5 text-center backdrop-blur-sm"><div className="drive-rise flex flex-col items-center">{children}</div></div>;
}
function Segmented<T extends string>({ label, value, items, onPick }: { label: string; value: T; items: [T, string][]; onPick(v: T): void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-[#0d1016]/55 p-1 backdrop-blur-md">
      {items.map(([k, text]) => (
        <button key={k} role="radio" aria-checked={value === k} onClick={() => onPick(k)}
          className={`rounded-full px-2.5 py-1.5 text-[0.8rem] sm:px-3.5 sm:text-sm font-semibold transition ${value === k ? "bg-[#f5f3ee] text-[#111]" : "opacity-80 hover:opacity-100"}`}>{text}</button>
      ))}
    </div>
  );
}
function Settings(p: { time: TimeKey; weather: WeatherKey; onTime(t: TimeKey): void; onWeather(w: WeatherKey): void; feel: string; onFeel(v: string): void; gfx: GfxKey; onGfx(k: GfxKey): void }) {
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-2">
      <Segmented label="Waktu" value={p.time} items={TIMES} onPick={p.onTime} />
      <Segmented label="Cuaca" value={p.weather} items={WEATHERS} onPick={p.onWeather} />
      <div className="hidden w-full items-center justify-center gap-2 text-xs font-semibold [@media(hover:none)]:flex"><span className="opacity-75">Kemudi</span>
        <Segmented label="Sensitivitas kemudi" value={p.feel} items={FEELS.map(([k, t]) => [k, t] as [string, string])} onPick={p.onFeel} /></div>
      <div className="flex w-full flex-col items-center gap-1.5 text-xs font-semibold"><span className="opacity-75">Grafis</span>
        <Segmented label="Grafis" value={p.gfx} items={GFX.map(([k, t]) => [k, t] as [GfxKey, string])} onPick={p.onGfx} />
        <span className="max-w-xs text-balance font-normal opacity-75">{GFX.find(g => g[0] === p.gfx)![2]}</span></div>
    </div>
  );
}

/** Steering feel on touch screens; the gain goes to the engine, the choice stays on the device. */
const FEELS: [string, string, number][] = [["leuleus", "Leuleus", .6], ["sedeng", "Sedeng", .78], ["gesit", "Gesit", 1]];
const RADIUS = 54, DEAD = 7;

function TouchControls({ input, horn }: { input?: DriveInput; horn: () => void }) {
  const zone = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLSpanElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const pointer = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const power = useRef(0);
  const braking = useRef<number | null>(null);
  const rest = () => {
    if (base.current) { base.current.style.transform = ""; base.current.style.opacity = ""; }
    if (knob.current) knob.current.style.transform = "";
  };
  const clear = () => {
    pointer.current = braking.current = null;
    if (input) input.steer = input.throttle = input.brake = 0;
    rest();
  };
  useEffect(() => {
    window.addEventListener("blur", clear);
    return () => { window.removeEventListener("blur", clear); clear(); };
  }, [input]); // eslint-disable-line react-hooks/exhaustive-deps
  const past = (v: number) => Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - DEAD) / (RADIUS - DEAD));
  const move = (e: React.PointerEvent) => {
    if (!input || pointer.current !== e.pointerId) return;
    let x = e.clientX - origin.current.x, y = e.clientY - origin.current.y;
    const over = Math.hypot(x, y) / RADIUS;
    if (over > 1) { x /= over; y /= over; }
    if (knob.current) knob.current.style.transform = `translate(${x}px,${y}px)`;
    input.steer = -past(x);
    // Resting the thumb cruises. Forward adds speed, back coasts; a dead band keeps steering from changing it.
    const push = -past(y);
    power.current = push > 0 ? .32 + push * .46 : Math.max(0, .32 * (1 + push * 1.3));
    input.throttle = input.brake ? 0 : power.current;
  };
  const release = (e: React.PointerEvent) => {
    if (!input) return;
    if (pointer.current === e.pointerId) { pointer.current = null; input.steer = input.throttle = 0; rest(); }
    if (braking.current === e.pointerId) {
      braking.current = null;
      input.brake = 0;
      input.throttle = pointer.current === null ? 0 : power.current;
    }
  };
  const events = { onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release };
  return <div className="pointer-events-none absolute inset-x-0 bottom-0 hidden items-end justify-between [@media(hover:none)]:flex" onContextMenu={e => e.preventDefault()}>
    {/* The stick appears under the thumb anywhere in this zone, so there is nothing to aim for. */}
    <div ref={zone} role="group" aria-label="Stik: tahan kanggo maju, geser kanggo mengkol" className="pointer-events-auto relative h-40 w-[56%] touch-none"
      onPointerDown={e => {
        if (pointer.current !== null) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        pointer.current = e.pointerId;
        const r = e.currentTarget.getBoundingClientRect(), pad = RADIUS + 8;
        const x = Math.max(r.left + pad, Math.min(r.right - pad, e.clientX)), y = Math.max(r.top + pad, Math.min(r.bottom - pad, e.clientY));
        // Anchor to the thumb itself, so the first touch never steers.
        origin.current = { x: e.clientX, y: e.clientY };
        if (base.current) { base.current.style.transform = `translate(${x - r.left - 76}px,${y - r.bottom + 76}px)`; base.current.style.opacity = "1"; }
        move(e);
      }} onPointerMove={move} {...events}>
      <span ref={base} className="pointer-events-none absolute bottom-5 left-5 grid size-28 place-items-center rounded-full border border-[#ffffff55] bg-[#11182499] opacity-70 shadow-inner transition-opacity">
        <span className="absolute left-2 text-xs opacity-50">◀</span><span className="absolute right-2 text-xs opacity-50">▶</span><span className="absolute top-1.5 text-xs opacity-50">▲</span>
        <span ref={knob} className="size-12 rounded-full border-2 border-[#fff6] bg-[radial-gradient(circle_at_40%_25%,#ffc178,#ed7023_68%)] shadow-lg" />
      </span>
    </div>
    <div className="pointer-events-auto flex items-end gap-2 p-4 pb-6">
      <button aria-label="Klakson" className="grid size-14 touch-manipulation select-none place-items-center rounded-full bg-[#ff8a2a] text-xl font-bold text-[#24150d] active:scale-95" onClick={horn}>📣</button>
      <button className="size-20 touch-none select-none rounded-full border border-[#ffffff33] bg-[#242931dd] text-base font-extrabold active:bg-[#943722]" onPointerDown={e => {
        if (!input || braking.current !== null) return;
        braking.current = e.pointerId;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
        input.brake = 1;
        input.throttle = 0;
      }} {...events}>REM</button>
    </div>
  </div>;
}
