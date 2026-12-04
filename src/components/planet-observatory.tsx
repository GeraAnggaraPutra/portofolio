"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import styles from "./planet-observatory.module.css";

const destinations = [
  ["mercury", "Mercury", "Look closer at a small, cratered world."],
  ["venus", "Venus", "Drift around a world wrapped in warm clouds."],
  ["earth", "Earth", "Follow the clouds, the Moon and a familiar blue horizon."],
  ["mars", "Mars", "Take a quiet orbit around the red planet."],
  ["jupiter", "Jupiter", "Watch the cloud bands and moons move across the scene."],
  ["saturn", "Saturn", "Turn the view slowly to explore the rings."],
  ["uranus", "Uranus", "Pause beside a pale blue world and its delicate rings."],
  ["neptune", "Neptune", "Travel to the deep blue edge of the planetary system."],
] as const;

export function PlanetObservatory() {
  const [launched, setLaunched] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState("overview");
  const [visited, setVisited] = useState<string[]>([]);
  const [playing, setPlaying] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const selectedRef = useRef("overview");
  const playingRef = useRef(true);
  const visibleRef = useRef(true);
  const readyRef = useRef(false);
  const send = useCallback((type: string, planet?: string) => {
    frame.current?.contentWindow?.postMessage({ type, planet }, window.location.origin);
  }, []);
  const choose = (key: string) => {
    selectedRef.current = key; setSelected(key);
    send(key === "overview" ? "planet-reset" : "planet-focus", key);
  };
  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      playingRef.current = !preference.matches; setPlaying(!preference.matches);
      send("planet-play", preference.matches ? "off" : "on");
    };
    sync(); preference.addEventListener("change", sync);
    return () => preference.removeEventListener("change", sync);
  }, [send]);
  useEffect(() => {
    if (!launched) return;
    readyRef.current = false;
    const timeout = window.setTimeout(() => { if (!readyRef.current) setStatus("error"); }, 20000);
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.type === "planet-ready") {
        readyRef.current = true; clearTimeout(timeout); setStatus("ready");
        send("planet-play", playingRef.current ? "on" : "off");
        if (selectedRef.current !== "overview") send("planet-focus", selectedRef.current);
      } else if (data?.type === "planet-error") {
        setStatus("error"); clearTimeout(timeout);
      } else if (data?.type === "planet-selected" && destinations.some(([id]) => id === data.planet)) {
        selectedRef.current = data.planet; setSelected(data.planet);
        setVisited(previous => previous.includes(data.planet) ? previous : [...previous, data.planet]);
      } else if (data?.type === "planet-scroll" && Number.isFinite(data.deltaY) && !document.fullscreenElement) {
        window.scrollBy({ top: Math.max(-800, Math.min(800, data.deltaY)), behavior: "instant" });
      }
    };
    window.addEventListener("message", receive);
    const observer = new IntersectionObserver(([entry]) => {
      visibleRef.current = entry.isIntersecting;
      frame.current?.contentWindow?.postMessage({ type: "planet-visible", visible: entry.isIntersecting }, location.origin);
    });
    if (panel.current) observer.observe(panel.current);
    return () => { clearTimeout(timeout); observer.disconnect(); window.removeEventListener("message", receive); };
  }, [launched, attempt, send]);
  useEffect(() => {
    const sync = () => setExpanded(document.fullscreenElement === panel.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const expand = async () => {
    try {
      if (document.fullscreenElement === panel.current) await document.exitFullscreen();
      else if (panel.current?.requestFullscreen) await panel.current.requestFullscreen();
      else setExpanded(value => !value);
    } catch { setExpanded(value => !value); }
  };
  const current = destinations.find(([id]) => id === selected);
  return (
    <div ref={panel} className={styles.observatory}>
      <div className={styles.frame + (expanded ? " " + styles.expanded : "")}>
        {launched && status !== "error" && <iframe key={attempt} ref={frame} src="/solar-system.html?v=observatory"
          title="Planet Observatory — interactive solar system" className={styles.scene}
          onLoad={() => {
            send("planet-play", playingRef.current ? "on" : "off");
            frame.current?.contentWindow?.postMessage({ type: "planet-visible", visible: visibleRef.current }, location.origin);
          }} />}
        {(!launched || status !== "ready") && <div className={styles.cover}>
          <span className={styles.eyebrow}>Planet Observatory</span>
          <h3>A little more space.</h3>
          <p>{status === "error" ? "The scene could not load. Check your connection and try again." : "Choose a planet. Follow its moons. Take your time."}</p>
          <button type="button" disabled={launched && status === "loading"} onClick={() => { setStatus("loading"); setAttempt(n => n + 1); setLaunched(true); }}>
            <Play size={16} aria-hidden="true" />{status === "error" ? "Retry exploration" : launched ? "Preparing the sky…" : "Begin exploration"}
          </button>
        </div>}
        {launched && status === "ready" && <div className={styles.tools}>
          <span>{current?.[1] ?? "Solar system"}</span>
          <div>
            <button type="button" aria-label="Zoom in on planets" onClick={() => send("planet-zoom", "in")}><ZoomIn size={18} /></button>
            <button type="button" aria-label="Zoom out from planets" onClick={() => send("planet-zoom", "out")}><ZoomOut size={18} /></button>
            <button type="button" aria-label={playing ? "Pause planet motion" : "Resume planet motion"} onClick={() => { playingRef.current = !playing; setPlaying(!playing); send("planet-play", !playing ? "on" : "off"); }}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
            <button type="button" aria-label="Return to solar system" onClick={() => choose("overview")}><RotateCcw size={18} /></button>
            <button type="button" aria-label={expanded ? "Reduce planet view" : "Expand planet view"} onClick={expand}>{expanded ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          </div>
        </div>}
      </div>
      <div className={styles.controls}>
        <label>Destination<select aria-label="Planet destination" value={selected} disabled={!launched || status !== "ready"} onChange={event => choose(event.target.value)}>
          <option value="overview">Whole solar system</option>
          {destinations.map(([key, name]) => <option value={key} key={key}>{name}</option>)}
        </select></label>
        <div className={styles.description} aria-live="polite"><p>{current?.[2] ?? "A slow journey through a stylized solar system. No timer, no rush."}</p><span>{visited.length} of 8 planets visited · Artistic scale</span></div>
      </div>
      <p className={styles.hint}>Drag to look around. Pinch or use the zoom buttons to move closer.</p>
    </div>
  );
}
