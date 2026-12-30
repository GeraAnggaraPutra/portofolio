"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Droplets,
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
      const dpr = Math.min(window.devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.2 : 1.65);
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
      style={{ "--accent": "#f5f5f5" } as CSSProperties}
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
  const [stage, setStage] = useState<"choose" | "play">("choose");
  const [sessions] = useState(() => worlds.map(newRun));
  const world = worlds[selected];
  const choices = [
    { title: "Ngurilingan Bandung", region: "Bandung city streets", image: "bandung" },
    ...worlds.map((item) => ({ title: item.title, region: item.region, image: item.image })),
    { title: "Planet Observatory", region: "A quiet solar system", image: "observatory" },
  ];
  if (stage === "choose") return (
    <section id="unwind" aria-labelledby="arcade-title" className="container-x py-12 sm:py-16">
      <p className={styles.sectionLabel}>Arcade   /   06 interactive worlds</p>
      <h2 id="arcade-title" className="mt-4 text-[clamp(2.4rem,5vw,5rem)] leading-none tracking-[-.05em]">Where to <em className="font-serif text-[#275ee4]">next?</em></h2>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {choices.map((choice, index) => {
          const cardClass = "group relative block motion-safe:transition-transform motion-safe:hover:-translate-y-1 aspect-[2/1] w-full overflow-hidden rounded-xl border border-white/15 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current sm:aspect-auto sm:h-60 lg:h-64";
          const contents = <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local, precompressed game artwork */}
            <img src={`/games/${choice.image}.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
            <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,rgba(6,12,18,.92),transparent_80%)]" />
            <span className="absolute inset-x-0 bottom-0 p-5 text-[#fff]">
              <span className="mono block text-[.65rem] uppercase tracking-[.16em]">{choice.region}</span>
              <span className="mt-1 flex items-center justify-between gap-2 text-xl font-medium tracking-tight">{choice.title}<ArrowRight size={18} aria-hidden="true" /></span>
            </span>
          </>;
          return <li className={index === 0 || index === choices.length-1 ? "lg:col-span-2" : undefined} key={choice.title}>{index === 0
            ? <Link href="/drive" prefetch={false} className={cardClass}>{contents}</Link>
            : <button type="button" className={cardClass} onClick={() => { setSelected(index - 1); setStage("play"); }}>{contents}</button>}
          </li>;
        })}
      </ul>
    </section>
  );
  return (
    <section id="unwind" aria-labelledby="arcade-title" className="container-x py-12 sm:py-16">
      <div className={styles.heading}>
        <div>
          <p className={styles.sectionLabel}>Arcade   /   06 interactive worlds</p>
          <h2 id="arcade-title">A quieter place to explore.</h2>
          <button type="button" onClick={() => setStage("choose")} className="mono mt-4 inline-flex min-h-11 items-center gap-2 text-xs uppercase tracking-[0.18em] opacity-70 hover:opacity-100"><ArrowLeft size={14} aria-hidden="true" /> All worlds</button>
        </div>
        <p>
          Step away from the work for a moment. Explore a pond, a lake, an island, or a sky full of planets.
        </p>
      </div>
      <div className={styles.arcade}>
        {selected === worlds.length ? <PlanetObservatory /> : <GameSession key={world.id} world={world} run={sessions[selected]} />}
      </div>
    </section>
  );
}
