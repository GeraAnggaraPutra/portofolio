"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  Compass,
  Crosshair,
  Droplets,
  Flag,
  Leaf,
  Pause,
  Play,
  RotateCcw,
  Waves,
  Volume2,
  VolumeX,
  Feather,
  Sprout,
  Shield,
} from "lucide-react";
import {
  actionLabel,
  advance,
  clamp,
  distance,
  newRun,
  objective,
  steerTo,
  beginAction,
  lakeWind,
  lightingThreshold,
  techniques,
  triggerTechnique,
  strokeMeter,
  worlds,
  type Direction,
  type Run,
} from "@/lib/game-rules";
import { cameraFor, loadArtwork, paint } from "@/lib/arcade-painter";
import { createPondSurface } from "@/lib/pond-surface";
import { createArcadeSound } from "@/lib/arcade-sound";
import styles from "./game-arcade.module.css";
import { PlanetObservatory } from "./planet-observatory";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { HoverScramble } from "./scramble-text";

const icons = [Waves, Flag, Leaf, Compass];
const directions = { up: ArrowUp, left: ArrowLeft, down: ArrowDown, right: ArrowRight };
const keys: Record<string, Direction> = {
  ArrowUp: "up",
  w: "up",
  ArrowDown: "down",
  s: "down",
  ArrowLeft: "left",
  a: "left",
  ArrowRight: "right",
  d: "right",
};
type Mode = "menu" | "loading" | "playing" | "paused" | "ended" | "error";
type World = (typeof worlds)[number];
function readHud(world: World, run: Run) {
  const target = objective(world, run);
  const near = distance(run.position, target) <= world.reach;
  const dx = target.x - run.position.x,
    dy = target.y - run.position.y;
  const bearing = near
    ? "In range"
    : [dy < -19 ? "north" : dy > 19 ? "south" : "", dx < -19 ? "west" : dx > 19 ? "east" : ""].join("");
  return {
    cooldown: Math.max(0, run.readyAt - run.time),
    maneuver: !!run.maneuver,
    notice: run.notice && run.notice.until > run.time ? run.notice.text : "",
    timedStroke: strokeMeter(run.time),
    done: run.visited.filter(Boolean).length,
    near,
    wind: lakeWind(run.time),
    bearing,
    target: target.name,
    amount: run.water,
    fuel: Math.ceil(run.fuel),
    shields: run.shields,
    message: run.message,
    action: actionLabel(world, run),
    charge: run.progress === null ? null : Math.round((run.progress / world.duration) * 100),
  };
}
function GameSession({ world, run }: { world: World; run: Run }) {
  const [mode, setMode] = useState<Mode>(run.finish ? "ended" : "menu");
  const [hud, setHud] = useState(() => readHud(world, run));
  const canvas = useRef<HTMLCanvasElement>(null);
  const waterCanvas = useRef<HTMLCanvasElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const sound = useRef<ReturnType<typeof createArcadeSound> | null>(null);
  const [audible, setAudible] = useState(false);
  const replayStart = useRef(0);
  const technique = techniques[world.id];
  const TechniqueIcon = { koi: Feather, boat: Waves, drone: Sprout, ship: Shield }[world.id];
  const artwork = useRef<Awaited<ReturnType<typeof loadArtwork>> | null>(null);
  const pendingArtwork = useRef<ReturnType<typeof loadArtwork> | null>(null);
  const fetchArt = useCallback(() => {
    return (pendingArtwork.current ??= loadArtwork(world).catch((error) => {
      pendingArtwork.current = null;
      throw error;
    }));
  }, [world]);
  const held = useRef(new Set<Direction>());
  const taps = useRef<Partial<Record<Direction, number>>>({});
  const clear = useCallback(() => {
    held.current.clear();
    taps.current = {};
  }, []);
  const focusScene = () => canvas.current?.focus({ preventScroll: true });
  function engage() {
    clear();
    if (sound.current) void sound.current.resume().catch(() => {});
    if (!artwork.current) {
      setMode("loading");
      return;
    }
    setMode("playing");
    focusScene();
  }
  function restart() {
    replayStart.current = (replayStart.current + 1) % world.sites.length;
    Object.assign(run, newRun(world));
    run.current = replayStart.current;
    setHud(readHud(world, run));
    engage();
  }
  function perform() {
    if (mode !== "playing") return;
    const before = run.maneuver;
    triggerTechnique(world, run);
    if (run.maneuver !== before) sound.current?.cue(false);
    setHud(readHud(world, run));
  }
  async function toggleAudio() {
    if (sound.current) {
      sound.current.dispose();
      sound.current = null;
      setAudible(false);
      return;
    }
    try {
      const track = createArcadeSound(world.id);
      sound.current = track;
      await track.resume();
      if (sound.current === track) setAudible(true);
    } catch {
      sound.current?.dispose();
      sound.current = null;
      setAudible(false);
    }
  }
  useEffect(
    () => () => {
      sound.current?.dispose();
      sound.current = null;
    },
    [],
  );
  function act() {
    if (mode !== "playing") return;
    beginAction(world, run);
    setHud(readHud(world, run));
  }
  useEffect(() => {
    if (mode !== "loading") return;
    let cancelled = false;
    fetchArt()
      .then((images) => {
        if (cancelled) return;
        artwork.current = images;
        setMode("playing");
        canvas.current?.focus({ preventScroll: true });
      })
      .catch(() => {
        if (!cancelled) setMode("error");
      });
    return () => {
      cancelled = true;
    };
  }, [fetchArt, mode]);
  // Run a separate, silent demonstration only while the opening card is in view.
  useEffect(() => {
    const surface = canvas.current,
      motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mode !== "menu" || !surface || run.time > 0) return;
    const demo = newRun(world);
    let frame = 0,
      last = 0,
      visible = false,
      disposed = false;
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
    function tick(now: number) {
      if (!surface || !artwork.current || disposed) return;
      if (!last || now - last >= 55) {
        const dt = last ? Math.min(0.09, (now - last) / 1000) : 0;
        last = now;
        const t = demo.time;
        steerTo(world, demo, {
          x: world.spawn.x + 90 * Math.cos(t * 0.38),
          y: world.spawn.y + 24 * Math.sin(t * 0.6),
        });
        advance(world, demo, { x: 0, y: 0 }, dt);
        if (demo.finish) Object.assign(demo, newRun(world));
        const width = surface.clientWidth,
          height = surface.clientHeight;
        if (width && height) {
          if (surface.width !== width || surface.height !== height) {
            surface.width = width;
            surface.height = height;
          }
          const ctx = surface.getContext("2d", { alpha: world.id === "koi" });
          if (ctx) paint(ctx, width, height, world, demo, artwork.current, false);
        }
      }
      frame = requestAnimationFrame(tick);
    }
    async function sync() {
      if (!visible || motion.matches || document.hidden) {
        stop();
        return;
      }
      try {
        const images = await fetchArt();
        if (disposed || !visible || motion.matches || document.hidden) return;
        artwork.current = images;
        if (!frame) frame = requestAnimationFrame(tick);
      } catch {
        /* Keep the poster available; Start retries loading. */
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void sync();
    });
    observer.observe(surface);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      disposed = true;
      stop();
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [fetchArt, mode, run, world]);
  useEffect(() => {
    if (mode !== "playing") return;
    const surface = canvas.current,
      images = artwork.current,
      panel = shell.current;
    if (!surface || !panel || !images) return;
    const ctx = surface.getContext("2d", { alpha: world.id === "koi" });
    if (!ctx) {
      setMode("error");
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const water = waterCanvas.current;
    const pond = water && !motion.matches ? createPondSurface(water, images.plate) : null;
    let raf = 0,
      last = 0,
      lastHud = 0,
      width = 0,
      height = 0;
    function draw() {
      if (!ctx || !images || !width || !height) return;
      const cam = cameraFor(width, height, run.position, world);
      const rendered =
        !motion.matches && pond?.draw(run, cam.left, cam.top, width / cam.scale, height / cam.scale);
      paint(ctx, width, height, world, run, images, motion.matches, !!rendered);
    }
    function fit() {
      if (!surface || !ctx || !images) return;
      width = surface.clientWidth;
      height = surface.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.65);
      surface.width = Math.round(width * dpr);
      surface.height = Math.round(height * dpr);
      if (water && pond) {
        // Refraction is low frequency. Keep its fill cost independent of device pixel ratio.
        const factor = Math.min(1, 1100 / width);
        water.width = Math.round(width * factor);
        water.height = Math.round(height * factor);
      }
      ctx.setTransform(surface.width / width, 0, 0, surface.height / height, 0, 0);
      draw();
    }
    function frame(now: number) {
      if (!ctx || !images) return;
      const dt = last ? Math.min(0.08, (now - last) / 1000) : 0;
      // A 30fps ceiling keeps the large landscape inexpensive on touch devices.
      if (last && now - last < 31) {
        raf = requestAnimationFrame(frame);
        return;
      }
      last = now;
      const pressed = (key: Direction) =>
        Number(held.current.has(key) || (taps.current[key] ?? 0) > now);
      const axis = { x: pressed("right") - pressed("left"), y: pressed("down") - pressed("up") };
      const completed = run.visited.filter(Boolean).length,
        hits = run.techniqueHits;
      advance(world, run, axis, dt);
      if (sound.current && (hits < run.techniqueHits || completed < run.visited.filter(Boolean).length))
        sound.current.cue(true);
      draw();
      if (now - lastHud >= 110 || run.finish) {
        sound.current?.move(Math.min(1.5, Math.hypot(run.velocity.x, run.velocity.y) / world.speed));
        setHud(readHud(world, run));
        lastHud = now;
      }
      if (run.finish) {
        setMode("ended");
        return;
      }
      raf = requestAnimationFrame(frame);
    }
    const release = (e: globalThis.KeyboardEvent) => held.current.delete(keys[e.key]);
    const pause = () => {
      clear();
      setMode("paused");
    };
    const visibility = () => {
      if (document.hidden) pause();
    };
    const intersection = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) pause();
    });
    const resize = new ResizeObserver(fit);
    resize.observe(surface);
    intersection.observe(panel);
    fit();
    raf = requestAnimationFrame(frame);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      sound.current?.pause();
      resize.disconnect();
      pond?.dispose();
      intersection.disconnect();
      clear();
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [mode, world, run, clear]);
  function keyboard(e: KeyboardEvent) {
    if (mode !== "playing" || e.ctrlKey || e.metaKey || e.altKey) return;
    const direction = keys[e.key];
    if (direction) {
      e.preventDefault();
      held.current.add(direction);
    } else if (e.code === "KeyE") {
      e.preventDefault();
      if (!e.repeat) perform();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMode("paused");
    } else if ((e.key === " " || e.key === "Enter") && e.target === canvas.current) {
      e.preventDefault();
      if (!e.repeat) act();
    }
  }
  const active = mode === "playing",
    overlay = !active;
  const resumed = run.time > 0 && !run.finish;
  return (
    <div
      ref={shell}
      className={styles.session}
      onKeyDown={keyboard}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) clear();
      }}
      style={{ "--accent": world.color } as CSSProperties}
    >
      <div className={styles.viewport}>
        <div className={styles.stage} style={{ backgroundImage: `url('/games/${world.image}.webp')` }}>
          {world.id === "koi" && (
            <canvas ref={waterCanvas} className={styles.canvas} aria-hidden="true" />
          )}
          <canvas
            ref={canvas}
            tabIndex={active ? 0 : -1}
            className={styles.canvas}
            aria-label={`${world.title} playfield. Tap a destination or steer with the arrow keys. Press Space to ${hud.action.toLowerCase()}.`}
            onPointerUp={(e) => {
              if (!active) return;
              const rect = e.currentTarget.getBoundingClientRect(),
                cam = cameraFor(rect.width, rect.height, run.position, world);
              steerTo(world, run, {
                x: (e.clientX - rect.left) / cam.scale + cam.left,
                y: (e.clientY - rect.top) / cam.scale + cam.top,
              });
              focusScene();
            }}
          />
          {overlay && (
            <div className={styles.cover}>
              <div className={styles.coverCopy}>
                <span className={styles.location}>{world.region}</span>
                <h3>
                  {mode === "ended"
                    ? run.finish === "won"
                      ? world.finale
                      : run.message
                    : mode === "paused"
                      ? "Journey paused."
                      : world.title}
                </h3>
                <p>
                  {mode === "error"
                    ? "The scene could not load. Retry to open this world."
                    : mode === "ended"
                      ? run.finish === "won"
                        ? `All ${world.sites.length} ${world.noun} complete.`
                        : `You finished ${hud.done} of ${world.sites.length} surveys.`
                      : world.objective}
                </p>
                {mode === "ended" && (
                  <p className={styles.result}>
                    {run.techniqueHits} {technique.tally} · {Math.floor(run.time / 60)}m{" "}
                    {Math.floor(run.time % 60)}s
                  </p>
                )}
                <button
                  type="button"
                  className={styles.launch}
                  disabled={mode === "loading"}
                  onClick={mode === "ended" ? restart : engage}
                >
                  {mode === "ended" ? <RotateCcw size={16} /> : <Play size={15} fill="currentColor" />}
                  {mode === "loading"
                    ? "Loading world…"
                    : mode === "ended"
                      ? "Play again"
                      : mode === "error"
                        ? "Retry"
                        : resumed || mode === "paused"
                          ? "Resume game"
                          : "Start playing"}
                </button>
              </div>
            </div>
          )}
        </div>
        {active && (
          <div className={styles.instruments}>
            <span>{world.title}</span>
            <button
              type="button"
              className={styles.sound}
              onClick={toggleAudio}
              aria-label={audible ? "Mute game sound" : "Enable game sound"}
              aria-pressed={audible}
            >
              {audible ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
            <button type="button" onClick={() => setMode("paused")} aria-label="Pause game">
              <Pause size={16} /> Pause
            </button>
          </div>
        )}
        {active && (
          <div className={styles.techniquePanel}>
            <div className={styles.techniqueReadout}>
              <span role="status">{hud.notice || technique.hint}</span>
              {world.id === "boat" && (
                <span
                  className={styles.strokeGauge}
                  aria-label="Row when the marker reaches the gold band"
                >
                  <i style={{ left: `${hud.timedStroke * 100}%` }} />
                </span>
              )}
            </div>
            <button
              type="button"
              className={styles.techniqueButton}
              disabled={
                hud.cooldown > 0 ||
                hud.maneuver ||
                hud.charge !== null ||
                (world.id === "drone" && hud.amount === 0)
              }
              onClick={perform}
              aria-label={technique.label}
            >
              <TechniqueIcon size={16} />
              {technique.label}
              <kbd>E</kbd>
              <i
                aria-hidden="true"
                style={{ transform: `scaleX(${1 - hud.cooldown / technique.cooldown})` }}
              />
            </button>
          </div>
        )}
      </div>
      <div className={styles.console}>
        <div className={styles.readout}>
          <div className={styles.mission}>
            <span className={styles.eyebrow}>
              {hud.done} / {world.sites.length} {world.noun}
            </span>
            {world.id === "drone" && (
              <span>
                <Droplets size={13} /> Tank {hud.amount}/2
              </span>
            )}
            {world.id === "ship" && (
              <span>
                Shield {hud.shields}/3 · Fuel {hud.fuel}%
              </span>
            )}
            {world.id === "boat" && (
              <span className={styles.wind}>
                <span className={styles.windTrack} aria-hidden="true">
                  <i style={{ left: hud.wind * 100 + "%" }} />
                </span>
                {hud.wind > lightingThreshold ? "Gust" : "Lull"}
              </span>
            )}
          </div>
          <strong aria-live="polite">
            {run.finish ? (run.finish === "won" ? "Journey complete" : run.message) : hud.target}
          </strong>
          <p>
            {mode === "playing"
              ? hud.charge !== null
                ? `${hud.action} · ${hud.charge}%`
                : hud.message ||
                  (hud.near
                    ? `In range · ${hud.action}`
                    : `Head ${hud.bearing} towards the marked site.`)
              : "Tap a destination or steer with the arrow buttons."}
          </p>
        </div>
        <div className={styles.controls}>
          <div className={styles.pad} role="group" aria-label="Movement controls">
            {(Object.entries(directions) as [Direction, typeof ArrowUp][]).map(([dir, Icon]) => (
              <button
                type="button"
                key={dir}
                aria-label={`Move ${dir}`}
                disabled={!active}
                style={{ gridArea: dir }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  held.current.add(dir);
                  taps.current[dir] = performance.now() + 170;
                }}
                onPointerUp={() => held.current.delete(dir)}
                onPointerCancel={() => {
                  held.current.delete(dir);
                  delete taps.current[dir];
                }}
                onLostPointerCapture={() => held.current.delete(dir)}
                onClick={(e) => {
                  if (e.detail === 0) taps.current[dir] = performance.now() + 210;
                }}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
          <div className={styles.actions}>
            <button
              className={styles.action}
              type="button"
              disabled={!active || hud.charge !== null || hud.maneuver}
              onClick={act}
            >
              <Crosshair size={15} />
              {hud.action}
            </button>
            <button
              className={styles.restart}
              type="button"
              disabled={mode === "loading" || !run.time}
              onClick={restart}
            >
              <RotateCcw size={13} /> Restart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
export function GameArcade() {
  const [selected, setSelected] = useState(0);
  const [stage, setStage] = useState<"gate" | "choose" | "play">("gate");
  const [sessions] = useState(() => worlds.map(newRun));
  const reduced = useReducedMotion();
  const world = worlds[selected];
  const choices = [
    ...worlds.map((item) => ({ title: item.title, region: item.region, image: item.image })),
    { title: "Planet Observatory", region: "A quiet solar system", image: "cosmos" },
  ];
  const pick = (i: number) => { setSelected(i); setStage("play"); };
  if (stage !== "play") return (
    <section id="unwind" aria-labelledby="arcade-title" className="container-x py-20 sm:py-28">
      <p className={styles.sectionLabel}>Explore / Interactive worlds</p>
      <AnimatePresence mode="wait" initial={false}>
        {stage === "gate" ? (
          <motion.button key="gate" type="button" onClick={() => setStage("choose")}
            exit={reduced ? undefined : { opacity: 0, y: -30, filter: "blur(6px)" }} transition={{ duration: .35 }}
            className="group mt-10 flex w-full flex-wrap items-center gap-x-6 gap-y-2 py-16 text-left focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-white sm:py-24">
            <span id="arcade-title" className="text-[clamp(2.4rem,6.4vw,6.5rem)] font-normal leading-[1.02] tracking-[-0.05em] text-white">
              <HoverScramble text="Need a break?" /> <span className="text-zinc-500 transition-colors group-hover:text-white">Play one.</span>
            </span>
            <svg viewBox="0 0 64 40" className="h-[clamp(1.6rem,4vw,4rem)] w-auto fill-none stroke-[#1f6feb] transition-transform duration-500 group-hover:translate-x-3" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 20h56M40 3l18 17-18 17" /></svg>
            <span className="mono w-full text-xs uppercase tracking-[0.2em] text-zinc-500">Five small worlds · click to choose</span>
          </motion.button>
        ) : (
          <motion.div key="choose" className="mt-10">
            <motion.h2 id="arcade-title" initial={reduced ? false : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, ease: [0.22, 1, 0.36, 1] }}
              className="text-[clamp(2rem,4.6vw,4.4rem)] font-normal leading-[1.05] tracking-[-0.045em] text-white">Pick a world.</motion.h2>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {choices.map((c, i) => (
                <motion.li key={c.title}
                  initial={reduced ? false : { opacity: 0, y: 60, rotateX: -35, scale: .92 }}
                  animate={{ opacity: 1, y: 0, rotateX: 0, scale: 1 }}
                  transition={{ duration: .7, delay: .12 + i * .08, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformPerspective: 900 }}>
                  <button type="button" onClick={() => pick(i)}
                    className="group relative block aspect-[3/4] w-full overflow-hidden rounded-xl border border-white/15 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                    <span className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-110" style={{ backgroundImage: `url('/games/${c.image}.webp')` }} aria-hidden="true" />
                    <span className="absolute inset-0 bg-gradient-to-t from-[#000c] via-[#0004] to-transparent" aria-hidden="true" />
                    <span className="absolute inset-x-0 bottom-0 p-4 !text-[#fff]">
                      <span className="mono block text-[0.62rem] uppercase tracking-[0.18em] opacity-75">0{i + 1} / {c.region}</span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-lg font-medium tracking-tight"><HoverScramble text={c.title} /><ArrowRight size={18} className="shrink-0 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" /></span>
                    </span>
                  </button>
                </motion.li>
              ))}
            </ul>
            <button type="button" onClick={() => setStage("gate")} className="mono mt-6 inline-flex min-h-11 items-center gap-2 text-xs uppercase tracking-[0.18em] text-zinc-500 hover:text-white"><ArrowLeft size={14} aria-hidden="true" /> Back</button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
  return (
    <section id="unwind" aria-labelledby="arcade-title" className="container-x py-20 sm:py-28">
      <div className={styles.heading}>
        <div>
          <p className={styles.sectionLabel}>Explore / Interactive worlds</p>
          <h2 id="arcade-title">A quieter place to explore.</h2>
          <button type="button" onClick={() => setStage("choose")} className="mono mt-4 inline-flex min-h-11 items-center gap-2 text-xs uppercase tracking-[0.18em] opacity-70 hover:opacity-100"><ArrowLeft size={14} aria-hidden="true" /> All worlds</button>
        </div>
        <p>
          Step away from the work for a moment. Explore a pond, a lake, an island, or a sky full of planets.
        </p>
      </div>
      <div className={styles.arcade}>
        <div className={styles.shelf} role="group" aria-label="Choose a game">
          {worlds.map((item, i) => {
            const Icon = icons[i];
            return (
              <button
                type="button"
                key={item.id}
                aria-pressed={i === selected}
                onClick={() => setSelected(i)}
              >
                <span
                  className={styles.thumb}
                  style={{ backgroundImage: `url('/games/${item.image}.webp')` }}
                />
                <span>
                  <small>{item.region}</small>
                  <b>{item.title}</b>
                </span>
                {i === selected ? <Check size={14} /> : <Icon size={14} />}
              </button>
            );
          })}
          <button type="button" aria-pressed={selected === worlds.length} onClick={() => setSelected(worlds.length)}>
            <span className={styles.thumb} style={{ backgroundImage: "url('/games/cosmos.webp')" }} />
            <span><small>A quiet solar system</small><b>Planet Observatory</b></span>
            {selected === worlds.length ? <Check size={14} /> : <Compass size={14} />}
          </button>
        </div>
        <label className={styles.picker}>
          <Compass size={18} />
          <span>Choose a world</span>
          <select
            value={selected}
            onChange={(e) => setSelected(clamp(Number(e.target.value), 0, worlds.length))}
          >
            {worlds.map((item, i) => (
              <option key={item.id} value={i}>
                {item.title}
              </option>
            ))}
            <option value={worlds.length}>Planet Observatory</option>
          </select>
          <ChevronDown size={16} />
        </label>
        {selected === worlds.length ? <PlanetObservatory /> : <GameSession key={world.id} world={world} run={sessions[selected]} />}
      </div>
    </section>
  );
}
