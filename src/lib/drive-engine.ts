import { voiceFiles } from "./drive-voices";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { createAudio, type DriveAudio } from "./drive-audio";
import * as L from "./drive-lines";

/**
 * "Ngurilingan Bandung": ride a motorbike around central Bandung.
 * Streets, building footprints, parks, the river and the railway come from OpenStreetMap
 * (© OpenStreetMap contributors, ODbL), pre-converted to /public/drive/bandung.json in metres
 * (x east, z south). Heights, facades, people and traffic are generated. Traffic keeps left.
 */

export type TimeKey = "pagi" | "siang" | "sore" | "malam";
export type WeatherKey = "cerah" | "berawan" | "hujan";
export type DriveInput = { throttle: number; brake: number; steer: number; handbrake: boolean };
export type DriveSign = { dir: "L" | "R" | "S" | "U"; text: string; dist: number };
export type DriveHud = {
  speed: number; street: string; points: number; clock: string;
  mission: L.Line; place: string; distance: number; sign: DriveSign | null; waypoint: boolean;
  onFoot: boolean; canWalk: boolean; shop: boolean;
  toast: L.Line; toastId: number; chat: L.Chat | null; chatId: number;
};
export type DriveCrash = (L.Chat & { options: L.CrashOption[] }) | null;
export type DriveApi = {
  input: DriveInput;
  start(): void; setTime(t: TimeKey): void; setWeather(w: WeatherKey): void;
  setWide(w: boolean): void; setPaused(p: boolean): void; reset(): void; dispose(): void;
  setSound(on: boolean): void; resolveCrash(i: number): void; setHold(h: boolean): void;
  mapView(factor:number, x:number, y:number, dx:number, dy:number):void;
  drawMap(c: HTMLCanvasElement): void; mapClick(c: HTMLCanvasElement, px: number, py: number): void; clearWaypoint(): void;
  horn(): void;
  toggleWalk(): void; buyFlower(): void;
};
type Opts = {
  host: HTMLDivElement; minimap: HTMLCanvasElement; time: TimeKey; weather: WeatherKey;
  onHud(h: DriveHud): void; onProgress(p: number, label: string): void; onPause(p: boolean): void; onCrash(c: DriveCrash): void;
};
type XZ = [number, number];
type Road = { n: string; k: string; w: number; o: number; p: XZ[]; u?: number; b?: number };
type Bld = { p: XZ[]; l: number; n?: string; t?: string };
type MapData = { roads: Road[]; buildings: Bld[]; green: { p: XZ[]; n: string; k: string }[]; river: XZ[][]; rail: XZ[][]; trees: XZ[]; bounds?: [number, number, number, number] };

/** Lat/lon to the map's metre grid (same projection as the data preprocessing). */
const ll = (lat: number, lon: number): XZ => [(lon - 107.6085) * 110510, (-6.9185 - lat) * 110574];
const MISSIONS: { name: string; text: string; place: string; green?: boolean; road?: string; near?: XZ }[] = [
  { name: "Masjid Raya Bandung", text: "Solat heula di Masjid Raya", place: "Masjid Raya" },
  { name: "Gedung Merdeka", text: "Foto heula di Gedung Merdeka", place: "Gedung Merdeka" },
  { name: "JPO Asia Afrika", text: "Ningali JPO Asia Afrika nu viral", place: "JPO Asia Afrika" },
  { name: "Pasar Baru", text: "Balanja heula ka Pasar Baru", place: "Pasar Baru" },
  { name: "Braga Permai", text: "Tuang heula di Braga Permai", place: "Braga Permai" },
  { name: "Loket Stasiun Bandung", text: "Jemput babaturan di Stasiun", place: "Stasiun Bandung" },
  { name: "Museum Wolff Schoemaker (Preanger)", text: "Nganteurkeun tamu ka Preanger", place: "Hotel Preanger" },
  { name: "Banceuy Prison Museum", text: "Ulin ka Penjara Banceuy", place: "Penjara Banceuy" },
  { name: "Alun-Alun Kota Bandung", text: "Ulin heula ka Alun-alun", place: "Alun-alun", green: true },
  { name: "Taman Balai Kota Bandung", text: "Reureuh di Taman Balai Kota", place: "Balai Kota", green: true },
  { name: "Taman Tegalega", text: "Ulin ka Taman Tegallega", place: "Taman Tegallega", green: true },
  { name: "Kembang Dago", text: "Meser kembang di Dago", place: "Tukang Kembang", road: "uanda", near: ll(-6.8975, 107.6128) },
  { name: "Gedung Sate", text: "Foto di Gedung Sate", place: "Gedung Sate" },
  { name: "Cibaduyut", text: "Meser sapatu di Cibaduyut", place: "Sentra Sapatu Cibaduyut", road: "Cibaduyut", near: ll(-6.9525, 107.5948) },
  { name: "Kopo", text: "Jajan di Kopo", place: "Kopo", road: "Jalan Kopo", near: ll(-6.9405, 107.5905) },
  { name: "Taman Cikapayang", text: "Foto di tulisan DAGO", place: "Taman Cikapayang", road: "uanda", near: ll(-6.8985, 107.6127) },
  { name: "Simpang Dago", text: "Ngopi romantis di Dago", place: "Simpang Dago", road: "uanda", near: ll(-6.8855, 107.6134) },
];

// ---------- helpers ----------
function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = mulberry32(1810);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const wait = () => new Promise<void>(r => setTimeout(r, 16));
const lerpAngle = (a: number, b: number, k: number) => { const d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; return a + d * k; };
const C = (h: string) => new THREE.Color(h);
const short = (n: string) => n.replace(/^Jalan /, "Jl. ");

function colored(g: THREE.BufferGeometry, c: string | THREE.Color) {
  const col = typeof c === "string" ? new THREE.Color(c) : c;
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) =>
  colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, r = 0.2) =>
  colored(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)).translate(x, y, z), c);
const cyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, c: string, seg = 10) =>
  colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
function merge(parts: THREE.BufferGeometry[]) {
  // Keep only attributes every part has, so mixed sources (ribbons, boxes, extrusions) merge.
  const common = Object.keys(parts[0].attributes).filter(k => parts.every(p => k in p.attributes));
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!common.includes(k)) p.deleteAttribute(k);
  if (parts.some(p => !p.index)) parts = parts.map(p => { if (!p.index) return p; const n = p.toNonIndexed(); p.dispose(); return n; });
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error("merge failed");
  parts.forEach(p => p.dispose());
  return g;
}
function pointInPoly(x: number, z: number, p: XZ[]) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i], [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const centroid = (p: XZ[]): XZ => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
function polyArea(p: XZ[]) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length]; a += x1 * z2 - x2 * z1; } return Math.abs(a) / 2; }
function bounds(p: XZ[]) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { x0, z0, x1, z1 };
}

/** Spatial hash for quick "what is near this point" queries. */
class Grid<T> {
  private cells = new Map<number, T[]>();
  constructor(private size: number) {}
  private key(i: number, j: number) { return (i + 1000) * 4000 + (j + 1000); }
  add(item: T, x0: number, z0: number, x1: number, z1: number) {
    for (let i = Math.floor(x0 / this.size); i <= Math.floor(x1 / this.size); i++)
      for (let j = Math.floor(z0 / this.size); j <= Math.floor(z1 / this.size); j++) {
        const k = this.key(i, j); let c = this.cells.get(k); if (!c) this.cells.set(k, (c = [])); c.push(item);
      }
  }
  at(x: number, z: number) { return this.cells.get(this.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? []; }
}

// ---------- textures ----------
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function facadeTextures() {
  const lit: [number, number][] = [];
  const map = canvasTex(256, 256, g => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + 17, y = j * 64 + 14;
      // Stepped moulding and paired brass flutes.
      g.fillStyle = "#c5bdb0"; g.fillRect(i*64,j*64,64,2);
      g.fillStyle = "#ebe6db"; g.fillRect(i*64,j*64+2,64,3);
      g.fillStyle = "#c8b499";
      for (const offset of [3, 7, 55, 59]) g.fillRect(i*64+offset,y-7,1,51);
      g.fillStyle = "#d4cabc"; g.fillRect(x-7,y-6,44,3);
      g.fillStyle = "#e2dccf"; g.fillRect(x - 3, y - 3, 36, 44);
      g.fillStyle = "#4a5866"; g.fillRect(x, y, 30, 38);
      g.fillStyle = "#71849a"; g.fillRect(x, y, 30, 9);
      g.fillStyle = "#383f45"; g.fillRect(x+14,y,2,38); g.fillRect(x,y+15,30,2);
      g.fillStyle = "#a9a296"; g.fillRect(x-4,y+40,39,4);
      g.fillStyle = "#d6cfc0"; g.fillRect(x - 4, y + 38, 38, 4);
      if ((i * 7 + j * 3) % 5 < 3) lit.push([x, y]);
    }
  });
  const emissive = canvasTex(256, 256, g => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256);
    lit.forEach(([x, y], k) => { g.fillStyle = k % 3 ? "#ffd38a" : "#fff0d0"; g.fillRect(x+1, y+1, 13, 34); g.fillRect(x+16,y+1,13,k%2?34:17); });
  });
  return { map, emissive };
}
/** Dutch-colonial facade: tall arched windows, pilasters and a cornice line. */
function heritageTextures() {
  const draw = (g: CanvasRenderingContext2D, glow: boolean) => {
    g.fillStyle = glow ? "#000" : "#ffffff"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = i * 128 + 34, y = j * 128 + 22;
      if (!glow) {
        g.fillStyle = "#e9e1d0"; g.fillRect(i * 128 + 8, j * 128 + 4, 10, 118); // pilaster
        g.fillStyle = "#d9cfba"; g.fillRect(i * 128 + 4, j * 128 + 112, 124, 8); // cornice
      }
      g.fillStyle = glow ? ((i + j) % 2 ? "#ffd38a" : "#000") : "#3c4652";
      g.beginPath(); g.moveTo(x, y + 80); g.lineTo(x, y + 26); g.arc(x + 30, y + 26, 30, Math.PI, 0); g.lineTo(x + 60, y + 80); g.closePath(); g.fill();
      if (!glow) { g.fillStyle = "#e9e1d0"; g.fillRect(x + 28, y, 4, 80); g.fillRect(x, y + 44, 60, 3); g.fillStyle = "#cfc5b0"; g.fillRect(x - 6, y + 80, 72, 6); }
    }
  };
  return { map: canvasTex(256, 256, g => draw(g, false)), emissive: canvasTex(256, 256, g => draw(g, true)) };
}
/** Modern block: continuous glass bands with mullions. */
function modernTextures() {
  const draw = (g: CanvasRenderingContext2D, glow: boolean) => {
    g.fillStyle = glow ? "#000" : "#ffffff"; g.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 4; j++) {
      const y = j * 64 + 10;
      g.fillStyle = glow ? (j % 2 ? "#dff0ff" : "#000") : "#4f6f8a"; g.fillRect(6, y, 244, 40);
      if (!glow) { g.fillStyle = "#86a6c0"; g.fillRect(6, y, 244, 10); g.fillStyle = "#2c3a46"; for (let x = 6; x < 250; x += 30) g.fillRect(x, y, 3, 40); }
    }
  };
  return { map: canvasTex(256, 256, g => draw(g, false)), emissive: canvasTex(256, 256, g => draw(g, true)) };
}
const asphaltTex = () => canvasTex(256, 256, g => {
  g.fillStyle = "#8a8d92"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 110 + Math.floor(rand() * 60); g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(rand() * 256, rand() * 256, 1.5, 1.5); }
});
const cobbleTex = () => canvasTex(256, 256, g => {
  g.fillStyle = "#5e5a55"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const v = 120 + Math.floor(rand() * 50); g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
    g.fillRect(x * 16 + (y % 2) * 8 + 1, y * 16 + 1, 14, 14);
  }
});
const paveTex = () => canvasTex(128, 128, g => {
  g.fillStyle = "#b9b1a3"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 196 + Math.floor(rand() * 22); g.fillStyle = `rgb(${v},${v - 5},${v - 14})`; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); }
});
function labelTex(text: string, bg: string, fg = "#ffffff", w = 512, h = 112) {
  return canvasTex(w, h, g => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = `800 ${Math.round(h * 0.46)}px system-ui, sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 2, w - 36);
  }, false);
}
const blobTex = () => canvasTex(128, 128, g => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,214,150,1)"); gr.addColorStop(0.5, "rgba(255,190,110,.35)"); gr.addColorStop(1, "rgba(255,180,100,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
}, false);

// ---------- vehicles and people ----------
type Kind = "hatch" | "mpv" | "angkot" | "truck" | "bike" | "brt" | "bandros";
type Parts = { body: THREE.BufferGeometry[]; lights: THREE.BufferGeometry[]; tail: THREE.BufferGeometry[]; wheels: [number, number, number, number, number][] };
const GLASS = "#1c2631", TRIM = "#222326", SKIN = ["#8d5b3e", "#a8714f", "#6f4630", "#c08a64"];
const CAR_COLORS = ["#d93a2b", "#f2f2f2", "#1d1d1f", "#9aa3ad", "#2d5aa8", "#c9c3b6", "#7a1f2b", "#3f6f58", "#e7e3da", "#5b6470", "#f2f2f2", "#1d1d1f"];
const ANGKOT = [["#2f8f5b", "#f4d03f"], ["#3b7dd8", "#f2f2f2"], ["#e8e8e8", "#2f8f5b"], ["#e67e22", "#2c3e50"], ["#8e44ad", "#f2f2f2"], ["#f1c40f", "#2f8f5b"], ["#c0392b", "#f2f2f2"]];
const JACKETS = ["#2fa84f", "#2fa84f", "#1d1d1f", "#2c3e50", "#c0392b", "#f2f2f2", "#7f8c8d", "#e67e22", "#2fa84f"];
const HELMETS = ["#f2f2f2", "#111111", "#c0392b", "#2d5aa8", "#2fa84f", "#f1c40f"];

/** A rider sitting on a bike (local frame: bike faces +z). */
function riderParts(jacket: string, helmet: string, y = 0.85, z = -0.15, passenger = false) {
  const p = [
    box(0.42, 0.6, 0.28, 0, y + 0.42, z, jacket),
    box(0.36, 0.22, 0.5, 0, y + 0.06, z + 0.12, "#2b2f38"),
    box(0.12, 0.42, 0.12, -0.16, y - 0.2, z + 0.32, "#2b2f38"), box(0.12, 0.42, 0.12, 0.16, y - 0.2, z + 0.32, "#2b2f38"),
    colored(new THREE.SphereGeometry(0.2, 10, 8).translate(0, y + 0.92, z + 0.02), helmet),
    box(0.1, 0.1, 0.5, -0.24, y + 0.5, z + 0.28, jacket), box(0.1, 0.1, 0.5, 0.24, y + 0.5, z + 0.28, jacket),
  ];
  if (passenger) p.push(box(0.4, 0.55, 0.26, 0, y + 0.4, z - 0.45, pick(JACKETS)), colored(new THREE.SphereGeometry(0.18, 8, 6).translate(0, y + 0.86, z - 0.45), pick(HELMETS)));
  return p;
}
const bikeFrame = (color: string) => [
  box(0.28, 0.38, 1.35, 0, 0.55, 0, color), box(0.3, 0.12, 0.62, 0, 0.82, -0.2, TRIM),
  box(0.22, 0.5, 0.18, 0, 0.82, 0.58, color), box(0.62, 0.05, 0.05, 0, 1.08, 0.5, TRIM),
];
function vehicleParts(kind: Kind, color: string, accent = "#f2f2f2"): Parts {
  const p: Parts = { body: [], lights: [], tail: [], wheels: [] };
  const lamp = (w: number, h: number, x: number, y: number, z: number, tail = false) => (tail ? p.tail : p.lights).push(box(w, h, 0.06, x, y, z, tail ? "#ff2a2a" : "#fff4d6"));
  if (kind === "bike") {
    p.body.push(...bikeFrame(color), ...riderParts(pick(JACKETS), pick(HELMETS), 0.85, -0.12, rand() < 0.3));
    lamp(0.16, 0.12, 0, 0.9, 0.68); lamp(0.14, 0.08, 0, 0.8, -0.72, true);
    p.wheels.push([0, 0.3, 0.6, 0.3, 0.1], [0, 0.3, -0.58, 0.3, 0.1]);
    return p;
  }
  if (kind === "brt" || kind === "bandros") {
    const l = kind === "brt" ? 11.5 : 9.5, w = 2.5;
    if (kind === "brt") {
      p.body.push(rbox(w, 2.6, l, 0, 1.75, 0, color, 0.3), box(w + 0.02, 0.9, l - 1.4, 0, 2.25, -0.4, GLASS), box(w * 0.94, 1.3, 0.05, 0, 2.0, l / 2 + 0.01, GLASS),
        box(w + 0.03, 0.3, l + 0.02, 0, 1.0, 0, accent), box(w * 0.7, 0.3, l * 0.6, 0, 3.2, 0, "#d9d9d9"));
    } else {
      // Bandros: the open-top double-decker tour bus.
      p.body.push(rbox(w, 2.0, l, 0, 1.45, 0, color, 0.25), box(w + 0.02, 0.8, l - 1.2, 0, 1.75, -0.3, GLASS), box(w * 0.94, 1.0, 0.05, 0, 1.6, l / 2 + 0.01, GLASS),
        box(w, 0.15, l, 0, 2.52, 0, accent), box(0.08, 0.9, l, -w / 2 + 0.04, 2.95, 0, accent), box(0.08, 0.9, l, w / 2 - 0.04, 2.95, 0, accent),
        box(w, 0.9, 0.08, 0, 2.95, -l / 2 + 0.04, accent), box(w, 0.5, 0.08, 0, 2.75, l / 2 - 0.04, accent));
      for (let r = 0; r < 6; r++) for (const s of [-1, 1]) {
        const z = -l / 2 + 1.2 + r * 1.35;
        p.body.push(box(0.9, 0.45, 0.5, s * 0.6, 2.85, z, "#7b3f2a"));
        if (rand() < 0.75) p.body.push(box(0.4, 0.45, 0.25, s * 0.6, 3.25, z, pick(JACKETS)), colored(new THREE.SphereGeometry(0.16, 8, 6).translate(s * 0.6, 3.62, z), pick(["#1a1a1a", "#1a1a1a", "#d35400", "#2c3e50", "#ecf0f1"])));
      }
    }
    for (const s of [-1, 1]) { lamp(0.4, 0.22, s * 0.85, 0.85, l / 2 + 0.02); lamp(0.3, 0.4, s * 1.0, 1.0, -l / 2 - 0.02, true); }
    for (const s of [-1, 1]) for (const z of [l / 2 - 1.9, -l / 2 + 2.2]) p.wheels.push([s * (w / 2 - 0.1), 0.5, z, 0.5, 0.32]);
    return p;
  }
  const [w, l] = { hatch: [1.72, 3.8], mpv: [1.78, 4.4], angkot: [1.62, 4.0], truck: [1.9, 5.0] }[kind];
  if (kind === "hatch" || kind === "mpv") {
    const bh = kind === "mpv" ? 0.74 : 0.64, cl = kind === "mpv" ? 2.9 : 2.0, ch = kind === "mpv" ? 0.74 : 0.62;
    const cz = -0.25 + cl / 2, top = 0.3 + bh;
    p.body.push(rbox(w, bh, l, 0, 0.3 + bh / 2, 0, color, 0.24), rbox(w * 0.88, ch, cl, 0, top + ch / 2 - 0.05, -0.25, color, 0.2),
      box(w * 0.9, ch * 0.6, cl - 0.2, 0, top + ch * 0.45, -0.25, GLASS), box(w * 0.8, ch * 0.62, 0.05, 0, top + ch * 0.42, cz + 0.01, GLASS),
      rbox(w * 1.03, 0.26, 0.28, 0, 0.44, l / 2 - 0.08, TRIM, 0.1), rbox(w * 1.03, 0.26, 0.28, 0, 0.44, -l / 2 + 0.08, TRIM, 0.1),
      box(0.52, 0.13, 0.03, 0, 0.47, l / 2 + 0.07, "#101010"), box(0.52, 0.13, 0.03, 0, 0.62, -l / 2 - 0.02, "#101010"),
      box(0.16, 0.11, 0.22, -w / 2 - 0.06, top + 0.12, cz - 0.15, color), box(0.16, 0.11, 0.22, w / 2 + 0.06, top + 0.12, cz - 0.15, color),
      box(w * 1.01, 0.1, l * 0.62, 0, 0.36, 0, "#2a2a2a"), box(w * 0.5, 0.04, 0.6, 0, 0.3 + bh + 0.005, l / 2 - 0.55, color));
    for (const s of [-1, 1]) { lamp(0.44, 0.14, s * 0.55, 0.3 + bh * 0.8, l / 2 + 0.01); lamp(0.38, 0.16, s * 0.6, 0.3 + bh * 0.8, -l / 2 - 0.01, true); }
  } else if (kind === "angkot") {
    p.body.push(rbox(w, 1.5, l, 0, 1.08, 0, color, 0.16), box(w + 0.03, 0.2, l + 0.02, 0, 0.95, 0, accent),
      box(w + 0.02, 0.5, l - 1.3, 0, 1.48, -0.45, GLASS), box(w * 0.9, 0.55, 0.05, 0, 1.45, l / 2 + 0.01, GLASS),
      box(w * 1.02, 0.24, 0.22, 0, 0.42, l / 2, TRIM), box(w * 0.7, 0.1, 1.4, 0, 1.88, -0.6, TRIM));
    for (const s of [-1, 1]) { lamp(0.36, 0.2, s * 0.52, 0.78, l / 2 + 0.02); lamp(0.26, 0.3, s * 0.62, 0.9, -l / 2 - 0.01, true); }
  } else {
    p.body.push(box(w, 1.45, 1.7, 0, 1.12, l / 2 - 0.85, color), box(w * 0.92, 0.6, 0.05, 0, 1.45, l / 2 + 0.01, GLASS),
      box(w + 0.08, 2.2, l - 1.9, 0, 1.6, -0.9, "#efede8"), box(w + 0.1, 0.25, l, 0, 0.5, 0, TRIM));
    for (const s of [-1, 1]) { lamp(0.36, 0.2, s * 0.6, 0.8, l / 2 + 0.02); lamp(0.26, 0.26, s * 0.8, 0.8, -l / 2 + 0.02, true); }
  }
  const r = kind === "truck" ? 0.45 : 0.33;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.wheels.push([sx * (w / 2 - 0.04), r, sz * (l / 2 - (kind === "truck" ? 1.0 : 0.75)), r, 0.24]);
  return p;
}
const wheelGeo = (r: number, w: number) => colored(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), "#151515");
const RADIUS: Record<Kind, number> = { bike: 0.7, hatch: 1.6, mpv: 1.7, angkot: 1.7, truck: 2.2, brt: 3.4, bandros: 3.0 };
const LENGTH: Record<Kind, number> = { bike: 1.6, hatch: 3.8, mpv: 4.4, angkot: 4.0, truck: 5.0, brt: 11.5, bandros: 9.5 };

// ---------- lighting presets ----------
type Env = {
  top: THREE.Color; horizon: THREE.Color; fog: THREE.Color; hemiSky: THREE.Color; hemiGround: THREE.Color; sun: THREE.Color;
  fogNear: number; fogFar: number; hemi: number; sunI: number; sunEl: number; sunAz: number;
  lamps: number; windows: number; stars: number; bloom: number; exposure: number; rain: number; wet: number;
};
const PRESETS: Record<TimeKey, () => Env> = {
  pagi: () => ({ top: C("#5d9fd8"), horizon: C("#ffd7b0"), fog: C("#efd8c2"), hemiSky: C("#d4e7ff"), hemiGround: C("#6b5a45"), sun: C("#ffcf9a"), fogNear: 60, fogFar: 520, hemi: 0.95, sunI: 2.3, sunEl: 0.3, sunAz: 1.25, lamps: 0, windows: 0.05, stars: 0, bloom: 0.25, exposure: 1.0, rain: 0, wet: 0 }),
  siang: () => ({ top: C("#2f7fd9"), horizon: C("#cfe6fb"), fog: C("#cde0ef"), hemiSky: C("#d8ecff"), hemiGround: C("#76694f"), sun: C("#fff4e2"), fogNear: 90, fogFar: 650, hemi: 1.1, sunI: 3.0, sunEl: 1.05, sunAz: 0.45, lamps: 0, windows: 0, stars: 0, bloom: 0.15, exposure: 0.95, rain: 0, wet: 0 }),
  sore: () => ({ top: C("#45559c"), horizon: C("#ff9f62"), fog: C("#eba27a"), hemiSky: C("#ffcfa6"), hemiGround: C("#4a3a40"), sun: C("#ff944d"), fogNear: 55, fogFar: 480, hemi: 0.8, sunI: 2.5, sunEl: 0.15, sunAz: -1.35, lamps: 0.7, windows: 0.25, stars: 0, bloom: 0.45, exposure: 1.05, rain: 0, wet: 0 }),
  malam: () => ({ top: C("#040918"), horizon: C("#1a2848"), fog: C("#131c31"), hemiSky: C("#3a4b78"), hemiGround: C("#16161e"), sun: C("#9db2ff"), fogNear: 40, fogFar: 400, hemi: 0.26, sunI: 0.3, sunEl: 0.85, sunAz: 2.4, lamps: 3.2, windows: 1.1, stars: 1, bloom: 0.8, exposure: 1.0, rain: 0, wet: 0 }),
};
function targetEnv(time: TimeKey, weather: WeatherKey) {
  const e = PRESETS[time]();
  if (weather !== "cerah") {
    const rain = weather === "hujan", grey = C(time === "malam" ? "#151a24" : rain ? "#8d969e" : "#a9b2ba"), k = rain ? 0.8 : 0.55;
    e.top.lerp(grey, k); e.horizon.lerp(grey, k); e.fog.lerp(grey, k); e.hemiSky.lerp(grey, 0.5);
    e.sunI *= rain ? 0.2 : 0.45; e.fogNear *= rain ? 0.35 : 0.7; e.fogFar *= rain ? 0.45 : 0.75;
    if (rain) { e.rain = 1; e.wet = 1; e.lamps = Math.max(e.lamps, time === "siang" ? 0 : 1.2); e.windows = Math.max(e.windows, 0.4); }
  }
  return e;
}
function lerpEnv(a: Env, b: Env, k: number) {
  for (const key of Object.keys(a) as (keyof Env)[]) {
    const v = a[key];
    if (v instanceof THREE.Color) v.lerp(b[key] as THREE.Color, k);
    else (a as Record<keyof Env, unknown>)[key] = v + ((b[key] as number) - v) * k;
  }
}

// ---------- road network ----------
type Seg = { ax: number; az: number; bx: number; bz: number; ux: number; uz: number; len: number; w: number; n: string; k: string; road: number };
type Edge = { a: number; b: number; seg: Seg; dx: number; dz: number };
const CAR_ROADS = new Set(["trunk", "primary", "secondary", "tertiary", "unclassified", "residential"]);
const BIG_ROADS = new Set(["trunk", "primary", "secondary", "tertiary"]);
const SPEED: Record<string, number> = { trunk: 12, primary: 11, secondary: 10, tertiary: 9, unclassified: 7, residential: 7, living_street: 5, pedestrian: 4 };

function segDist(x: number, z: number, s: Seg) {
  const t = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.len));
  const px = s.ax + s.ux * t * s.len, pz = s.az + s.uz * t * s.len;
  return { d: Math.hypot(x - px, z - pz), px, pz, t };
}

/** Volumetric-style height fog: a low mist layer, thicker near the ground and broken up by procedural noise. */
function setFogChunks(cheap: boolean) {
  THREE.ShaderChunk.fog_pars_vertex = "#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWorld;\n#endif";
  THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    vec4 fogWp = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      fogWp = instanceMatrix * fogWp;
    #endif
    vFogWorld = (modelMatrix * fogWp).xyz;
  #endif`;
  THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
  #ifdef FOG_EXP2
  uniform float fogDensity;
  #else
  uniform float fogNear; uniform float fogFar;
  #endif
  float fogHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float fogNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(fogHash(i), fogHash(i + vec2(1, 0)), f.x), mix(fogHash(i + vec2(0, 1)), fogHash(i + vec2(1, 1)), f.x), f.y); }
  #endif`;
  THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
  float fogFactor = 1.0 - exp(- fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  float fogN = ${cheap ? "fogNoise(vFogWorld.xz * 0.02)" : "fogNoise(vFogWorld.xz * 0.015) * 0.6 + fogNoise(vFogWorld.xz * 0.06) * 0.4"};
  float mist = exp(- max(vFogWorld.y, 0.0) * 0.09) * smoothstep(12.0, 110.0, vFogDepth) * (0.4 + 0.6 * fogN);
  fogFactor = clamp(fogFactor + (1.0 - fogFactor) * mist * 0.28, 0.0, 1.0);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
  #endif`;
}

/** Tileable fractal value noise (procedural), baked into a normal map and a roughness map. */
function noiseMaps(size = 256, cells = 16, base = 0.85, spread = 0.25, seed = 1, bump = 6, stones = 0) {
  const rnd = mulberry32(seed);
  const lat = (c: number) => { const v = new Float32Array(c * c); for (let i = 0; i < v.length; i++) v[i] = rnd(); return v; };
  const octaves = [cells, cells * 2, cells * 4, cells * 8].map(c => ({ c, v: lat(c) }));
  const sm = (t: number) => t * t * (3 - 2 * t);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let sum = 0, amp = 1, norm = 0;
    for (const { c, v } of octaves) {
      const fx = (x / size) * c, fy = (y / size) * c, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
      const at = (i: number, j: number) => v[((j % c) * c) + (i % c)];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      sum += (a + (b - a) * ty) * amp; norm += amp; amp *= 0.5;
    }
    h[y * size + x] = sum / norm;
    if (stones) {
      // Running-bond paving: stones are raised, the joints between them sink.
      const sy = (y / size) * stones, row = Math.floor(sy), sx = (x / size) * stones + (row % 2) * 0.5;
      const ex = Math.min(sx - Math.floor(sx), 1 - (sx - Math.floor(sx))), ey = Math.min(sy - row, 1 - (sy - row));
      h[y * size + x] = h[y * size + x] * 0.35 + Math.min(1, Math.min(ex, ey) * 9) * 0.65;
    }
  }
  const make = (fill: (i: number, x: number, y: number, d: Uint8ClampedArray) => void) => canvasTex(size, size, g => {
    const img = g.createImageData(size, size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) fill(y * size + x, x, y, img.data);
    g.putImageData(img, 0, 0);
  });
  const H = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const normal = make((i, x, y, d) => {
    const dx = (H(x + 1, y) - H(x - 1, y)) * bump, dy = (H(x, y + 1) - H(x, y - 1)) * bump, l = Math.hypot(dx, dy, 1);
    d[i * 4] = (-dx / l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (1 / l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255;
  });
  normal.colorSpace = THREE.NoColorSpace;
  const rough = make((i, _x, _y, d) => { const r = (base + (h[i] - 0.5) * spread * 2) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = r; d[i * 4 + 3] = 255; });
  rough.colorSpace = THREE.NoColorSpace;
  return { normal, rough };
}

// Volumetric-style height fog: a low mist layer, thicker near the ground and broken up by procedural noise.
export async function createDrive(o: Opts): Promise<DriveApi> {
  const mobile = matchMedia("(hover: none), (max-width: 760px)").matches;
  setFogChunks(mobile);
  o.onProgress(0.04, "Ngundeur peta Bandung…");
  const res = await fetch("/drive/bandung.json");
  if (!res.ok) throw new Error("map");
  const data = (await res.json()) as MapData;
  const [BX0, BZ0, BX1, BZ1] = data.bounds ?? [-860, -860, 860, 860];
  const inBounds = (x: number, z: number, pad = 0) => x > BX0 - pad && x < BX1 + pad && z > BZ0 - pad && z < BZ1 + pad;

  o.onProgress(0.12, "Nyiapkeun mesin grafis…"); await wait();
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  // Quality tiers. Phones start at 0 and desktops at 2; the frame-time governor moves between them.
  // 0: phone-lite  1: phone  2: desktop-lite (post: bloom)  3: desktop-full (post: bloom + GTAO, sharper reflections)
  const TIERS = [
    { dpr: 1, shadow: 512, box: 26, post: false, ao: false, refl: 0, cast: false },
    { dpr: 1.25, shadow: 1024, box: 40, post: false, ao: false, refl: 0, cast: true },
    { dpr: 1.5, shadow: 2048, box: 60, post: true, ao: false, refl: 256, cast: true },
    { dpr: 2, shadow: 2048, box: 60, post: true, ao: true, refl: 512, cast: true },
  ];
  let tier = mobile ? 0 : 2, resScale = 1, dpr = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft edges come from shadow.radius below
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  o.host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0xffffff, 60, 500); scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(58, 1, 0.3, 1500);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environmentTarget = pmrem.fromScene(room, 0.04);
  scene.environment = environmentTarget.texture;
  room.dispose();

  // Post-processing is built only when a tier needs it, so phones never allocate its targets or shaders.
  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null, gtao: GTAOPass | null = null;
  function ensurePost() {
    if (composer) return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.4, 0.85);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // Shared uniforms for the custom lighting terms below.
  const FX = { uSunView: { value: new THREE.Vector3(0, 1, 0) }, uSss: { value: new THREE.Color() }, uRim: { value: new THREE.Color() } };
  const patchLight = (m: THREE.Material, code: string) => {
    m.customProgramCacheKey = () => code;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, FX);
      sh.fragmentShader = "uniform vec3 uSunView; uniform vec3 uSss; uniform vec3 uRim;\n" + sh.fragmentShader.replace("#include <opaque_fragment>", code + "\n#include <opaque_fragment>");
    };
  };
  // Subsurface scattering for leaves: sunlight glows through the canopy when you look towards the sun.
  const SSS = "{ vec3 vd = normalize(-vViewPosition); float back = pow(max(dot(vd, uSunView), 0.0), 4.0); float wrap = max(dot(-normal, uSunView), 0.0) * 0.35; outgoingLight += diffuseColor.rgb * uSss * (back + wrap); }";
  // Fresnel rim light on vehicles and people.
  const RIM = "{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0); outgoingLight += uRim * fr * smoothstep(0.06, 0.35, dot(diffuseColor.rgb, vec3(0.333))) * (1.0 - roughnessFactor * 0.5); }";
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.radius = 3; sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.5;
  scene.add(sun, sun.target);

  // Sky, stars, mountains (Bandung sits in a basin ringed by mountains), clouds.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C("#3a7bd5") }, horizon: { value: C("#ffffff") }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: C("#ffffff") } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
      void main(){ float h = max(vDir.y, 0.0); vec3 col = mix(horizon, top, pow(h, 0.55));
        float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
        col += sunColor * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.08);
        if (vDir.y < 0.0) col = horizon * 0.92;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Group(); scene.add(sky);
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat));
  const starPos: number[] = [];
  for (let i = 0; i < 700; i++) { const a = rand() * Math.PI * 2, y = 0.08 + rand() * 0.92, r = Math.sqrt(1 - y * y); starPos.push(Math.cos(a) * r * 900, y * 900, Math.sin(a) * r * 900); }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  sky.add(new THREE.Points(starGeo, starMat));
  const mountainMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, fog: false });
  const mountainParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rand() * 0.2, d = 1250 + rand() * 150, r = 160 + rand() * 160, h = 110 + rand() * 170;
    mountainParts.push(colored(new THREE.ConeGeometry(r, h, 7, 1).translate(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d), new THREE.Color("#4e7552").lerp(C("#6a83a0"), rand() * 0.6)));
  }
  // Tangkuban Parahu: the long, flat-topped volcano north of the city.
  mountainParts.push(colored(new THREE.CylinderGeometry(160, 520, 260, 9, 1).scale(1.8, 1, 0.7).translate(-150, 128, -1350), "#4f6e5c"));
  const mountains = new THREE.Mesh(merge(mountainParts), mountainMat); sky.add(mountains);
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, fog: false, transparent: true, opacity: 0.92 });
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const parts: THREE.BufferGeometry[] = [], n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) parts.push(new THREE.IcosahedronGeometry(16 + rand() * 16, 1).scale(1.6, 0.7, 1).translate(k * 20 - n * 10, rand() * 6, rand() * 14));
    const g = mergeGeometries(parts)!; parts.forEach(p => p.dispose());
    const m = new THREE.Mesh(g, cloudMat), a = rand() * Math.PI * 2, d = 250 + rand() * 600;
    m.position.set(Math.cos(a) * d, 160 + rand() * 80, Math.sin(a) * d); clouds.push(m); sky.add(m);
  }

  // ---------- road network from OSM ----------
  o.onProgress(0.22, "Ngaspal jalan…"); await wait();
  const tollSegs: Seg[] = [];
  const segs: Seg[] = [], segGrid = new Grid<Seg>(30);
  const nodeIds = new Map<string, number>(), nodes: { x: number; z: number; out: number[]; deg: number }[] = [], edges: Edge[] = [];
  const nodeAt = (x: number, z: number) => {
    const k = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    let id = nodeIds.get(k);
    if (id === undefined) { id = nodes.length; nodeIds.set(k, id); nodes.push({ x, z, out: [], deg: 0 }); }
    return id;
  };
  const inMap = (p: XZ) => inBounds(p[0], p[1], 60);
  data.roads.forEach((r, ri) => {
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1];
      if (!inMap(r.p[i]) || !inMap(r.p[i + 1])) continue;
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.05) continue;
      const s: Seg = { ax, az, bx, bz, ux: (bx - ax) / len, uz: (bz - az) / len, len, w: r.w, n: r.n, k: r.k, road: ri };
      if (r.k.startsWith("motorway") || (r.b && r.n.startsWith("Jalan Layang"))) { tollSegs.push(s); continue; }
      segs.push(s);
      const pad = r.w / 2 + 3;
      segGrid.add(s, Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad);
      const a = nodeAt(ax, az), b = nodeAt(bx, bz);
      nodes[a].deg++; nodes[b].deg++;
      if (r.k === "pedestrian") continue;
      if (r.o >= 0) { nodes[a].out.push(edges.length); edges.push({ a, b, seg: s, dx: s.ux, dz: s.uz }); }
      if (r.o <= 0) { nodes[b].out.push(edges.length); edges.push({ a: b, b: a, seg: s, dx: -s.ux, dz: -s.uz }); }
    }
  });
  const segEdges = new Map<Seg, number[]>();
  edges.forEach((e, i) => { const l = segEdges.get(e.seg); if (l) l.push(i); else segEdges.set(e.seg, [i]); });
  /** A random street segment somewhere between rMin and rMax metres from (x, z). */
  function segNear(x: number, z: number, rMin: number, rMax: number, ok: (s: Seg) => boolean) {
    for (let t = 0; t < 40; t++) {
      const a = rand() * Math.PI * 2, d = rMin + rand() * (rMax - rMin), list = segGrid.at(x + Math.cos(a) * d, z + Math.sin(a) * d).filter(ok);
      if (list.length) return pick(list);
    }
    return null;
  }
  const nearestSeg = (x: number, z: number) => {
    let best: Seg | null = null, bd = Infinity;
    for (const s of segGrid.at(x, z)) { const d = segDist(x, z, s).d - s.w / 2; if (d < bd) { bd = d; best = s; } }
    return best;
  };
  function nearestSegWhere(x: number, z: number, ok: (s: Seg) => boolean) {
    let best: Seg | null = null, bd = Infinity;
    for (const s of segs) if (ok(s)) { const d = segDist(x, z, s).d; if (d < bd) { bd = d; best = s; } }
    return best;
  }
  const onRoad = (x: number, z: number, r: number) => {
    if (!inBounds(x, z)) return false;
    for (const s of segGrid.at(x, z)) if (segDist(x, z, s).d <= s.w / 2 + 1.4 - r) return true;
    return false;
  };

  // Static scenery is split into 200 m chunks: the frustum culls chunks off-screen, and `updateTiles`
  // hides chunks beyond a per-kind distance (shorter on phones).
  const CHUNK = 200, K = mobile ? 0.7 : 1;
  const VIEW = { road: 760 * K, props: 380 * K, small: 220 * K };
  const farList: { o: THREE.Object3D; x: number; z: number; far: number }[] = [];
  const track = (o: THREE.Object3D, x: number, z: number, far: number) => farList.push({ o, x, z, far });
  const chunkKey = (x: number, z: number) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
  // Road surfaces and street dressing are queued per chunk and built lazily, nearest first.
  type Q3 = { walk: Quads; kerb: Quads; paint: Quads };
  const roadJobs = new Map<string, { x: number; z: number; list: ((q: Q3) => void)[] }>();
  const queue = (x: number, z: number, fn: (q: Q3) => void) => {
    const k = chunkKey(x, z); let j = roadJobs.get(k);
    if (!j) { const [i, jj] = k.split(",").map(Number); roadJobs.set(k, (j = { x: (i + 0.5) * CHUNK, z: (jj + 0.5) * CHUNK, list: [] })); }
    j.list.push(fn);
  };
  /** Queue one mesh per chunk from the segments whose midpoint falls in it. */
  function chunkedSegs(list: Seg[], build: (l: Seg[]) => THREE.BufferGeometry, mat: THREE.Material, far: number) {
    const groups = new Map<string, Seg[]>();
    for (const sg of list) { const k = chunkKey((sg.ax + sg.bx) / 2, (sg.az + sg.bz) / 2); let g = groups.get(k); if (!g) groups.set(k, (g = [])); g.push(sg); }
    for (const [k, l] of groups) {
      const [i, j] = k.split(",").map(Number), x = (i + 0.5) * CHUNK, z = (j + 0.5) * CHUNK;
      queue(x, z, () => { const m = new THREE.Mesh(build(l), mat); m.receiveShadow = true; scene.add(m); track(m, x, z, far); m.visible = Math.abs(x - car.x) < far + CHUNK / 2 && Math.abs(z - car.z) < far + CHUNK / 2; });
    }
  }
  /** Quads collected per chunk and material, then built into one mesh per chunk. */
  const TRI = [0, 1, 2, 0, 2, 3];
  class Quads {
    private chunks = new Map<string, { p: number[]; n: number[]; uv: number[] }>();
    constructor(private mat: THREE.Material, private far: number, private uvS = 1, private cast = false) {}
    /** a,b,c,d in order around the quad; nrm is the side it should face. u0/u1 run along it for vertical faces. */
    add(a: number[], b: number[], c: number[], d: number[], nrm: number[], u0 = 0, u1 = 0, v = 0) {
      const k = chunkKey((a[0] + c[0]) / 2, (a[2] + c[2]) / 2); let ch = this.chunks.get(k); if (!ch) this.chunks.set(k, (ch = { p: [], n: [], uv: [] }));
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
      const flip = cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0, q = flip ? [a, d, c, b] : [a, b, c, d], us = flip ? [u0, u0, u1, u1] : [u0, u1, u1, u0];
      const horiz = Math.abs(nrm[1]) > 0.5;
      for (const i of TRI) {
        const pt = q[i]; ch.p.push(pt[0], pt[1], pt[2]); ch.n.push(nrm[0], nrm[1], nrm[2]);
        if (horiz) ch.uv.push(pt[0] / this.uvS, pt[2] / this.uvS); else ch.uv.push(us[i], v + (pt[1] > 0.06 ? 0.5 : 0));
      }
    }
    build() {
      for (const [k, ch] of this.chunks) {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(ch.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(ch.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(ch.uv, 2));
        const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = this.cast; scene.add(m);
        const [i, j] = k.split(",").map(Number), x = (i + 0.5) * CHUNK, z = (j + 0.5) * CHUNK; track(m, x, z, this.far);
        m.visible = Math.abs(x - car.x) < this.far + CHUNK / 2 && Math.abs(z - car.z) < this.far + CHUNK / 2;
      }
      this.chunks.clear();
    }
  }

  /** Flat ribbons for every segment plus round joints, as one geometry with world-space UVs. */
  function ribbons(list: Seg[], extra: number, y: number, uvScale: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const vert = (x: number, z: number) => { pos.push(x, y, z); uv.push(x / uvScale, z / uvScale); return pos.length / 3 - 1; };
    const joints = new Map<string, number>();
    for (const s of list) {
      const hw = s.w / 2 + extra, nx = -s.uz * hw, nz = s.ux * hw;
      const a = vert(s.ax + nx, s.az + nz), b = vert(s.ax - nx, s.az - nz), c = vert(s.bx - nx, s.bz - nz), d = vert(s.bx + nx, s.bz + nz);
      idx.push(a, c, b, a, d, c);
      for (const [x, z] of [[s.ax, s.az], [s.bx, s.bz]]) { const k = `${Math.round(x * 10) / 10},${Math.round(z * 10) / 10}`; joints.set(k, Math.max(joints.get(k) ?? 0, hw)); }
    }
    joints.forEach((r, k) => {
      const [x, z] = k.split(",").map(Number), c = vert(x, z), first = pos.length / 3;
      for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; vert(x + Math.cos(t) * r, z + Math.sin(t) * r); }
      for (let i = 0; i < 14; i++) idx.push(c, first + ((i + 1) % 14), first + i);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    g.setIndex(idx);
    return g;
  }
  // Two city-sized triangles lose depth precision near the camera on mobile.
  // Render the base behind the street layers without writing into their depth buffer.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000, 32, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#a59d8e", roughness: 1, depthWrite: false }));
  sky.renderOrder = -2;
  ground.renderOrder = -1;
  ground.position.y = -0.05; ground.receiveShadow = true; scene.add(ground);
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: paveTex(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex(), color: "#6f7277", roughness: 1 });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex(), roughness: 0.85 });
  // Procedural surface detail (seeded, generated once): fine-grain asphalt, concrete slabs, Braga's paving.
  for (const [m, cells, base, spread, seed, bump, stones, ns] of [[asphaltMat, 48, 0.9, 0.18, 11, 3, 0, 0.35], [sidewalkMat, 16, 0.92, 0.2, 23, 5, 8, 0.7], [cobbleMat, 16, 0.8, 0.3, 37, 7, 16, 0.9]] as const) {
    const nm = noiseMaps(mobile ? 128 : 256, cells, base, spread, seed, bump, stones);
    for (const t of [nm.normal, nm.rough]) { t.repeat.copy(m.map!.repeat); t.anisotropy = mobile ? 2 : 8; }
    m.normalMap = nm.normal; m.normalScale.set(ns, ns); m.roughnessMap = nm.rough; m.roughness = 1;
    m.map!.anisotropy = mobile ? 2 : 8;
  }
  // Asphalt: large-scale world-space noise for patched repairs, worn wheel paths and, when wet, puddles
  // that turn glossy in hollows while the rest stays matt — so reflections break up the way real roads do.
  const roadU = { uWet: { value: 0 } };
  asphaltMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, roadU);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRoadW;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvRoadW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vRoadW; uniform float uWet;
      float rh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float big = rn(vRoadW.xz * 0.045) * 0.65 + rn(vRoadW.xz * 0.17) * 0.35;
        float patchA = smoothstep(0.66, 0.69, rn(vRoadW.xz * 0.03 + 7.0));
        diffuseColor.rgb *= mix(0.92 + big * 0.16, 0.78, patchA);
        float puddle = smoothstep(0.58, 0.72, big) * uWet;
        diffuseColor.rgb *= 1.0 - uWet * 0.35 - puddle * 0.15;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.7, uWet);
        roughnessFactor = mix(roughnessFactor, 0.06, puddle);`);
  };
  const puddleMirror = mobile ? null : new Reflector(new THREE.PlaneGeometry(1,1), {
    textureWidth:256, textureHeight:256, multisample:0, clipBias:.003
  });
  if(puddleMirror){
    puddleMirror.rotation.x=-Math.PI/2;
    puddleMirror.visible=false;
    const surface=puddleMirror.material as THREE.ShaderMaterial;
    surface.transparent=true;
    surface.depthWrite=false;
    surface.vertexShader="varying vec2 wetUV;\n"+surface.vertexShader.replace("void main() {","void main() { wetUV=uv;");
    surface.fragmentShader="varying vec2 wetUV;\n"+surface.fragmentShader.replace("#include <tonemapping_fragment>",`
      vec2 d=wetUV-.5;
      float edge=length(d*vec2(1.8,2.))+.06*sin(wetUV.y*84.+sin(wetUV.x*31.));
      gl_FragColor.a=.31*(1.-smoothstep(.42,.93,edge));
      #include <tonemapping_fragment>`);
    scene.add(puddleMirror);
  }
  const isBraga = (s: Seg) => s.n === "Jalan Braga";
  chunkedSegs(segs.filter(s => !isBraga(s)), l => ribbons(l, 0, 0.03, 7), asphaltMat, VIEW.road);
  chunkedSegs(segs.filter(isBraga), l => ribbons(l, 0, 0.031, 3), cobbleMat, VIEW.road);
  // Tol Padaleunyi runs on an embankment/viaduct: an elevated deck the motorbike can't ride on.
  if (tollSegs.length) {
    const deck = ribbons(tollSegs, 0.6, 6.6, 7); deck.deleteAttribute("uv");
    const tollParts: THREE.BufferGeometry[] = [colored(deck, "#6f7277")];
    for (const t of tollSegs) {
      const ry = Math.atan2(t.ux, t.uz);
      for (let d = 0; d < t.len; d += 28) { const x = t.ax + t.ux * d, z = t.az + t.uz * d; tollParts.push(box(t.w * 0.7, 6.5, 1.4, x, 3.25, z, "#9a978f", ry)); }
      for (const sd of [-1, 1]) { const off = t.w / 2 + 0.5; tollParts.push(box(0.35, 1.0, t.len, (t.ax + t.bx) / 2 - t.uz * off * sd, 7.1, (t.az + t.bz) / 2 + t.ux * off * sd, "#c9c6bd", ry)); }
    }
    const toll = new THREE.Mesh(merge(tollParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    toll.castShadow = toll.receiveShadow = true; scene.add(toll);
  }

  // Parks (the Alun-alun's synthetic lawn is famously bright green), the Cikapundung river, the railway.
  const flatParts: THREE.BufferGeometry[] = [];
  for (const g of data.green) {
    if (g.p.length < 3) continue;
    const alun = g.n.startsWith("Alun");
    const geo = new THREE.ShapeGeometry(new THREE.Shape(g.p.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, alun ? 0.05 : 0.04, 0);
    geo.deleteAttribute("uv"); flatParts.push(colored(geo, alun ? "#55b13c" : "#6f9a4e"));
  }
  const lineRibbon = (lines: XZ[][], w: number, y: number, c: string) => {
    const list: Seg[] = [];
    for (const l of lines) for (let i = 0; i < l.length - 1; i++) {
      const [ax, az] = l[i], [bx, bz] = l[i + 1], len = Math.hypot(bx - ax, bz - az);
      if (len > 0.05) list.push({ ax, az, bx, bz, ux: (bx - ax) / len, uz: (bz - az) / len, len, w, n: "", k: "", road: -1 });
    }
    const g = ribbons(list, 0, y, 4); g.deleteAttribute("uv");
    return colored(g, c);
  };
  flatParts.push(lineRibbon(data.river, 9, 0.02, "#4c7f93"), lineRibbon(data.rail, 4.5, 0.02, "#7a7066"));
  const flats = new THREE.Mesh(merge(flatParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  flats.receiveShadow = true; scene.add(flats);

  // Lane markings and zebra crossings.
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const place = (x: number, y: number, z: number, ry: number, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(up, ry), new THREE.Vector3(sx, sy, sz));
  /** Instanced props, one InstancedMesh per chunk so culling skips far ones; returns a handle indexed like `mats`. */
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], cast = false, far = VIEW.props) => {
    const groups = new Map<string, number[]>();
    mats.forEach((m, k) => { const key = chunkKey(m.elements[12], m.elements[14]); let g = groups.get(key); if (!g) groups.set(key, (g = [])); g.push(k); });
    const meshes: THREE.InstancedMesh[] = [], where = new Int32Array(mats.length * 2);
    for (const ids of groups.values()) {
      const m = new THREE.InstancedMesh(geo, mat, ids.length);
      ids.forEach((g, i) => { m.setMatrixAt(i, mats[g]); where[g * 2] = meshes.length; where[g * 2 + 1] = i; });
      m.receiveShadow = true; m.castShadow = cast; m.computeBoundingSphere(); scene.add(m); meshes.push(m);
      track(m, m.boundingSphere!.center.x, m.boundingSphere!.center.z, far);
    }
    return {
      setColorAt: (k: number, c: THREE.Color) => meshes[where[k * 2]].setColorAt(where[k * 2 + 1], c),
      setMatrixAt: (k: number, x: THREE.Matrix4) => meshes[where[k * 2]].setMatrixAt(where[k * 2 + 1], x),
      commit: () => meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }),
    };
  };
  // JPL 164: survey coordinates on the bundled east-west railway at Jalan Sunda.
  const rail = [...data.rail[86], ...data.rail[85].slice(1), ...data.rail[109].slice(1)];
  const railDistances = [0];
  for (let i = 1; i < rail.length; i++) railDistances.push(railDistances[i-1] + Math.hypot(rail[i][0]-rail[i-1][0], rail[i][1]-rail[i-1][1]));
  const crossing = { x: 1069.7, z: -184.9, heading: 2.962, chainage: 2498.54 };
  const transitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76 });
  const coachParts = [box(2.75, 2.8, 16, 0, 2.05, 0, "#dddcd4"), box(2.78,.26,16.02,0,1.46,0,"#ce512e"),box(2.4,.55,14,0,.54,0,"#3b4042")];
  for(let z=-6.4; z<7; z+=2) coachParts.push(box(2.78,.83,1.52,0,2.55,z,"#374854"));
  const coach = new THREE.Mesh(merge(coachParts),transitMat);
  const cab = new THREE.Group();
  const locomotive = [
    box(2.8,2.5,15,0,2,0,"#efeee9"), box(2.84,1.15,10,0,1.55,-1,"#e36d29"),
    box(2.9,.42,15.2,0,.66,0,"#9e3027"), box(2.44,.8,14,0,3,0,"#303946"),
    box(2.84,.85,2.7,0,3,6.25,"#283948"),box(2.94,.19,3.4,0,3.57,6,"#92989c"),
    box(2.88,.6,15.1,0,.37,0,"#272a2f")
  ];
  for(let z=-5; z<4; z+=.48) locomotive.push(box(2.89,.55,.23,0,2.54,z,"#575e62"));
  cab.add(new THREE.Mesh(merge(locomotive),transitMat));
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(2.4,.85),
    new THREE.MeshBasicMaterial({map:labelTex("KAI","#213a72","#fffaf1")}));
  badge.position.set(0,1.95,7.54); cab.add(badge);
  for(const side of [-1,1]){
    const logo=badge.clone(); logo.position.set(side*1.43,1.93,6);logo.rotation.y=side*Math.PI/2;cab.add(logo);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(.14,8,6),new THREE.MeshBasicMaterial({color:"#fff6cd"}));
    lamp.position.set(side*1.03,1.27,7.54);cab.add(lamp);
  }
  const coaches = [cab,coach,coach.clone(),coach.clone(),coach.clone()];
  const warning = new THREE.MeshBasicMaterial({color:"#341a1b"});
  scene.add(...coaches);
  const gates: THREE.Group[] = [];
  function transitSign(group: THREE.Group, title: string, w: number, y: number, color: string) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w,.72),new THREE.MeshBasicMaterial({map:labelTex(title,color)}));
    sign.position.y=y;group.add(sign);
    if (title==="AWAS KERETA" || title==="20 km/h" || title==="HALTE BRT") {
      const reverse = sign.clone();
      reverse.rotation.y = Math.PI;
      group.add(reverse);
    }
  }
  for (const side of [-1,1]) {
    const base = new THREE.Group();
    base.rotation.y = crossing.heading + (side===1?0:Math.PI);
    base.position.set(crossing.x,0,crossing.z);
    base.translateZ(-8);base.translateX(-5.8);
    base.add(new THREE.Mesh(box(.45,2,.5,0,1,0,"#555752"),transitMat));
    for(const x of [-.3,.3]){
      const flash=new THREE.Mesh(new THREE.SphereGeometry(.19,10,8),warning);
      flash.position.set(x,2.12,0);base.add(flash);
    }
    transitSign(base,"AWAS KERETA",2.4,2.7,"#a44429");
    const pivot = new THREE.Group();pivot.position.y=1.4;base.add(pivot);
    const stripes = Array.from({length:12},(_,i)=>box(.9,.15,.14,i*.9+.45,0,0,i%2?"#eee9db":"#be372c"));
    pivot.add(new THREE.Mesh(merge(stripes),transitMat));gates.push(pivot);scene.add(base);
  }
  for(const street of ["Jalan Asia Afrika","Jalan Rajawali Barat"]) {
    const s=segs.find(r=>r.n===street && r.len>20);
    if(!s)continue;
    const stop=new THREE.Group(), offset=s.w/2+1.7;
    stop.position.set((s.ax+s.bx)/2-s.uz*offset,0,(s.az+s.bz)/2+s.ux*offset);
    stop.rotation.y=Math.atan2(s.ux,s.uz)+Math.PI/2;
    stop.add(new THREE.Mesh(merge([box(6,.22,2.2,0,2.8,0,"#255b70"),box(4,.22,.65,0,.55,0,"#866a53"),...[-2.6,2.6].map(x=>box(.14,2.8,.14,x,1.4,.7,"#68757a"))]),transitMat));
    transitSign(stop,"HALTE BRT",3.5,2.32,"#285468");scene.add(stop);
  }
  // Rails and sleepers follow the same centreline as the wheelsets.
  // A compressed grade lifts the track clear of Sumatra, Merdeka and Braga.
  const railHeight=(d:number)=>6.3*THREE.MathUtils.smoothstep(d,2580,2920);
  const terminus=railDistances[rail.length-1];
  for(let chunk=2150;chunk<terminus;chunk+=150){
    const parts:THREE.BufferGeometry[]=[];
    for(let d=chunk;d<Math.min(chunk+150,terminus);d+=6){
      const [x,z,ux,uz]=sampleRail(d);
      const h=Math.atan2(ux,uz), y=railHeight(d);
      if(y>.01) {
        parts.push(box(4.8,.85,6.2,x,y-.44,z,"#777e80",h));
        if(d%24===14 && !onRoad(x,z,-1.8)) parts.push(cyl(.78,1,y,x,y/2,z,"#97968e"));
      }
      for(const side of [-1,1]){
        if(y>1) parts.push(box(.18,.84,6.12,x+uz*side*2.24,y+.35,z-ux*side*2.24,"#415560",h));
        const beam=box(.1,.12,6.12,0,0,0,"#909499");
        beam.rotateX(-Math.atan((railHeight(d+3)-railHeight(d-3))/6)).rotateY(h).translate(x+uz*side*.55,y+.13,z-ux*side*.55);
        parts.push(beam);
        for(const offset of [side*.75,side*2.25])
          parts.push(box(2.35,.08,.3,x+ux*offset,railHeight(d+offset)+.05,z+uz*offset,"#5a5045",h));
      }
    }
    scene.add(new THREE.Mesh(merge(parts),transitMat));
  }
  // Viaduct above the two arms of Perintis Kemerdekaan.
  for(const side of [-1,1]){
    const truss=new THREE.Group();
    const [x,z,ux,uz]=sampleRail(3722);
    truss.rotation.y=Math.atan2(ux,uz);
    truss.position.set(x+uz*side*2.45,6.3,z-ux*side*2.45);
    const steel=[box(.35,.32,68,0,3,0,"#435961"),box(.38,.45,68,0,0,0,"#354750")];
    for(let i=0;i<17;i++)steel.push(box(.22,.22,5,0,0,0,"#506970").rotateX((i%2?1:-1)*.644).translate(0,1.5,i*4-32));
    truss.add(new THREE.Mesh(merge(steel),transitMat));
    const plaque=new THREE.Mesh(new THREE.PlaneGeometry(9,1.45),new THREE.MeshBasicMaterial({map:labelTex("VIADUCT","#20494b")}));
    plaque.position.set(side*.25,1.6,0);plaque.rotation.y=side*Math.PI/2;truss.add(plaque);
    scene.add(truss);
  }
  function sampleRail(distance:number):[number,number,number,number] {
    let i=1;
    while(i<rail.length-1 && railDistances[i]<distance)i++;
    const start=rail[i-1], end=rail[i], length=railDistances[i]-railDistances[i-1];
    const ux=(end[0]-start[0])/length,uz=(end[1]-start[1])/length;
    return [start[0]+ux*(distance-railDistances[i-1]),start[1]+uz*(distance-railDistances[i-1]),ux,uz];
  }
  for(const side of [-1,1]) {
    const sign=new THREE.Group();
    sign.rotation.y=crossing.heading+(side===1?0:Math.PI);
    sign.position.set(crossing.x,0,crossing.z);sign.translateZ(-45);sign.translateX(6.2);
    sign.add(new THREE.Mesh(cyl(.08,.08,2.8,0,1.4,0,"#666c6f"),transitMat));
    transitSign(sign,"20 km/h",1.5,2.65,"#983321");scene.add(sign);
  }
  function crossingSpeed(x:number,z:number) {
    const dx=x-crossing.x,dz=z-crossing.z;
    return Math.abs(dx*Math.cos(crossing.heading)-dz*Math.sin(crossing.heading))<7 &&
      Math.abs(dx*Math.sin(crossing.heading)+dz*Math.cos(crossing.heading))<45 ? 20/3.6 : Infinity;
  }
  let railClosed=false;
  function moveTrain(time:number) {
    const phase=(time+12)%119;
    railClosed=phase>=12 && phase<34;
    const raised=Math.max(0,Math.min(1,(15-phase)/3))+Math.max(0,Math.min(1,(phase-31)/3));
    warning.color.set(railClosed && Math.floor(time*3)%2 ? "#ff2715" : "#421719");
    for(const pivot of gates)pivot.rotation.z=raised*1.45;
    for(let i=0;i<coaches.length;i++){
      const dist=crossing.chainage+(phase-22)*16-i*17;
      const [x,z,ux,uz]=sampleRail(dist);
      coaches[i].visible=dist>=2150 && dist<terminus;
      coaches[i].rotation.x=-Math.atan((railHeight(dist+8)-railHeight(dist-8))/16);
      coaches[i].rotation.order="YXZ";
      coaches[i].position.set(x,railHeight(dist),z);coaches[i].rotation.y=Math.atan2(ux,uz);
    }
  }
  function crossingLimit(x:number,z:number,h:number,half:number) {
    if(!railClosed || Math.abs(x-crossing.x)>35 || Math.abs(z-crossing.z)>35)return Infinity;
    const dx=crossing.x-x,dz=crossing.z-z;
    const ahead=dx*Math.sin(h)+dz*Math.cos(h);
    if(ahead<=3 || Math.abs(dx*Math.cos(h)-dz*Math.sin(h))>7)return Infinity;
    return Math.max(0,(ahead-9-half)*1.25);
  }
  const roadOneway = (s: Seg) => data.roads[s.road].o !== 0;
  // Street dressing, per OSM way: raised pavements with kerbs, edge lines, centre dashes, stop lines and
  // zebras. Every run stops short of a junction by the widest crossing road, so junctions stay clean asphalt.
  const paint = new THREE.MeshStandardMaterial({ color: "#eeece4", roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const kerbTex = canvasTex(64, 16, g => {
    // Top half: Bandung's black-and-white painted kerb (main roads). Bottom half: plain concrete.
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? "#232427" : "#ecebe6"; g.fillRect(i * 16, 0, 16, 8); }
    g.fillStyle = "#bdb9b0"; g.fillRect(0, 8, 64, 8);
  });
  kerbTex.magFilter = THREE.NearestFilter;
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.85 });
  const CURB = 0.14, nodeW = new Float32Array(nodes.length);
  const idAt = (x: number, z: number) => nodeIds.get(`${Math.round(x * 10)},${Math.round(z * 10)}`);
  for (const sg of segs) for (const id of [idAt(sg.ax, sg.az), idAt(sg.bx, sg.bz)]) if (id !== undefined) nodeW[id] = Math.max(nodeW[id], sg.w);
  const WALK_ROADS = new Set(["trunk", "primary", "secondary", "tertiary", "residential", "unclassified"]);
  /** Point at distance d along polyline P (with cumulative lengths L), plus its unit direction. */
  const at = (P: XZ[], Lc: number[], d: number): [number, number, number, number] => {
    let i = 1; while (i < P.length - 1 && Lc[i] < d) i++;
    const l = Lc[i] - Lc[i - 1] || 1, t = (d - Lc[i - 1]) / l, ux = (P[i][0] - P[i - 1][0]) / l, uz = (P[i][1] - P[i - 1][1]) / l;
    // Use one bounded miter at each bend for both adjacent pavement strips.
    if (i < P.length - 1 && Math.abs(d - Lc[i]) < .00001) {
      const length = Lc[i + 1] - Lc[i];
      const vx = (P[i+1][0] - P[i][0]) / length, vz = (P[i+1][1] - P[i][1]) / length;
      const divisor = Math.max(.65, 1 + ux * vx + uz * vz);
      return [P[i][0], P[i][1], (ux + vx) / divisor, (uz + vz) / divisor];
    }
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, ux, uz];
  };
  /** Strip along [d0, d1] of the run, between lateral offsets o0..o1 (+ = left of travel), at height y. */
  const strip = (q: Quads, P: XZ[], Lc: number[], d0: number, d1: number, o0: number, o1: number, y: number) => {
    const ds = [d0]; for (let i = 1; i < P.length - 1; i++) if (Lc[i] > d0 && Lc[i] < d1) ds.push(Lc[i]); ds.push(d1);
    for (let i = 0; i < ds.length - 1; i++) {
      const [ax, az, aux, auz] = at(P, Lc, ds[i]), [bx, bz, bux, buz] = at(P, Lc, ds[i + 1]);
      q.add([ax - auz * o0, y, az + aux * o0], [ax - auz * o1, y, az + aux * o1], [bx - buz * o1, y, bz + bux * o1], [bx - buz * o0, y, bz + bux * o0], [0, 1, 0]);
    }
  };
  for (const r of data.roads) {
    if (r.k.startsWith("motorway") || (r.b && r.n.startsWith("Jalan Layang")) || r.k === "pedestrian" || !CAR_ROADS.has(r.k)) continue;
    const runs: XZ[][] = [];
    let cur: XZ[] = [];
    for (const pt of r.p) {
      if (!inMap(pt)) { if (cur.length > 1) runs.push(cur); cur = []; continue; }
      const prev = cur[cur.length - 1];
      if (prev && Math.hypot(pt[0]-prev[0], pt[1]-prev[1]) < .05) continue;
      cur.push(pt);
      const id = idAt(...pt);
      if (cur.length > 1 && id !== undefined && nodes[id].deg >= 3) { runs.push(cur); cur = [pt]; }
    }
    if (cur.length > 1) runs.push(cur);
    const big = BIG_ROADS.has(r.k), hw = r.w / 2, sw = big ? 2.6 : 1.6, walk = WALK_ROADS.has(r.k);
    for (const P of runs) queue(P[P.length >> 1][0], P[P.length >> 1][1], q => {
      const Lc = [0]; for (let i = 1; i < P.length; i++) Lc.push(Lc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const total = Lc[Lc.length - 1];
      const jA = idAt(P[0][0], P[0][1]), jB = idAt(P[P.length - 1][0], P[P.length - 1][1]);
      const trim = (id: number | undefined) => (id !== undefined && nodes[id].deg >= 3 ? nodeW[id] / 2 + 1.5 : 0);
      const t0 = trim(jA), t1 = total - trim(jB);
      if (t1 - t0 < 2) return;
      if (walk) for (const side of [-1, 1]) {
        // Clip both kerb and paving against neighbouring carriageways, including
        // divided roads without a shared OSM junction node. Only run on chunk creation.
        const ds = [t0];
        for (let i=1;i<P.length-1;i++) if(Lc[i]>t0 && Lc[i]<t1) ds.push(Lc[i]);
        ds.push(t1);
        const safe: number[]=[];
        for(let i=1;i<ds.length;i++){
          const steps=Math.ceil((ds[i]-ds[i-1])/1.5);
          const step=(ds[i]-ds[i-1])/steps;
          let from=-1;
          for(let j=0;j<steps;j++){
            const d=ds[i-1]+step*j;
            const [x,z,ux,uz]=at(P,Lc,d+step*.5);
            const offset=side*(hw+sw*.5);
            const px=x-uz*offset,pz=z+ux*offset;
            let clear=true;
            for(const other of segGrid.at(px,pz)){
              if(!CAR_ROADS.has(other.k))continue;
              const cross=Math.abs(ux*other.uz-uz*other.ux);
              if(segDist(px,pz,other).d < other.w*.5 + sw*.5 - .05 + cross*step*.5){
                clear=false;break;
              }
            }
            if(clear && from<0)from=d;
            if(from>=0 && (!clear || j===steps-1)){
              safe.push(from,clear?ds[i]:d);
              from=-1;
            }
          }
        }
        for (let i=0;i<safe.length;i+=2) {
          strip(q.walk,P,Lc,safe[i],safe[i+1],side*(hw+.18),side*(hw+sw),CURB);
          const [ax, az, aux, auz] = at(P, Lc, safe[i]), [bx, bz, bux, buz] = at(P, Lc, safe[i+1]), o = side * hw, oc = side * (hw + 0.18);
          const v = big ? 0 : 0.5;
          q.kerb.add([ax - auz * o, 0.02, az + aux * o], [ax - auz * o, CURB, az + aux * o], [bx - buz * o, CURB, bz + bux * o], [bx - buz * o, 0.02, bz + bux * o], [auz * side, 0, -aux * side], safe[i] / 2, safe[i+1] / 2, v);
          q.kerb.add([ax - auz * o, CURB + 0.003, az + aux * o], [ax - auz * oc, CURB + 0.003, az + aux * oc], [bx - buz * oc, CURB + 0.003, bz + bux * oc], [bx - buz * o, CURB + 0.003, bz + bux * o], [0, 1, 0]);
        }
      }
      const Y = 0.042;
      const twoWay = r.o === 0;
      const crossing = (id:number|undefined) => id !== undefined && lightNodes.has(id) && t1-t0>12;
      const start = t0 + (crossing(jA)?5:0), end = t1 - (crossing(jB)?5:0);
      if(end<=start)return;
      if (big && r.w >= 7) for (const side of [-1, 1]) strip(q.paint, P, Lc, start, end, side * (hw - 0.45), side * (hw - 0.3), Y);
      const lanes = twoWay ? (r.w>=6?2:1) : Math.max(1,Math.floor(r.w/3.3));
      for(let lane=1;lane<lanes;lane++){
        const offset=lane*r.w/lanes-hw;
        for(let d=start+1;d<end-.8;d+=8) strip(q.paint,P,Lc,d,Math.min(d+3,end),offset-.07,offset+.07,Y);
      }
      for (const [jid, d, dir] of [[jA, t0, 1], [jB, t1, -1]] as const) {
        if (!crossing(jid)) continue;
        for (let o = -hw + 0.6; o < hw - 0.4; o += 1.1) strip(q.paint, P, Lc, Math.min(d, d + dir * 3.2), Math.max(d, d + dir * 3.2), o, o + 0.55, Y);
        // Traffic keeps left, so the approach lane is on the left of travel towards the junction.
        if(!twoWay && dir===r.o)continue;
        const sd = d + dir * 4.2, a0 = twoWay ? (dir < 0 ? -hw + 0.3 : 0) : -hw + 0.3, a1 = twoWay ? (dir < 0 ? 0 : hw - 0.3) : hw - 0.3;
        strip(q.paint, P, Lc, Math.min(sd, sd + dir * 0.4), Math.max(sd, sd + dir * 0.4), a0, a1, Y);
      }
    });
  }
  /** Build the nearest queued road chunk(s) within reach for up to `ms`; false when nothing is left nearby. */
  // The chunk being built is kept across frames so one dense chunk never lands in a single frame.
  let roadCur: { list: ((q: Q3) => void)[]; i: number; q: Q3 } | null = null;
  function pumpRoads(ms: number, reach = VIEW.road + CHUNK) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (!roadCur) {
        let best = "", bd = Infinity;
        for (const [k, j] of roadJobs) { const d = Math.max(Math.abs(j.x - car.x), Math.abs(j.z - car.z)); if (d < reach && d < bd) { bd = d; best = k; } }
        if (!best) return false;
        const j = roadJobs.get(best)!; roadJobs.delete(best);
        roadCur = { list: j.list, i: 0, q: { walk: new Quads(sidewalkMat, VIEW.props, 3), kerb: new Quads(kerbMat, VIEW.props), paint: new Quads(paint, VIEW.small) } };
      }
      while (roadCur.i < roadCur.list.length && performance.now() - t0 < ms) roadCur.list[roadCur.i++](roadCur.q);
      if (roadCur.i >= roadCur.list.length) { roadCur.q.walk.build(); roadCur.q.kerb.build(); roadCur.q.paint.build(); roadCur = null; }
    }
    return true;
  }

  // ---------- buildings on their real footprints ----------
  o.onProgress(0.4, "Ngawangun gedong-gedong…"); await wait();
  const tex = facadeTextures();
  const bldMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissive, emissive: C("#ffc977"), emissiveIntensity: 0, vertexColors: true, roughness: 0.82 });
  const htex = heritageTextures(), mtex = modernTextures();
  const herMat = new THREE.MeshStandardMaterial({ map: htex.map, emissiveMap: htex.emissive, emissive: C("#ffc977"), emissiveIntensity: 0, vertexColors: true, roughness: 0.85 });
  const modMat = new THREE.MeshStandardMaterial({ map: mtex.map, emissiveMap: mtex.emissive, emissive: C("#cfe6ff"), emissiveIntensity: 0, vertexColors: true, roughness: 0.3, metalness: 0.35 });
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  const FACADE = ["#f4e9d8", "#ead4b2", "#f1c6a8", "#cfe3d6", "#f6f1e7", "#d9a48f", "#a9c6de", "#f2d07a", "#c96f5b", "#9fb8ae", "#e7b9c4", "#d8d3ea", "#eeeeee", "#d0c7b8"];
  const HERITAGE = ["#f6efe0", "#efe1c6", "#f3ece0", "#ebe3d3", "#f7f3ea"];
  const LANDMARK: Record<string, { h: number; c: string }> = {
    "Gedung Sate": { h: 12, c: "#faf6e9" },
    "Gedung Merdeka": { h: 13, c: "#f3ecdc" }, "Museum Konferensi Asia-Afrika": { h: 12, c: "#f3ecdc" },
    "Masjid Raya Bandung": { h: 17, c: "#f1eee6" }, "Pasar Baru": { h: 38, c: "#d9d4c8" },
    "Museum Wolff Schoemaker (Preanger)": { h: 12, c: "#efe3c4" }, "Bank Indonesia": { h: 24, c: "#f5f3ee" },
    "Gedung Monex": { h: 48, c: "#cfd8df" }, "Crowne Plaza Hotel Bandung": { h: 60, c: "#d7dde2" }, "El Royale Apartement": { h: 72, c: "#dfe4e8" },
    "Gereja Katedral Santo Petrus Bandung": { h: 16, c: "#f2efe8" }, "Kedai Sore": { h: 7, c: "#e9dcc0" }, "Braga Permai": { h: 8, c: "#f6efe0" },
  };
  const signMats: THREE.MeshStandardMaterial[] = [];
  const props: THREE.BufferGeometry[] = [];
  const AWNING = ["#c0392b", "#2c7a4b", "#1f5fae", "#e67e22", "#7b2d26", "#f2f2f2", "#d4a017", "#8e44ad"], AWN_HER = ["#2f4f3a", "#5a2a27", "#3b3b3b", "#1d3b5a", "#6b4f1d"];
  const SIGN_C = ["#c0392b", "#1f5fae", "#f1c40f", "#2c2c2c", "#16a085", "#ffffff", "#e67e22"];
  // Buildings are split into 400 m tiles so far-away blocks can be hidden.
  type Tile = { x: number; z: number; b: THREE.BufferGeometry[]; h: THREE.BufferGeometry[]; m: THREE.BufferGeometry[]; p: THREE.BufferGeometry[]; s: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; todo: number[]; next: number; done?: boolean };
  const tiles = new Map<string, Tile>();
  const tileAt = (x: number, z: number) => {
    const i = Math.floor(x / 400), j = Math.floor(z / 400), k = `${i},${j}`;
    let t = tiles.get(k); if (!t) tiles.set(k, (t = { x: i * 400 + 200, z: j * 400 + 200, b: [], h: [], m: [], p: [], s: [], meshes: [], todo: [], next: 0 }));
    return t;
  };
  const bldGrid = new Grid<Bld>(30), named = new Map<string, Bld>();
  const heritage = (x: number, z: number) => (z > 180 && z < 420 && x > -300 && x < 450) || (x > 20 && x < 220 && z > -320 && z < 330);
  const extruded = (p: XZ[], y0: number, h: number) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0);
    const uv = g.attributes.uv as THREE.BufferAttribute, nrm = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(nrm.getY(i)) > 0.5) uv.setXY(i, 0.005, 0.005);
      else uv.setXY(i, uv.getX(i) / 16, uv.getY(i) / 14);
    }
    return g;
  };
  data.buildings.forEach((b, i) => {
    const bb = bounds(b.p);
    if (!inBounds(bb.x0, bb.z0, 40)) return;
    bldGrid.add(b, bb.x0, bb.z0, bb.x1, bb.z1);
    if (b.n) named.set(b.n, b);
    if (b.n === "JPO Asia Afrika" || b.t === "bridge") return; // drawn separately
    const [cx, cz] = centroid(b.p); tileAt(cx, cz).todo.push(i);
  });

  /** Footprint, roof and shopfronts of building i, added to its tile's lists (run lazily, tile by tile). */
  function genBuilding(i: number, tl: Tile) {
    const b = data.buildings[i];
    const a = polyArea(b.p), [cx, cz] = centroid(b.p), r = mulberry32(i * 7 + 3)();
    const lm = b.n ? LANDMARK[b.n] : undefined;
    let h = lm?.h ?? (b.l > 0 ? b.l * 3.6 : a < 80 ? 3.5 + r * 3 : a < 300 ? 6 + r * 5 : a < 1500 ? 8 + r * 10 : 10 + r * 14);
    if (b.t === "roof" || b.t === "kiosk") h = 3.5;
    const her = heritage(cx, cz);
    const col = lm?.c ?? (her ? HERITAGE[Math.floor(r * HERITAGE.length)] : FACADE[Math.floor(r * FACADE.length)]);
    (her && h < 26 ? tl.h : h > 20 ? tl.m : tl.b).push(colored(extruded(b.p, 0, h), h > 20 && !her && !lm ? pick(["#dfe4e8", "#cfd8df", "#e8e4dc", "#c9d3dc"]) : col));
    // The civic facades use surveyed footprint edges as local axes.
    if (b.n === "Gedung Sate" || b.n === "Gedung Merdeka" || b.n === "Braga Permai") {
      const sate = b.n === "Gedung Sate";
      const merdeka = b.n === "Gedung Merdeka";
      const edge = sate ? 0 : merdeka ? 7 : b.p.length-1;
      const [ax,az] = b.p[edge], [bx,bz] = b.p[(edge+1)%b.p.length];
      const width = Math.hypot(bx-ax,bz-az);
      const yaw = Math.atan2(az-bz,bx-ax);
      const originX = (ax+bx)/2, originZ = (az+bz)/2;
      const add = (g:THREE.BufferGeometry) => tl.p.push(g.rotateY(yaw).translate(originX,0,originZ));
      const ivory = "#f4efdf", stone = "#bcb5a5", glass = "#263842";
      const bays = sate ? 25 : merdeka ? 9 : 5;
      const span = width/bays;
      for (let j=0;j<bays;j++){
        const x=(j+.5)*span-width/2;
        add(box(span-.24,3.7,.24,x,2,-.14,glass));
        add(box(.32,4.4,.64,x-span/2,2.2,-.32,ivory));
        add(box(.09,3.7,.12,x,2,-.32,stone));
        if (sate) {
          add(box(.46,7.5,.52,x-span/2,8,-.25,ivory));
          add(box(.86,.55,.77,x-span/2,4.65,-.33,stone));
        }
      }
      add(box(width+.45,.35,1.85,0,4.25,-.72,ivory));
      add(box(width+.6,.48,1.3,0,h,-.35,stone));
      if (sate) {
        // Broad hip roof, central observation pavilion and six gilded finial beads.
        const roof = (w:number,d:number,y:number,rise:number) => {
          const shape = new THREE.CylinderGeometry(.42,1,rise,4).rotateY(Math.PI/4);
          add(colored(shape.scale(w/Math.SQRT2,1,d/Math.SQRT2).translate(0,y+rise/2,19),"#35383b"));
        };
        roof(width+3,42,h,5);
        add(box(17,11,16,0,19,19,ivory));
        for(const side of [-1,1]){
          add(box(16,3.4,.35,0,22,19+side*8,glass));
          for(let k=-3;k<=3;k++)add(box(.48,4,.65,k*2.45,22,19+side*8,ivory));
        }
        roof(23,22,24,4);
        roof(12,11,28,3);
        add(cyl(.14,.17,6,0,34,19,"#af8543"));
        for(let k=0;k<6;k++)add(colored(new THREE.SphereGeometry(.46-k*.032,10,7).translate(0,31.6+k*.88,19),"#e8ac43"));
      } else {
        const band=merdeka ? "#e8e3d6" : "#39584b";
        for(let j=0;j<3;j++)add(box(width+.3,.18,.65,0,h-1-j*.38,-.36,band));
        if(merdeka) {
          add(box(13,.55,3.9,0,4.6,-1.8,ivory));
          for(const side of [-1,1])add(cyl(.37,.43,4.5,side*5.5,2.25,-3.1,ivory));
        }
      }
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sate?14:11,1.25),new THREE.MeshStandardMaterial({
        map:labelTex(b.n.toUpperCase(),sate?"#303938":merdeka?"#4b4540":"#234337","#f8edce",512,64)
      }));
      sign.position.set(originX-Math.sin(yaw)*.8,5.65,originZ-Math.cos(yaw)*.8);
      sign.rotation.y=yaw+Math.PI;
      scene.add(sign);
      return;
    }
    const pitched = !lm && !her && b.p.length===4 && a > 25 && a < 380 && h < 11 && r < 0.85;
    if (pitched) {
      // Terracotta hip roof aligned to the house's longest wall.
      let best = 0, ang = 0;
      for (let e = 0; e < b.p.length; e++) { const [x1, z1] = b.p[e], [x2, z2] = b.p[(e + 1) % b.p.length], l = Math.hypot(x2 - x1, z2 - z1); if (l > best) { best = l; ang = Math.atan2(x2 - x1, z2 - z1); } }
      const sa = Math.sin(ang), ca = Math.cos(ang);
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
      for (const [x, z] of b.p) { const u = x * sa + z * ca, v = x * ca - z * sa; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, rh = Math.min(3.4, 1.4 + Math.min(u1 - u0, v1 - v0) * 0.28);
      const cornersFit = [u0,u1].every(u=>[v0,v1].every(v=>!onRoad(u*sa+v*ca,u*ca-v*sa,.1)));
      if(cornersFit) tl.p.push(colored(new THREE.ConeGeometry(1, rh, 4).rotateY(Math.PI / 4).scale(((v1 - v0) / Math.SQRT2) * .99, 1, ((u1 - u0) / Math.SQRT2) * .99)
        .rotateY(ang).translate(uc * sa + vc * ca, h + rh / 2, uc * ca - vc * sa), pick(["#a9482a", "#8e3b26", "#b65a35", "#7a3424", "#5f5f63"])));
    } else if (a > 60) tl.p.push(colored(extruded(b.p, h, 0.45), her ? "#d8cfbd" : r < 0.5 ? "#7d7a74" : "#9c4b36"));
    // Street-facing ground floors get a lit shopfront, an awning and a shop sign.
    if (h >= 5 && a < 5000) for (let e = 0; e < b.p.length; e++) {
      const [x1, z1] = b.p[e], [x2, z2] = b.p[(e + 1) % b.p.length], len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 5) continue;
      let nx = (z2 - z1) / len, nz = -(x2 - x1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
      if (!onRoad(mx + nx * 6, mz + nz * 6, 0) && !onRoad(mx + nx * 9, mz + nz * 9, 0)) continue;
      const ry = Math.atan2(x2 - x1, z2 - z1), w2 = len * 0.86;
      // Recessed, regularly spaced storefront bays follow the actual frontage.
      const bays = Math.min(6,Math.ceil(w2/3.6));
      for(let j=0;j<=bays;j++) {
        const offset=w2*(j/bays-.5);
        tl.p.push(box(.23,2.9,.14,mx+nx*.15+offset*Math.sin(ry),1.5,mz+nz*.15+offset*Math.cos(ry),"#524e47",ry));
      }
      tl.s.push(box(0.12, 2.5, w2, mx + nx * 0.06, 1.45, mz + nz * 0.06, "#2b3742", ry));
      // Recess the canopy inside the footprint clearance. Layer horizontal cornices
      // and fluted piers on street elevations without adding separate draw calls.
      if(h>6){
        for(const y of [h-.35,h-.7]) tl.p.push(box(.32,.14,w2,mx+nx*.14,y,mz+nz*.14,"#e5dcca",ry));
        for(const side of [-1,1]){
          const offset=side*w2*.42;
          tl.p.push(box(.34,h-3.5,.45,mx+nx*.17+offset*Math.sin(ry),(h+3.5)/2,mz+nz*.17+offset*Math.cos(ry),"#d3c8b6",ry));
        }
      }
      tl.p.push(box(.55, 0.12, w2, mx + nx * .275, 3.05, mz + nz * .275, pick(her ? AWN_HER : AWNING), ry),
        box(0.1, 0.7, Math.min(w2, 8), mx + nx * 0.08, 3.75, mz + nz * 0.08, pick(SIGN_C), ry));
    }
  }

  // Landmark details.
  const mosque = named.get("Masjid Raya Bandung");
  if (mosque) {
    const bb = bounds(mosque.p);
    for (const z of [bb.z0 + 7, bb.z1 - 7]) {
      const x = bb.x1 - 6; // the twin minarets stand at the front, facing the Alun-alun
      props.push(cyl(2.1, 2.6, 81, x, 40.5, z, "#f4f0e6", 14), cyl(3.2, 3.2, 1, x, 56, z, "#e2dccf", 14), cyl(3.0, 3.0, 1, x, 70, z, "#e2dccf", 14),
        colored(new THREE.ConeGeometry(2.4, 8, 14).translate(x, 85, z), "#cfa84a"), cyl(0.1, 0.1, 3, x, 90.5, z, "#cfa84a", 6));
    }
    const [cx, cz] = centroid(mosque.p);
    props.push(colored(new THREE.SphereGeometry(9, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(cx, 17, cz), "#d8d0bd"));
  }
  const jpo = named.get("JPO Asia Afrika");
  if (jpo) {
    // The pedestrian bridge over Jl. Asia Afrika (2015): cream art-deco stair towers, an iron deck with
    // ornamental railings and the "JPO ASIA AFRIKA" lettering under the deck that everyone takes selfies with.
    const bb = bounds(jpo.p), [cx, cz] = centroid(jpo.p), alongZ = bb.z1 - bb.z0 > bb.x1 - bb.x0, L = Math.max(bb.x1 - bb.x0, bb.z1 - bb.z0) + 4;
    const at = (u: number, v: number): XZ => (alongZ ? [cx + v, cz + u] : [cx + u, cz + v]); // u along the deck, v across
    const bx = (lu: number, h: number, lv: number, u: number, y: number, v: number, c: string) => { const [x, z] = at(u, v); props.push(alongZ ? box(lv, h, lu, x, y, z, c) : box(lu, h, lv, x, y, z, c)); };
    bx(L, 0.7, 3.4, 0, 6.1, 0, "#2b3a33"); bx(L, 0.12, 3.0, 0, 6.5, 0, "#b9ad96");
    for (const v of [-1.6, 1.6]) {
      bx(L, 0.08, 0.1, 0, 7.6, v, "#c9a64a"); bx(L, 0.1, 0.1, 0, 6.6, v, "#1f2a24");
      for (let u = -L / 2 + 0.4; u < L / 2; u += 0.45) bx(0.05, 1.0, 0.05, u, 7.1, v, "#1f2a24");
    }
    for (let u = -L / 2 + 3; u < L / 2 - 2; u += 5) for (const v of [-1.6, 1.6]) {
      bx(0.08, 1.4, 0.08, u, 8.2, v, "#1f2a24");
      const [x, z] = at(u, v); props.push(colored(new THREE.SphereGeometry(0.18, 10, 8).translate(x, 9.0, z), "#fff3d6"));
    }
    for (const e of [-1, 1]) {
      const u = e * (L / 2);
      bx(4.2, 10, 4.2, u, 5, 0, "#efe6d2"); bx(4.5, 0.35, 4.5, u, 10.1, 0, "#d9cdb2"); bx(3.2, 1.2, 3.2, u, 10.8, 0, "#efe6d2");
      bx(2.2, 0.9, 2.2, u, 11.8, 0, "#e3d8bf"); bx(4.4, 0.25, 4.4, u, 3.2, 0, "#d9cdb2"); bx(4.6, 0.6, 4.6, u, 0.3, 0, "#b9ad96");
      for (const v of [-2.12, 2.12]) for (const y of [1.6, 5, 8.2]) bx(1.1, 1.6, 0.06, u, y, v, "#3b4a55");
    }
    const panel = (tex: THREE.Texture, w: number, h: number, u: number, y: number, v: number, nv: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: C("#ffffff"), emissiveIntensity: 0.25 }));
      const [x, z] = at(u, v); m.position.set(x, y, z); m.rotation.y = alongZ ? (nv > 0 ? Math.PI / 2 : -Math.PI / 2) : (nv > 0 ? 0 : Math.PI);
      signMats.push(m.material); scene.add(m);
    };
    const jpoTex = canvasTex(2048, 200, g => {
      g.fillStyle = "#1b2a22"; g.fillRect(0, 0, 2048, 200); g.strokeStyle = "#c9a64a"; g.lineWidth = 8; g.strokeRect(14, 14, 2020, 172);
      g.fillStyle = "#f6dc96"; g.font = "800 128px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("JPO ASIA AFRIKA", 1024, 106, 1900);
    }, false);
    for (const nv of [-1, 1]) panel(jpoTex, Math.min(L * 0.9, 16), 1.55, 0, 5.2, nv * 1.73, nv);
    // The two quotes on the bridge (M.A.W. Brouwer and Pidi Baiq), shortened.
    const quote = (a: string, who: string) => canvasTex(1024, 512, g => {
      g.fillStyle = "#f4ecdb"; g.fillRect(0, 0, 1024, 512); g.fillStyle = "#3a2e22"; g.textAlign = "center";
      g.font = "italic 700 70px Georgia, serif"; const words = a.split(" "); let line = "", y = 150;
      for (const w of words) { if (g.measureText(line + w).width > 900) { g.fillText(line.trim(), 512, y); line = ""; y += 88; } line += w + " "; }
      g.fillText(line.trim(), 512, y); g.font = "600 44px system-ui, sans-serif"; g.fillText("— " + who, 512, y + 95);
    }, false);
    panel(quote("Bumi Pasundan lahir ketika Tuhan sedang tersenyum", "M.A.W. Brouwer"), 3.4, 1.7, -L / 2, 6.3, -2.14, -1);
    panel(quote("Bandung bagiku bukan cuma masalah geografis", "Pidi Baiq"), 3.4, 1.7, L / 2, 6.3, 2.14, 1);
  }

  // ---------- street life ----------
  o.onProgress(0.58, "Melak tatangkalan…"); await wait();
  const insideBuilding = (x: number, z: number) => bldGrid.at(x, z).some(b => pointInPoly(x, z, b.p));
  const freeSpot = (x: number, z: number, clear = 1) => !onRoad(x, z, -clear) && !insideBuilding(x, z) && inBounds(x, z, 40);
  const along = (s: Seg, d: number, side: number, off: number): XZ => [s.ax + s.ux * d - s.uz * side * off, s.az + s.uz * d + s.ux * side * off];
  const trees: { x: number; z: number; s: number }[] = data.trees.filter(([x, z]) => freeSpot(x, z, 0.2)).map(([x, z]) => ({ x, z, s: 1 + rand() * 0.5 }));
  const isDago = (s: Seg) => /D?juanda/i.test(s.n) && BIG_ROADS.has(s.k); // OSM spells it "Jalan Ir. H. Djuanda"
  const fairy: THREE.Matrix4[] = [];
  const lamps: THREE.Matrix4[] = [], classic: THREE.Matrix4[] = [], globes: THREE.Matrix4[] = [], flags: THREE.Matrix4[] = [], paintings: THREE.Matrix4[] = [];
  for (const s of segs) {
    const ry = Math.atan2(s.ux, s.uz);
    if (CAR_ROADS.has(s.k) || s.k === "pedestrian") for (let d = 6; d < s.len - 4; d += s.k === "residential" ? 15 : 12) for (const side of [-1, 1]) {
      if (rand() < (BIG_ROADS.has(s.k) ? 0.12 : 0.35)) continue;
      const [x, z] = along(s, d + side * 3, side, s.w / 2 + 2.6);
      if (freeSpot(x, z, 0.6)) trees.push({ x, z, s: BIG_ROADS.has(s.k) ? 1.1 + rand() * 0.6 : 0.8 + rand() * 0.4 });
    }
    if (BIG_ROADS.has(s.k) || isBraga(s)) for (let d = 10; d < s.len - 4; d += 24) {
      const side = (Math.floor(d / 24) % 2) * 2 - 1, [x, z] = along(s, d, side, s.w / 2 + 1.85);
      if (freeSpot(x, z, 0.2)) (heritage(x, z) || isDago(s) || isBraga(s) || /Otto Iskandar|Merdeka|Perintis Kemerdekaan|Diponegoro|Riau|Asia Afrika|Sudirman/.test(s.n) ? classic : lamps).push(place(x, 0, z, ry + (side > 0 ? Math.PI / 2 : -Math.PI / 2)));
    }
    if (s.n === "Jalan Asia Afrika") for (let d = 5; d < s.len - 3; d += 9) for (const side of [-1, 1]) {
      const [x, z] = along(s, d, side, s.w / 2 + 1.6);
      if (!freeSpot(x, z, 0.3)) continue;
      if (Math.floor(d / 9) % 2) globes.push(place(x, 0, z, 0)); else flags.push(place(x, 0, z, ry));
    }
    if (isDago(s)) for (let d = 2; d < s.len - 2; d += 9) for (const side of [-1, 1]) {
      const [x, z] = along(s, d, side, s.w / 2 + 2.4);
      if (!onRoad(x, z, 0) && !insideBuilding(x, z)) trees.push({ x, z, s: 1.5 + rand() * 0.5 });
      for (let k = 0; k < 5; k++) { const [lx, lz] = along(s, d + k * 1.8, side, s.w / 2 + 2.2); fairy.push(place(lx, 5.4 - Math.sin((k / 5) * Math.PI) * 0.6, lz, 0)); }
    }
    if (isBraga(s)) for (let d = 3; d < s.len - 2; d += 2.2) {
      const side = rand() < 0.5 ? -1 : 1, [x, z] = along(s, d, side, s.w / 2 + 2.2);
      if (rand() < 0.55 && freeSpot(x, z, 0.3)) paintings.push(place(x, 0.7, z, ry + (side > 0 ? -Math.PI / 2 : Math.PI / 2), 0.8 + rand() * 0.5, 0.7 + rand() * 0.6, 1));
    }
  }
  // Every candidate tree is kept; the instanced meshes show the ones around the rider.
  const treeCap = mobile ? 900 : 4500, treeGrid = new Grid<number>(100);
  trees.forEach((t, k) => treeGrid.add(k, t.x, t.z, t.x, t.z));
  const treeRot = trees.map(() => rand() * 6), treeH = trees.map(() => 0.9 + rand() * 0.25);
  const treeCol = trees.map(() => C(rand() < 0.06 ? "#8a6bbf" : rand() < 0.04 ? "#d8603c" : pick(["#3f6e2f", "#4a7a36", "#355f2a", "#56873d", "#2f5a28", "#5f8f44"])).multiplyScalar(0.85 + rand() * 0.3));
  // Shady rain trees: tall trunk, broad layered canopy.
  const bark = new THREE.TextureLoader().load("/drive/bark.webp");
  bark.colorSpace=THREE.SRGBColorSpace;
  const wood=[new THREE.CylinderGeometry(.21,.39,5,8).translate(0,2.5,0)];
  for(let i=0;i<4;i++){
    wood.push(new THREE.CylinderGeometry(.08,.23,3.4,6).rotateZ(.8)
      .translate(-1.17,4.45,0).rotateY(i*1.57));
  }
  const trunk = new THREE.InstancedMesh(merge(wood), new THREE.MeshStandardMaterial({
    color:"#a08b7b", map:bark, roughness:1
  }),treeCap);
  const CANOPY = [[0, 6.2, 0, 3.4], [2.6, 5.8, 0.8, 2.6], [-2.5, 5.9, -0.6, 2.7], [0.6, 6.1, 2.6, 2.5], [-0.8, 6.0, -2.6, 2.5], [0.3, 7.6, 0.2, 2.6], [1.8, 7.0, -1.6, 2.0], [-1.6, 7.1, 1.7, 2.0]];
  const canopy = (detail: number) => mergeGeometries(CANOPY.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, detail).scale(1, 0.62, 1).translate(x, y, z)))!;
  const crownMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  patchLight(crownMat, SSS);
  const canopyLight=crownMat.onBeforeCompile;
  const wind={value:0};
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
  crownMat.onBeforeCompile=(shader, renderer)=>{
    canopyLight.call(crownMat,shader,renderer);
    shader.uniforms.uBreeze=wind;
    shader.vertexShader="uniform float uBreeze;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      float phase=instanceMatrix[3].x*.22+instanceMatrix[3].z*.19;
      transformed.x+=.032*max(position.y-3.,0.)*sin(uBreeze+phase+position.z*.42);
      transformed.y+=.065*sin(phase+position.x*2.+uBreeze*1.6);
    `);
  };
  const crown = new THREE.InstancedMesh(canopy(0), crownMat, treeCap);
  // LOD: on desktop the ~260 nearest trees get the rounder canopy; the rest stay low-poly.
  const NEAR_CAP = mobile ? 52 : 260, crownNear = new THREE.InstancedMesh(canopy(1), crownMat, Math.max(1, NEAR_CAP));
  crownNear.count = 0;
  const treeM: (THREE.Matrix4 | undefined)[] = [];
  const treeMat = (k: number) => (treeM[k] ??= place(trees[k].x, 0, trees[k].z, treeRot[k], trees[k].s, trees[k].s * treeH[k], trees[k].s));
  let treeAt = { x: Infinity, z: Infinity };
  const refreshTrees = () => {
    if (Math.abs(treeAt.x - car.x) < 35 && Math.abs(treeAt.z - car.z) < 35) return;
    treeAt = { x: car.x, z: car.z };
    let n = 0, nn = 0;
    for (let ring = 0; ring <= 5 && n < treeCap; ring++) for (let i = -ring; i <= ring && n < treeCap; i++) for (let j = -ring; j <= ring && n < treeCap; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      for (const k of treeGrid.at(car.x + i * 100, car.z + j * 100)) {
        if (n >= treeCap) break;
        const t = trees[k], mm = treeMat(k);
        trunk.setMatrixAt(n, mm);
        if (nn < NEAR_CAP && Math.abs(t.x - car.x) < 70 && Math.abs(t.z - car.z) < 70) { crownNear.setMatrixAt(nn, mm); crownNear.setColorAt(nn, treeCol[k]); nn++; }
        else { crown.setMatrixAt(n - nn, mm); crown.setColorAt(n - nn, treeCol[k]); }
        n++;
      }
    }
    trunk.count = n; crown.count = n - nn; crownNear.count = nn;
    crownNear.instanceMatrix.needsUpdate = true; if (crownNear.instanceColor) crownNear.instanceColor.needsUpdate = true; crownNear.computeBoundingSphere();
    trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
    trunk.computeBoundingSphere(); crown.computeBoundingSphere();
  };
  trunk.castShadow = crown.castShadow = crownNear.castShadow = true; crown.receiveShadow = crownNear.receiveShadow = true;
  scene.add(trunk, crown, crownNear);
  trunk.frustumCulled = crown.frustumCulled = false;

  const poleMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", roughness: 0.6, metalness: 0.4 });
  const headMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", emissive: C("#ffd59a"), emissiveIntensity: 0 });
  inst(new THREE.CylinderGeometry(0.08, 0.12, 6.5, 6).translate(0, 3.25, 0), poleMat, lamps, true);
  inst(new THREE.BoxGeometry(0.1, 0.1, 1.8).translate(0, 6.4, 0.9), poleMat, lamps);
  inst(new THREE.BoxGeometry(0.5, 0.16, 0.7).translate(0, 6.3, 1.7), headMat, lamps);
  const poolMat = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  inst(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2).translate(0, 0.07, 2.4), poolMat, lamps);
  // Bandung's heritage lamp posts: dark green iron, twin lanterns and a crown lamp.
  const IRON = "#173b33";
  const trim = "#bf9851";
  const scrolls = [cyl(.17,.22,.62,0,.83,0,IRON),cyl(.23,.23,.08,0,1.14,0,trim),
    cyl(.15,.15,.08,0,3.86,0,trim),cyl(.23,.15,.12,0,4.89,0,trim)];
  for (const side of [-1,1]) {
    const path=new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,3.8,0),new THREE.Vector3(.21*side,4.21,0),
      new THREE.Vector3(.64*side,4.58,0),new THREE.Vector3(.79*side,4.47,0),
      new THREE.Vector3(.7*side,4.31,0)
    ]);
    scrolls.push(colored(new THREE.TubeGeometry(path,12,.041,5,false),IRON),
      cyl(.07,.29,.16,side*.7,4.28,0,IRON,8),cyl(.3,.3,.035,side*.7,4.2,0,trim,8),
      cyl(.15,.04,.14,side*.7,3.84,0,trim,8));
  }
  inst(merge(scrolls),propMat,classic);
  inst(merge([cyl(0.24, 0.32, 0.55, 0, 0.27, 0, IRON, 10), cyl(0.07, 0.1, 4.3, 0, 2.7, 0, IRON, 8), box(1.5, 0.07, 0.07, 0, 4.55, 0, IRON),
    cyl(0.03, 0.03, 0.4, -0.7, 4.38, 0, IRON, 6), cyl(0.03, 0.03, 0.4, 0.7, 4.38, 0, IRON, 6), cyl(0.13, 0.13, 0.18, 0, 4.85, 0, "#c9a64a", 8)]), propMat, classic, true);
  const globeMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: C("#ffd59a"), emissiveIntensity: 0.2 });
  inst(merge([-0.7, 0.7].map(x => colored(new THREE.SphereGeometry(0.22, 12, 10).translate(x, 4.05, 0), "#fff3d6")).concat(colored(new THREE.SphereGeometry(0.2, 12, 10).translate(0, 5.1, 0), "#fff3d6"))), globeMat, classic);
  inst(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2).translate(0, 0.07, 0), poolMat, classic);
  // Jl. Asia Afrika: the stone globes and flags of the Asian-African Conference nations.
  inst(merge([cyl(0.5, 0.6, 0.8, 0, 0.4, 0, "#8f8a84", 10), colored(new THREE.SphereGeometry(0.7, 16, 12).translate(0, 1.5, 0), "#b9b2a6")]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), globes, true);
  inst(new THREE.CylinderGeometry(0.04, 0.05, 7, 6).translate(0, 3.5, 0), poleMat, flags);
  const flagMesh = inst(new THREE.PlaneGeometry(1.4, 0.9).translate(0.72, 6.4, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags);
  const FLAG_C = ["#e74c3c", "#2ecc71", "#f1c40f", "#3498db", "#ffffff", "#c0392b", "#16a085", "#e67e22"];
  flags.forEach((_, k) => flagMesh.setColorAt(k, C(FLAG_C[k % FLAG_C.length])));
  // Dago: warm string lights in the trees along Jl. Ir. H. Juanda.
  const fairyMesh = inst(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), fairy);
  const FAIRY = ["#ffd27a", "#ffb35c", "#fff0c4", "#ff8fa3", "#ffd27a"];
  fairy.forEach((_, k) => fairyMesh.setColorAt(k, C(FAIRY[k % FAIRY.length]).multiplyScalar(2.2)));
  // The DAGO letters at Taman Cikapayang.
  {
    const [hx, hz] = ll(-6.8985, 107.6127), sg = nearestSegWhere(hx, hz, isDago);
    if (sg) {
      const q2 = segDist(hx, hz, sg), side = Math.sign((hx - q2.px) * -sg.uz + (hz - q2.pz) * sg.ux) || 1;
      const x = q2.px - sg.uz * side * (sg.w / 2 + 6), z = q2.pz + sg.ux * side * (sg.w / 2 + 6);
      const t = canvasTex(1024, 300, g => { g.clearRect(0, 0, 1024, 300); g.fillStyle = "#ffffff"; g.font = "900 250px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("DAGO", 512, 160); }, false);
      const letters = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, emissive: C("#ffe6b0"), emissiveMap: t, emissiveIntensity: 0.4 }));
      letters.position.set(x, 1.9, z); letters.rotation.y = Math.atan2(sg.ux, sg.uz) + Math.PI / 2; scene.add(letters);
      props.push(box(10, 0.6, 1.4, x, 0.3, z, "#8d8a83", Math.atan2(sg.ux, sg.uz) + Math.PI / 2));
    }
  }
  // Flower sellers: along Jl. Ir. H. Juanda in Dago, and the real flower row on Jl. Wastukencana.
  const stalls: XZ[] = [], FLOWERS = ["#e63946", "#ff8fab", "#ffd166", "#ffffff", "#c77dff", "#ff6b35", "#f72585"];
  const loc = (x: number, z: number, ry: number, ox: number, oz: number): XZ => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)];
  const stallRow = (hx: number, hz: number, ok: (s: Seg) => boolean) => {
    const sg = nearestSegWhere(hx, hz, ok);
    if (!sg || segDist(hx, hz, sg).d > 300) return;
    const q2 = segDist(hx, hz, sg), d0 = Math.hypot(q2.px - sg.ax, q2.pz - sg.az), side = Math.sign((hx - q2.px) * -sg.uz + (hz - q2.pz) * sg.ux) || 1, ry = Math.atan2(sg.ux, sg.uz);
    for (const off of [-7, 0, 7]) {
      const [x, z] = along(sg, Math.max(1.5, Math.min(sg.len - 1.5, d0 + off)), side, sg.w / 2 + 2.3);
      if (insideBuilding(x, z) || stalls.some(([a, b]) => Math.hypot(a - x, b - z) < 3)) continue;
      stalls.push([x, z]);
      props.push(box(0.9, 0.8, 2.2, x, 0.4, z, "#7a5236", ry), cyl(0.04, 0.04, 2.4, x, 1.2, z, "#d8d2c4", 6),
        colored(new THREE.ConeGeometry(1.7, 0.7, 12).translate(x, 2.55, z), pick(["#d6336c", "#f2f2f2", "#2f8f5b"])));
      for (let k = 0; k < 16; k++) {
        const [px, pz] = loc(x, z, ry, k < 8 ? -0.22 : 0.22, (k % 8) * 0.27 - 0.95);
        props.push(cyl(0.11, 0.09, 0.28, px, 0.94, pz, "#3d6b8a", 6), colored(new THREE.IcosahedronGeometry(0.17, 0).translate(px, 1.18, pz), FLOWERS[k % FLOWERS.length]));
      }
    }
  };
  stallRow(...ll(-6.8975, 107.6128), isDago);
  stallRow(...ll(-6.9100, 107.6090), s => /Wastuk[ae]ncana/.test(s.n));
  // Sculptures are anchored to the park polygons, with one merged mesh per site.
  const sights = [
    {x:crossing.x,z:crossing.z,name:"KAI · Jl. Sunda"},
    {x:-134,z:-398,name:"Viaduct"}
  ];
  for(const park of data.green){
    const football=park.n==="Tugu PERSIB", rhino=park.n==="Taman Balai Kota Bandung";
    const laswi=park.n==="Taman Patung Laskar Wanita", student=park.n==="Taman Patung Pelajar Pejuang";
    const struggle=park.n==="Taman Monumen Perjuangan";
    if(!football && !rhino && !laswi && !student && !struggle) continue;
    const [x,z]=centroid(park.p);
    const metal=football?"#bf9452":"#446056";
    const pieces=[cyl(1.65,2, .42,0,.21,0,"#7d7972",20),box(2.4,1.45,2,0,1,0,"#474843")];
    const oval=(x:number,y:number,z:number,w:number,h:number,d:number)=>
      pieces.push(colored(new THREE.SphereGeometry(1,14,9).scale(w,h,d).translate(x,y,z),metal));
    const rod=(a:THREE.Vector3,b:THREE.Vector3,r:number)=>{
      const delta=b.clone().sub(a);
      const segment=cyl(r*.76,r,delta.length(),0,0,0,metal);
      segment.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));
      pieces.push(segment.translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2));
    };
    if(rhino){
      oval(0,2.72,0,1.48,.81,.68); oval(1.44,2.53,0,.7,.51,.5);
      pieces.push(cyl(.01,.18,.58,1.83,3.16,0,metal));
      for(const side of [-1,1]) for(const end of [-1,1])pieces.push(cyl(.25,.19,.82,end*.84,2.1,side*.37,metal));
    } else if(struggle){
      for(let i=-6;i<=6;i++){
        const height=11+Math.abs(i)*1.8;
        pieces.push(cyl(.68,1.02,height,i*1.75,height/2,i*i*.14,"#e4decd",12));
      }
    } else {
      const V=THREE.Vector3;
      oval(0,3.56,0,.48,.72,.32);oval(.08,4.49,0,.31,.39,.31);
      for(const side of [-1,1]){
        const kick=football && side===1;
        const knee=new V(side*.33, kick?2.82:2.45,kick?.54:0);
        rod(new V(side*.21,3.16,0),knee,.23);
        rod(knee,new V(side*.51,kick?2.52:1.71,kick?1.25:0),.17);
        const elbow=new V(side*.77,3.67,side*.15);
        rod(new V(side*.29,3.91,0),elbow,.17);
        rod(elbow,new V(side*1.06,football?3.42:side>0?4.35:3.16,.36),.13);
      }
      if(football)oval(.61,2.6,1.54,.33,.33,.33);
      if(laswi)pieces.push(cyl(.38,.6,.89,0,2.94,0,metal));
      if(student || laswi)rod(new V(1.04,1.69,.37),new V(1.04,5.74,.37),.049);
    }
    const statue=new THREE.Group();
    const sculpture=new THREE.Mesh(merge(pieces),transitMat);
    sculpture.castShadow=true;
    statue.add(sculpture);
    transitSign(statue,rhino?"BADAK PUTIH":laswi?"LASWI":student?"PELAJAR PEJUANG":football?"PERSIB":"MONPERA",2.35,1,"#303835");
    sights.push({x,z,name:rhino?"Badak Putih":laswi?"LASWI":student?"Pelajar Pejuang":football?"Persib":"Monpera"});
    statue.children[1].position.z=1.02;
    statue.position.set(x,0,z);scene.add(statue);
  }
  // Taman Tegallega: the Bandung Lautan Api monument and the Metro Jabar Trans stop beside the park.
  const teg = data.green.find(g => g.n === "Taman Tegalega");
  if (teg) {
    const [cx, cz] = centroid(teg.p);
    props.push(box(9, 1, 9, cx, 0.5, cz, "#cfc8bb"), box(6, 0.6, 6, cx, 1.3, cz, "#b9ad96"),
      colored(new THREE.CylinderGeometry(0.25, 2.4, 38, 4).translate(cx, 20, cz), "#8b3a2b"),
      colored(new THREE.CylinderGeometry(0.2, 1.5, 26, 4).rotateY(0.8).translate(cx + 1.6, 14, cz + 0.8), "#b04a2c"),
      colored(new THREE.CylinderGeometry(0.2, 1.3, 20, 4).rotateY(0.4).translate(cx - 1.4, 11, cz - 1), "#c2562f"));
    const hs = nearestSegWhere(cx, cz, s => BIG_ROADS.has(s.k) && (s.n.includes("Toha") || s.n.includes("Otto")));
    if (hs) {
      const q2 = segDist(cx, cz, hs), side = Math.sign((cx - q2.px) * -hs.uz + (cz - q2.pz) * hs.ux) || 1, ry = Math.atan2(hs.ux, hs.uz);
      const [x, z] = along(hs, Math.hypot(q2.px - hs.ax, q2.pz - hs.az), side, hs.w / 2 + 2);
      const at = (ox: number, oz: number) => loc(x, z, ry, -side * ox, oz);
      props.push(box(2.8, 0.9, 11, x, 0.45, z, "#9aa0a6", ry));
      const [rx, rz] = at(0.3, 0); props.push(box(3.4, 0.16, 12, rx, 3.6, rz, "#1f5fae", ry));
      for (const oz of [-5, 5]) for (const ox of [-1.2, 1.2]) { const [px, pz] = at(ox, oz); props.push(cyl(0.08, 0.08, 2.7, px, 2.25, pz, "#d8d2c4", 6)); }
      const [gx, gz] = at(1.3, 0); props.push(box(0.06, 2.2, 10, gx, 2, gz, "#7fa7c9", ry));
      const tex = labelTex("HALTE TEGALLEGA", "#1f5fae", "#ffffff", 1024, 128);
      for (const f of [0, 1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.62), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: C("#ffffff"), emissiveIntensity: 0.3 }));
        const [px, pz] = at(-1.75 + f * 3.5, 0); m.position.set(px, 4.1, pz); m.rotation.y = ry + (f ? 1 : -1) * side * Math.PI / 2;
        signMats.push(m.material); scene.add(m);
      }
    }
  }
  // Jl. Braga: paintings for sale leaning along the pavement.
  const paintMesh = inst(new THREE.BoxGeometry(1, 1, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.6 }), paintings);
  const PAINT_C = ["#d35400", "#2980b9", "#27ae60", "#8e44ad", "#f1c40f", "#c0392b", "#16a085", "#2c3e50", "#e67e22", "#ecf0f1"];
  paintings.forEach((_, k) => paintMesh.setColorAt(k, C(pick(PAINT_C))));
  // Kilometre Zero marker on Jl. Asia Afrika, in front of the Bina Marga office.
  const bm = named.get("Dinas Bina Marga Jawa Barat");
  if (bm) {
    const [cx, cz] = centroid(bm.p), ns = nearestSegWhere(cx, cz, s => s.n === "Jalan Asia Afrika");
    if (ns) {
      const p = segDist(cx, cz, ns), dx = cx - p.px, dz = cz - p.pz, dl = Math.hypot(dx, dz) || 1, x = p.px + (dx / dl) * (ns.w / 2 + 1.8), z = p.pz + (dz / dl) * (ns.w / 2 + 1.8);
      props.push(box(1.2, 0.4, 1.2, x, 0.2, z, "#d8d2c4"), cyl(0.35, 0.45, 2.6, x, 1.7, z, "#f5f2ea", 8), colored(new THREE.ConeGeometry(0.4, 0.6, 8).translate(x, 3.3, z), "#c9a64a"));
    }
  }

  // Green street-name plates at junctions, drawn into one texture atlas.
  const atlas = document.createElement("canvas"); atlas.width = 2048; atlas.height = 4096;
  const ag = atlas.getContext("2d")!, plates: THREE.BufferGeometry[] = [], signed: XZ[] = [];
  const PLATE_CAP = mobile ? 200 : 512; let slot = 0;
  const atNode = (s: Seg, x: number, z: number) => Math.hypot(s.ax - x, s.az - z) < 0.2 ? 1 : Math.hypot(s.bx - x, s.bz - z) < 0.2 ? -1 : 0;
  for (const nd of nodes) {
    if (slot >= PLATE_CAP) break;
    if (nd.deg < 3 || signed.some(([x, z]) => Math.abs(x - nd.x) < 35 && Math.abs(z - nd.z) < 35)) continue;
    const seen = new Set<string>();
    for (const s of segGrid.at(nd.x, nd.z)) {
      const dir = atNode(s, nd.x, nd.z);
      if (!dir || !s.n || !CAR_ROADS.has(s.k) || seen.has(s.n) || slot >= PLATE_CAP) continue;
      const ux = s.ux * dir, uz = s.uz * dir, x = nd.x + ux * (s.w / 2 + 4) + uz * (s.w / 2 + 1.6), z = nd.z + uz * (s.w / 2 + 4) - ux * (s.w / 2 + 1.6);
      if (insideBuilding(x, z)) continue;
      seen.add(s.n);
      const col = slot % 8, row = Math.floor(slot / 8); slot++;
      ag.fillStyle = "#0f7a43"; ag.fillRect(col * 256, row * 64, 256, 64);
      ag.strokeStyle = "#ffffff"; ag.lineWidth = 4; ag.strokeRect(col * 256 + 6, row * 64 + 6, 244, 52);
      ag.fillStyle = "#ffffff"; ag.font = "800 34px system-ui, sans-serif"; ag.textAlign = "center"; ag.textBaseline = "middle";
      ag.fillText(short(s.n), col * 256 + 128, row * 64 + 33, 226);
      for (const flip of [0, 1]) {
        // Back-to-back planes; each reads correctly from its own side.
        const g = new THREE.PlaneGeometry(3, 0.75), uv = g.attributes.uv as THREE.BufferAttribute, ry = Math.atan2(ux, uz) + Math.PI / 2 + flip * Math.PI;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 8, 1 - (row + 1 - uv.getY(i)) / 64);
        plates.push(g.rotateY(ry).translate(x + Math.sin(ry) * 0.02, 3.3, z + Math.cos(ry) * 0.02));
      }
      props.push(cyl(0.05, 0.05, 3.7, x, 1.85, z, "#5c6066", 6));
    }
    if (seen.size) signed.push([nd.x, nd.z]);
  }
  if (plates.length) {
    const t = new THREE.CanvasTexture(atlas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    const mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: C("#ffffff"), emissiveIntensity: 0, roughness: 0.5 });
    signMats.push(mat); scene.add(new THREE.Mesh(merge(plates), mat));
  }

  // Traffic lights at big crossings: phase 0 lets east-west traffic go, phase 1 north-south.
  const inEdges: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => inEdges[e.b].push(i));
  const lightNodes = new Set<number>(), heads: { m: THREE.Matrix4; g: number }[] = [];
  nodes.forEach((nd, id) => {
    if (nd.deg < 3) return;
    const big = inEdges[id].filter(i => BIG_ROADS.has(edges[i].seg.k) && edges[i].seg.len > 12);
    if (!big.some(i=>Math.abs(edges[i].dx)>Math.abs(edges[i].dz)) ||
        !big.some(i=>Math.abs(edges[i].dz)>=Math.abs(edges[i].dx))) return;
    for (const o2 of lightNodes) if (Math.hypot(nodes[o2].x - nd.x, nodes[o2].z - nd.z) < 40) return;
    lightNodes.add(id);
    for (const i of inEdges[id]) {
      const e = edges[i], off = e.seg.w / 2 + .65;
      const stop = nodeW[id]/2 + 5.7;
      const x = nd.x - e.dx * stop + e.dz * off, z = nd.z - e.dz * stop - e.dx * off;
      heads.push({ m: place(x, 0, z, Math.atan2(-e.dx, -e.dz)), g: Math.abs(e.dx) > Math.abs(e.dz) ? 0 : 1 });
    }
  });
  inst(merge([cyl(0.09, 0.11, 4.6, 0, 2.3, 0, "#2a2d31", 8), box(0.42, 1.25, 0.3, 0, 4.05, 0.05, "#1b1d20"), box(.56,1.47,.05,0,4.05,-.12,"#e1d9bd"),
    ...[3.65,4.05,4.45].map(y=>box(.39,.045,.36,0,y+.17,.24,"#111820")),
    ...[.45,1.05,1.65,2.25].map(y=>cyl(.119,.119,.28,0,y,0,"#e4a531"))]), propMat, heads.map(h => h.m), true);
  const lampColors = ["#ff2a1f", "#ffb000", "#19e05a"];
  const lightLamps = lampColors.map((_, k) => inst(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 4.45 - k * 0.4, 0.2), new THREE.MeshBasicMaterial({ toneMapped: false }), heads.map(h => h.m)));
  const lightState = (g: number): "g" | "y" | "r" => {
    const c = (elapsed + 3) % 28, p = g === 0 ? c : (c + 14) % 28;
    return p < 10 ? "g" : p < 13 ? "y" : "r";
  };
  let lightPhase = "";
  const updateLights = () => {
    const key = lightState(0) + lightState(1);
    if (key === lightPhase) return; lightPhase = key;
    heads.forEach((h, k) => {
      const st = lightState(h.g);
      lightLamps.forEach((m, c) => m.setColorAt(k, C(lampColors[c]).multiplyScalar((st === "r" && c === 0) || (st === "y" && c === 1) || (st === "g" && c === 2) ? 2.2 : 0.12)));
    });
    lightLamps.forEach(m => m.commit());
  };

  const shopMat = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: C("#ffcf8a"), emissiveIntensity: 0, roughness: 0.15, metalness: 0.4 });
  // Buildings are generated lazily, nearest tile first, within a per-frame time budget; only the tiles
  // around the start are built before the first frame, so phones get into the game much sooner.
  const TILE_VIEW = mobile ? 500 : 900;
  /** Merge one of the tile's material lists per call; returns true when all are done. */
  function finishTile(t: Tile, ms: number, t0: number) {
    for (const [list, mat] of [[t.b, bldMat], [t.h, herMat], [t.m, modMat], [t.p, propMat], [t.s, shopMat]] as const) {
      if (!list.length) continue;
      if (performance.now() - t0 > ms) return false;
      const m = new THREE.Mesh(merge(list), mat); m.castShadow = TIERS[tier].cast && mat !== shopMat; m.receiveShadow = true;
      m.visible = Math.abs(t.x - car.x) < TILE_VIEW && Math.abs(t.z - car.z) < TILE_VIEW; scene.add(m); t.meshes.push(m); list.length = 0;
    }
    t.done = true;
    return true;
  }
  /** Work on the nearest unfinished tile within reach for up to `ms`; returns false when nothing is left nearby. */
  function pumpTiles(ms: number, reach = TILE_VIEW + 250) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      let best: Tile | null = null, bd = Infinity;
      for (const t of tiles.values()) {
        if (t.done || !t.todo.length) continue;
        const d = Math.max(Math.abs(t.x - car.x), Math.abs(t.z - car.z));
        if (d < reach && d < bd) { bd = d; best = t; }
      }
      if (!best) return false;
      while (best.next < best.todo.length && performance.now() - t0 < ms) genBuilding(best.todo[best.next++], best);
      if (best.next >= best.todo.length && !finishTile(best, ms, t0)) return true;
    }
    return true;
  }
  const updateTiles = () => {
    for (const t of tiles.values()) { const v = Math.abs(t.x - car.x) < TILE_VIEW && Math.abs(t.z - car.z) < TILE_VIEW; for (const m of t.meshes) m.visible = v; }
    for (const f of farList) f.o.visible = Math.abs(f.x - car.x) < f.far + CHUNK / 2 && Math.abs(f.z - car.z) < f.far + CHUNK / 2;
  };
  const propMesh = new THREE.Mesh(merge(props), propMat); propMesh.castShadow = propMesh.receiveShadow = true; scene.add(propMesh);

  // Name boards on well-known buildings, facing their street.
  for (const [name, b] of named) {
    if (polyArea(b.p) > 4000 || name.startsWith("Pos ") || name === "JPO Asia Afrika") continue;
    const famous = MISSIONS.some(m => m.name === name) || /Hotel|Bank|Kopi|Restaurant|Cafe|Mie|Gedung|Museum|Braga|Pasar/.test(name);
    if (!famous || signMats.length >= (mobile ? 24 : 60)) continue;
    const [cx, cz] = centroid(b.p), ns = nearestSeg(cx, cz); if (!ns) continue;
    const p = segDist(cx, cz, ns), dx = p.px - cx, dz = p.pz - cz, dl = Math.hypot(dx, dz) || 1;
    let fx = cx, fz = cz; for (let t = 0; t < 80 && pointInPoly(fx, fz, b.p); t += 0.5) { fx = cx + (dx / dl) * t; fz = cz + (dz / dl) * t; }
    const mat = new THREE.MeshStandardMaterial({ map: labelTex(name.replace(/\s*\(.*\)/, ""), pick(["#1f3a5f", "#7b2d26", "#1e5631", "#2c2c2c", "#6b4f1d"]), "#ffffff", 512, 96), emissive: C("#ffffff"), emissiveIntensity: 0 });
    mat.emissiveMap = mat.map; signMats.push(mat);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(7, 1 + name.length * 0.22), 0.9), mat);
    m.position.set(fx + (dx / dl) * 0.15, 4.4, fz + (dz / dl) * 0.15); m.rotation.y = Math.atan2(dx, dz); scene.add(m);
  }

  // ---------- people ----------
  o.onProgress(0.72, "Ngumpulkeun jalma-jalma…"); await wait();
  type Ped = { s: Seg; d: number; side: number; sp: number; idle: boolean; x: number; z: number };
  const peds: Ped[] = [];
  const walkSegs = segs.filter(s => (BIG_ROADS.has(s.k) || s.k === "pedestrian" || isBraga(s)) && s.len > 6);
  const busy = (s: Seg) => s.n === "Jalan Asia Afrika" || isBraga(s) || s.n === "Jalan Dalem Kaum" || s.n === "Jalan Otto Iskandardinata";
  const weighted = walkSegs.flatMap(s => Array<Seg>(busy(s) ? 4 : 1).fill(s));
  const pedCount = mobile ? 160 : 1100;
  const walkSet = new Set(walkSegs);
  for (let k = 0; k < pedCount * 3 && peds.length < pedCount; k++) {
    const s = (rand() < 0.5 ? pick(weighted) : segNear(40, 300, 0, 260, x => walkSet.has(x))) ?? pick(weighted), d = rand() * s.len, side = rand() < 0.5 ? -1 : 1, [x, z] = along(s, d, side, s.w / 2 + 1.6);
    if (!insideBuilding(x, z)) peds.push({ s, d, side, sp: (rand() < 0.5 ? -1 : 1) * (0.9 + rand() * 0.6), idle: rand() < 0.2, x, z });
  }
  const alun = data.green.find(g => g.n.startsWith("Alun-Alun"));
  if (alun) {
    const bb = bounds(alun.p);
    for (let k = 0; k < (mobile ? 110 : 340); k++) {
      const x = bb.x0 + rand() * (bb.x1 - bb.x0), z = bb.z0 + rand() * (bb.z1 - bb.z0);
      if (pointInPoly(x, z, alun.p)) peds.push({ s: walkSegs[0], d: 0, side: 0, sp: 0, idle: true, x, z });
    }
  }
  // Ghost cosplayers who pose for photos with tourists along Jl. Asia Afrika.
  type Ghost = { x: number; z: number; kind: "pocong" | "kunti"; ph: number; ry: number };
  const ghosts: Ghost[] = [];
  const aaSegs = segs.filter(s => s.n === "Jalan Asia Afrika" && s.len > 8);
  const [jx, jz] = jpo ? centroid(jpo.p) : [0, 0];
  const jpoSegs = [...aaSegs].sort((a, b) => segDist(jx, jz, a).d - segDist(jx, jz, b).d).slice(0, 3);
  for (let k = 0; k < 80 && ghosts.length < 12 && aaSegs.length; k++) {
    const s = pick(k < 40 && jpo ? jpoSegs : aaSegs), side = rand() < 0.5 ? -1 : 1, d = rand() * s.len, [x, z] = along(s, d, side, s.w / 2 + 2.2);
    if (!freeSpot(x, z, 0.3)) continue;
    ghosts.push({ x, z, kind: rand() < 0.55 ? "pocong" : "kunti", ph: rand() * 6, ry: Math.atan2(s.uz * side, -s.ux * side) });
    for (let t = 0; t < 3; t++) peds.push({ s, d, side, sp: 0, idle: true, x: x + (rand() - 0.5) * 2.5, z: z + (rand() - 0.5) * 2.5 });
  }
  const P = peds.length;
  const pedLegs = new THREE.InstancedMesh(merge([box(0.13, 0.8, 0.14, -0.1, 0.4, 0, "#2b2f38"), box(0.13, 0.8, 0.14, 0.1, 0.4, 0, "#2b2f38")]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), P);
  const pedBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.62, 0.26).translate(0, 1.12, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), P);
  const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), P);
  const pedHair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.175, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62).translate(0, 1.62, -0.01), new THREE.MeshStandardMaterial({ roughness: 0.9 }), P);
  const SHIRT = ["#e74c3c", "#2c3e50", "#ecf0f1", "#16a085", "#f39c12", "#8e44ad", "#34495e", "#c0392b", "#2980b9", "#f5f5f5", "#1d1d1f", "#d35400", "#27ae60"];
  const HIJAB = ["#c0392b", "#2c3e50", "#ecf0f1", "#8e44ad", "#d6a2ad", "#16a085", "#e0c9a6", "#34495e"];
  peds.forEach((_, k) => { pedBody.setColorAt(k, C(pick(SHIRT))); pedHead.setColorAt(k, C(pick(SKIN))); pedHair.setColorAt(k, C(rand() < 0.35 ? pick(HIJAB) : "#1a1512")); });
  for (const m of [pedLegs, pedBody, pedHead, pedHair]) { m.castShadow = true; scene.add(m); }
  const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const pocongGeo = merge([
    colored(new THREE.CapsuleGeometry(0.32, 1.3, 6, 12).translate(0, 0.98, 0), "#f4f1ea"),
    colored(new THREE.ConeGeometry(0.12, 0.3, 8).translate(0, 2.0, 0), "#f4f1ea"),
    colored(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12).rotateX(Math.PI / 2).translate(0, 1.55, 0.31), "#4a3a30"),
    colored(new THREE.TorusGeometry(0.3, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0, 1.85, 0), "#d8d2c4"),
  ]);
  const kuntiGeo = merge([
    colored(new THREE.ConeGeometry(0.55, 1.6, 14).translate(0, 0.8, 0), "#f4f1ea"),
    colored(new THREE.SphereGeometry(0.17, 10, 8).translate(0, 1.72, 0), "#e8dcd0"),
    box(0.4, 1.1, 0.12, 0, 1.25, -0.14, "#0d0b0a"), box(0.38, 0.5, 0.1, 0, 1.62, 0.13, "#0d0b0a"),
  ]);
  const pocongs = ghosts.filter(g => g.kind === "pocong"), kuntis = ghosts.filter(g => g.kind === "kunti");
  const pocongMesh = inst(pocongGeo, ghostMat, pocongs.map(g => place(g.x, 0, g.z, g.ry)), true);
  inst(kuntiGeo, ghostMat, kuntis.map(g => place(g.x, 0, g.z, g.ry)), true);

  // Flood spots when it rains: the Cibaduyut underpass beneath the toll road, and Kopo Citarip.
  type Flood = { x: number; z: number; ux: number; uz: number; len: number; w: number; line: L.Line; mesh: THREE.Group; plain: THREE.Mesh; refl: Reflector | null };
  // Floodwater: one shader for every tier. Ripples perturb the normal; Fresnel blends the murky body
  // (with faint caustics on the submerged asphalt, dimmed by turbidity and the light level) into a
  // reflection — a planar Reflector on desktop tiers, the procedural sky colour on phones.
  const WATER_V = `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main() { vUv = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const WATER_F = `uniform vec3 color; uniform sampler2D tDiffuse; uniform float uT; uniform vec3 uSky; uniform vec3 uBody; uniform vec3 uSunC; uniform vec3 uSunD; uniform float uCaus;
    varying vec4 vUv; varying vec3 vW;
    float caus(vec2 p, float t) { float a = sin(p.x * 1.7 + sin(p.y * 1.3 + t) * 1.5 + t * 0.7), b = sin(p.y * 1.9 + sin(p.x * 1.1 - t * 0.8) * 1.5 - t * 0.5); return pow(1.0 - abs(a * b), 6.0); }
    void main() {
      vec2 rip = vec2(sin(vW.x * 2.3 + uT * 1.9) + sin(vW.z * 3.7 - uT * 1.3), cos(vW.z * 2.1 + uT * 1.6) + cos(vW.x * 3.3 - uT * 1.1)) * 0.5;
      vec3 N = normalize(vec3(rip.x * 0.05, 1.0, rip.y * 0.05)), V = normalize(cameraPosition - vW);
      float fr = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
      #ifdef USE_REFL
        vec4 uv = vUv; uv.xy += rip * 0.01 * uv.w; vec3 refl = texture2DProj(tDiffuse, uv).rgb * color;
      #else
        vec3 refl = mix(uSky, uSky * 1.25, clamp(-dot(reflect(-V, N), vec3(0.0, 1.0, 0.0)) * -1.0, 0.0, 1.0));
      #endif
      vec3 body = uBody + uSunC * caus(vW.xz * 0.9, uT) * uCaus;
      float spec = pow(max(dot(N, normalize(V + uSunD)), 0.0), 180.0);
      gl_FragColor = vec4(mix(body, refl, clamp(fr + 0.25, 0.0, 1.0)) + uSunC * spec * 0.6, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  const waterU = () => ({ color: { value: new THREE.Color(0x9a8a70) }, tDiffuse: { value: null }, textureMatrix: { value: new THREE.Matrix4() },
    uT: { value: 0 }, uSky: { value: new THREE.Color() }, uBody: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3() }, uCaus: { value: 0 } });
  const waterMat = new THREE.ShaderMaterial({ uniforms: waterU(), vertexShader: WATER_V, fragmentShader: WATER_F });
  const waterMats: THREE.ShaderMaterial[] = [waterMat];
  const reflectors: Reflector[] = [];
  const floods: Flood[] = [];
  const addFlood = (sg: Seg, px: number, pz: number, len: number, line: L.Line) => {
    const mesh = new THREE.Group(), w = sg.w + 5;
    const plain = new THREE.Mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2), waterMat); mesh.add(plain);
    mesh.rotation.y = Math.atan2(sg.ux, sg.uz); mesh.position.set(px, 0.4, pz); scene.add(mesh);
    floods.push({ x: px, z: pz, ux: sg.ux, uz: sg.uz, len, w, line, mesh, plain, refl: null });
  };
  /** Planar reflections exist only on tiers that ask for them; resizing rebuilds the render targets. */
  function setReflections(size: number) {
    for (const f of floods) {
      if (f.refl && (!size || (f.refl.getRenderTarget().width !== size))) { f.mesh.remove(f.refl); f.refl.dispose(); reflectors.splice(reflectors.indexOf(f.refl), 1); f.refl = null; }
      if (size && !f.refl) {
        const r = new Reflector(new THREE.PlaneGeometry(f.w, f.len), { textureWidth: size, textureHeight: size, clipBias: 0.003,
          shader: { name: "FloodWater", uniforms: waterU(), vertexShader: WATER_V, fragmentShader: "#define USE_REFL\n" + WATER_F } });
        r.rotation.x = -Math.PI / 2;
        // While rendering its mirror image, skip trees and pedestrians: they cost most and barely show in murky water.
        const draw = r.onBeforeRender;
        r.onBeforeRender = (...a: Parameters<typeof draw>) => {
          const hide = [crown, crownNear, trunk, pedLegs, pedBody, pedHead, pedHair];
          for (const m of hide) m.visible = false;
          draw.apply(r, a);
          for (const m of hide) m.visible = true;
        };
        f.mesh.add(r); f.refl = r; reflectors.push(r); waterMats.push(r.material as THREE.ShaderMaterial);
      }
      f.plain.visible = !f.refl;
    }
    for (let i = waterMats.length - 1; i > 0; i--) if (!reflectors.some(r => r.material === waterMats[i])) waterMats.splice(i, 1);
  }
  {
    let best = Infinity, hit: { sg: Seg; x: number; z: number } | null = null;
    for (const sg of segs) {
      if (!sg.n.includes("Cibaduyut")) continue;
      const mx = (sg.ax + sg.bx) / 2, mz = (sg.az + sg.bz) / 2;
      for (const t of tollSegs) { const q2 = segDist(mx, mz, t); if (q2.d < best && q2.d < 60) { best = q2.d; const p2 = segDist(q2.px, q2.pz, sg); hit = { sg, x: p2.px, z: p2.pz }; } }
    }
    if (hit) addFlood(hit.sg, hit.x, hit.z, 70, L.FLOOD);
    const [kx, kz] = ll(-6.9447, 107.5876), ks = nearestSegWhere(kx, kz, x => x.n === "Jalan Kyai Haji Wahid Hasyim");
    if (ks && segDist(kx, kz, ks).d < 400) { const q2 = segDist(kx, kz, ks); addFlood(ks, q2.px, q2.pz, 90, L.FLOOD_KOPO); }
  }
  /** The flood at (x, z) when it rains; `pad` widens it to find the traffic jam around it. */
  const floodAt = (x: number, z: number, pad = 0) => {
    if (env.rain < 0.3) return null;
    for (const f of floods) {
      const dx = x - f.x, dz = z - f.z, al = dx * f.ux + dz * f.uz, ac = -dx * f.uz + dz * f.ux;
      if (Math.abs(al) < f.len / 2 + pad && Math.abs(ac) < f.w / 2 + pad) return f;
    }
    return null;
  };
  let floodWarned = false;

  // ---------- player start ----------
  const START_SEG = nearestSegWhere(40, 300, s => s.n === "Jalan Asia Afrika") ?? segs[0];
  const sp0 = segDist(40, 300, START_SEG);
  const START = { x: sp0.px - START_SEG.uz * (START_SEG.w * 0.28), z: sp0.pz + START_SEG.ux * (START_SEG.w * 0.28), h: Math.atan2(START_SEG.ux, START_SEG.uz) };
  const car = { x: START.x, z: START.z, h: START.h, v: 0, steer: 0, camH: START.h, lean: 0 };

  // ---------- traffic ----------
  o.onProgress(0.84, "Ngaramekeun jalan…"); await wait();
  const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3 }); patchLight(carMat, RIM);
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  type Ai = { g: THREE.Group; kind: Kind; pos: THREE.Vector3; h: number; speed: number; edge: number; wps: THREE.Vector3[]; r: number; id: number; lane: number; stuck: number };
  const ais: Ai[] = [];
  const allowed = (k: Kind, e: Edge) => k === "bike" ? e.seg.k !== "pedestrian" : k === "brt" || k === "bandros" || k === "truck" ? BIG_ROADS.has(e.seg.k) : CAR_ROADS.has(e.seg.k);
  const laneOf = (a: Ai, e: Edge) => {
    const w = e.seg.w, base = roadOneway(e.seg) ? (w > 8 ? w * 0.18 : 0) : w / 4;
    return base + a.lane * Math.min(w * 0.15, 1.4);
  };
  function pushEdge(a: Ai, ei: number) {
    const e = edges[ei], A = nodes[e.a], B = nodes[e.b], off = laneOf(a, e), lx = e.dz * off, lz = -e.dx * off;
    const start = new THREE.Vector3(A.x + lx, 0, A.z + lz), end = new THREE.Vector3(B.x + lx, 0, B.z + lz);
    const prev = a.wps[a.wps.length - 1];
    if (prev && prev.distanceTo(start) < 14) prev.lerp(start, 0.5); // one smooth corner point between both lanes
    else a.wps.push(start);
    a.wps.push(end);
    a.edge = ei;
  }
  function nextEdge(a: Ai) {
    const cur = edges[a.edge], node = nodes[cur.b];
    let opts = node.out.filter(i => allowed(a.kind, edges[i]) && edges[i].b !== cur.a);
    if (!opts.length) opts = node.out.filter(i => allowed(a.kind, edges[i]));
    if (!opts.length) return -1;
    if (rand() < 0.65) { let best = opts[0], bd = -2; for (const i of opts) { const d = edges[i].dx * cur.dx + edges[i].dz * cur.dz; if (d > bd) { bd = d; best = i; } } return best; }
    return pick(opts);
  }
  function spawn(a: Ai, far: boolean) {
    // Keep the traffic concentrated around the rider so the streets always feel busy.
    for (let tries = 0; tries < 30; tries++) {
      const sg = segNear(car.x, car.z, far ? (floodAt(car.x, car.z, 250) ? 30 : 110) : 14, ACTIVE, x => x.len > 6 && (segEdges.get(x) ?? []).some(i => allowed(a.kind, edges[i])));
      if (!sg) continue;
      // Keep newly spawned vehicles outside the railway clearance envelope.
      if (segDist(crossing.x,crossing.z,sg).d < 17) continue;
      const opts = (segEdges.get(sg) ?? []).filter(i => allowed(a.kind, edges[i]));
      // Half the time on a two-way street, pick the direction coming towards the rider.
      const mx = (sg.ax + sg.bx) / 2 - car.x, mz = (sg.az + sg.bz) / 2 - car.z;
      const ei = opts.length > 1 && rand() < 0.5 ? opts.reduce((b, i) => (edges[i].dx * mx + edges[i].dz * mz < edges[b].dx * mx + edges[b].dz * mz ? i : b)) : pick(opts), e = edges[ei], t = rand();
      a.wps = []; pushEdge(a, ei);
      a.pos.lerpVectors(a.wps[0], a.wps[1], t); a.wps.shift();
      a.h = Math.atan2(e.dx, e.dz); a.speed = 0; a.stuck = 0;
      a.g.position.copy(a.pos); a.g.rotation.y = a.h;
      return;
    }
  }
  // Kenney Car Kit 3.1 (CC0). Flatten wheels and body into one shared mesh per model.
  const loader = new GLTFLoader();
  const fleet = new Map<Kind, THREE.Mesh>();
  async function loadModel(kind: Kind, file: string) {
    const {scene: model} = await loader.loadAsync("/drive/cars/"+file+".glb");
    model.updateMatrixWorld(true);
    const parts: THREE.BufferGeometry[] = [];
    let material: THREE.Material | undefined;
    for(const node of model.children.flatMap(child=>[child,...child.children])){
      if(!(node instanceof THREE.Mesh))continue;
      parts.push(node.geometry.applyMatrix4(node.matrixWorld));
      material=node.material;
    }
    if(!material || !parts.length)return;
    const geometry=merge(parts);
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox!;
    const center=bounds.getCenter(new THREE.Vector3());
    const size=bounds.getSize(new THREE.Vector3());
    geometry.translate(-center.x,-bounds.min.y,-center.z);
    const scale=LENGTH[kind]/size.z;
    geometry.scale(Math.min(scale,(kind==="truck"?2.3:1.85)/size.x),scale,scale);
    const mesh=new THREE.Mesh(geometry,material);
    mesh.castShadow=mesh.receiveShadow=true;
    fleet.set(kind,mesh);
  }
  // The existing procedural vehicles remain available on a failed asset request.
  await Promise.allSettled([loadModel("hatch","hatchback-sports"),loadModel("mpv","suv"),loadModel("truck","truck")]);
  const TRAFFIC = mobile ? 48 : 280, ACTIVE = mobile ? 160 : 260;
  for (let id = 0; id < TRAFFIC; id++) {
    const r = rand();
    const kind: Kind = id < 4 ? "bandros" : id < 10 ? "brt" : r < 0.46 ? "bike" : r < 0.62 ? "hatch" : r < 0.76 ? "mpv" : r < 0.92 ? "angkot" : "truck";
    const [c1, c2] = kind === "angkot" ? pick(ANGKOT) : kind === "brt" ? ["#f2f2f2", "#1f5fae"] : kind === "bandros" ? pick([["#c0392b", "#f1c40f"], ["#1f5fae", "#f2f2f2"], ["#7d3c98", "#f1c40f"], ["#16a085", "#f2f2f2"]]) : [pick(CAR_COLORS), "#f2f2f2"];
    const g = new THREE.Group();
    const template=fleet.get(kind);
    if(template) {
      g.add(template.clone());
    } else {
    const p = vehicleParts(kind, c1, c2);
    const body = new THREE.Mesh(merge([...p.body, ...p.wheels.map(([x, y, z, rr, w]) => wheelGeo(rr, w).translate(x, y, z))]), carMat);
    body.castShadow = !mobile || kind !== "bike";
    g.add(body, new THREE.Mesh(merge([...p.lights, ...p.tail]), lightMat));
    }
    if (kind === "bandros" || kind === "brt") {
      const label = new THREE.Mesh(new THREE.PlaneGeometry(kind === "brt" ? 5 : 4.2, 0.6), new THREE.MeshBasicMaterial({ map: labelTex(kind === "brt" ? "METRO JABAR TRANS" : "BANDROS", kind === "brt" ? "#1f5fae" : c2, kind === "brt" ? "#ffffff" : c1, 512, 72), toneMapped: false }));
      for (const s of [-1, 1]) { const l = label.clone(); l.position.set(s * 1.27, kind === "brt" ? 1.25 : 1.05, 0); l.rotation.y = s * Math.PI / 2; g.add(l); }
    }
    scene.add(g);
    const a: Ai = { g, kind, pos: new THREE.Vector3(), h: 0, speed: 0, edge: 0, wps: [], r: RADIUS[kind], id, lane: kind === "bike" ? (rand() - 0.3) * 2 : 0, stuck: 0 };
    spawn(a, false);
    ais.push(a);
  }

  // ---------- player: motorbike with rider ----------
  const player = new THREE.Group(); scene.add(player);
  const leanPivot = new THREE.Group(); player.add(leanPivot);
  // Compact matte-black step-through. Each station defines the width and height
  // of a continuous fairing section along the wheelbase.
  const black="#24272b", graphite="#383c41", rubber="#111317";
  const pp = vehicleParts("bike",black);
  const shell=(stations:number[][],paint:string)=>{
    const points:number[]=[];
    const indices:number[]=[];
    for(const [z,w,bottom,top] of stations){
      const base=points.length/3;
      for(const [u,v] of [[-.68,0],[-1,.49],[-.94,.82],[-.65,1],[.65,1],[.94,.82],[1,.49],[.68,0]])
        points.push(w*u,bottom+(top-bottom)*v,z);
      if(base) for(let i=0;i<8;i++){
        const a=base+i,b=base+(i+1)%8;
        indices.push(a-8,a,b,b,b-8,a-8);
      }
    }
    const last=points.length/3-8;
    for(let i=1;i<7;i++)indices.push(0,i,i+1,last,last+i+1,last+i);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    return colored(geo,paint);
  };
  const scooter=[
    shell([[-.92,.11,.77,.83],[-.78,.22,.68,.87],[-.51,.255,.58,.86],[-.1,.23,.34,.78],[.11,.18,.27,.61]],black),
    shell([[.29,.18,.26,.43],[.45,.24,.32,1.04],[.62,.25,.61,1.08],[.79,.17,.7,.92],[.86,.045,.79,.83]],graphite),
    shell([[-.81,.16,.855,.92],[-.58,.21,.83,.96],[-.14,.19,.765,.88],[.095,.15,.65,.79]],rubber),
    shell([[-.98,.11,.45,.49],[-.8,.145,.58,.73],[-.62,.16,.61,.76]],rubber),
    rbox(.42,.088,.86,0,.315,.06,rubber,.035),
    rbox(.38,.17,.22,0,1.115,.505,black,.06),
    box(.76,.047,.061,0,1.13,.48,rubber),
    box(.25,.14,.025,0,.562,-.942,"#16191c"),
    box(.21,.014,.028,0,.59,-.944,"#babbbc"),
    cyl(.04,.04,.7,0,.62,.6,"#9aa0a6",8),
    colored(new THREE.CylinderGeometry(.072,.089,.62,16).rotateX(Math.PI/2).translate(-.206,.395,-.55),rubber),
    rbox(.063,.114,.46,-.265,.403,-.565,graphite,.025),
    rbox(.116,.154,.58,.18,.336,-.4,"#54565a",.052),
    colored(new THREE.TorusGeometry(.066,.011,6,18).translate(-.206,.395,-.865),"#93979c")
  ];
  for(const side of [-1,1]){
    scooter.push(
      colored(new THREE.CylinderGeometry(.012,.014,.27,8).rotateZ(-side*.48).translate(side*.29,1.26,.49),rubber),
      rbox(.164,.099,.046,side*.369,1.385,.49,black,.022),
      rbox(.13,.073,.012,side*.369,1.386,.462,"#8599a6",.005),
      box(.024,.036,.42,side*.182,.941,-.676,graphite),
      box(.018,.022,.272,side*.251,.713,-.406,"#ae9467"),
      colored(new THREE.CylinderGeometry(.023,.028,.42,8).rotateX(.15).translate(side*.087,.49,.628),graphite)
    );
  }
  const pBody=new THREE.Mesh(merge(scooter),new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.51,metalness:.23
  }));
  // Sky fill on the grazing edges keeps black paint legible against wet asphalt.
  patchLight(pBody.material, `{
    float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight += vec3(.11,.14,.18) * edge * edge + diffuseColor.rgb * .34;
  }`);
  const bodyParts=riderParts("#292f3b",black,.86,-.12);
  bodyParts.splice(5).forEach(part=>part.dispose());
  const riderMesh=new THREE.Mesh(merge([...bodyParts,
    rbox(.38,.164,.32,0,1.718,-.077,black,.067),
    rbox(.357,.126,.135,0,1.795,.044,"#384859",.056),
    box(.141,.02,.018,0,1.753,-.301,"#c8b99e"),
    cyl(.096,.098,.168,0,1.581,-.121,"#392e2a"),
    rbox(.43,.55,.32,0,1.272,-.145,"#303644",.09)
  ]),pBody.material);
  const metal = new THREE.MeshStandardMaterial({ metalness:.83, roughness:.29, color:"#abb4be" });
  const fittings: THREE.BufferGeometry[] = [];
  const panels: THREE.Mesh[] = [];
  const sleeves = new THREE.MeshStandardMaterial({color:"#252936"});
  const armGeo = new THREE.CylinderGeometry(.059,.05,1,8);
  const arms = [-1,1].map(side => {
    for (const z of [-.46,.08]) {
      fittings.push(new THREE.CylinderGeometry(.028,.028,.035,6).rotateZ(Math.PI/2).translate(side*.268,.64,z));
    }
    fittings.push(new THREE.BoxGeometry(.045,.045,.84).translate(side*.235,.47,-.14));
    const plate = new THREE.Mesh(rbox(.055,.23,.78,side*.222,.63,-.29,"#272b30",.024),pBody.material);
    panels.push(plate);
    leanPivot.add(plate);
    const upper = new THREE.Mesh(armGeo,sleeves), lower = new THREE.Mesh(armGeo,sleeves);
    leanPivot.add(upper,lower);
    return {side,upper,lower};
  });
  leanPivot.add(new THREE.Mesh(merge(fittings),metal));
  const shoulder=new THREE.Vector3(), elbow=new THREE.Vector3(), grip=new THREE.Vector3();
  const axis=new THREE.Vector3(), bend=new THREE.Vector3(), vertical=new THREE.Vector3(0,1,0);
  function segment(mesh:THREE.Mesh, a:THREE.Vector3,b:THREE.Vector3) {
    axis.subVectors(b,a);
    mesh.scale.y=axis.length();
    mesh.position.lerpVectors(a,b,.5);
    mesh.quaternion.setFromUnitVectors(vertical,axis.normalize());
  }
  function poseRider() {
    riderMesh.rotation.z=car.lean*.17;
    riderMesh.position.x=Math.sin(riderMesh.rotation.z)*.9;
    riderMesh.position.z=Math.min(.085,Math.abs(car.v)*.004);
    for(const {side,upper,lower} of arms) {
      shoulder.set(side*.2,1.41,-.12).applyQuaternion(riderMesh.quaternion).add(riderMesh.position);
      grip.set(side*.31,1.13,.48-side*car.steer*.06);
      axis.subVectors(grip,shoulder).normalize();
      bend.set(side*.45,-1,0);
      bend.addScaledVector(axis,-bend.dot(axis)).normalize();
      // Equal-length two-bone IK, with the elbow pole pointing down and out.
      elbow.lerpVectors(shoulder,grip,.5).addScaledVector(bend,Math.sqrt(Math.max(0,.39**2-shoulder.distanceToSquared(grip)/4)));
      segment(upper,shoulder,elbow);
      segment(lower,elbow,grip);
    }
  }
  poseRider();
  riderMesh.castShadow = true;
  // Strap the bouquet to the grab rail.
  const bouquet = new THREE.Mesh(merge([colored(new THREE.ConeGeometry(0.11, 0.26, 8).rotateX(Math.PI).translate(0.12, 1.42, -0.95), "#f4ecdb"),
    ...[[0, 0], [0.12, 0.06], [-0.12, 0.05], [0.05, -0.12], [-0.06, 0.13], [0.1, -0.08]].map(([x, z], k) => colored(new THREE.IcosahedronGeometry(0.06, 0).translate(0.12 + x * 0.5, 1.58, -0.95 + z * 0.5), ["#e63946", "#ff8fab", "#ffd166", "#ffffff", "#c77dff", "#f72585"][k]))]), pBody.material);
  bouquet.position.set(0,-.42,.22);
  bouquet.visible = false;
  pp.body.forEach(g => g.dispose());
  pBody.castShadow = true;
  for(const side of [-1,1]){
    pp.tail.push(colored(new THREE.BoxGeometry(.172,.046,.037).rotateZ(side*.26).translate(side*.076,.79,-.918),"#ed241c"));
    pp.lights.push(colored(new THREE.BoxGeometry(.17,.076,.061).rotateZ(side*.28).translate(side*.082,.875,.803),"#fff0d2"));
  }
  const headLight = new THREE.Mesh(merge(pp.lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const tailMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  leanPivot.add(pBody, riderMesh, bouquet, headLight, new THREE.Mesh(merge(pp.tail), tailMat));
  // On foot: the rider steps off and walks (handy when the street floods).
  const walker = new THREE.Group(); walker.visible = false; scene.add(walker);
  walker.add(new THREE.Mesh(merge([box(0.44, 0.62, 0.28, 0, 1.12, 0, "#1d1f24"), box(0.1, 0.55, 0.12, -0.28, 1.12, 0, "#1d1f24"), box(0.1, 0.55, 0.12, 0.28, 1.12, 0, "#1d1f24"),
    colored(new THREE.SphereGeometry(0.21, 12, 10).translate(0, 1.64, 0), black), box(0.3, 0.1, 0.05, 0, 1.62, 0.2, "#111318")]), pBody.material));
  const legs = [-0.1, 0.1].map(x => { const pv = new THREE.Group(); pv.position.set(x, 0.82, 0); pv.add(new THREE.Mesh(box(0.14, 0.82, 0.15, 0, -0.41, 0, "#2b2f38"), pBody.material)); walker.add(pv); return pv; });
  walker.traverse(m => (m.castShadow = true));
  const wheels = pp.wheels.map(([x, y, z, r, w]) => {
    const wm = new THREE.Mesh(wheelGeo(r, w), new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.8 }));
    const spokes: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r*.69,.014,6,24).rotateY(Math.PI/2),
      new THREE.CylinderGeometry(.047,.047,w+.025,12).rotateZ(Math.PI/2)];
    for(let i=0;i<5;i++)spokes.push(new THREE.BoxGeometry(w+.009,.027,r*1.27).rotateX(i*Math.PI/5));
    wm.add(new THREE.Mesh(merge(spokes),metal));
    wm.position.set(x, y, z); wm.castShadow = true; leanPivot.add(wm);
    return { wm, r };
  });
  const spot = new THREE.SpotLight(0xfff1d6, 0, 60, 0.5, 0.6, 1.2);
  spot.position.set(0, 1, 0.8); spot.target.position.set(0, 0, 12); leanPivot.add(spot, spot.target);
  const shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
  shadowBlob.position.y = 0.06; player.add(shadowBlob);

  // Missions: each target is the nearest drivable point to the real place.
  const missions = MISSIONS.flatMap(m => {
    const src = m.near ? [m.near] : m.green ? data.green.find(g => g.n === m.name)?.p : named.get(m.name)?.p;
    if (!src) return [];
    if (m.road) {
      const sg = nearestSegWhere(m.near![0], m.near![1], x => (m.road!.startsWith("Jalan ") ? x.n === m.road : x.n.includes(m.road!)) && CAR_ROADS.has(x.k));
      if (!sg || segDist(m.near![0], m.near![1], sg).d > 400) return [];
      const q2 = segDist(m.near![0], m.near![1], sg);
      return [{ ...m, pos: { x: q2.px, z: q2.pz } }];
    }
    const [cx, cz] = centroid(src), s = nearestSegWhere(cx, cz, x => CAR_ROADS.has(x.k) || x.k === "living_street");
    if (!s) return [];
    const p = segDist(cx, cz, s);
    return [{ ...m, pos: { x: p.px, z: p.pz } }];
  });
  const markerMat = new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Group();
  marker.add(new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 45, 32, 1, true).translate(0, 22.5, 0), markerMat));
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(3.3, 4.2, 48).rotateX(-Math.PI / 2).translate(0, 0.08, 0), new THREE.MeshBasicMaterial({ color: "#ffb15e", toneMapped: false, transparent: true, opacity: 0.9 }));
  marker.add(ringMesh); scene.add(marker);

  // Rain
  const DROPS = mobile ? 1200 : 3000;
  const rainPos = new Float32Array(DROPS * 6);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  for (let k = 0; k < DROPS; k++) { const x = (rand() - 0.5) * 80, y = rand() * 40, z = (rand() - 0.5) * 80; rainPos.set([x, y, z, x + 0.12, y - 1, z], k * 6); }
  const rainMat = new THREE.LineBasicMaterial({ color: "#b9c6d4", transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; scene.add(rain);

  // Minimap: the whole road network drawn once at 0.5 px per metre; a window follows the rider.
  const MAPK = mobile ? 0.25 : 0.3, MX = 60 - BX0, MZ = 60 - BZ0, MAPW = Math.ceil((BX1 - BX0 + 120) * MAPK), MAPH = Math.ceil((BZ1 - BZ0 + 120) * MAPK);
  const mapBase = document.createElement("canvas"); mapBase.width = MAPW; mapBase.height = MAPH;
  {
    const g = mapBase.getContext("2d")!, path = (pts: XZ[]) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo((x + MX) * MAPK, (z + MZ) * MAPK) : g.moveTo((x + MX) * MAPK, (z + MZ) * MAPK))); };
    g.fillStyle = "#151820"; g.fillRect(0, 0, MAPW, MAPH);
    g.fillStyle = "rgba(90,150,70,.55)"; for (const gr of data.green) { path(gr.p); g.fill(); }
    g.strokeStyle = "rgba(76,127,147,.9)"; g.lineWidth = 4; for (const l of data.river) { path(l); g.stroke(); }
    g.strokeStyle = "#e9e3d6"; g.lineCap = "round";
    for (const s of segs) { g.lineWidth = Math.max(1.5, s.w * MAPK); g.beginPath(); g.moveTo((s.ax + MX) * MAPK, (s.az + MZ) * MAPK); g.lineTo((s.bx + MX) * MAPK, (s.bz + MZ) * MAPK); g.stroke(); }
    path(rail);
    g.lineWidth=1.8;
    g.strokeStyle="#ffa657";
    g.setLineDash([5,4]);
    g.stroke();
    g.setLineDash([]);
  }
  const MAP = 300, mctx = o.minimap.getContext("2d")!; o.minimap.width = o.minimap.height = MAP;

  // ---------- state & input ----------
  const input: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  const keys = new Set<string>();
  let started = false, paused = false, wide = false, disposed = false;
  let time: TimeKey = o.time, weather: WeatherKey = o.weather;
  const env = targetEnv(time, weather); let target = targetEnv(time, weather);
  const CLOCK: Record<TimeKey, number> = { pagi: 6 * 60 + 30, siang: 12 * 60, sore: 17 * 60 + 15, malam: 20 * 60 };
  let clock = CLOCK[time], points = 0, mission = -1, missionStart = 0, toast: L.Line = { su: "", id: "" }, toastId = 0, bump = 0, elapsed = 0;
  let blocked = 0, stall = 0, lastLight = -1, crash: DriveCrash = null, mapHold = false, soundOn = true, audio: DriveAudio | null = null;
  let chat: L.Chat | null = null, chatId = 0, chatTimer = 6, hornTimer = 5, crowdLevel = 0, trafficLevel = 0;
  let waypoint: { x: number; z: number } | null = null, route: XZ[] = [], routeTimer = 0;
  let onFoot = false, walkPh = 0, lookYaw = 0, lookPitch = 0, lookIdle = 0, drag: { x: number; y: number } | null = null;
  const bike = { x: 0, z: 0, h: 0 };
  const nearStall = () => stalls.some(([x, z]) => Math.abs(x - car.x) < 6 && Math.abs(z - car.z) < 6);
  function setFoot(f: boolean) { onFoot = f; for(const arm of arms) arm.upper.visible = arm.lower.visible = !f; riderMesh.visible = !f; walker.visible = f; }
  function toggleWalk() {
    if (!started || crash) return;
    if (!onFoot) {
      if (Math.abs(car.v) > 2) { setToast(L.STOP_FIRST); return; }
      Object.assign(bike, { x: car.x, z: car.z, h: car.h });
      car.x += Math.cos(car.h) * 0.9; car.z -= Math.sin(car.h) * 0.9; car.v = car.lean = 0; leanPivot.rotation.set(0, 0, 0);
      setFoot(true); setToast(L.WALK_OFF); audio?.click();
    } else if (Math.hypot(car.x - bike.x, car.z - bike.z) > 3) setToast(L.WALK_FAR);
    else { Object.assign(car, { x: bike.x, z: bike.z, h: bike.h, v: 0, steer: 0 }); setFoot(false); setToast(L.WALK_ON); audio?.click(); }
  }
  function buyFlower() {
    if (!started || !nearStall()) return;
    const line = points >= 10 ? L.FLOWER_BUY : L.FLOWER_FREE;
    points = Math.max(0, points - 10); bouquet.visible = true; setToast(line); audio?.chime(); audio?.speak(line.su);
  }
  const setToast = (s: L.Line) => { toast = s; toastId++; };
  const deadEnds = nodes.map((n, id) => (n.deg === 1 && n.out.length && inBounds(n.x, n.z, -80) ? id : -1)).filter(id => id >= 0);

  /** Dead end or stuck: put the rider back on a proper road nearby. */
  function relocate() {
    settle = Math.max(settle, 1);
    const s = nearestSegWhere(car.x, car.z, x => BIG_ROADS.has(x.k) && x.len > 20 && Math.hypot((x.ax + x.bx) / 2 - car.x, (x.az + x.bz) / 2 - car.z) > 25) ?? START_SEG;
    const dir = data.roads[s.road].o < 0 ? -1 : 1, ux = s.ux * dir, uz = s.uz * dir, off = roadOneway(s) ? 0 : s.w / 4;
    Object.assign(car, { x: (s.ax + s.bx) / 2 + uz * off, z: (s.az + s.bz) / 2 - ux * off, h: Math.atan2(ux, uz), v: 0, steer: 0, lean: 0 });
    car.camH = car.h; blocked = stall = 0; routeTimer = 0;
    setToast(L.DEAD_END);
  }

  // Pre-cut the fairing into independent rigid fragments. Nothing is allocated on impact.
  const chips = Array.from({length:12}, (_,i)=>{
    const mesh = new THREE.Mesh(box(.052,.115,.26,0,0,0,"#b71f34"),pBody.material);
    mesh.visible=false;
    scene.add(mesh);
    return {mesh,velocity:new THREE.Vector3(),spin:(i%5)-2};
  });
  const fireMaterial = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{age:{value:0}},
    vertexShader:`varying vec3 local; varying vec3 eye;
      void main(){local=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 local; varying vec3 eye;
      uniform float age;
      void main(){
        vec3 ray=normalize(local-eye);
        vec3 p=local;
        float heat=0.;
        for(int i=0;i<${mobile?8:16};i++){
          float y=p.y+.5;
          vec2 wobble=vec2(sin(14.*y-9.*age+p.z*7.),cos(8.*y-6.*age+p.x*8.));
          float radius=.32*(1.-y)+.04*sin(21.*y-14.*age);
          heat+=max(0.,radius-length(p.xz+wobble*.09*y))*smoothstep(0.,.16,y);
          p+=ray*${mobile?".15":".075"};
        }
        heat*=${mobile?"1.8":".9"};
        gl_FragColor=vec4(1.,.17+.55*heat,.04+.13*heat,clamp(heat,0.,1.)*(1.-smoothstep(.5,1.65,age)));
      }`
  });
  const flame=new THREE.Mesh(new THREE.BoxGeometry(),fireMaterial);
  flame.scale.set(.95,1.45,.95);
  flame.visible=false;
  const flash=new THREE.PointLight(0xff7826,0,5);
  const trafficLight=new THREE.PointLight(0xffe1ad,0,10);
  scene.add(flame,flash,trafficLight);
  let impactAge=Infinity;
  function fracture() {
    impactAge=0;
    panels.forEach(panel=>panel.visible=false);
    leanPivot.updateWorldMatrix(true,false);
    chips.forEach(({mesh,velocity},i)=>{
      const side=i<6?-1:1;
      mesh.visible=true;
      mesh.position.set(side*.235,.57+(i%2)*.115,-.43+(Math.floor(i/2)%3)*.26).applyMatrix4(leanPivot.matrixWorld);
      mesh.rotation.set(0,car.h,0);
      velocity.set(side*(1.2+i%3),1.6+i%4,-2+i%5).applyAxisAngle(vertical,car.h);
    });
    flame.position.set(car.x+Math.sin(car.h)*1.25,.74,car.z+Math.cos(car.h)*1.25);
    flash.position.copy(flame.position);
  }
  function stepImpact(dt:number) {
    if(impactAge===Infinity)return;
    impactAge+=dt;
    flame.visible=impactAge<1.65;
    fireMaterial.uniforms.age.value=impactAge;
    flash.intensity=Math.max(0,1.65-impactAge)*(3+.7*Math.sin(impactAge*28));
    for(const {mesh,velocity,spin} of chips) {
      velocity.y-=9.81*dt;
      mesh.position.addScaledVector(velocity,dt);
      if(mesh.position.y<.062){
        mesh.position.y=.062;
        velocity.set(velocity.x*.76,Math.abs(velocity.y)*.32,velocity.z*.76);
        mesh.rotation.x=0;
      }else mesh.rotation.x+=spin*dt*4;
      mesh.rotation.y+=velocity.x*dt;
      if(impactAge>=3)mesh.visible=false;
    }
    if(impactAge>=3){
      panels.forEach(panel=>panel.visible=true);
      impactAge=Infinity;
    }
  }
  function openCrash(kind: Kind, speed:number) {
    if(speed>9)fracture();
    const line = pick(L.CRASH_LINES[kind] ?? L.CRASH_LINES.hatch);
    crash = { ...line, options: L.CRASH_OPTIONS };
    car.v = 0; audio?.crash(); audio?.horn(1);
    setTimeout(() => { if (crash) audio?.speak(line.su); }, 450);
    o.onCrash(crash);
  }

  // Shortest-path routing over the one-way-aware street graph (binary-heap Dijkstra).
  const edgeOf = new Map<number, Edge>();
  edges.forEach(e => edgeOf.set(e.a * 100000 + e.b, e));
  const keyNode = (x: number, z: number) => nodeIds.get(`${Math.round(x * 10)},${Math.round(z * 10)}`) ?? -1;
  function nodeFor(x: number, z: number, h?: number) {
    let best: Seg | null = null, bd = Infinity;
    for (const sg of segGrid.at(x, z)) if (sg.k !== "pedestrian") { const d = segDist(x, z, sg).d; if (d < bd) { bd = d; best = sg; } }
    best ??= nearestSegWhere(x, z, sg => CAR_ROADS.has(sg.k));
    if (!best) return -1;
    const a = keyNode(best.ax, best.az), b = keyNode(best.bx, best.bz);
    if (h === undefined) return Math.hypot(best.ax - x, best.az - z) < Math.hypot(best.bx - x, best.bz - z) ? a : b;
    return (best.bx - x) * Math.sin(h) + (best.bz - z) * Math.cos(h) > 0 ? b : a;
  }
  function findRoute(from: number, to: number): number[] {
    if (from < 0 || to < 0) return [];
    const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), heap: [number, number][] = [];
    const push = (d: number, n: number) => { heap.push([d, n]); let i = heap.length - 1; while (i) { const pi = (i - 1) >> 1; if (heap[pi][0] <= heap[i][0]) break; [heap[pi], heap[i]] = [heap[i], heap[pi]]; i = pi; } };
    const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    dist[from] = 0; push(0, from);
    while (heap.length) {
      const [d, n] = pop();
      if (n === to) break;
      if (d > dist[n]) continue;
      for (const ei of nodes[n].out) {
        const e = edges[ei], c = d + e.seg.len * (BIG_ROADS.has(e.seg.k) ? 0.85 : e.seg.k === "living_street" ? 1.6 : 1.1);
        if (c < dist[e.b]) { dist[e.b] = c; prev[e.b] = n; push(c, e.b); }
      }
    }
    if (dist[to] === Infinity) return [];
    const path: number[] = [];
    for (let n = to; n >= 0; n = prev[n]) path.push(n);
    return path.reverse();
  }
  const dest = () => waypoint ?? missions[mission].pos;
  function updateRoute() {
    const d = dest(), path = findRoute(nodeFor(car.x, car.z, car.h), nodeFor(d.x, d.z));
    route = [[car.x, car.z], ...path.map(n => [nodes[n].x, nodes[n].z] as XZ), [d.x, d.z]];
  }
  function computeSign(): DriveSign | null {
    if (route.length < 2) return null;
    const fx = Math.sin(car.h), fz = Math.cos(car.h), [x1, z1] = route[1];
    if (Math.hypot(x1 - car.x, z1 - car.z) > 6 && (x1 - car.x) * fx + (z1 - car.z) * fz < -0.6 * Math.hypot(x1 - car.x, z1 - car.z)) return { dir: "U", text: "Puter balik", dist: 0 };
    let acc = 0;
    for (let i = 1; i < route.length - 1 && acc < 700; i++) {
      const [ax, az] = route[i - 1], [bx, bz] = route[i], [cx, cz] = route[i + 1];
      acc += Math.hypot(bx - ax, bz - az);
      const l1 = Math.hypot(bx - ax, bz - az) || 1, l2 = Math.hypot(cx - bx, cz - bz) || 1;
      const cos = ((bx - ax) * (cx - bx) + (bz - az) * (cz - bz)) / (l1 * l2), cross = ((bx - ax) * (cz - bz) - (bz - az) * (cx - bx)) / (l1 * l2);
      if (cos < 0.75 && acc > 4 && i < route.length - 2) {
        const e = edgeOf.get(keyNode(bx, bz) * 100000 + keyNode(cx, cz));
        return { dir: cross > 0 ? "R" : "L", text: e?.seg.n ? short(e.seg.n) : "Gang", dist: Math.round(acc) };
      }
    }
    const d = dest(), total = route.reduce((t, p, i) => (i ? t + Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0), 0);
    return { dir: "S", text: waypoint ? "Tanda anjeun" : missions[mission].place, dist: Math.round(total || Math.hypot(d.x - car.x, d.z - car.z)) };
  }
  const missionLine = () => { const m = missions[mission]; return L.MISSION_TEXT[m.name] ?? { su: m.text, id: m.text }; };
  // Store offsets as fractions of the viewport so taps and rendering share one transform.
  let zoom = 1, mapLeft = 0, mapTop = 0;
  const fitMap = (c: HTMLCanvasElement) => {
    const sc = Math.min(c.width / MAPW, c.height / MAPH) * zoom;
    const horizontal = Math.max(0, (MAPW * sc / c.width - 1) / 2);
    const vertical = Math.max(0, (MAPH * sc / c.height - 1) / 2);
    mapLeft = THREE.MathUtils.clamp(mapLeft, -horizontal, horizontal);
    mapTop = THREE.MathUtils.clamp(mapTop, -vertical, vertical);
    return { sc, ox: (c.width - MAPW * sc) / 2 + c.width*mapLeft, oy: (c.height - MAPH * sc) / 2 + c.height*mapTop };
  };
  function strokeRoute(g: CanvasRenderingContext2D, width: number) {
    if (route.length < 2) return;
    g.lineJoin = g.lineCap = "round"; g.beginPath();
    route.forEach(([x, z], i) => (i ? g.lineTo((x + MX) * MAPK, (z + MZ) * MAPK) : g.moveTo((x + MX) * MAPK, (z + MZ) * MAPK)));
    g.strokeStyle = "#ffffff"; g.lineWidth = width * 1.6; g.stroke();
    g.strokeStyle = "#1e7bff"; g.lineWidth = width; g.stroke();
  }
  function pin(g: CanvasRenderingContext2D, x: number, y: number, color: string, r: number) {
    g.fillStyle = color; g.strokeStyle = "#ffffff"; g.lineWidth = r * 0.3;
    g.beginPath(); g.arc(x, y - r * 1.4, r, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(x, y); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x, y - r * 1.4, r * 0.38, 0, Math.PI * 2); g.fill();
  }
  const nextMission = () => {
    let n = mission, guard = 0;
    do n = Math.floor(rand() * missions.length);
    while (guard++ < 50 && missions.length > 1 && (n === mission || Math.hypot(missions[n].pos.x - car.x, missions[n].pos.z - car.z) < 120));
    mission = n; missionStart = elapsed; routeTimer = 0;
  };
  nextMission();

  const onKey = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && started) e.preventDefault();
    if (down && (k === "p" || k === "escape") && started) { api.setPaused(!paused); return; }
    if (down && k === "r" && started) { api.reset(); return; }
    if (down && k === "f" && started) { toggleWalk(); return; }
    if (down && k === "e" && started) { buyFlower(); return; }
    if (down) keys.add(k); else keys.delete(k);
  };
  const vis = () => {
    if (document.hidden) { keys.clear(); audio?.setOn(false); }
    else { last = performance.now(); settle = Math.max(settle, 1.5); audio?.setOn(soundOn && !paused); }
  };
  addEventListener("visibilitychange", vis);
  const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false), blur = () => keys.clear();
  addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("blur", blur);
  // Drag on the scene to look around; the view eases back behind the rider when you let go.
  const pd = (e: PointerEvent) => { if (started && e.button <= 0) drag = { x: e.clientX, y: e.clientY }; };
  const pm = (e: PointerEvent) => {
    if (!drag) return;
    lookYaw -= (e.clientX - drag.x) * 0.007; lookPitch = Math.max(-0.25, Math.min(0.7, lookPitch + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY }; lookIdle = 0;
  };
  const pu = () => { drag = null; };
  o.host.addEventListener("pointerdown", pd); addEventListener("pointermove", pm); addEventListener("pointerup", pu); addEventListener("pointercancel", pu);
  const resize = () => {
    const w = o.host.clientWidth || 1, h = o.host.clientHeight || 1;
    // 3D canvas resolution is independent from the DOM HUD; desktop keeps at least ~560 px of height so markings stay readable.
    const want = Math.min(devicePixelRatio, TIERS[tier].dpr) * resScale;
    dpr = mobile ? want : Math.max(want, Math.min(devicePixelRatio, 560 / h));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); bloom!.resolution.set(w / 2, h / 2); }
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(o.host); resize();

  const LAMP_C = C("#ffb36b"), warmLamp = new THREE.Color();
  const lr = new THREE.Vector3(), lu = new THREE.Vector3(), upY = new THREE.Vector3(0, 1, 0);
  const sunDir = new THREE.Vector3(), tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), look = new THREE.Vector3(), fwd = new THREE.Vector3();
  let frame = 0, hudTimer = 0;

  function applyEnv(dt: number) {
    lerpEnv(env, target, 1 - Math.exp(-dt * 1.6));
    skyMat.uniforms.top.value.copy(env.top); skyMat.uniforms.horizon.value.copy(env.horizon);
    fog.color.copy(env.fog); fog.near = env.fogNear; fog.far = env.fogFar;
    hemi.color.copy(env.hemiSky); hemi.groundColor.copy(env.hemiGround); hemi.intensity = env.hemi;
    sunDir.set(Math.cos(env.sunEl) * Math.sin(env.sunAz), Math.sin(env.sunEl), Math.cos(env.sunEl) * Math.cos(env.sunAz));
    sun.color.copy(env.sun); sun.intensity = env.sunI;
    // Snap the shadow camera to whole shadow texels in light space so shadows don't crawl while riding.
    const texel = (TIERS[tier].box * 2) / TIERS[tier].shadow;
    lr.crossVectors(upY, sunDir).normalize(); lu.crossVectors(sunDir, lr);
    const cr = car.x * lr.x + car.z * lr.z, cu = car.x * lu.x + car.z * lu.z;
    const sx = car.x + lr.x * (Math.round(cr / texel) * texel - cr) + lu.x * (Math.round(cu / texel) * texel - cu);
    const sz = car.z + lr.z * (Math.round(cr / texel) * texel - cr) + lu.z * (Math.round(cu / texel) * texel - cu);
    const sy = lr.y * (Math.round(cr / texel) * texel - cr) + lu.y * (Math.round(cu / texel) * texel - cu);
    sun.position.set(sx, sy, sz).addScaledVector(sunDir, 160); sun.target.position.set(sx, sy, sz);
    skyMat.uniforms.sunDir.value.copy(sunDir);
    skyMat.uniforms.sunColor.value.copy(env.sun).multiplyScalar(Math.min(1, env.sunI / 2) * (1 - env.rain * 0.9));
    renderer.toneMappingExposure = env.exposure;
    scene.environmentIntensity = 0.08 + 0.32 * Math.min(env.sunI / 2.3, 1);
    headMat.emissiveIntensity = env.lamps * 1.4;
    poolMat.opacity = Math.min(env.lamps / 2, 1) * 0.85;
    bldMat.emissiveIntensity = herMat.emissiveIntensity = modMat.emissiveIntensity = env.windows;
    shopMat.emissiveIntensity = 0.05 + env.windows * 0.23;
    globeMat.emissiveIntensity = 0.25 + env.lamps * 1.6;
    signMats.forEach(m => (m.emissiveIntensity = env.windows * 0.5));
    starMat.opacity = env.stars; if (bloom) bloom.strength = env.bloom * .32;
    rainMat.opacity = env.rain * 0.55; rain.visible = env.rain > 0.02;
    for (const wm of waterMats) {
      const u = wm.uniforms; u.uT.value += dt;
      // At night the water mirrors the warm street lamps, so the flood still reads on a dark street.
      u.uSky.value.copy(env.horizon).lerp(env.top, 0.35).multiplyScalar(0.8).add(warmLamp.copy(LAMP_C).multiplyScalar(env.lamps * 0.06));
      u.uBody.value.set("#4a3c28").multiplyScalar(0.25 + Math.min(env.sunI, 3) * 0.12 + env.lamps * 0.09);
      u.uSunC.value.copy(env.sun).multiplyScalar(Math.min(env.sunI, 3) * 0.5).add(warmLamp.copy(LAMP_C).multiplyScalar(env.lamps * 0.25)); u.uSunD.value.copy(sunDir);
      u.uCaus.value = 0.12 * Math.min(1, env.sunI / 2) * (1 - env.rain * 0.6); // turbid floodwater: faint by day, nearly none at night
    }
    FX.uSunView.value.copy(sunDir).transformDirection(camera.matrixWorldInverse);
    FX.uSss.value.copy(env.sun).multiplyScalar(Math.min(env.sunI, 2.5) * 0.35 * (1 - env.rain * 0.7));
    FX.uRim.value.copy(env.horizon).lerp(env.sun, 0.3).multiplyScalar(0.18 + env.lamps * 0.05);
    for (const f of floods) { if (f.refl) f.refl.visible = Math.abs(f.x - car.x) < 160 && Math.abs(f.z - car.z) < 160; f.mesh.visible = env.rain > 0.3; f.mesh.position.y = 0.05 + env.rain * 0.45; }
    if(puddleMirror){
      puddleMirror.visible=tier>=2 && env.wet>.45 && !floodAt(car.x,car.z,35);
      if(puddleMirror.visible){
        const road=nearestSeg(car.x+Math.sin(car.h)*6,car.z+Math.cos(car.h)*6);
        if(road && road.len>5) {
          const along=(car.x-road.ax)*road.ux+(car.z-road.az)*road.uz;
          const direction=Math.sign(road.ux*Math.sin(car.h)+road.uz*Math.cos(car.h));
          const d=THREE.MathUtils.clamp(Math.round((along+direction*6)/12)*12,2,road.len-2);
          puddleMirror.position.set(road.ax+d*road.ux,.036,road.az+d*road.uz);
          puddleMirror.scale.set(Math.min(road.w*.78,4.5),Math.min(road.len,9),1);
          puddleMirror.rotation.order="YXZ";
          puddleMirror.rotation.y=Math.atan2(road.ux,road.uz);
        } else puddleMirror.visible=false;
      }
    }
    roadU.uWet.value = env.wet; cobbleMat.roughness = 1 - env.wet * 0.45; sidewalkMat.roughness = 1 - env.wet * 0.3;
    let nearestCar=Infinity;
    for(const a of ais) {
      const distance=(a.pos.x-car.x)**2+(a.pos.z-car.z)**2;
      if(distance<nearestCar){
        nearestCar=distance;
        const front=LENGTH[a.kind]/2+.6;
        trafficLight.position.set(a.pos.x+Math.sin(a.h)*front,.86,a.pos.z+Math.cos(a.h)*front);
      }
    }
    trafficLight.intensity=Math.min(1,env.lamps)*Math.max(0,1-nearestCar/625)*6;
    spot.intensity = Math.min(env.lamps, 1.5) * 19;
    (headLight.material as THREE.MeshBasicMaterial).color.setScalar(.82 + Math.min(1, env.lamps) * .2);
    lightMat.color.setScalar(.76 + Math.min(1, env.lamps) * .22);
    cloudMat.color.copy(env.horizon).lerp(C("#ffffff"), 0.55);
    mountainMat.color.copy(env.fog).lerp(C("#ffffff"), 0.55);
  }

  function stepWalk(dt: number) {
    const fwd = keys.has("arrowup") || keys.has("w") ? 1 : Math.min(1,input.throttle/.32), back = keys.has("arrowdown") || keys.has("s") ? 1 : input.brake;
    const steerIn = Math.max(-1, Math.min(1, input.steer + (keys.has("arrowleft") || keys.has("a") ? 1 : 0) - (keys.has("arrowright") || keys.has("d") ? 1 : 0)));
    const wet = floodAt(car.x, car.z);
    car.h += steerIn * 2.4 * dt;
    car.v = (fwd - back * 0.6) * (wet ? 1.3 : 2.4);
    const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
    if (!insideBuilding(nx, nz) && inBounds(nx, nz, 10)) { car.x = nx; car.z = nz; }
    walkPh += Math.abs(car.v) * dt * 4;
    legs[0].rotation.x = Math.sin(walkPh) * 0.6 * Math.min(1, Math.abs(car.v)); legs[1].rotation.x = -legs[0].rotation.x;
    walker.position.set(car.x, wet ? -0.25 : 0, car.z); walker.rotation.y = car.h;
    player.position.set(bike.x, 0, bike.z); player.rotation.y = bike.h;
  }

  function stepPlayer(dt: number) {
    if (onFoot) { stepWalk(dt); return; }
    const fwdKey = keys.has("arrowup") || keys.has("w"), backKey = keys.has("arrowdown") || keys.has("s");
    // The stick requests a cruising speed. Taper drive torque near the target.
    const targetSpeed = input.throttle * 22;
    const throttle = fwdKey ? 1 : Math.min(input.throttle, Math.max(0, (targetSpeed-car.v)*.35));
    const brake = Math.max(input.brake, backKey ? 1 : 0);
    const steerIn = Math.max(-1, Math.min(1, input.steer + (keys.has("arrowleft") || keys.has("a") ? 1 : 0) - (keys.has("arrowright") || keys.has("d") ? 1 : 0)));
    const hand = input.handbrake || keys.has(" ");
    if (brake > 0 && car.v > 0.5) car.v -= 20 * brake * dt;
    else if (brake > 0) car.v = Math.max(car.v - 5 * brake * dt, -3);
    car.v += throttle * (car.v < 0 ? 16 : 15 * (1 - car.v / 31)) * dt;
    car.v -= car.v * 0.2 * dt + (throttle || brake ? 0 : Math.sign(car.v) * Math.min(Math.abs(car.v), 1.8 * dt));
    if (hand) car.v *= 1 - 2.5 * dt;
    car.v = Math.min(car.v, 30,crossingSpeed(car.x,car.z),crossingLimit(car.x,car.z,car.h,.8));
    const fl = floodAt(car.x, car.z);
    if (fl) {
      car.v = Math.min(car.v, 3.5);
      if (!floodWarned) { floodWarned = true; setToast(fl.line); audio?.horn(0.6); }
    } else floodWarned = false;
    // Ease into corners on touch, keeping full lock for tight junctions.
    const steering = input.steer && !fwdKey ? steerIn * (.62 + .38 * Math.abs(steerIn)) : steerIn;
    car.steer += (steering - car.steer) * (1 - Math.exp(-dt * 6));
    const sp = Math.abs(car.v);
    car.h += car.steer * 2.1 * Math.min(sp / 4, 1) * (1 - Math.min(sp / 40, 0.45)) * Math.sign(car.v || 1) * dt;
    const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
    const wheelClearance = 1.4 + .28; // discard the road query margin, then allow for the scooter width
    if (onRoad(nx, nz, wheelClearance)) { car.x = nx; car.z = nz; }
    else if (onRoad(nx, car.z, wheelClearance)) { car.x = nx; car.v *= 1 - 3 * dt; }
    else if (onRoad(car.x, nz, wheelClearance)) { car.z = nz; car.v *= 1 - 3 * dt; }
    else { car.v *= -0.2; blocked += dt * 4; if (sp > 5 && bump <= 0) { const wall=pick(L.WALL); setToast(wall); audio?.speak(wall.su); audio?.crash(); bump = 1.5; } }
    blocked = Math.max(0, blocked - dt);
    stall = throttle > 0 && crossingLimit(car.x,car.z,car.h,.8)===Infinity && sp < 0.8 ? stall + dt : 0;
    const fx0 = Math.sin(car.h), fz0 = Math.cos(car.h);
    const deadEnd = sp > 1 && deadEnds.some(id => { const n = nodes[id], dx = n.x - car.x, dz = n.z - car.z; return Math.abs(dx) < 7 && Math.abs(dz) < 7 && dx * fx0 + dz * fz0 > 0; });
    if (blocked > 2.2 || stall > 2 || (deadEnd && !onRoad(car.x + fx0 * 9, car.z + fz0 * 9, 0))) relocate();
    for (const a of ais) {
      const dx = car.x - a.pos.x, dz = car.z - a.pos.z;
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
      // Treat long vehicles as a line of circles along their body.
      const fx = Math.sin(a.h), fz = Math.cos(a.h), half = LENGTH[a.kind] / 2 - a.r * 0.4;
      const t = Math.max(-half, Math.min(half, dx * fx + dz * fz)), px = a.pos.x + fx * t, pz = a.pos.z + fz * t;
      const ex = car.x - px, ez = car.z - pz, d = Math.hypot(ex, ez), min = (a.kind === "bike" ? 0.6 : a.kind === "brt" || a.kind === "bandros" ? 1.3 : 0.95) + 0.5;
      if (d < min && d > 0.001) {
        car.x += (ex / d) * (min - d); car.z += (ez / d) * (min - d); car.v *= -0.3;
        if (bump <= 0 && sp > 3.5) { openCrash(a.kind,sp); bump = 3; return; }
        if (bump <= 0) { audio?.horn(0.8); bump = 1; }
      }
    }
    car.lean += (-car.steer * Math.min(sp / 14, 1) * 0.45 - car.lean) * (1 - Math.exp(-dt * 8));
    player.position.set(car.x, 0, car.z); player.rotation.y = car.h; leanPivot.rotation.z = car.lean;
    leanPivot.rotation.x = THREE.MathUtils.lerp(leanPivot.rotation.x, brake && car.v > 1 ? 0.04 : -throttle * 0.02, 0.12);
    poseRider();
    wheels.forEach(w => (w.wm.rotation.x += (car.v * dt) / w.r));
    tailMat.color.setScalar(brake && car.v > 0.3 ? 3.2 : 1 + env.lamps * 0.4);
    for (const id of lightNodes) {
      const n = nodes[id];
      if (Math.abs(n.x - car.x) > 5 || Math.abs(n.z - car.z) > 5 || id === lastLight) continue;
      lastLight = id;
      if (sp > 4 && lightState(Math.abs(fx0) > Math.abs(fz0) ? 0 : 1) === "r") { points = Math.max(0, points - 20); setToast(L.RED_LIGHT); audio?.horn(1); }
    }
  }

  const aiCells = new Map<number, Ai[]>();
  const aiKey = (x: number, z: number) => (Math.floor(x / 24) + 2000) * 4096 + Math.floor(z / 24) + 2000;
  function stepTraffic(dt: number) {
    for (const l of aiCells.values()) l.length = 0;
    for (const b of ais) { const k = aiKey(b.pos.x, b.pos.z); let l = aiCells.get(k); if (!l) aiCells.set(k, (l = [])); l.push(b); }
    for (const a of ais) {
      if (a.wps.length < 2) { const n = nextEdge(a); if (n < 0) { spawn(a, true); continue; } pushEdge(a, n); }
      const tgt = a.wps[0]; tmp.subVectors(tgt, a.pos); const dist = tmp.length();
      // Reached, or already passed it (never turn around for a waypoint behind us).
      if (dist < 0.6 || (dist < 5 && tmp.x * Math.sin(a.h) + tmp.z * Math.cos(a.h) < 0)) { a.wps.shift(); continue; }
      fwd.set(Math.sin(a.h), 0, Math.cos(a.h));
      let want = (SPEED[edges[a.edge].seg.k] ?? 7) * (a.kind === "bike" ? 1.2 : a.kind === "bandros" ? 0.75 : 1);
      const half = LENGTH[a.kind] / 2;
      const gateSpeed=crossingLimit(a.pos.x,a.pos.z,a.h,half);
      want=Math.min(want,crossingSpeed(a.pos.x,a.pos.z),gateSpeed);
      const E = edges[a.edge], ap = a.wps.length >= 2 ? E.a : E.b;
      if (lightNodes.has(ap)) {
        const n = nodes[ap], d = Math.hypot(n.x - a.pos.x, n.z - a.pos.z);
        const stop = nodeW[ap]/2 + 6.5 + half;
        const ahead = (n.x-a.pos.x)*fwd.x + (n.z-a.pos.z)*fwd.z;
        const signal = lightState(Math.abs(fwd.x)>Math.abs(fwd.z)?0:1);
        if (ahead>stop-1 && d<stop+26 && signal!=="g") {
          const remaining=Math.max(0,ahead-stop);
          want=Math.min(want,remaining*1.5,Math.sqrt(16*remaining));
          a.speed=Math.min(a.speed,remaining/Math.max(dt,.001));
        }
      }
      const check = (px: number, pz: number, r: number, otherHalf: number, crossing: boolean) => {
        const rx = px - a.pos.x, rz = pz - a.pos.z, ahead = rx * fwd.x + rz * fwd.z;
        if (ahead <= 0 || ahead > 14 + half + otherHalf) return;
        const lat = Math.abs(rx * fwd.z - rz * fwd.x);
        if (!crossing && lat < (a.kind === "bike" ? 0.9 : 1.4) + r) want = Math.min(want, Math.max(0, (ahead - half - otherHalf - 1.2) * 1.5));
        else if (crossing && ahead < 6 + half && lat < 1.8 + r) want = 0;
      };
      for (let ci = -1; ci <= 1; ci++) for (let cj = -1; cj <= 1; cj++) for (const b of aiCells.get(aiKey(a.pos.x + ci * 24, a.pos.z + cj * 24)) ?? []) {
        if (b === a || Math.abs(b.pos.x - a.pos.x) > 24 || Math.abs(b.pos.z - a.pos.z) > 24) continue;
        const dot = Math.sin(b.h) * fwd.x + Math.cos(b.h) * fwd.z;
        if (dot > 0.4) check(b.pos.x, b.pos.z, b.kind === "bike" ? 0.3 : 0.9, LENGTH[b.kind] / 2, false);
        else if (dot > -0.4 && b.id < a.id) check(b.pos.x, b.pos.z, b.r * 0.5, 0, true);
      }
      check(car.x, car.z, 0.4, 0.8, false);
      // Anticipate the rider crossing the lane before the current positions overlap.
      const horizon=.72;
      const rx=car.x-a.pos.x, rz=car.z-a.pos.z;
      const vx=Math.sin(car.h)*car.v-fwd.x*a.speed, vz=Math.cos(car.h)*car.v-fwd.z*a.speed;
      const closest=Math.min(horizon,-(rx*vx+rz*vz)/(vx*vx+vz*vz+.001));
      if(closest>0 && rx*fwd.x+rz*fwd.z>0 && Math.hypot(rx+vx*closest,rz+vz*closest)<a.r+1.1) want=0;
      if (env.rain > 0.3) { if (floodAt(a.pos.x, a.pos.z)) want = Math.min(want, 2.2); else if (floodAt(a.pos.x, a.pos.z, 160)) want = Math.min(want, 3.5); } // macét
      a.speed += Math.max(-12 * dt, Math.min(4 * dt, want - a.speed));
      a.speed = Math.min(a.speed,gateSpeed);
      a.stuck = a.speed < 0.2 ? a.stuck + dt : 0;
      const away = Math.hypot(a.pos.x - car.x, a.pos.z - car.z);
      if (away > ACTIVE + 40 || (a.stuck > 25 && away > 80)) { spawn(a, true); continue; } // recycle far cars, clear rare gridlocks off-screen
      a.pos.addScaledVector(tmp.normalize(), Math.min(dist, a.speed * dt));
      a.h = lerpAngle(a.h, Math.atan2(tmp.x, tmp.z), 1 - Math.exp(-dt * 6));
      a.g.position.copy(a.pos); a.g.rotation.y = a.h;
    }
  }

  function stepWorld(dt: number, t: number) {
    peds.forEach((p, k) => {
      if (p.idle && (Math.abs(p.x - car.x) > 160 || Math.abs(p.z - car.z) > 160)) return; // far, standing still: keep last matrix
      let x = p.x, z = p.z, ry: number, bob = 0;
      if (!p.idle) {
        if (k % 30 === frame % 30 && Math.hypot(p.x - car.x, p.z - car.z) > ACTIVE) {
          // Move walkers that are far away to a pavement near the rider.
          const s = segNear(car.x, car.z, 60, ACTIVE * 0.8, x => walkSet.has(x));
          if (s) { p.s = s; p.d = rand() * s.len; }
        }
        p.d += p.sp * dt;
        if (p.d < 0 || p.d > p.s.len) { p.sp *= -1; p.d = Math.max(0, Math.min(p.s.len, p.d)); }
        [x, z] = along(p.s, p.d, p.side, p.s.w / 2 + 1.6); p.x = x; p.z = z;
        ry = Math.atan2(p.s.ux * Math.sign(p.sp), p.s.uz * Math.sign(p.sp));
        bob = Math.abs(Math.sin(t * 9 + k)) * 0.05;
      } else ry = Math.sin(t * 0.3 + k) * 1.5 + k;
      m4.compose(v3.set(x, bob + CURB, z), q.setFromAxisAngle(up, ry), one);
      pedLegs.setMatrixAt(k, m4); pedBody.setMatrixAt(k, m4); pedHead.setMatrixAt(k, m4); pedHair.setMatrixAt(k, m4);
    });
    for (const m of [pedLegs, pedBody, pedHead, pedHair]) m.instanceMatrix.needsUpdate = true;
    pocongs.forEach((g, k) => { m4.compose(v3.set(g.x, Math.abs(Math.sin(t * 3 + g.ph)) * 0.3, g.z), q.setFromAxisAngle(up, g.ry), one); pocongMesh.setMatrixAt(k, m4); });
    pocongMesh.commit();
    clouds.forEach((c, k) => { c.position.x += dt * (1.5 + (k % 3)); if (c.position.x > 900) c.position.x = -900; });
    if (rain.visible) {
      for (let k = 0; k < DROPS; k++) { const i = k * 6; let y = rainPos[i + 1] - dt * 32; if (y < 0) y += 40; rainPos[i + 1] = y; rainPos[i + 4] = y - 1; }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(camera.position.x, 0, camera.position.z);
    }
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    ringMesh.scale.set(pulse, 1, pulse); markerMat.opacity = 0.22 + Math.sin(t * 2) * 0.08;
  }

  function stepCamera(dt: number, t: number) {
    if (!started) {
      const a = t * 0.1;
      camPos.set(car.x + Math.sin(a) * 9, 3.2, car.z + Math.cos(a) * 9);
      camera.position.lerp(camPos, 1 - Math.exp(-dt * 3)); camera.lookAt(car.x, 1.2, car.z);
      return;
    }
    car.camH = lerpAngle(car.camH, car.h + (car.v < -1 ? Math.PI : 0), 1 - Math.exp(-dt * 4));
    const portrait = camera.aspect < 1 ? 1.3 : 1;
    lookIdle += dt;
    if (!drag && lookIdle > 1.5) { const k = Math.exp(-dt * 2); lookYaw *= k; lookPitch *= k; }
    const dist = (onFoot ? 4.2 : wide ? 9.5 : 5.6) * portrait, h = (onFoot ? 2.3 : wide ? 4.6 : 2.5) * portrait + lookPitch * dist, yaw = car.camH + lookYaw;
    camPos.set(car.x - Math.sin(yaw) * dist, h, car.z - Math.cos(yaw) * dist);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8));
    const ahead = 4 * Math.max(0, 1 - Math.abs(lookYaw) * 1.5);
    look.set(car.x + Math.sin(car.h) * ahead, 1.3, car.z + Math.cos(car.h) * ahead);
    camera.lookAt(look);
    camera.rotateZ(car.lean * 0.18);
    const fov = (wide ? 62 : 58) + (portrait > 1 ? 12 : 0) + Math.min(Math.abs(car.v) / 30, 1) * 11;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); }
  }

  function drawMinimap() {
    const view = 280, s = MAP / (view * MAPK), cx = (car.x + MX) * MAPK, cz = (car.z + MZ) * MAPK;
    mctx.setTransform(1, 0, 0, 1, 0, 0); mctx.clearRect(0, 0, MAP, MAP);
    const phi = car.h - Math.PI, cp = Math.cos(phi), sp2 = Math.sin(phi);
    // Heading-up: rotate the map so the rider always points to the top.
    mctx.setTransform(1, 0, 0, 1, MAP / 2, MAP / 2); mctx.rotate(phi); mctx.scale(s, s); mctx.translate(-cx, -cz);
    mctx.drawImage(mapBase, 0, 0);
    strokeRoute(mctx, 7 / s);
    mctx.fillStyle = "rgba(170,170,180,.9)";
    for (const a of ais) if (Math.abs(a.pos.x - car.x) < view && Math.abs(a.pos.z - car.z) < view) mctx.fillRect((a.pos.x + MX) * MAPK - 1, (a.pos.z + MZ) * MAPK - 1, 2, 2);
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    const m = missions[mission], cl = (v: number) => Math.max(14, Math.min(MAP - 14, v));
    const sx = (x: number, z: number) => cl(MAP / 2 + ((x - car.x) * cp - (z - car.z) * sp2) * MAPK * s);
    const sy = (x: number, z: number) => cl(MAP / 2 + ((x - car.x) * sp2 + (z - car.z) * cp) * MAPK * s);
    mctx.fillStyle = "#ff8a2a"; mctx.beginPath();
    mctx.arc(sx(m.pos.x, m.pos.z), sy(m.pos.x, m.pos.z), 10 + Math.sin(elapsed * 4) * 3, 0, Math.PI * 2); mctx.fill();
    if (waypoint) pin(mctx, sx(waypoint.x, waypoint.z), sy(waypoint.x, waypoint.z) + 14, "#e63946", 15);
    mctx.translate(MAP / 2, MAP / 2);
    mctx.fillStyle = "#ffffff"; mctx.strokeStyle = "#111"; mctx.lineWidth = 3;
    mctx.beginPath(); mctx.moveTo(0, -14); mctx.lineTo(10, 11); mctx.lineTo(0, 6); mctx.lineTo(-10, 11); mctx.closePath(); mctx.fill(); mctx.stroke();
    mctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function streetName() {
    let best: Seg | null = null, bd = Infinity;
    for (const s of segGrid.at(car.x, car.z)) {
      const d = segDist(car.x, car.z, s).d - s.w / 2 + (s.n ? 0 : 6) - Math.abs(Math.sin(car.h) * s.ux + Math.cos(car.h) * s.uz) * 2;
      if (d < bd) { bd = d; best = s; }
    }
    return best?.n ? short(best.n) : best?.k === "living_street" ? "Gang" : "Jalan";
  }

  function step(dt: number, t: number) {
    applyEnv(dt);
    stepImpact(dt);
    const frozen = mapHold || crash !== null;
    if (++frame % 15 === 0) {
      crowdLevel = Math.min(1, peds.filter(p => Math.abs(p.x - car.x) < 40 && Math.abs(p.z - car.z) < 40).length / 25);
      trafficLevel = Math.min(1, ais.filter(a => Math.abs(a.pos.x - car.x) < 50 && Math.abs(a.pos.z - car.z) < 50).length / 14);
    }
    audio?.update(dt, { speed: Math.abs(car.v), throttle: onFoot ? 0 : Math.max(input.throttle, keys.has("arrowup") || keys.has("w") ? 1 : 0), crowd: crowdLevel, traffic: trafficLevel, rain: env.rain, paused: frozen });
    if (frozen) return;
    elapsed += dt; bump -= dt;
    if (!calm) wind.value=elapsed*1.35;
    moveTrain(elapsed);
    updateLights();
    if (frame % 20 === 0) { refreshTrees(); updateTiles(); }
    if (!pumpRoads(mobile ? 2 : 3)) pumpTiles(mobile ? 3 : 4);
    if (started) {
      const sub = Math.ceil(dt * 60 - 1e-6) || 1;
      for (let i = 0; i < sub && !crash; i++) stepPlayer(dt / sub);
      clock = (clock + dt) % 1440;
      const m = missions[mission];
      if (Math.hypot(car.x - m.pos.x, car.z - m.pos.z) < 6) {
        const gain = 100 + Math.max(0, Math.round((90 - (elapsed - missionStart)) * 2)), ln = pick(L.ARRIVE);
        points += gain; audio?.speak(ln.su); setToast({ su: `${ln.su} +${gain}`, id: `${ln.id} +${gain}` }); audio?.chime(); nextMission();
      }
      if (waypoint && Math.hypot(car.x - waypoint.x, car.z - waypoint.z) < 7) { waypoint = null; routeTimer = 0; setToast(L.WAYPOINT_DONE); audio?.chime(); }
      routeTimer -= dt;
      if (routeTimer <= 0) { routeTimer = 1.2; updateRoute(); }
      else if (route.length) route[0] = [car.x, car.z];
      chatTimer -= dt;
      if (chatTimer <= 0) {
        chatTimer = 9 + rand() * 9;
        const pool = env.rain > 0.5 ? L.CHATTER : L.CHATTER.filter(c => c.who !== "Teteh");
        // Alternate voiced encounters and the wider ambient dialogue library.
        const candidates = pool.filter(line => line !== chat && (chatId%2 || voiceFiles.has(line.su)));
        chat = pick(candidates.length ? candidates : pool);
        chatId++;
        audio?.speak(chat.su);
      }
      hornTimer -= dt;
      if (hornTimer <= 0) { hornTimer = 2 + rand() * 5; if (trafficLevel > 0.2) audio?.horn(0.25 + rand() * 0.5); }
    } else { player.position.set(car.x, 0, car.z); player.rotation.y = car.h; }
    stepTraffic(dt);
    stepWorld(dt, t);
    const m = missions[mission], d = dest();
    marker.position.set(d.x, 0, d.z);
    stepCamera(dt, t);
    sky.position.copy(camera.position);
    if (frame % 3 === 0) drawMinimap();
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      const hh = Math.floor(clock / 60), mm = Math.floor(clock % 60);
      o.onHud({ speed: Math.round(Math.abs(car.v) * 3.6), street: streetName(), points, clock: `${String(hh).padStart(2, "0")}.${String(mm).padStart(2, "0")}`,
        mission: missionLine(), place: m.place, distance: Math.round(Math.hypot(car.x - m.pos.x, car.z - m.pos.z)), sign: started ? computeSign() : null,
        waypoint: !!waypoint, toast, toastId, chat, chatId, onFoot, canWalk: onFoot || !!floodAt(car.x, car.z, 30), shop: nearStall() });
    }
  }

  function render() { if (TIERS[tier].post && composer) composer.render(); else renderer.render(scene, camera); }

  /** Apply a quality tier: resolution cap, shadow map, post chain, reflections, shadow casters. */
  function setTier(t: number) {
    tier = Math.max(0, Math.min(mobile ? 1 : TIERS.length - 1, t));
    const T = TIERS[tier];
    renderer.shadowMap.enabled = T.cast;
    if (T.post) ensurePost();
    if (T.ao && composer && !gtao) {
      gtao = new GTAOPass(scene, camera, 512, 512);
      gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 2, thickness: 0.8, scale: 1, samples: 12 }); gtao.blendIntensity = 0.75;
      composer.insertPass(gtao, 1);
    }
    if (gtao) gtao.enabled = T.ao;
    if (sun.shadow.mapSize.x !== T.shadow) { sun.shadow.mapSize.set(T.shadow, T.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    Object.assign(sun.shadow.camera, { left: -T.box, right: T.box, top: T.box, bottom: -T.box }); sun.shadow.camera.updateProjectionMatrix();
    for (const tl of tiles.values()) for (const m of tl.meshes) m.castShadow = T.cast && m.material !== shopMat;
    trunk.castShadow = crown.castShadow = crownNear.castShadow = T.cast;
    setReflections(T.refl);
    resize(); settle = 1.2;
  }
  // Frame-time governor: windows of ~1 s, a cooldown between corrections, and no sampling right after
  // loading, resuming, teleporting or a tier change (shader compiles land there).
  const win: number[] = [];
  let settle = 2, cool = 0, upStreak = 0, upBlockedUntil = 0;
  function adapt(dt: number) {
    if (settle > 0) { settle -= dt; win.length = 0; return; }
    win.push(dt * 1000);
    if (win.length < 50) return;
    const sorted = [...win].sort((a, b) => a - b), med = sorted[25], p90 = sorted[45]; win.length = 0;
    if (cool > 0) { cool -= 1; return; }
    const slowMed = mobile ? 36 : 21, fastMed = mobile ? 34 : 17.6, fastP90 = mobile ? 35 : 21;
    if (med > slowMed) {
      upStreak = 0; cool = 2;
      if (resScale > 0.75) { resScale = Math.round((resScale - 0.1) * 100) / 100; resize(); settle = 0.5; }
      else if (tier > 0) { upBlockedUntil = elapsed + 25; resScale = 0.9; setTier(tier - 1); }
    } else if (med < fastMed && p90 < fastP90 && elapsed > upBlockedUntil) {
      if (++upStreak < 3) return;
      upStreak = 0; cool = 3;
      if (resScale < 1) { resScale = Math.min(1, resScale + 0.1); resize(); settle = 0.5; }
      else if (tier < (mobile ? 1 : TIERS.length - 1)) setTier(tier + 1);
    } else upStreak = 0;
  }

  o.onProgress(0.94, "Manaskeun motor…"); await wait();
  while (pumpRoads(40, 520) || pumpTiles(40, 450)) await wait(); // the streets and blocks around the start, before the first frame
  refreshTrees(); updateTiles();
  applyEnv(10); stepCamera(1, 0); camera.position.copy(camPos);
  setTier(tier);
  // Compile shaders for things that appear later (rain, floodwater) now instead of mid-ride.
  const later = [rain, ...floods.map(f => f.mesh)], was = later.map(m => m.visible);
  later.forEach(m => (m.visible = true)); renderer.compile(scene, camera); later.forEach((m, i) => (m.visible = was[i]));
  render();

  let last = performance.now(), raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (document.hidden || paused) { last = now; return; }
    const frameSeconds = (now - last) / 1000;
    if (mobile && frameSeconds < .031) return;
    last = now;
    const dt = Math.min(frameSeconds, .12);
    step(dt, now / 1000); render();
    if (started && !mapHold && !crash) adapt(frameSeconds); else settle = Math.max(settle, 0.5);
  };
  raf = requestAnimationFrame(loop);
  o.onProgress(1, "Siap!");

  const api: DriveApi = {
    input,
    start() {
      started = true; car.camH = car.h;
      try { audio = createAudio(); audio.setOn(soundOn); audio.resume();
        const welcome = rand()<.5 ? L.say("Wilujeng sumping di Bandung, A!", "Selamat datang di Bandung, Kak!") : L.say("Hayu, urang jalan-jalan!", "Ayo, kita jalan-jalan!");
        setToast(welcome);
        audio.speak(welcome.su);
      } catch { audio = null; }
    },
    horn() { if (started && !paused && !mapHold && !crash) audio?.horn(1); },
    setSound(on) { soundOn = on; audio?.setOn(on && !paused); },
    setHold(h) { mapHold = h; last = performance.now(); keys.clear(); },
    resolveCrash(i) {
      if (!crash) return;
      const op = L.CRASH_OPTIONS[i] ?? L.CRASH_OPTIONS[2];
      audio?.speak(op.reply.su);
      if (op.gamble) { if (rand() < 0.5) setToast(L.ESCAPED); else { points = Math.max(0, points - 80); setToast(L.CAUGHT); } }
      else { points = Math.max(0, points - op.cost); setToast({ su: `${op.reply.su} −${op.cost}`, id: `${op.reply.id} −${op.cost}` }); }
      crash = null; o.onCrash(null); last = performance.now(); keys.clear(); bump = 2.5;
    },
    mapView(factor,x,y,dx,dy) {
      const next=THREE.MathUtils.clamp(zoom*factor,1,16);
      const shift=(position:number,anchor:number,delta:number) => {
        const limit=(next-1)/2;
        return THREE.MathUtils.clamp(position*next/zoom+(anchor-.5)*(1-next/zoom)+delta,-limit,limit);
      };
      mapLeft=shift(mapLeft,x,dx);
      mapTop=shift(mapTop,y,dy);
      zoom=next;
    },
    drawMap(c) {
      const g = c.getContext("2d")!, { sc, ox, oy } = fitMap(c), u = c.width / 600;
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#101319"; g.fillRect(0, 0, c.width, c.height);
      g.setTransform(sc, 0, 0, sc, ox, oy); g.drawImage(mapBase, 0, 0); strokeRoute(g, 5 / sc);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const S = (x: number, z: number): XZ => [ox + (x + MX) * MAPK * sc, oy + (z + MZ) * MAPK * sc];
      g.font = `700 ${Math.max(11, 13 * u)}px system-ui, sans-serif`; g.textAlign = "center"; g.lineJoin = "round";
      missions.forEach((ms, k) => {
        const [x, y] = S(ms.pos.x, ms.pos.z);
        g.fillStyle = k === mission ? "#ff8a2a" : "#f5f3ee"; g.beginPath(); g.arc(x, y, (k === mission ? 7 : 4.5) * u, 0, Math.PI * 2); g.fill();
        g.strokeStyle = "rgba(10,12,18,.9)"; g.lineWidth = 4 * u; g.strokeText(ms.place, x, y - 10 * u); g.fillText(ms.place, x, y - 10 * u);
      });
      for (const sight of sights) {
        const [x,y]=S(sight.x,sight.z);
        g.fillStyle="#ffb869";
        g.fillRect(x-3,y-3,6,6);
        if(zoom<3 || (zoom<9 && (sight.name==="LASWI" || sight.name==="Pelajar Pejuang"))) continue;
        g.strokeStyle="#111720";g.lineWidth=4;
        g.strokeText(sight.name,x,y+17);
        g.fillText(sight.name,x,y+17);
      }
      if (waypoint) {
        const [x, y] = S(waypoint.x, waypoint.z), r = 16 * u, ph = (performance.now() / 900) % 1;
        g.strokeStyle = `rgba(230,57,70,${1 - ph})`; g.lineWidth = 4 * u; g.beginPath(); g.arc(x, y, r * (0.6 + ph * 2.2), 0, Math.PI * 2); g.stroke();
        pin(g, x, y, "#e63946", r);
      }
      const [px, py] = S(car.x, car.z);
      g.translate(px, py); g.rotate(-car.h + Math.PI); g.scale(u, u);
      g.fillStyle = "#ffffff"; g.strokeStyle = "#111"; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke();
      g.setTransform(1, 0, 0, 1, 0, 0);
    },
    mapClick(c, px, py) {
      const { sc, ox, oy } = fitMap(c), x = (px - ox) / sc / MAPK - MX, z = (py - oy) / sc / MAPK - MZ;
      if (!inBounds(x, z)) return;
      const sg = nearestSegWhere(x, z, k => CAR_ROADS.has(k.k) || k.k === "living_street");
      if (!sg) return;
      const q2 = segDist(x, z, sg);
      waypoint = { x: q2.px, z: q2.pz }; routeTimer = 0; updateRoute(); setToast(L.WAYPOINT); audio?.click();
    },
    clearWaypoint() { waypoint = null; updateRoute(); routeTimer = 0; },
    setTime(t) { time = t; target = targetEnv(time, weather); clock = CLOCK[t]; },
    setWeather(w) { weather = w; target = targetEnv(time, weather); },
    setWide(w) { wide = w; },
    setPaused(p) { if (p) { input.steer = input.brake = input.throttle = 0; input.handbrake = false; } paused = p; last = performance.now(); keys.clear(); audio?.setOn(soundOn && !p); o.onPause(p); },
    toggleWalk, buyFlower,
    reset() { routeTimer = 0; setFoot(false); Object.assign(car, { x: START.x, z: START.z, h: START.h, v: 0, steer: 0, camH: START.h, lean: 0 }); },
    dispose() {
      if (disposed) return; disposed = true; audio?.dispose();
      cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", blur);
      o.host.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); removeEventListener("pointercancel", pu);
      scene.traverse(ob => {
        const m = ob as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach(mt => { Object.values(mt).forEach(v => { if (v instanceof THREE.Texture) v.dispose(); }); mt.dispose(); });
      });
      puddleMirror?.dispose(); environmentTarget.dispose(); pmrem.dispose(); composer?.passes.forEach(pass => pass.dispose()); composer?.dispose(); reflectors.forEach(r => r.dispose()); sun.shadow.map?.dispose(); renderer.dispose();
      removeEventListener("visibilitychange", vis);
      renderer.domElement.remove();
    },
  };
  return api;
}
