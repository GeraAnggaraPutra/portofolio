import * as THREE from "three";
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
import { createSkyReflection, isLite, lightCone, setGradeChunk, SHAFTS, tierRange, tiersFor, type GfxKey } from "./drive-gfx";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { blobTex, canvasTex, colored, merge, mulberry32, noiseMaps, setFogChunks, volumetricFire } from "./three-kit";
import { closing, HARD_HIT, laneOffset, shatter, solveLimb, stepBodies, type Body } from "./drive-physics";
import { createAlunSign, createJpo, JPO, type JpoSide } from "./drive-landmarks";
import { SPOKEN_CHATTER, spokenFor } from "./drive-voices";
import { ghostGeometry, GHOSTS, type GhostKind } from "./drive-ghosts";
import { isFlyover, medianSide, oppositeFinder, overlaps, plotsAlong, raiseFlyovers, signalArms, STOP, streetRuns, tidyDividedRoads, type Arm, type Run } from "./drive-city";
import { createFlyovers } from "./drive-flyover";
import survey from "./drive-points.json";
import { createRailway } from "./drive-rail";
import { createStation } from "./drive-station";
import { FORECOURTS, landmarkBuilding, TENANTS } from "./drive-malls";
import { monumentMesh, MONUMENTS } from "./drive-statues";
import { busStop } from "./drive-stops";
import { createVendors, VENDOR_SPOTS } from "./drive-vendors";
import { centre, dagoLetters, medianLamp, parkParts, planter, STATUES } from "./drive-decor";
import { fare, loadSave, PAINTS, parTime, rankOf, RANKS, storeSave, type Save } from "./drive-progress";
import { createFleet, LENGTH, RADIUS, shell, standing, type Kind } from "./drive-vehicles";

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
  onFoot: boolean; canWalk: boolean; shop: boolean; photo: boolean;
  toast: L.Line; toastId: number; chat: L.Chat | null; chatId: number;
  /** Progress kept between rides, the clean-trip streak, and the seconds left for a three-star arrival. */
  save: Save; combo: number; left: number;
};
export type DriveCrash = (L.Chat & { options: L.CrashOption[] }) | null;
export type DriveApi = {
  input: DriveInput;
  start(): void; setTime(t: TimeKey): void; setWeather(w: WeatherKey): void;
  setWide(w: boolean): void; setPaused(p: boolean): void; reset(): void; dispose(): void;
  setSound(on: boolean): void; resolveCrash(i: number): void; setHold(h: boolean): void;
  mapView(factor:number, x:number, y:number, dx:number, dy:number):void;
  /** Put the rider on the road at the marked spot. */
  spawnAt(): boolean;
  drawMap(c: HTMLCanvasElement): void; mapClick(c: HTMLCanvasElement, px: number, py: number): void; clearWaypoint(): void;
  horn(): void; setSteer(gain: number): void;
  toggleWalk(): void; buyFlower(): void;
  /** Live graphics change; a different city density needs a new engine, see isLite. */
  setGfx(k: GfxKey): void; where(): { x: number; y: number; z: number; h: number };
  /** Everything that can be stamped in the city book. */
  places: string[]; setPaint(i: number): void;
  /** A framed JPEG in front of the JPO wall on that side, or null when not under the bridge. */
  photo(side: JpoSide): string | null;
};
type Opts = {
  host: HTMLDivElement; minimap: HTMLCanvasElement; time: TimeKey; weather: WeatherKey;
  gfx: GfxKey; /** Carry on from here instead of the start line. */ at?: { x: number; y: number; z: number; h: number };
  onHud(h: DriveHud): void; onProgress(p: number, label: string): void; onPause(p: boolean): void; onCrash(c: DriveCrash): void;
};
type XZ = [number, number];
type Road = { n: string; k: string; w: number; o: number; p: XZ[]; u?: number; b?: number; y?: number[] };
type Bld = { p: XZ[]; l: number; n?: string; t?: string; yard?: number };
type MapData = { roads: Road[]; buildings: Bld[]; green: { p: XZ[]; n: string; k: string }[]; river: XZ[][]; rail: XZ[][]; trees: XZ[]; bounds?: [number, number, number, number] };

/** Lat/lon to the map's metre grid (same projection as the data preprocessing). */
const ll = (lat: number, lon: number): XZ => [(lon - 107.6085) * 110510, (-6.9185 - lat) * 110574];
const MISSIONS: { name: string; text: string; place: string; green?: boolean; road?: string; near?: XZ; fly?: boolean }[] = [
  { name: "Masjid Raya Bandung", text: "Solat heula di Masjid Raya", place: "Masjid Raya" },
  { name: "Gedung Merdeka", text: "Foto heula di Gedung Merdeka", place: "Gedung Merdeka" },
  { name: "JPO Asia Afrika", text: "Ningali JPO Asia Afrika nu viral", place: "JPO Asia Afrika" },
  { name: "Pasar Baru", text: "Balanja heula ka Pasar Baru", place: "Pasar Baru" },
  { name: "Braga Permai", text: "Tuang heula di Braga Permai", place: "Braga Permai" },
  { name: "Loket Stasiun Bandung", text: "Jemput babaturan di Stasiun", place: "Stasiun Bandung" },
  { name: "Museum Wolff Schoemaker (Preanger)", text: "Nganteurkeun tamu ka Preanger", place: "Hotel Preanger" },
  { name: "Banceuy Prison Museum", text: "Ulin ka Penjara Banceuy", place: "Penjara Banceuy", road: "Jalan Banceuy", near: ll(-6.9193, 107.6063) },
  { name: "Alun-Alun Kota Bandung", text: "Ulin heula ka Alun-alun", place: "Alun-alun", green: true },
  { name: "Taman Balai Kota Bandung", text: "Reureuh di Taman Balai Kota", place: "Balai Kota", green: true },
  { name: "Taman Tegalega", text: "Ulin ka Taman Tegallega", place: "Taman Tegallega", green: true },
  { name: "Kembang Dago", text: "Meser kembang di Dago", place: "Tukang Kembang", road: "uanda", near: ll(-6.8975, 107.6128) },
  { name: "Gedung Sate", text: "Foto di Gedung Sate", place: "Gedung Sate" },
  { name: "Cibaduyut", text: "Meser sapatu di Cibaduyut", place: "Sentra Sapatu Cibaduyut", road: "Cibaduyut", near: ll(-6.9525, 107.5948) },
  { name: "Kopo", text: "Jajan di Kopo", place: "Kopo", road: "Jalan Kopo", near: ll(-6.9283, 107.5978) },
  { name: "Taman Cikapayang", text: "Foto di tulisan DAGO", place: "Taman Cikapayang", road: "uanda", near: ll(-6.8985, 107.6127) },
  { name: "Jembatan Pasupati", text: "Ngalangkung jembatan Pasupati", place: "Jembatan Pasupati", fly: true, near: [-178, -2166] },
  { name: "Taman Film", text: "Lalajo pilem di Taman Film", place: "Taman Film", green: true },
  { name: "Taman Pasopati", text: "Poto di Taman Jomblo", place: "Taman Pasopati", green: true },
  { name: "Taman Gasibu", text: "Lumpat isuk di Gasibu", place: "Gasibu", green: true },
  { name: "Taman Monumen Perjuangan", text: "Ningali Monumen Perjuangan", place: "Monumen Perjuangan", green: true },
  { name: "Taman Lansia", text: "Reureuh di Taman Lansia", place: "Taman Lansia", green: true },
  { name: "Taman Maung Bandung", text: "Poto jeung Maung Bandung", place: "Patung Maung", green: true },
  { name: "Tugu PERSIB", text: "Hirup Persib! Ka Tugu Persib", place: "Tugu Persib", green: true },
  { name: "Hutan Kota Babakan Siliwangi", text: "Néangan hawa seger di Baksil", place: "Babakan Siliwangi", green: true },
  { name: "Taman Lalu Lintas Ade Irma Suryani", text: "Nganteur budak ka Taman Lalu Lintas", place: "Taman Lalu Lintas", green: true },
  { name: "Bandung Indah Plaza", text: "Jalan-jalan ka BIP", place: "BIP", road: "Jalan Merdeka", near: [240, -1100] },
  { name: "Istana BEC", text: "Meser hapé di BEC", place: "BEC", road: "Jalan Purnawarman", near: [97, -1120] },
  { name: "Simpang Dago", text: "Ngopi romantis di Dago", place: "Simpang Dago", road: "uanda", near: ll(-6.8855, 107.6134) },
];

// ---------- helpers ----------
const rand = mulberry32(1810);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const wait = () => new Promise<void>(r => setTimeout(r, 16));
const lerpAngle = (a: number, b: number, k: number) => { const d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; return a + d * k; };
const C = (h: string) => new THREE.Color(h);
const short = (n: string) => n.replace(/^Jalan /, "Jl. ");

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) =>
  colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, r = 0.2) =>
  colored(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01)).translate(x, y, z), c);
const cyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, c: string, seg = 10) =>
  colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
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
/**
 * Bandung art deco (Schoemaker, Aalbers): cream render, ribbon windows with rounded ends wrapped by projecting
 * bands, fine horizontal reeding and a stepped vertical fin every bay. One tile is 16 x 14 m, four storeys.
 */
function heritageTextures() {
  const S = 512, draw = (g: CanvasRenderingContext2D, glow: boolean) => {
    g.fillStyle = glow ? "#000" : "#ffffff"; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 4; j++) {
      const y = j * 128;
      if (!glow) {
        g.fillStyle = "#d8d0be"; for (let k = 0; k < 4; k++) g.fillRect(0, y + 100 + k * 7, S, 2); // reeding under the sill
        g.fillStyle = "#f6f1e4"; g.fillRect(0, y + 14, S, 8); g.fillStyle = "#b7ad98"; g.fillRect(0, y + 22, S, 4); g.fillStyle = "#f6f1e4"; g.fillRect(0, y + 90, S, 7); g.fillStyle = "#b7ad98"; g.fillRect(0, y + 97, S, 3);
      }
      for (let i = 0; i < 2; i++) {
        const x = i * 256 + 34, w = 196, lit = (i * 3 + j * 5) % 4 < 2;
        g.fillStyle = glow ? (lit ? "#ffcf86" : "#000") : "#35434d"; g.beginPath(); g.roundRect(x, y + 28, w, 60, 26); g.fill();
        if (!glow) { g.save(); g.clip(); g.fillStyle = "#5d7480"; g.beginPath(); g.moveTo(x + 30, y + 88); g.lineTo(x + 82, y + 28); g.lineTo(x + 122, y + 28); g.lineTo(x + 70, y + 88); g.fill(); g.restore(); }
        g.fillStyle = glow ? "#000" : "#efe9da"; for (let k = 1; k < 7; k++) g.fillRect(x + k * w / 7 - 1.5, y + 28, 3, 60); g.fillRect(x, y + 46, w, 2.5);
        if (!glow) { g.strokeStyle = "#cfc6b2"; g.lineWidth = 4; g.beginPath(); g.roundRect(x, y + 28, w, 60, 26); g.stroke(); }
      }
    }
    if (!glow) for (const x of [0, 256]) { g.fillStyle = "#e9e1ce"; g.fillRect(x - 13, 0, 26, S); g.fillStyle = "#c9bfa9"; for (const d of [-13, -5, 3, 11]) g.fillRect(x + d, 0, 2, S); }
  };
  return { map: canvasTex(S, S, g => draw(g, false)), emissive: canvasTex(S / 2, S / 2, g => { g.scale(0.5, 0.5); draw(g, true); }) };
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

// ---------- vehicles and people ----------
const SKIN = ["#8d5b3e", "#a8714f", "#6f4630", "#c08a64"];

const wheelGeo = (r: number, w: number) => colored(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), "#151515");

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
type Seg = { ax: number; az: number; bx: number; bz: number; ux: number; uz: number; len: number; w: number; n: string; k: string; road: number;
  /** Deck heights at both ends; set on flyovers only. */ ya?: number; yb?: number;
  /** Side (+1 right, -1 left of a to b) and width of the raised median shared with the opposite carriageway. */ mid?: number; gap?: number };
type Edge = { a: number; b: number; seg: Seg; dx: number; dz: number };
const CAR_ROADS = new Set(["trunk", "primary", "secondary", "tertiary", "unclassified", "residential"]);
const BIG_ROADS = new Set(["trunk", "primary", "secondary", "tertiary"]);
const SPEED: Record<string, number> = { trunk: 12, primary: 11, secondary: 10, tertiary: 9, unclassified: 7, residential: 7, living_street: 5, pedestrian: 4 };

function segDist(x: number, z: number, s: Seg) {
  const t = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.len));
  const px = s.ax + s.ux * t * s.len, pz = s.az + s.uz * t * s.len;
  return { d: Math.hypot(x - px, z - pz), px, pz, t };
}



// Volumetric-style height fog: a low mist layer, thicker near the ground and broken up by procedural noise.
export async function createDrive(o: Opts): Promise<DriveApi> {
  // `touch` is the device; `mobile` is how much city to build for it.
  const touch = matchMedia("(hover: none), (max-width: 760px)").matches, mobile = isLite(o.gfx, touch), TIERS = tiersFor(touch);
  const rangeFor = (k: GfxKey) => tierRange(k, touch, (navigator as { deviceMemory?: number }).deviceMemory, navigator.hardwareConcurrency || 8);
  let range = rangeFor(o.gfx);
  const crisp = !mobile || range.start > 0; // sign and vehicle paint resolution
  setFogChunks(mobile); setGradeChunk();
  o.onProgress(0.04, "Ngundeur peta Bandung…");
  const res = await fetch("/drive/bandung.json");
  if (!res.ok) throw new Error("map");
  const data = (await res.json()) as MapData;
  tidyDividedRoads(data.roads); raiseFlyovers(data.roads);
  const [BX0, BZ0, BX1, BZ1] = data.bounds ?? [-860, -860, 860, 860];
  const inBounds = (x: number, z: number, pad = 0) => x > BX0 - pad && x < BX1 + pad && z > BZ0 - pad && z < BZ1 + pad;

  o.onProgress(0.12, "Nyiapkeun mesin grafis…"); await wait();
  const renderer = new THREE.WebGLRenderer({ antialias: touch || mobile, powerPreference: "high-performance" });
  // Quality tiers live in drive-gfx.ts; on "auto" the frame-time governor moves between them.
  let tier = range.start, resScale = 1, dpr = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // soft edges come from shadow.radius below
  renderer.toneMapping = THREE.CustomToneMapping; // ACES plus the colour grade in drive-gfx.ts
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
  const skyMirror = createSkyReflection(pmrem);
  room.dispose();

  // Post-processing is built only when a tier needs it, so phones never allocate its targets or shaders.
  let composer: EffectComposer | null = null, bloom: UnrealBloomPass | null = null, shafts: ShaderPass | null = null, gtao: GTAOPass | null = null;
  function ensurePost() {
    if (composer) return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.4, 0.85);
    composer.addPass(bloom);
    shafts = new ShaderPass(SHAFTS); composer.addPass(shafts);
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
  const segs: Seg[] = [], segGrid = new Grid<Seg>(30), flySegs: Seg[] = [], flyGrid = new Grid<Seg>(30), opposite = oppositeFinder(data.roads);
  const nodeIds = new Map<string, number>(), nodes: { x: number; y: number; z: number; out: number[]; deg: number }[] = [], edges: Edge[] = [];
  const nodeAt = (x: number, z: number, y = 0) => {
    const k = `${Math.round(x * 10)},${Math.round(z * 10)}`;
    let id = nodeIds.get(k);
    if (id === undefined) { id = nodes.length; nodeIds.set(k, id); nodes.push({ x, y, z, out: [], deg: 0 }); }
    return id;
  };
  const inMap = (p: XZ) => inBounds(p[0], p[1], 60);
  data.roads.forEach((r, ri) => {
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1];
      if (!inMap(r.p[i]) || !inMap(r.p[i + 1])) continue;
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.05) continue;
      const s: Seg = { ax, az, bx, bz, ux: (bx - ax) / len, uz: (bz - az) / len, len, w: r.w, n: r.n, k: r.k, road: ri };
      if (r.k.startsWith("motorway")) { tollSegs.push(s); continue; }
      if (r.y) { s.ya = r.y[i]; s.yb = r.y[i + 1]; }
      else if (r.o && BIG_ROADS.has(r.k)) {
        const dir = medianSide(r, ax), q = opposite((ax + bx) / 2, (az + bz) / 2, s.ux * dir, s.uz * dir, r.n), gap = q ? q.d - r.w : 0;
        if (gap > 0.5 && gap <= 4.5) { s.mid = dir; s.gap = gap; }
      }
      (r.y ? flySegs : segs).push(s);
      const pad = r.w / 2 + 5;
      (r.y ? flyGrid : segGrid).add(s, Math.min(ax, bx) - pad, Math.min(az, bz) - pad, Math.max(ax, bx) + pad, Math.max(az, bz) + pad);
      const a = nodeAt(ax, az, s.ya), b = nodeAt(bx, bz, s.yb);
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
      const a = rand() * Math.PI * 2, d = rMin + rand() * (rMax - rMin), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, list = [...segGrid.at(px, pz), ...flyGrid.at(px, pz)].filter(ok);
      if (list.length) return pick(list);
    }
    return null;
  }
  const heightOn = (s: Seg, t: number) => s.ya! + (s.yb! - s.ya!) * t;
  /** Flyover surface under a point, when one lies within `reach` of height y; `inset` keeps clear of the parapet. */
  const deckAt = (x: number, z: number, y: number, reach: number, inset = 0) => {
    let best: number | null = null, bd = reach;
    for (const s of flyGrid.at(x, z)) { const q = segDist(x, z, s); if (q.d > s.w / 2 - inset) continue; const h = heightOn(s, q.t), d = Math.abs(h - y); if (d < bd) { bd = d; best = h; } }
    return best;
  };
  const underDeck = (x: number, z: number, pad: number) => flyGrid.at(x, z).some(s => segDist(x, z, s).d < s.w / 2 + pad);
  /** Streets someone at height y could be riding on here. */
  const streetsAt = (x: number, z: number, y: number) => {
    const fly = flyGrid.at(x, z).filter(s => Math.abs(heightOn(s, segDist(x, z, s).t) - y) < 1.2);
    return y > 0.9 ? fly : fly.length ? [...segGrid.at(x, z), ...fly] : segGrid.at(x, z);
  };
  const nearestSeg = (x: number, z: number, y = 0) => {
    let best: Seg | null = null, bd = Infinity;
    for (const s of streetsAt(x, z, y)) { const d = segDist(x, z, s).d - s.w / 2; if (d < bd) { bd = d; best = s; } }
    return best;
  };
  function nearestSegWhere(x: number, z: number, ok: (s: Seg) => boolean, list = segs) {
    let best: Seg | null = null, bd = Infinity;
    for (const s of list) if (ok(s)) { const d = segDist(x, z, s).d; if (d < bd) { bd = d; best = s; } }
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
  type Q3 = { walk: Quads; kerb: Quads; paint: Quads; bands: Quads; guide: Quads; stop: Quads; cycle: Quads; stencil: Quads; brick: Quads; gutter: Quads };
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
    /** With `flow`, horizontal quads are mapped along the street: u across the strip, v in metres / uvS along it. */
    constructor(private mat: THREE.Material, private far: number, private uvS = 1, private cast = false, private flow = false) {}
    /** a,b,c,d in order around the quad; nrm is the side it should face. u0/u1 run along it for vertical faces. */
    add(a: number[], b: number[], c: number[], d: number[], nrm: number[], u0 = 0, u1 = 0, v = 0) {
      const k = chunkKey((a[0] + c[0]) / 2, (a[2] + c[2]) / 2); let ch = this.chunks.get(k); if (!ch) this.chunks.set(k, (ch = { p: [], n: [], uv: [] }));
      const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cx = e1[1] * e2[2] - e1[2] * e2[1], cy = e1[2] * e2[0] - e1[0] * e2[2], cz = e1[0] * e2[1] - e1[1] * e2[0];
      const flip = cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0, q = flip ? [a, d, c, b] : [a, b, c, d], us = flip ? [u0, u0, u1, u1] : [u0, u1, u1, u0];
      const horiz = Math.abs(nrm[1]) > 0.5;
      for (const i of TRI) {
        const pt = q[i]; ch.p.push(pt[0], pt[1], pt[2]); ch.n.push(nrm[0], nrm[1], nrm[2]);
        if (horiz && this.flow) ch.uv.push(q[i] === b || q[i] === c ? 1 : 0, (q[i] === a || q[i] === b ? u0 : u1) / this.uvS);
        else if (horiz && u1) ch.uv.push(us[i], v + 0.25);
        else if (horiz) ch.uv.push(pt[0] / this.uvS, pt[2] / this.uvS); else ch.uv.push(us[i], v + (pt[1] > 0.06 ? 0.5 : 0));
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

  /** Rideable pavement beside main streets and residential roads. */
  const onPavement = (x: number, z: number) => {
    if (insideBuilding(x, z)) return false;
    for (const s of segGrid.at(x, z)) { const side = BIG_ROADS.has(s.k) ? 2.6 : WALK_ROADS.has(s.k) ? 1.6 : 0; if (side && !(s.mid && ((z - s.az) * s.ux - (x - s.ax) * s.uz) * s.mid > 0) && segDist(x, z, s).d <= s.w / 2 + side - 0.35) return true; }
    return false;
  };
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
  // Gang surface: interlocking grey paving blocks with a few darker replacements, moss in the joints.
  const gangMat = new THREE.MeshStandardMaterial({ roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, map: canvasTex(256, 256, g => {
    const r = mulberry32(51); g.fillStyle = "#6a6a5f"; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = (r() < 0.07 ? 104 : 142) + r() * 26, ox = x * 32 + (y % 2) * 16; g.fillStyle = `rgb(${v},${v - 1},${v - 6})`; g.fillRect(ox + 1, y * 16 + 1, 30, 14); g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(ox + 1, y * 16 + 1, 30, 2); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? "30,32,26" : "220,218,208"},${r() * 0.16})`; g.fillRect(r() * 256, r() * 256, 2, 2); }
  }) });
  // Procedural surface detail (seeded, generated once): fine-grain asphalt, concrete slabs, Braga's paving.
  for (const [m, cells, base, spread, seed, bump, stones, ns] of [[asphaltMat, 48, 0.9, 0.18, 11, 3, 0, 0.1], [sidewalkMat, 16, 0.92, 0.2, 23, 5, 8, 0.7], [cobbleMat, 16, 0.8, 0.3, 37, 7, 16, 0.9], [gangMat, 16, 0.9, 0.2, 41, 5, 16, 0.5]] as const) {
    const nm = noiseMaps(mobile ? 128 : 256, cells, base, spread, seed, bump, stones);
    for (const t of [nm.normal, nm.rough]) { t.repeat.copy(m.map!.repeat); t.anisotropy = mobile ? 4 : 8; }
    m.normalMap = nm.normal; m.normalScale.set(ns, ns); m.roughnessMap = nm.rough; m.roughness = 1;
    m.map!.anisotropy = mobile ? 4 : 8;
  }
  // Asphalt: large-scale world-space noise for patched repairs, worn wheel paths and, when wet, puddles
  // that turn glossy in hollows while the rest stays matt — so reflections break up the way real roads do.
  // Wet streets, one shader for every tier. A water film lowers roughness, hollows fill into puddles,
  // raindrops ring the surface, and the film mirrors the sky plus the nearest moving headlights, brake
  // lights and street lamps as the long vertical streaks you see on a wet road. It is analytic (no second
  // render), so phones get real reflections too; desktops add the planar mirror on top.
  const WET_LIGHTS = mobile ? 4 : 8;
  const roadU = {
    uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() },
    uLP: { value: Array.from({ length: WET_LIGHTS }, () => new THREE.Vector3(0, -99, 0)) }, uLC: { value: Array.from({ length: WET_LIGHTS }, () => new THREE.Color(0)) },
  };
  const wetSurface = (m: THREE.MeshStandardMaterial, asphalt: boolean) => {
    m.customProgramCacheKey = () => `wet-${asphalt}-${WET_LIGHTS}`;
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, roadU);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRoadW;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvRoadW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vRoadW; uniform float uWet; uniform float uRain; uniform float uTime; uniform vec3 uHor; uniform vec3 uTop;
        uniform vec3 uLP[${WET_LIGHTS}]; uniform vec3 uLC[${WET_LIGHTS}];
        float rh(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float rn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rh(i), rh(i + vec2(1, 0)), f.x), mix(rh(i + vec2(0, 1)), rh(i + vec2(1, 1)), f.x), f.y); }
        // One expanding ring per cell, each on its own clock.
        vec2 ring(vec2 p) { vec2 c = floor(p), d = fract(p) - 0.5 - (vec2(rh(c), rh(c + 7.0)) - 0.5) * 0.5; float age = fract(uTime * 0.9 + rh(c + 3.0)), r = length(d);
          return d / (r + 1e-3) * sin((r - age * 0.45) * 48.0) * smoothstep(0.09, 0.0, abs(r - age * 0.45)) * (1.0 - age); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          float big = rn(vRoadW.xz * 0.045) * 0.65 + rn(vRoadW.xz * 0.17) * 0.35;
          ${asphalt ? `float patchA = smoothstep(0.66, 0.69, rn(vRoadW.xz * 0.03 + 7.0));
          diffuseColor.rgb *= mix(0.92 + big * 0.16, 0.78, patchA);` : ""}
          float puddle = smoothstep(${asphalt ? "0.55, 0.68" : "0.6, 0.76"}, big) * uWet;
          diffuseColor.rgb *= 1.0 - uWet * 0.35 - puddle * 0.15;`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.7, uWet);
          roughnessFactor = mix(roughnessFactor, 0.14, puddle);`)
        // Water levels out the grain: without this, every stone sparkles in the headlight.
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          normal = normalize(mix(normal, nonPerturbedNormal, clamp(uWet * 0.75 + puddle, 0.0, 1.0)));`)
        .replace("#include <opaque_fragment>", `if (uWet > 0.02) {
            vec3 toCam = cameraPosition - vRoadW; float camD = length(toCam); toCam /= camD;
            float film = uWet * 0.3 + puddle * 0.7;
            vec2 rip = (vec2(rn(vRoadW.xz * 9.0), rn(vRoadW.zx * 9.0 + 4.0)) - 0.5) * 0.05 * (1.0 - puddle);
            if (uRain > 0.05 && camD < 28.0) rip += (ring(vRoadW.xz * 2.1)${mobile ? "" : " + ring(vRoadW.xz * 3.7 + 11.0) * 0.6"}) * uRain * (0.03 + puddle * 0.09) * (1.0 - camD / 28.0);
            vec3 wn = normalize(vec3(rip.x, 1.0, rip.y)), ray = reflect(-toCam, wn);
            float fres = 0.04 + 0.96 * pow(1.0 - max(dot(toCam, wn), 0.0), 5.0);
            vec3 mirror = mix(uHor, uTop, pow(max(ray.y, 0.0), 0.55));
            outgoingLight = mix(outgoingLight, mirror, clamp(fres * film, 0.0, 0.72));
            if (camD < 62.0) for (int i = 0; i < ${WET_LIGHTS}; i++) {
              vec3 d = uLP[i] - vRoadW; float t = max(dot(d, ray), 0.0); vec3 off = d - ray * t;
              off.y *= 0.3; // a rough film smears highlights vertically
              float core = exp(-dot(off, off) * mix(7.0, 16.0, puddle));
              outgoingLight += uLC[i] * (core * (0.1 + fres * 1.5) * film + 0.05 * exp(-dot(d, d) * 0.09));
            }
          }
          #include <opaque_fragment>`);
    };
  };
  wetSurface(asphaltMat, true); wetSurface(cobbleMat, false); wetSurface(gangMat, false); if (!mobile) wetSurface(sidewalkMat, false);
  const puddleMirror = new Reflector(new THREE.PlaneGeometry(1,1), {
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
  const isGang = (s: Seg) => s.k === "living_street";
  chunkedSegs(segs.filter(s => !isBraga(s) && !isGang(s)), l => ribbons(l, 0, 0.03, 7), asphaltMat, VIEW.road);
  chunkedSegs(segs.filter(isGang), l => ribbons(l, 0, 0.026, 3.2), gangMat, VIEW.road);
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
    const geo = new THREE.ShapeGeometry(new THREE.Shape(g.p.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2).translate(0, alun ? 0.05 : 0.02, 0); // under the asphalt (0.03), so a traffic island never covers its lanes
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
  flatParts.push(lineRibbon(data.river, 9, 0.01, "#4c7f93"));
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
  // Small boards used by the statues. The text faces both ways.
  const transitMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .76 });
  const transitSign = (group: THREE.Group, title: string, w: number, y: number, color: string) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, .72), new THREE.MeshStandardMaterial({ map: labelTex(title, color), roughness: .6 }));
    sign.position.y = y; group.add(sign);
  };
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
  // Jl. Asia Afrika's pavement: pale grey, rose and dark grey granite bands laid across the walk.
  const bandMat = new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(256, 512, g => {
    const r = mulberry32(3); for (const [y, h, c] of [[0, 150, [206, 203, 196]], [150, 62, [186, 146, 138]], [212, 120, [214, 211, 204]], [332, 48, [104, 104, 106]], [380, 132, [200, 196, 189]]] as [number, number, number[]][]) { g.fillStyle = `rgb(${c})`; g.fillRect(0, y, 256, h); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${r() < .5 ? "40,38,36" : "255,252,246"},${r() * .16})`; g.fillRect(r() * 256, r() * 512, 1.6, 1.6); }
    g.fillStyle = "rgba(70,66,62,.5)"; for (let y = 0; y < 512; y += 32) g.fillRect(0, y, 256, 1.5); for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 1.5, 512);
  }) });
  // Tactile paving for blind pedestrians: raised bars to follow, raised dots where the pavement ends.
  const tactile = (dots: boolean) => new THREE.MeshStandardMaterial({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: canvasTex(64, 64, g => {
    g.fillStyle = "#e2ab18"; g.fillRect(0, 0, 64, 64); g.strokeStyle = "#a87a0c"; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
    if (dots) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = "#a87a0c"; g.beginPath(); g.arc(i * 16 + 9, j * 16 + 9, 5.5, 0, 7); g.fill(); g.fillStyle = "#fcd04e"; g.beginPath(); g.arc(i * 16 + 8, j * 16 + 7.4, 4.6, 0, 7); g.fill(); }
    else for (let i = 0; i < 4; i++) { g.fillStyle = "#a87a0c"; g.fillRect(i * 16 + 5, 3, 8, 58); g.fillStyle = "#fcd04e"; g.fillRect(i * 16 + 4, 3, 6, 57); }
  }) });
  // The red brick median of Jl. Ir. H. Djuanda.
  const brickMat = new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(128, 128, g => {
    const r = mulberry32(8); g.fillStyle = "#8d8378"; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = r() * 34; g.fillStyle = `rgb(${142 + v},${70 + v * .6},${52 + v * .5})`; g.fillRect(x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 14, 6); }
  }) });
  const guideMat = tactile(false), stopMat = tactile(true);
  // Concrete gutter covers along a gang: a slab joint and two drain slots every 60 cm.
  const gutterMat = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTex(64, 128, g => {
    g.fillStyle = "#a7a399"; g.fillRect(0, 0, 64, 128); for (const y of [0, 64]) { g.fillStyle = "#5d5a53"; g.fillRect(0, y, 64, 3); g.fillStyle = "#26282a"; for (const x of [14, 38]) g.fillRect(x, y + 22, 9, 24); }
    g.fillStyle = "#77736a"; g.fillRect(0, 0, 4, 128);
  }) });
  // Cycle lanes are green all over the city.
  const cycleMat = new THREE.MeshStandardMaterial({ color: "#2f8f5c", roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const stencilMat = new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: canvasTex(128, 360, g => {
    g.clearRect(0, 0, 128, 360); g.strokeStyle = g.fillStyle = "#f3f2ec"; g.lineWidth = 7;
    for (const x of [33, 95]) { g.beginPath(); g.arc(x, 96, 25, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(33, 96); g.lineTo(52, 54); g.lineTo(86, 54); g.lineTo(95, 96); g.moveTo(52, 54); g.lineTo(64, 96); g.lineTo(86, 54); g.moveTo(64, 96); g.lineTo(33, 96); g.moveTo(44, 46); g.lineTo(60, 46); g.moveTo(80, 40); g.lineTo(95, 44); g.stroke();
    g.font = "900 38px 'Arial Narrow', Arial, sans-serif"; g.textAlign = "center"; g.fillText("KHUSUS", 64, 190, 122); g.fillText("SEPEDA", 64, 236, 122);
  }) });
  const isDagoName = (n: string) => /D?juanda/i.test(n), MEDIAN = 0.3; // OSM spells it "Jalan Ir. H. Djuanda"
  const flyovers = createFlyovers(data.roads, { asphalt: asphaltMat, paint, mobile, street: (x, z) => onRoad(x, z, 0.9), add: (m, x, z, far) => { scene.add(m); track(m, x, z, far); } });
  const cyclePath = (n: string) => /Martadinata|Jalan Merdeka|Diponegoro|D?juanda|Asia Afrika|Otto Iskandar/i.test(n);
  const railway = createRailway({ ways: data.rail, mobile, inBounds, scene, queue, onRoad: (x, z, clear) => onRoad(x, z, 1.4 - clear), add: (m, x, z, far) => { scene.add(m); track(m, x, z, far); },
    street: (x, z) => { const s = nearestSegWhere(x, z, k => CAR_ROADS.has(k.k)); return s && segDist(x, z, s).d < 12 ? { ux: s.ux, uz: s.uz, w: s.w, oneway: Math.sign(data.roads[s.road].o) } : null; } });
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
  const strip = (q: Quads, P: XZ[], Lc: number[], d0: number, d1: number, o0: number, o1: number, y: number, dir = 1) => {
    const ds = [d0]; for (let i = 1; i < P.length - 1; i++) if (Lc[i] > d0 && Lc[i] < d1) ds.push(Lc[i]); ds.push(d1);
    for (let i = 0; i < ds.length - 1; i++) {
      const [ax, az, aux, auz] = at(P, Lc, ds[i]), [bx, bz, bux, buz] = at(P, Lc, ds[i + 1]);
      q.add([ax - auz * o0, y, az + aux * o0], [ax - auz * o1, y, az + aux * o1], [bx - buz * o1, y, bz + bux * o1], [bx - buz * o0, y, bz + bux * o0], [0, 1, 0], ds[i] * dir, ds[i + 1] * dir);
    }
  };
  // Signals stand where OpenStreetMap surveyed them; every arm of such a junction gets a zebra, a stop line and a light.
  const signals: Arm[] = signalArms(data.roads, survey.signals as XZ[]).filter(a => inBounds(a.x, a.z)), armGrid = new Grid<Arm>(40);
  for (const a of signals) armGrid.add(a, a.x - 34, a.z - 34, a.x + 34, a.z + 34);
  /** Is this point on a zebra or between it and the stop line? */
  const onZebra = (x: number, z: number) => armGrid.at(x, z).some(a => { const dx = x - a.x, dz = z - a.z, back = -(dx * a.dx + dz * a.dz); return back > -3 && back < STOP + 0.6 && Math.abs(dx * a.dz - dz * a.dx) < a.w / 2; });
  /** Within a street's straight sides, widened by `pad`. The round joints at its ends do not count. */
  const within = (s: Seg, x: number, z: number, pad: number) => { const dx = x - s.ax, dz = z - s.az, t = dx * s.ux + dz * s.uz; return t > 0 && t < s.len && Math.abs(dx * s.uz - dz * s.ux) < s.w / 2 + pad; };
  /** Intervals of [0, total] where ok() holds, sampled every `step` metres. */
  const spans = (total: number, step: number, ok: (d: number) => boolean) => {
    const out: [number, number][] = [], n = Math.max(1, Math.round(total / step)), l = total / n; let from = -1;
    for (let i = 0; i <= n; i++) { const good = i < n && ok((i + 0.5) * l); if (good && from < 0) from = i * l; if (!good && from >= 0) { if (i * l - from > 0.8) out.push([from, i * l]); from = -1; } }
    return out;
  };
  const SURFACE = 0.042;
  for (const a of signals) queue(a.x, a.z, q => {
    // Local frame: `back` metres before the junction, `o` metres to the left of the traffic driving in.
    const bar = (b0: number, b1: number, o0: number, o1: number) => { const P = (b: number, o: number) => [a.x - a.dx * b + a.dz * o, SURFACE + 0.002, a.z - a.dz * b - a.dx * o]; q.paint.add(P(b0, o0), P(b0, o1), P(b1, o1), P(b1, o0), [0, 1, 0]); };
    const hw = a.w / 2, n = Math.floor((a.w - 0.8) / 1.05), o0 = -(n * 1.05 - 0.5) / 2;
    for (let i = 0; i < n; i++) bar(0.7, 3.7, o0 + i * 1.05, o0 + i * 1.05 + 0.5);
    if (a.in) bar(STOP, STOP + 0.35, a.out ? 0.1 : -hw + 0.3, hw - 0.3);
  });
  /** Where a flyover comes down onto a street, the deck's own paint and edges win. */
  const lowDeck = (x: number, z: number, pad: number) => flyGrid.at(x, z).some(f => { const q = segDist(x, z, f); return q.d < f.w / 2 + pad && heightOn(f, q.t) < 3; });
  const dressed = (r: Road) => !r.k.startsWith("motorway") && !isFlyover(r) && (CAR_ROADS.has(r.k) || r.k === "living_street");
  const STEP = mobile ? 1.5 : 1;
  for (const { p: P, from, ids, way: r } of streetRuns(data.roads, dressed) as Run[]) {
    const mid = P[P.length >> 1]; if (!P.some(inMap)) continue;
    const big = BIG_ROADS.has(r.k), hw = r.w / 2, sw = big ? 2.6 : 1.6, bands = r.n === "Jalan Asia Afrika", cyclists = big && r.w >= 7 && cyclePath(r.n) && !(r.o > 0 && medianSide(r, mid[0]) < 0), first = Math.min(...ids), inner = medianSide(r, mid[0]), twoWay = r.o === 0;
    queue(mid[0], mid[1], q => {
      const Lc = [0]; for (let i = 1; i < P.length; i++) Lc.push(Lc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      const total = Lc[Lc.length - 1], point = (d: number, o: number): [number, number, number, number] => { const [x, z, ux, uz] = at(P, Lc, d); return [x - uz * o, z + ux * o, ux, uz]; };
      const others = (x: number, z: number) => segGrid.at(x, z).filter(o => !ids.has(o.road) && CAR_ROADS.has(o.k));
      const nearRail = (x: number, z: number) => railway.near(x, z, 12);
      if (r.k === "living_street") {
        // A gang: paving blocks between two covered gutters.
        for (const side of [-1, 1]) for (const [d0, d1] of spans(total, 1.5, d => { const [x, z] = point(d, side * (hw - 0.18)); return !segGrid.at(x, z).some(o => !ids.has(o.road) && within(o, x, z, 0.05)); })) strip(q.gutter, P, Lc, d0, d1, side * (hw - 0.36), side * hw, 0.034);
        return;
      }
      // Raised median: each carriageway lays its own half, up to the line midway to the other one.
      const gapAt = (d: number) => {
        if (!big || !inner) return 0;
        const [x, z, ux, uz] = at(P, Lc, d), o2 = opposite(x, z, ux * inner, uz * inner, r.n), g = o2 ? o2.d - r.w : 0;
        return g > 0.5 && g <= 4.5 ? g : 0;
      };
      const kerb = (d0: number, d1: number, o: number, oc: number, top: number, v: number) => {
        const ds = [d0, ...Lc.filter(l => l > d0 + 0.01 && l < d1 - 0.01), d1], side = Math.sign(o);
        for (let i = 1; i < ds.length; i++) {
          const [ax, az, aux, auz] = at(P, Lc, ds[i - 1]), [bx, bz, bux, buz] = at(P, Lc, ds[i]);
          q.kerb.add([ax - auz * o, 0.02, az + aux * o], [bx - buz * o, 0.02, bz + bux * o], [bx - buz * o, top, bz + bux * o], [ax - auz * o, top, az + aux * o], [auz * side, 0, -aux * side], (from + ds[i - 1]) / 2, (from + ds[i]) / 2, v);
          q.kerb.add([ax - auz * o, top + 0.003, az + aux * o], [bx - buz * o, top + 0.003, bz + bux * o], [bx - buz * oc, top + 0.003, bz + bux * oc], [ax - auz * oc, top + 0.003, az + aux * oc], [0, 1, 0], (from + ds[i - 1]) / 2, (from + ds[i]) / 2, v);
        }
      };
      if (big && inner) {
        const top = isDagoName(r.n) ? MEDIAN : 0.2;
        for (const [d0, d1] of spans(total, 2, d => { const g = gapAt(d); if (!g) return false; const [x, z] = point(d, inner * (hw + g / 2)); return !lowDeck(x, z, 2) && !others(x, z).some(o => o.n !== r.n && within(o, x, z, 0.3)) && !onZebra(...(point(d, inner * (hw - 0.5)).slice(0, 2) as XZ)) && !nearRail(x, z); })) {
          if (d1 - d0 < 2.5) continue;
          for (let d = d0; d < d1 - 0.01; d += 4) { const e = Math.min(d1, d + 4), g = gapAt((d + e) / 2); if (g) strip(q.brick, P, Lc, d, e, inner * (hw + 0.2), inner * (hw + g / 2) * 1.004, top); }
          kerb(d0, d1, inner * hw, inner * (hw + 0.2), top, 0);
        }
      }
      // Pavements run on past every gang and driveway and stop only at the kerb line of a real side street, so corners close.
      for (const side of [-1, 1]) for (const [d0, d1] of spans(total, STEP, d => {
        if (side === inner && gapAt(d)) return false;
        for (const o of [hw + 0.25, hw + sw - 0.05]) {
          const [x, z, ux, uz] = point(d, side * o);
          if (lowDeck(x, z, 0.5)) return false;
          if (others(x, z).some(s2 => within(s2, x, z, Math.abs(ux * s2.uz - uz * s2.ux) * STEP * 0.5 - 0.02))) return false;
          if (railway.near(x, z, 6.5)) return false;
        }
        return true;
      })) {
        strip(bands ? q.bands : q.walk, P, Lc, d0, d1, side * (hw + 0.18), side * (hw + sw), CURB);
        kerb(d0, d1, side * hw, side * (hw + 0.18), CURB, big ? 0 : 0.5);
        // The end facing a side street gets its own kerb stone.
        for (const [d, dir] of [[d0, -1], [d1, 1]] as const) {
          if (d < 0.01 || d > total - 0.01) continue;
          const [ix, iz, ux, uz] = point(d, side * hw), [ox, oz] = point(d, side * (hw + sw));
          q.kerb.add([ix, 0.02, iz], [ox, 0.02, oz], [ox, CURB, oz], [ix, CURB, iz], [ux * dir, 0, uz * dir], 0, sw / 2, big ? 0 : 0.5);
        }
        if (!big) continue;
        // The yellow line runs unbroken down the walk and ends in a pad of warning dots at each side street.
        const a0 = d0 > 0.01 ? 0.6 : 0, a1 = d1 < total - 0.01 ? 0.6 : 0; if (d1 - d0 < 2) continue;
        strip(q.guide, P, Lc, d0 + a0, d1 - a1, side * (hw + 1.42), side * (hw + 1.72), CURB + 0.006);
        for (const d of [...(a0 ? [d0] : []), ...(a1 ? [d1 - 0.6] : [])]) for (let k = 0; k < 3; k++) strip(q.stop, P, Lc, d, d + 0.6, side * (hw + 1.12 + k * 0.3), side * (hw + 1.42 + k * 0.3), CURB + 0.007);
      }
      if (!big && r.k !== "unclassified") return; // neighbourhood streets carry no paint
      // Paint. `lane` marks break where an equal or bigger street crosses; `edge` marks break at every mouth. Where two
      // mapped carriageways overlap, only the first one is painted.
      const marked = (d: number, o: number, edge: boolean) => {
        const [x, z, ux, uz] = point(d, o); if (onZebra(x, z) || nearRail(x, z) || lowDeck(x, z, 0.1)) return false;
        return !others(x, z).some(s2 => { const cross = Math.abs(ux * s2.uz - uz * s2.ux); return cross > 0.35 ? (edge || s2.w >= r.w - 2.5) && within(s2, x, z, edge ? 0.5 : 1) : (s2.road < first || edge) && within(s2, x, z, edge ? 0.2 : -0.3); });
      };
      const line = (o: number, half: number, edge = false) => { for (const [d0, d1] of spans(total, 1, d => marked(d, o, edge))) strip(q.paint, P, Lc, d0, d1, o - half, o + half, SURFACE); };
      const dashes = (o: number) => { for (const [d0, d1] of spans(total, 1, d => marked(d, o, false))) for (let k = Math.ceil((from + d0 - 3) / 8); k * 8 - from < d1; k++) { const a = Math.max(d0, k * 8 - from), b = Math.min(d1, k * 8 - from + 3); if (b - a > 1) strip(q.paint, P, Lc, a, b, o - 0.06, o + 0.06, SURFACE); } };
      const kerbSides = twoWay ? [-1, 1] : [r.o > 0 ? -1 : 1], CYCLE = 1.75;
      if (cyclists) for (const side of kerbSides) {
        const lane = side * (hw - CYCLE), outer = side * (hw - 0.22), forward = twoWay ? side < 0 : r.o > 0, l = 3.4;
        for (const [d0, d1] of spans(total, 1, d => { const [x, z] = point(d, side * (hw - 1)); return marked(d, side * (hw - 1), false) && !others(x, z).some(o => o.n === r.n && within(o, x, z, -0.5)); })) {
          strip(q.cycle, P, Lc, d0, d1, lane, outer, SURFACE - 0.006);
          // Stencils read in the direction of travel.
          for (let d = d0 + 5; d + l < d1 - 3; d += 46) { const a = Math.ceil(d / l) * l; strip(q.stencil, P, Lc, a, a + l - 0.01, outer, lane, SURFACE + 0.004, forward ? 1 : -1); }
        }
        line(lane, 0.06, true);
      }
      if (big && r.w >= 7) for (const side of [-1, 1]) if (!cyclists || !kerbSides.includes(side)) line(side * (hw - 0.37), 0.06, true);
      if (twoWay) { if (r.w >= 11) { line(-0.13, 0.05); line(0.13, 0.05); const q4 = (hw - (cyclists ? CYCLE : 0)) / 2; dashes(q4); dashes(-q4); } else if (r.w >= 7) dashes(0); }
      else {
        const lo = -hw + (cyclists && kerbSides[0] < 0 ? CYCLE : 0), hi = hw - (cyclists && kerbSides[0] > 0 ? CYCLE : 0), lanes = Math.max(1, Math.floor((hi - lo) / 2.9));
        for (let k = 1; k < lanes; k++) dashes(lo + k * (hi - lo) / lanes);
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
        roadCur = { list: j.list, i: 0, q: { walk: new Quads(sidewalkMat, VIEW.road, 3), kerb: new Quads(kerbMat, VIEW.props), paint: new Quads(paint, VIEW.props), gutter: new Quads(gutterMat, VIEW.props, 1.2, false, true),
          bands: new Quads(bandMat, VIEW.road, 4.8, false, true), guide: new Quads(guideMat, VIEW.small, 0.3, false, true), stop: new Quads(stopMat, VIEW.small, 0.3, false, true), cycle: new Quads(cycleMat, VIEW.road, 6, false, true), stencil: new Quads(stencilMat, VIEW.small, 3.4, false, true), brick: new Quads(brickMat, VIEW.props, 1.6) } };
      }
      while (roadCur.i < roadCur.list.length && performance.now() - t0 < ms) roadCur.list[roadCur.i++](roadCur.q);
      if (roadCur.i >= roadCur.list.length) { for (const layer of Object.values(roadCur.q)) layer.build(); roadCur = null; }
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
    "The Luxton Bandung Hotel": { h: 38, c: "#ece6d8" }, "Vila Tiga Warna": { h: 9, c: "#f4efe2" }, "Hay Hotel Bandung": { h: 24, c: "#e9e4d8" }, "Kalya Hotel": { h: 18, c: "#efe8da" },
    "Gereja Katedral Santo Petrus Bandung": { h: 16, c: "#f2efe8" }, "Kedai Sore": { h: 7, c: "#e9dcc0" }, "Braga Permai": { h: 8, c: "#f6efe0" },
  };
  const signMats: THREE.MeshStandardMaterial[] = [];
  const props: THREE.BufferGeometry[] = [];
  const AWNING = ["#c0392b", "#2c7a4b", "#1f5fae", "#e67e22", "#7b2d26", "#f2f2f2", "#d4a017", "#8e44ad"], AWN_HER = ["#2f4f3a", "#5a2a27", "#3b3b3b", "#1d3b5a", "#6b4f1d"];
  const WHITE_C = C("#ffffff");
  // Ground-floor fronts, eight to a sheet: shutters, clothes shop, cafe, minimarket, warung, two timber colonial fronts, a plain office.
  const frontSheet = (glow: boolean) => canvasTex(1024, 1024, g => {
    const r = mulberry32(61), R = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (glow) R("#000", 0, 0, 1024, 1024);
    const pane = (x: number, y: number, w: number, h: number, frame: string, lit: string) => { // glass with a warm interior and a sky streak
      if (glow) { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, lit); k.addColorStop(1, "#5a3d1c"); g.fillStyle = k; g.fillRect(x, y, w, h); return; }
      R(frame, x - 5, y - 5, w + 10, h + 10); const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, "#7d919b"); k.addColorStop(0.45, "#3d4a50"); k.addColorStop(1, "#57564f"); g.fillStyle = k; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = "rgba(225,238,242,.2)"; g.beginPath(); g.moveTo(x + w * 0.15, y + h); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.72, y); g.lineTo(x + w * 0.37, y + h); g.fill(); g.restore();
    };
    for (let k = 0; k < 8; k++) {
      const X = k % 2 * 512, Y = Math.floor(k / 2) * 256, wall = ["#d9d3c6", "#2f3336", "#5a4636", "#f1f2f0", "#cfc4a8", "#f7f3ea", "#f7f3ea", "#f2eee6"][k];
      g.save(); g.beginPath(); g.rect(X, Y, 512, 256); g.clip(); if (!glow) { R(wall, X, Y, 512, 256); R("rgba(60,55,48,.35)", X, Y + 236, 512, 20); }
      if (k === 0) { for (const [ox, open] of [[14, 0], [264, 1]]) { if (!glow) { R("#8b9094", X + ox - 6, Y + 18, 246, 220); for (let y = 24; y < (open ? 92 : 236); y += 9) { R("#b9bfc2", X + ox, Y + y, 234, 6); R("#83898d", X + ox, Y + y + 6, 234, 3); } } if (open) { pane(X + ox, Y + 92, 234, 144, "#6f7478", "#ffdb9a"); if (!glow) for (let i = 0; i < 12; i++) R(["#d8442e", "#e9b21c", "#2f8f5c", "#2a6fbd", "#f2eee0"][i % 5], X + ox + 8 + i % 6 * 37, Y + 150 + Math.floor(i / 6) * 42, 28, 30); } } }
      if (k === 1) { pane(X + 16, Y + 26, 176, 206, "#101214", "#ffe3b0"); pane(X + 320, Y + 26, 176, 206, "#101214", "#ffe3b0"); pane(X + 208, Y + 40, 96, 194, "#a98b4a", "#ffd290"); if (!glow) for (const mx of [60, 130, 366, 436]) { R(["#c0392b", "#f2f0ea", "#2a5f8f", "#e0a92c"][(mx >> 4) % 4], X + mx - 17, Y + 96, 34, 62); R("#2b2f38", X + mx - 13, Y + 158, 26, 58); g.fillStyle = "#e3c8a8"; g.beginPath(); g.arc(X + mx, Y + 82, 11, 0, 7); g.fill(); } }
      if (k === 2) { pane(X + 18, Y + 40, 300, 130, "#2f241b", "#ffcb7c"); pane(X + 352, Y + 34, 120, 200, "#2f241b", "#ffd69a"); if (!glow) { for (let i = 0; i < 20; i++) R(i % 2 ? "#7a5a3e" : "#6b4d34", X + 14 + i * 16, Y + 178, 15, 58); R("#2f241b", X + 168, Y + 40, 6, 130); for (let i = 0; i < 9; i++) { g.fillStyle = ["#4f8a3a", "#3f7a35", "#6fa04a"][i % 3]; g.beginPath(); g.arc(X + 30 + i * 35, Y + 174, 15, 0, 7); g.fill(); } R("#e9dcc0", X + 388, Y + 92, 48, 30); } }
      if (k === 3) { pane(X + 12, Y + 46, 340, 186, "#c9ccce", "#f4fbff"); pane(X + 372, Y + 46, 128, 190, "#c9ccce", "#f4fbff"); if (!glow) { R("#d8281f", X, Y + 8, 512, 12); R("#1f5fae", X, Y + 20, 512, 12); for (let i = 0; i < 27; i++) R(["#e9b21c", "#d8442e", "#2f8f5c", "#2a6fbd", "#f2eee0", "#8e44ad"][Math.floor(r() * 6)], X + 22 + i % 9 * 36, Y + 118 + Math.floor(i / 9) * 36, 28, 26); R("#e8eced", X + 434, Y + 46, 4, 190); } }
      if (k === 4) { pane(X + 14, Y + 26, 484, 136, "#7a5a3c", "#ffe0a0"); if (!glow) { R("#8a623e", X + 8, Y + 162, 496, 74); for (let i = 0; i < 11; i++) R("#755133", X + 8 + i * 46, Y + 162, 3, 74); for (let i = 0; i < 22; i++) { const c = ["#d8442e", "#e9b21c", "#2f8f5c", "#2a6fbd", "#e889b4", "#f2eee0"][Math.floor(r() * 6)]; R(c, X + 22 + i % 11 * 43, Y + 40 + Math.floor(i / 11) * 66, 26, 48); } R("#4a3424", X + 8, Y + 92, 496, 5); } }
      if (k === 5 || k === 6) for (const ox of [18, 184, 350]) { const door = ox === 184 || k === 6 && ox === 350, h = door ? 196 : 138, y = 40; pane(X + ox + 8, Y + y + 8, 128, h - 8, k === 5 ? "#2f4f3a" : "#6b3f25", "#ffcf86"); if (!glow) { const f = k === 5 ? "#3a6048" : "#7d4b2d"; for (const d of [0, 42, 84, 126]) R(f, X + ox + 7 + d, Y + y, 7, h); R(f, X + ox + 4, Y + y + 40, 136, 7); R(f, X + ox + 4, Y + y, 136, 8); if (door) { R(f, X + ox + 10, Y + y + h - 62, 126, 62); for (const d of [20, 84]) R(k === 5 ? "#2f4f3a" : "#68391f", X + ox + d, Y + y + h - 54, 42, 42); } else { R("#cfc6b2", X + ox - 2, Y + y + h, 148, 9); } } }
      if (k === 7) { for (const ox of [24, 360]) { pane(X + ox, Y + 52, 128, 118, "#8c9296", "#ffe9c4"); if (!glow) { R("#8c9296", X + ox + 62, Y + 52, 5, 118); R("#cfc8b8", X + ox - 8, Y + 176, 144, 9); } } if (!glow) { R("#cfc8b8", X + 180, Y + 30, 152, 206); R("#5d4634", X + 192, Y + 42, 128, 194); R("#4b3828", X + 254, Y + 42, 4, 194); for (const ox of [202, 266]) for (const y of [56, 146]) { R("#6f5540", X + ox, Y + y, 44, 76); } } }
      g.restore();
    }
  }, false);
  const SIGN_C = ["#c0392b", "#1f5fae", "#f1c40f", "#2c2c2c", "#16a085", "#ffffff", "#e67e22"];
  // Buildings are split into 400 m tiles so far-away blocks can be hidden.
  type Tile = { x: number; z: number; b: THREE.BufferGeometry[]; h: THREE.BufferGeometry[]; m: THREE.BufferGeometry[]; p: THREE.BufferGeometry[]; s: THREE.BufferGeometry[]; g: THREE.BufferGeometry[]; names: { text: string; x: number; z: number; ry: number; w: number; y?: number; bg?: string; fg?: string }[]; streets: Seg[]; rows: number; art: THREE.Mesh[]; meshes: THREE.Mesh[]; todo: number[]; next: number; done?: boolean };
  const tiles = new Map<string, Tile>();
  const tileAt = (x: number, z: number) => {
    const i = Math.floor(x / 400), j = Math.floor(z / 400), k = `${i},${j}`;
    let t = tiles.get(k); if (!t) tiles.set(k, (t = { x: i * 400 + 200, z: j * 400 + 200, b: [], h: [], m: [], p: [], s: [], g: [], names: [], streets: [], rows: 0, art: [], meshes: [], todo: [], next: 0 }));
    return t;
  };
  const bldGrid = new Grid<Bld>(30), named = new Map<string, Bld>();
  for (const s of segs) if (s.len > 6 && (CAR_ROADS.has(s.k) || (s.k === "living_street" && !mobile))) tileAt((s.ax + s.bx) / 2, (s.az + s.bz) / 2).streets.push(s);
  const heritage = (x: number, z: number) => (z > 180 && z < 420 && x > -300 && x < 450) || (x > 20 && x < 220 && z > -320 && z < 330);
  /** The art deco quarter: Braga, Asia Afrika, Banceuy, Naripan, Merdeka and the streets between them. */
  const deco = (x: number, z: number) => heritage(x, z) || (x > -330 && x < 760 && z > -760 && z < 470);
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
    if (b.n) named.set(b.n, b);
    if (b.n !== "JPO Asia Afrika") bldGrid.add(b, bb.x0, bb.z0, bb.x1, bb.z1);
    if (b.n === "JPO Asia Afrika" || b.t === "bridge" || b.n?.startsWith("Stasiun Bandung ")) return; // drawn separately
    const [cx, cz] = centroid(b.p); tileAt(cx, cz).todo.push(i);
  });

  /**
   * Facade grammar for one street elevation. Each building draws a style, then every storey and bay is filled by
   * rule: string courses between floors, balconies with real railings, window hoods, AC condensers with pipes,
   * a projecting shop sign. Roof gear comes from `dressRoof`. All boxes merge into the tile: no extra draw calls.
   */
  type Face = { mx: number; mz: number; nx: number; nz: number; ry: number; len: number; h: number; her: boolean };
  function dressFacade(tl: Tile, rnd: () => number, f: Face) {
    const put = (alongW: number, h: number, depth: number, s: number, y: number, out: number, c: string) =>
      tl.p.push(box(depth, h, alongW, f.mx + f.nx * out + s * Math.sin(f.ry), y, f.mz + f.nz * out + s * Math.cos(f.ry), c, f.ry));
    const FLOOR = 3.5, floors = Math.min(mobile ? 3 : 9, Math.floor((f.h - 1) / FLOOR)), style = f.her ? 3 : Math.floor(rnd() * 3), w = f.len * 0.86;
    if (f.her && f.h < 30) {
      // Thin concrete eyebrows over every ribbon of windows, rounded off at the ends, and a stepped fin tower
      // with a mast where the elevation is long enough, like the Savoy Homann and De Majestic.
      const edge = "#f3ecda", levels = Math.min(mobile ? 3 : 7, Math.floor(f.h / FLOOR));
      for (let k = 1; k <= levels; k++) { const y = k * FLOOR - .32; if (y > f.h) break; put(w, .13, .62, 0, y, .31, edge); for (const e of [-1, 1]) tl.p.push(cyl(.31, .31, .13, f.mx + f.nx * .31 + e * w / 2 * Math.sin(f.ry), y, f.mz + f.nz * .31 + e * w / 2 * Math.cos(f.ry), edge, mobile ? 8 : 14)); if (!mobile) put(w, .05, .5, 0, y + .13, .25, "#cdbf9f"); }
      put(w * 1.02, .5, .34, 0, f.h + .1, .17, edge); put(w * .62, .42, .3, 0, f.h + .5, .15, "#e6dcc4");
      if (f.len > 13 && f.h > 6.5) {
        const s = (rnd() < .5 ? -1 : 1) * w * .3, tall = f.h + 2.6 + rnd() * 1.8;
        put(2.3, tall, .55, s, tall / 2, .27, edge); put(1.5, tall + .8, .75, s, (tall + .8) / 2, .37, "#e9dfc8"); put(.75, tall + 1.6, .95, s, (tall + 1.6) / 2, .47, edge);
        for (const d of [-.5, 0, .5]) put(.09, tall - 3.4, .06, s + d, (tall + 3.4) / 2, .98, "#8f2f27"); put(.06, 2.6, .06, s, tall + 2.9, .45, "#50565b");
      }
      return;
    }
    const bays = Math.max(1, Math.min(mobile ? 3 : 8, Math.round(w / 3.4))), bw = w / bays, trim = f.her ? "#efe6d3" : ["#cfc8ba", "#8f9499", "#e4ded0"][style], rail = rnd() < .5 ? "#2c3034" : "#7c3b2a";
    const tower = f.h > 20;
    for (let k = 1; k < floors; k++) {
      const y = k * FLOOR + .05;
      put(w, .13, .2, 0, y, .1, trim);
      if (tower) { if (!mobile) for (let b = 0; b <= bays; b += 2) put(.1, FLOOR, .22, (b / bays - .5) * w, y + FLOOR / 2, .12, "#b9c2c9"); continue; }
      for (let b = 0; b < bays; b++) {
        const s = (b + .5) * bw - w / 2, roll = rnd();
        if (style === 0 && (b + k) % 2 === 0 && bw > 2) { // ruko balcony: slab, top rail, balusters
          put(bw * .8, .12, .85, s, y + .02, .42, trim); put(bw * .8, .06, .05, s, y + .95, .82, rail);
          const n = mobile ? 1 : 7; for (let j = 0; j <= n; j++) put(.035, .9, .035, s + (j / n - .5) * bw * .78, y + .5, .82, rail);
          if (!mobile) for (const e of [-1, 1]) put(.04, .06, .8, s + e * bw * .39, y + .95, .42, rail);
        } else if (style === 1 || f.her) { put(bw * .55, .09, .4, s, y + 2.62, .2, trim); if (!mobile) put(bw * .5, .07, .16, s, y + .78, .08, trim); } // hood and sill
        if (!f.her && roll < .34) { // AC condenser on brackets with its pipe
          put(.78, .55, .3, s + bw * .22, y + .42, .24, "#e3e4e1"); put(.42, .42, .02, s + bw * .22 - .1, y + .42, .4, "#55595c"); if (!mobile) put(.035, 1.6, .035, s + bw * .22 + .34, y + 1.3, .05, "#d5d2c8");
        }
      }
    }
    if (!f.her && !tower && f.h > 7 && rnd() < .5) { // neon box hung off the wall
      const s = (rnd() < .5 ? -1 : 1) * w * .44, hs = Math.min(3.2, f.h - 4.6), c = SIGN_C[Math.floor(rnd() * SIGN_C.length)];
      put(.16, hs, .8, s, 4.2 + hs / 2, .6, c); put(.18, hs * .86, .1, s, 4.2 + hs / 2, .97, "#f4f1e8"); put(.05, .05, .6, s, 4.1 + hs, .25, "#3a3d40");
    }
  }
  /** Parapet-level gear on flat roofs: orange/blue water tank on legs, stair hut, antenna, satellite dish. */
  function dressRoof(tl: Tile, rnd: () => number, p: XZ[], cx: number, cz: number, h: number, area: number) {
    if (area < 70 || !pointInPoly(cx, cz, p)) return;
    const spot = (r: number): XZ => { const a = rnd() * 6.28, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; return pointInPoly(x, z, p) ? [x, z] : [cx, cz]; };
    const r = Math.sqrt(area) * .24, [tx, tz] = spot(r);
    if (rnd() < .7) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) tl.p.push(box(.08, 1.3, .08, tx + a * .45, h + 1, tz + b * .45, "#5a5e62"));
      tl.p.push(box(1.2, .07, 1.2, tx, h + 1.67, tz, "#5a5e62"), cyl(.55, .58, 1.25, tx, h + 2.33, tz, rnd() < .6 ? "#e4701e" : "#2b6cb0", mobile ? 8 : 12), cyl(.2, .5, .2, tx, h + 3.05, tz, "#3a3d40", 8));
    }
    if (area > 130 && rnd() < .6) { const [x, z] = spot(r); tl.p.push(box(2.6, 2.3, 2.2, x, h + 1.55, z, "#cfc7b8"), box(3, .12, 2.6, x, h + 2.75, z, "#8d8a83")); }
    if (!mobile && rnd() < .5) { const [x, z] = spot(r); tl.p.push(cyl(.025, .03, 4, x, h + 2.4, z, "#777c80", 5)); for (let k = 0; k < 4; k++) tl.p.push(box(1 - k * .18, .025, .025, x, h + 3.2 + k * .3, z, "#9a9fa3")); }
  }
  // Generic shop signs for the plots that OpenStreetMap has no building or name for.
  const SHOPS = ["FACTORY OUTLET", "KOPI & ROTI", "BATAGOR · SIOMAY", "DISTRO", "RM SUNDA", "APOTEK", "TOKO KUE", "WARUNG NASI", "FOTOKOPI · PRINT", "SALON", "MIE KOCOK", "LAUNDRY", "TOKO BATIK", "SEBLAK", "KLINIK GIGI", "TOKO BUKU"];
  const shopSigns = canvasTex(1024, 88 * SHOPS.length / 2, g => SHOPS.forEach((t, k) => {
    const x = k % 2 * 512, y = Math.floor(k / 2) * 88, [bg, fg] = [["#b5202a", "#fff"], ["#2d2420", "#f2d9a8"], ["#f2b61e", "#5a1410"], ["#17191c", "#fff"], ["#1d5b3a", "#f7f2df"], ["#f4f6f5", "#138a4a"], ["#f7c6d3", "#7a2740"], ["#1f5fae", "#fff"]][k % 8];
    g.fillStyle = bg; g.fillRect(x, y, 512, 88); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, 498, 74); g.fillStyle = fg; g.font = "800 46px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x + 256, y + 47, 460);
  }), false);
  const shopSignMat = new THREE.MeshStandardMaterial({ map: shopSigns, emissiveMap: shopSigns, emissive: C("#ffffff"), emissiveIntensity: 0, roughness: 0.5 }); signMats.push(shopSignMat);
  // OpenStreetMap maps about one building in four along Dago. The rest of the frontage is filled plot by plot,
  // wherever there is no street, park, river, railway or known building.
  const barriers = new Grid<Seg>(30), lawns = new Grid<XZ[]>(60);
  const block = (list: XZ[][], w: number) => { for (const l of list) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], [bx, bz] = l[i], len = Math.hypot(bx - ax, bz - az); if (len > 0.05) barriers.add({ ax, az, bx, bz, ux: (bx - ax) / len, uz: (bz - az) / len, len, w, n: "", k: "", road: -1 }, Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w); } };
  block(data.river, 12); block(data.rail, 10); block(data.roads.filter(r => r.k.startsWith("motorway") || r.y).map(r => r.p), 20);
  for (const g of data.green) if (g.p.length > 2) { const bb = bounds(g.p); lawns.add(g.p, bb.x0, bb.z0, bb.x1, bb.z1); }
  const plotFits = (p: XZ[], own: Seg) => {
    const mid = p.map(([x, z], i): XZ => [(x + p[(i + 1) % 4][0]) / 2, (z + p[(i + 1) % 4][1]) / 2]), probes: XZ[] = [...p, ...mid, [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]];
    const near = <T,>(g: Grid<T>) => new Set(probes.flatMap(([x, z]) => g.at(x, z)));
    if (probes.some(([x, z]) => !inBounds(x, z) || underBridge(x, z, 4) || bySign(x, z, 5, 18) || FORECOURTS.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1)) || railway.near(p[0][0], p[0][1], 22)) return false;
    for (const [grid, air] of [[segGrid, 1], [barriers, 0]] as const) for (const s of near(grid)) {
      const gap = s.w / 2 + (s === own ? 0 : air * (BIG_ROADS.has(s.k) ? 3.1 : WALK_ROADS.has(s.k) ? 2.1 : 0.5));
      if (probes.some(([x, z]) => segDist(x, z, s).d < gap) || overlaps(p, [[s.ax, s.az], [s.bx, s.bz]])) return false;
    }
    for (const b of near(bldGrid)) if (overlaps(p, b.p)) return false;
    for (const l of near(lawns)) if (overlaps(p, l)) return false;
    return !stalls.some(([x, z]) => pointInPoly(x, z, p));
  };
  /** Claim a plot: later plots, trees and riders all see it from now on. */
  function addPlot(p: XZ[], s: Seg, tl: Tile, l: number, t: string, yard: number) {
    if (!plotFits(p, s)) return null;
    const bb = bounds(p), b: Bld = { p, l, t, yard };
    bldGrid.add(b, bb.x0, bb.z0, bb.x1, bb.z1); tl.todo.push(data.buildings.push(b) - 1);
    for (const k of new Set(p.flatMap(([x, z]) => treeGrid.at(x, z)))) if (pointInPoly(trees[k].x, trees[k].z, p)) trees[k].s = 0;
    return b;
  }
  function fillStreet(s: Seg, tl: Tile) {
    const tall = isDago(s) ? 0.3 : s.k === "primary" || s.k === "trunk" ? 0.16 : 0.05, t = BIG_ROADS.has(s.k) ? "ruko" : "house", made: Bld[] = [];
    plotsAlong(s, mulberry32(Math.round(s.ax * 31 + s.az * 17)), tall, p => { const b = addPlot(p, s, tl, 1, t, 0); if (b) made.push(b); return !!b; }).forEach((lot, k) => { made[k].l = lot.l; made[k].yard = lot.yard; });
  }
  /** Kampung houses behind the street fronts: one 12 m strip of the tile per call, where a street is close by. */
  function fillBlock(tl: Tile, row: number) {
    const rnd = mulberry32(Math.round(tl.x * 3 + tl.z * 7 + row)), z0 = tl.z - 200 + row * 12;
    for (let x = tl.x - 196; x < tl.x + 200; x += 12) {
      const px = x + rnd() * 3, pz = z0 + rnd() * 3; if (insideBuilding(px, pz)) continue;
      let s: Seg | null = null, bd = 62;
      for (const [i, j] of [[0, 0], [30, 0], [-30, 0], [0, 30], [0, -30]]) for (const c of segGrid.at(px + i, pz + j)) { const d = segDist(px, pz, c).d; if (d < bd) { bd = d; s = c; } }
      if (!s) continue;
      for (const k of [1, 0.68]) {
        const a = (4.2 + rnd() * 1.4) * k, b = (4 + rnd() * 1.6) * k, at = (u: number, v: number): XZ => [px + s!.ux * u - s!.uz * v, pz + s!.uz * u + s!.ux * v];
        if (addPlot([at(-a, -b), at(a, -b), at(a, b), at(-a, b)], s, tl, 1 + Math.round(rnd() * 0.9), "house", 0)) break;
      }
    }
  }
  /** Footprint, roof and shopfronts of building i, added to its tile's lists (run lazily, tile by tile). */
  function genBuilding(i: number, tl: Tile) {
    const b = data.buildings[i];
    const a = polyArea(b.p), [cx, cz] = centroid(b.p), r = mulberry32(i * 7 + 3)();
    const model = landmarkBuilding(b.n, b.p);
    if (model) {
      tl.p.push(colored(extruded(b.p, 0, model.h), model.wall), colored(extruded(b.p, model.h, 0.4), "#8f9294"), ...model.parts);
      if (model.art) {
        const map = model.art.map(), mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: C("#ffffff"), emissiveIntensity: 0, roughness: 0.55 }), m = new THREE.Mesh(merge(model.art.geometry), mat);
        signMats.push(mat); tl.art.push(m);
      }
      return;
    }
    // The glass entrance hall under BEC's canopy; the sign hangs above it.
    if (!b.n && b.p[0][0] > 60 && b.p[0][0] < 82 && b.p[0][1] > -1140 && b.p[0][1] < -1108) { tl.p.push(colored(extruded(b.p, 0, 4.2), "#22313d"), colored(extruded(b.p, 4.2, 0.3), "#d4d8da")); return; }
    const shop = b.n ? TENANTS[b.n] : undefined, lm = shop ? { h: shop.h, c: shop.wall } : b.n ? LANDMARK[b.n] : undefined;
    let h = lm?.h ?? (b.l > 0 ? b.l * 3.6 : a < 80 ? 3.5 + r * 3 : a < 300 ? 6 + r * 5 : a < 1500 ? 8 + r * 10 : 10 + r * 14);
    if (b.t === "roof" || b.t === "kiosk") h = 3.5;
    const her = !shop && deco(cx, cz) && a > 45;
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
      scene.add(sign); tl.meshes.push(sign);
      return;
    }
    if (b.n && a < 12000 && !b.n.startsWith("Pos ")) {
      const ns = nearestSeg(cx, cz);
      if (ns) {
        const to = segDist(cx, cz, ns), dx = to.px - cx, dz = to.pz - cz, dl = Math.hypot(dx, dz) || 1;
        let out = 0; while (out < 80 && pointInPoly(cx + dx / dl * out, cz + dz / dl * out, b.p)) out += 0.5;
        tl.names.push({ text: b.n.replace(/\s*\(.*\)/, ""), x: cx + dx / dl * (out + 0.5), z: cz + dz / dl * (out + 0.5), ry: Math.atan2(dx, dz), w: shop ? Math.min(shop.roof ? 15 : 9, 3 + b.n.length * 0.6) : Math.min(7, 1.4 + b.n.length * 0.22), ...(shop && { y: shop.roof ? h + 1.9 : 4.6, bg: shop.bg, fg: shop.fg }) });
      }
    }
    if (shop) b.p.forEach(([x1, z1], e) => {
      // The tenant's fascia runs round the whole building, and a tower wears its name on the roof.
      const [x2, z2] = b.p[(e + 1) % b.p.length], len = Math.hypot(x2 - x1, z2 - z1), ry = Math.atan2(x2 - x1, z2 - z1); if (len < 2) return;
      tl.p.push(box(.7, 1.25, len + .5, (x1 + x2) / 2, 4.6, (z1 + z2) / 2, shop.bg, ry), box(.8, .5, len + .6, (x1 + x2) / 2, h + .1, (z1 + z2) / 2, shop.roof ? "#f3eee2" : shop.bg, ry));
    });
    if (b.t === "house") {
      // A low front wall with a gate, as in every gang and side street.
      const [A, B, , D] = b.p, l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uz = (B[1] - A[1]) / l, back = Math.hypot(D[0] - A[0], D[1] - A[1]), nx = (A[0] - D[0]) / back, nz = (A[1] - D[1]) / back, ry = Math.atan2(ux, uz);
      if (b.yard! > 2) tl.p.push(box(.14, 1.15, l * .58, A[0] + ux * l * .3 + nx * 1.1, .57, A[1] + uz * l * .3 + nz * 1.1, r < .5 ? "#e6dfd0" : "#b98f6d", ry), box(.06, 1.25, l * .34, A[0] + ux * l * .8 + nx * 1.1, .7, A[1] + uz * l * .8 + nz * 1.1, "#2c3236", ry));
      tl.p.push(box(.5, .1, l * .7, A[0] + ux * l / 2 + nx * .25, 2.7, A[1] + uz * l / 2 + nz * .25, r < .4 ? "#a9482a" : "#6c7377", ry));
    }
    if (b.t === "ruko" && mulberry32(i + 91)() < .62) {
      const [A, B, , D] = b.p, l = Math.hypot(B[0] - A[0], B[1] - A[1]), back = Math.hypot(D[0] - A[0], D[1] - A[1]), nx = (A[0] - D[0]) / back, nz = (A[1] - D[1]) / back, k = Math.floor(mulberry32(i + 17)() * SHOPS.length);
      const g = new THREE.PlaneGeometry(Math.min(l * .8, 7), Math.min(l * .8, 7) / 6), uv = g.attributes.uv as THREE.BufferAttribute;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (k % 2 + uv.getX(j)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(j)) / (SHOPS.length / 2));
      tl.g.push(g.rotateY(Math.atan2(nx, nz)).translate((A[0] + B[0]) / 2 + nx * .5, 4, (A[1] + B[1]) / 2 + nz * .5));
    }
    const pitched = b.t !== "ruko" && !lm && !her && b.p.length===4 && a > 25 && a < 380 && h < 11 && r < 0.85;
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
    } else if (a > 60) { if (!lm && !her) dressRoof(tl, mulberry32(i * 13 + 11), b.p, cx, cz, h, a); tl.p.push(colored(extruded(b.p, h, 0.45), her ? "#d8cfbd" : r < 0.5 ? "#7d7a74" : "#9c4b36")); }
    // Street-facing ground floors: a real front per bay (shutters, display windows, a cafe, doors), and a lettered sign for shops.
    const SHOP_TYPES = /ruko|commercial|retail|kiosk|supermarket|restaurant|cafe|Salon|pharmacy|marketplace|shop/, pickB = mulberry32(i * 23 + 7), trade = b.t ? SHOP_TYPES.test(b.t) : !b.n && pickB() < 0.5, main = pickB();
    if (h >= 5 && a < 5000 && b.t !== "house") for (let e = 0; e < b.p.length; e++) {
      const [x1, z1] = b.p[e], [x2, z2] = b.p[(e + 1) % b.p.length], len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 4) continue;
      let nx = (z2 - z1) / len, nz = -(x2 - x1) / len;
      const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
      if (pointInPoly(mx + nx * 0.5, mz + nz * 0.5, b.p)) { nx = -nx; nz = -nz; }
      if (!onRoad(mx + nx * 6, mz + nz * 6, 0) && !onRoad(mx + nx * 9, mz + nz * 9, 0)) continue;
      const ry = Math.atan2(x2 - x1, z2 - z1), w2 = len * 0.94, bays = Math.max(1, Math.round(w2 / 5.6)), bw = w2 / bays, face = Math.atan2(nx, nz);
      const along2 = (o: number, out: number): XZ => [mx + nx * out + o * Math.sin(ry), mz + nz * out + o * Math.cos(ry)];
      for (let j = 0; j < bays; j++) {
        const [x, z] = along2((j + 0.5) * bw - w2 / 2, 0.06), kind = her ? (trade ? 5 : 6) + Math.floor(pickB() * 2) * (trade ? 1 : 0) : trade ? Math.floor((main * 5 + (pickB() < 0.3 ? 1 : 0)) % 5) : 7;
        const g = new THREE.PlaneGeometry(bw, 3.2), uv = g.attributes.uv as THREE.BufferAttribute;
        for (let k = 0; k < 4; k++) uv.setXY(k, (kind % 2 + uv.getX(k)) / 2, 1 - (Math.floor(kind / 2) + 1 - uv.getY(k)) / 4);
        tl.s.push(colored(g.rotateY(face).translate(x, 1.62, z), kind > 4 ? C(col).lerp(WHITE_C, 0.35) : "#ffffff"));
      }
      if (h > 6) for (const y of [h - .35, h - .7]) tl.p.push(box(.32, .14, w2, mx + nx * .14, y, mz + nz * .14, "#e5dcca", ry));
      dressFacade(tl, mulberry32(i * 31 + e * 7 + 5), { mx, mz, nx, nz, ry, len, h, her });
      if (!trade) continue;
      const roll = pickB();
      if (b.t !== "ruko" && !b.n) { const k = Math.floor(pickB() * SHOPS.length), w = Math.min(w2 * 0.8, 5.4), [x, z] = along2(0, 0.24), g = new THREE.PlaneGeometry(w, w / 6), uv = g.attributes.uv as THREE.BufferAttribute; for (let j = 0; j < 4; j++) uv.setXY(j, (k % 2 + uv.getX(j)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(j)) / (SHOPS.length / 2)); tl.g.push(g.rotateY(face).translate(x, 3.75, z)); tl.p.push(box(0.16, w / 6 + 0.1, w + 0.1, mx + nx * 0.13, 3.75, mz + nz * 0.13, "#3a3d40", ry)); }
      if (roll < 0.3) { // a sloping canvas awning with a scalloped edge, over one bay only
        const c = (her ? AWN_HER : AWNING)[Math.floor(pickB() * (her ? 5 : 8))], o = (Math.floor(pickB() * bays) + 0.5) * bw - w2 / 2, aw = Math.min(bw * 0.92, 5), n = Math.max(3, Math.round(aw / 0.55));
        for (let j = 0; j < n; j++) { const at2 = o + (j + 0.5) * aw / n - aw / 2, [x, z] = along2(at2, 0.55), [fx, fz] = along2(at2, 1.06), cc = j % 2 ? "#f4efe2" : c; tl.p.push(colored(new THREE.BoxGeometry(aw / n, 0.04, 1.12).rotateX(0.36).rotateY(face).translate(x, 3.06, z), cc), box(0.03, 0.2, aw / n, fx, 2.78, fz, cc, ry)); }
      }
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
  let bridge: { x: number; z: number; ux: number; uz: number; night(k: number): void } | null = null;
  if (jpo) {
    // Centre it on the carriageway and align it with the road, not with the rough OSM outline.
    const [jx, jz] = centroid(jpo.p), sg = nearestSegWhere(jx, jz, s => s.n === "Jalan Asia Afrika");
    if (sg) {
      const c = segDist(jx, jz, sg), model = createJpo();
      bridge = { x: c.px, z: c.pz, ux: sg.ux, uz: sg.uz, night: model.night };
      model.group.position.set(c.px, 0, c.pz); model.group.rotation.y = Math.atan2(sg.ux, sg.uz);
      // +x must be the Alun-alun (south) side.
      if (Math.cos(model.group.rotation.y + Math.PI / 2) < 0) { model.group.rotation.y += Math.PI; bridge.ux *= -1; bridge.uz *= -1; }
      scene.add(model.group); track(model.group, c.px, c.pz, 480);
    }
  }
  /** World to bridge frame: [across (+ = south), along]. */
  const toBridge = (x: number, z: number): XZ => { const dx = x - bridge!.x, dz = z - bridge!.z; return [dx * bridge!.uz - dz * bridge!.ux, dx * bridge!.ux + dz * bridge!.uz]; };
  const fromBridge = (u: number, v: number): XZ => [bridge!.x + u * bridge!.uz + v * bridge!.ux, bridge!.z - u * bridge!.ux + v * bridge!.uz];
  const underBridge = (x: number, z: number, pad = 0) => { if (!bridge) return false; const [u, v] = toBridge(x, z); return Math.abs(u) < JPO.wall + JPO.tower + pad && Math.abs(v) < JPO.half + pad; };
  const inTower = (x: number, z: number) => underBridge(x, z) && Math.abs(toBridge(x, z)[0]) > JPO.wall - 0.35;
  // The ALUN ALUN BANDUNG letters stand along the north edge of the square, read from the road.
  const square = data.green.find(g => g.n === "Alun-Alun Kota Bandung");
  let sign: { x: number; z: number; ux: number; uz: number; half: number; night(k: number): void } | null = null;
  if (square) {
    const model = createAlunSign(), ax = -119.5, az = 313.3, bx = -178, bz = 304.6, l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    const x = (ax + bx) / 2, z = (az + bz) / 2, k = Math.min(1, (l + 2) / model.width);
    model.group.position.set(x + uz * 0.2, 0, z - ux * 0.2); model.group.rotation.y = Math.atan2(-uz, ux); model.group.scale.setScalar(k);
    scene.add(model.group); track(model.group, x, z, 420); sign = { x, z, ux, uz, half: l / 2 + 2, night: model.night };
  }
  const bySign = (x: number, z: number, near: number, far: number) => { if (!sign) return false; const dx = x - sign.x, dz = z - sign.z, v = dx * sign.ux + dz * sign.uz, u = -dx * sign.uz + dz * sign.ux; return Math.abs(v) < sign.half && u > -near && u < far; };

  // ---------- street life ----------
  o.onProgress(0.58, "Melak tatangkalan…"); await wait();
  const insideBuilding = (x: number, z: number) => inTower(x, z) || bldGrid.at(x, z).some(b => pointInPoly(x, z, b.p));
  const freeSpot = (x: number, z: number, clear = 1) => !onRoad(x, z, -clear) && !underDeck(x, z, 3.5) && !insideBuilding(x, z) && inBounds(x, z, 40) && !underBridge(x, z, 4.5) && !bySign(x, z, 4, 16);
  const along = (s: Seg, d: number, side: number, off: number): XZ => [s.ax + s.ux * d - s.uz * side * off, s.az + s.uz * d + s.ux * side * off];
  const trees: { x: number; z: number; s: number }[] = data.trees.filter(([x, z]) => freeSpot(x, z, 0.2)).map(([x, z]) => ({ x, z, s: 1 + rand() * 0.5 }));
  const isDago = (s: Seg) => isDagoName(s.n) && BIG_ROADS.has(s.k);
  const fairy: THREE.Matrix4[] = [];
  const lamps: THREE.Matrix4[] = [], classic: THREE.Matrix4[] = [], globes: THREE.Matrix4[] = [], flags: THREE.Matrix4[] = [], paintings: THREE.Matrix4[] = [];
  for (const s of segs) {
    const ry = Math.atan2(s.ux, s.uz);
    if (CAR_ROADS.has(s.k) || s.k === "pedestrian") for (let d = 6; d < s.len - 4; d += s.k === "residential" ? 15 : 12) for (const side of [-1, 1]) {
      if (side === s.mid || rand() < (BIG_ROADS.has(s.k) ? 0.12 : 0.35)) continue;
      const [x, z] = along(s, d + side * 3, side, s.w / 2 + 2.6);
      if (freeSpot(x, z, 0.6)) trees.push({ x, z, s: BIG_ROADS.has(s.k) ? 1.1 + rand() * 0.6 : 0.8 + rand() * 0.4 });
    }
    if (BIG_ROADS.has(s.k) || isBraga(s)) for (let d = 10; d < s.len - 4; d += 24) {
      const side = s.mid ? -s.mid : (Math.floor(d / 24) % 2) * 2 - 1, [x, z] = along(s, d, side, s.w / 2 + 1.85);
      if (freeSpot(x, z, 0.2)) (heritage(x, z) || isDago(s) || isBraga(s) || /Otto Iskandar|Merdeka|Perintis Kemerdekaan|Diponegoro|Riau|Asia Afrika|Sudirman/.test(s.n) ? classic : lamps).push(place(x, 0, z, ry + (side > 0 ? Math.PI / 2 : -Math.PI / 2)));
    }
    if (s.n === "Jalan Asia Afrika") for (let d = 5; d < s.len - 3; d += 9) for (const side of [-1, 1]) {
      const [x, z] = along(s, d, side, s.w / 2 + 0.75);
      if (!freeSpot(x, z, 0.3)) continue;
      if (Math.floor(d / 9) % 2) globes.push(place(x, 0, z, 0)); else flags.push(place(x, 0, z, ry));
    }
    if (isDago(s)) for (let d = 2; d < s.len - 2; d += 9) for (const side of [-1, 1]) {
      if (side === s.mid) continue;
      const [x, z] = along(s, d, side, s.w / 2 + 2.4);
      if (!onRoad(x, z, 0) && !insideBuilding(x, z)) trees.push({ x, z, s: 1.5 + rand() * 0.5 });
      for (let k = 0; k < 5; k++) { const [lx, lz] = along(s, d + k * 1.8, side, s.w / 2 + 2.2); fairy.push(place(lx, 5.4 - Math.sin((k / 5) * Math.PI) * 0.6, lz, 0)); }
    }
    if (isBraga(s)) for (let d = 3; d < s.len - 2; d += 2.2) {
      const side = rand() < 0.5 ? -1 : 1, [x, z] = along(s, d, side, s.w / 2 + 2.2);
      if (rand() < 0.55 && freeSpot(x, z, 0.3)) paintings.push(place(x, 0.7, z, ry + (side > 0 ? -Math.PI / 2 : Math.PI / 2), 0.8 + rand() * 0.5, 0.7 + rand() * 0.6, 1));
    }
  }
  // Jl. Merdeka: a clipped hedge behind black railings, all along the median.
  const hedges: THREE.Matrix4[] = [];
  for (const s of segs) {
    if (s.n !== "Jalan Merdeka" || !s.gap || s.mid! < 0 || Math.abs(s.ax - 240) > 12) continue;
    const n = Math.max(1, Math.round(s.len / 3));
    for (let k = 0; k < n; k++) { const [x, z] = along(s, (k + 0.5) * s.len / n, s.mid!, (s.w + s.gap) / 2); if (!onRoad(x, z, 0.9) && !onZebra(x - s.w / 2 - 1, z)) hedges.push(place(x, 0.2, z, Math.atan2(s.ux, s.uz), 1).scale(new THREE.Vector3(1, 1, s.len / n / 3))); }
  }
  // Dago's median: a wrought-iron lamp every 22 m with flower tubs between them.
  const medianLamps: THREE.Matrix4[] = [], tubs: THREE.Matrix4[] = [];
  let walked = 0;
  for (const s of segs) {
    if (!isDago(s) || !s.mid || s.uz * s.mid >= 0) continue; // one carriageway dresses it for both
    const atEnd = (d: number) => [[idAt(s.ax, s.az), d], [idAt(s.bx, s.bz), s.len - d]].some(([id, far]) => id !== undefined && nodes[id].deg >= 3 && far! < nodeW[id] / 2 + 3.2);
    for (let k = Math.ceil(walked / 5.5); k * 5.5 < walked + s.len; k++) {
      const d = k * 5.5 - walked, [x, z] = along(s, d, s.mid, (s.w + s.gap!) / 2);
      if (!onRoad(x, z, 1.1) && !atEnd(d)) (k % 4 ? tubs : medianLamps).push(place(x, MEDIAN, z, Math.atan2(s.ux, s.uz)));
    }
    walked += s.len;
  }
  // Shade for the parks.
  for (const g of data.green) {
    if (g.p.length < 3 || /pitch/.test(g.k) || g.n.startsWith("Alun")) continue;
    const bb = bounds(g.p), area = polyArea(g.p), [cx, cz] = centre(g.p), open = /Cikapayang Dago/.test(g.n) ? 21 : STATUES[g.n] ? 9 : Math.min(13, Math.sqrt(area) * 0.2 + 2);
    for (let k = Math.min(mobile ? 50 : 220, area / (/Gasibu|Perjuangan|Tegalega/.test(g.n) ? 420 : 85)); k > 0; k--) {
      const x = bb.x0 + rand() * (bb.x1 - bb.x0), z = bb.z0 + rand() * (bb.z1 - bb.z0);
      if (Math.hypot(x - cx, z - cz) > open && pointInPoly(x, z, g.p) && freeSpot(x, z, 1)) trees.push({ x, z, s: 1 + rand() * 0.7 });
    }
  }
  // Every candidate tree is kept; the instanced meshes show the ones around the rider.
  const treeCap = mobile ? 420 : 2600, treeGrid = new Grid<number>(100);
  for (const t of trees) if (t.x > 242 && t.x < 262 && Math.abs(t.z + 1100) < 25) t.s = 0; // the forecourt of Bandung Indah Plaza is open
  trees.forEach((t, k) => treeGrid.add(k, t.x, t.z, t.x, t.z));
  const treeRot = trees.map(() => rand() * 6), treeH = trees.map(() => 0.9 + rand() * 0.25);
  const treeCol = trees.map(() => C(rand() < 0.015 ? "#a98bd0" : rand() < 0.02 ? "#e07a4c" : pick(["#6f9a4a", "#7fa653", "#5f8c42", "#8db05c", "#588540", "#97b765"])).multiplyScalar(0.92 + rand() * 0.24));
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
  const canopy = (detail: number) => mergeGeometries(CANOPY.map(([x, y, z, r]) => { const g = new THREE.IcosahedronGeometry(r, detail), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.5, uv.getY(i) * r * 0.8); return g.scale(1, 0.62, 1).translate(x, y, z); }))!;
  // Leaves: a sprig texture on many small cards for the nearest trees, the same foliage as a dense tile for the rest.
  const leafTex = (dense: boolean) => {
    const size = mobile ? 256 : 512, t = canvasTex(size, size, g => {
      const u = size / 256, r = mulberry32(dense ? 5 : 9);
      if (dense) { g.fillStyle = "#4b5a40"; g.fillRect(0, 0, size, size); }
      const leaf = (x: number, y: number, a: number, l: number, v: number) => {
        g.save(); g.translate(x * u, y * u); g.rotate(a); g.scale(u, u);
        g.fillStyle = `rgb(${v * 0.9},${v},${v * 0.68})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.3, -l * 0.42, l, 0); g.quadraticCurveTo(l * 0.3, l * 0.42, 0, 0); g.fill();
        g.fillStyle = `rgba(20,40,10,.2)`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.3, l * 0.42, l, 0); g.lineTo(0, 0); g.fill();
        g.strokeStyle = `rgba(240,250,200,.4)`; g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.95, 0); g.stroke(); g.restore();
      };
      if (dense) for (let i = 0; i < 520; i++) for (const ox of [0]) leaf(r() * 276 - 10 + ox, r() * 276 - 10, r() * 6.28, 17 + r() * 12, 120 + (i / 520) * 125);
      // A sprig: twigs fanning from the middle, leaves in pairs along them, thinning at the rim.
      else for (let k = 0; k < 17; k++) {
        const a = k / 17 * 6.28 + r() * 0.3, len = 78 + r() * 36; g.strokeStyle = "#6a5a40"; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(128 * u, 128 * u); g.lineTo((128 + Math.cos(a) * len) * u, (128 + Math.sin(a) * len) * u); g.stroke();
        for (let d = 10; d < len; d += 10) for (const side of [-1, 1]) leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + side * (0.75 + r() * 0.35), 23 + r() * 9, 145 + r() * 95);
        leaf(128 + Math.cos(a) * len * 0.92, 128 + Math.sin(a) * len * 0.92, a, 24, 235);
      }
    }, dense);
    return t;
  };
  const crownMat = new THREE.MeshStandardMaterial({ map: leafTex(true), roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex(false), alphaTest: 0.36, side: THREE.DoubleSide, vertexColors: true, roughness: 0.82 });
  patchLight(crownMat, SSS);
  const canopyLight=crownMat.onBeforeCompile;
  const wind={value:0};
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const breezy=(m:THREE.MeshStandardMaterial,cards:boolean)=>{
    m.customProgramCacheKey=()=>"canopy"+cards;
    m.onBeforeCompile=(shader, renderer)=>{
      canopyLight.call(crownMat,shader,renderer);
      shader.uniforms.uBreeze=wind;
      shader.vertexShader="uniform float uBreeze;\n"+shader.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float phase=instanceMatrix[3].x*.22+instanceMatrix[3].z*.19;
        transformed.x+=.032*max(position.y-3.,0.)*sin(uBreeze+phase+position.z*.42);
        transformed.y+=.065*sin(phase+position.x*2.+uBreeze*1.6);
        ${cards?"transformed+=.035*sin(uBreeze*3.1+position.zxy*3.+phase);":""}
      `);
      // Cards are lit by the crown's rounded normal on both faces, so they read as one mass of leaves.
      if(cards)shader.fragmentShader=shader.fragmentShader.replace("#include <normal_fragment_maps>","normal = normalize(vNormal);");
    };
  };
  breezy(crownMat,false); breezy(leafMat,true);
  /** Foliage cards scattered over every branch mass, shaded darker underneath and inside. */
  const foliage=(per:number,size:number)=>{
    const r=mulberry32(77), parts:THREE.BufferGeometry[]=[], n=new THREE.Vector3(), c=new THREE.Vector3(), turn=new THREE.Quaternion(), face=new THREE.Vector3(0,0,1);
    for(const [x,y,z,rad] of CANOPY) for(let i=0;i<per;i++){
      const v=1-2*(i+.5)/per, a=i*2.39996+x, h=Math.sqrt(1-v*v); n.set(Math.cos(a)*h,v,Math.sin(a)*h);
      if(n.y<-.72)continue;
      const reach=rad*(.74+r()*.24); c.set(x+n.x*reach,y+n.y*reach*.62,z+n.z*reach);
      const s=size*(.8+r()*.5), g=new THREE.PlaneGeometry(s,s).rotateZ(r()*6.28);
      turn.setFromUnitVectors(face,n.clone().add(new THREE.Vector3(r()-.5,r()-.2,r()-.5)).normalize());
      g.applyQuaternion(turn).translate(c.x,c.y,c.z);
      const nor=g.attributes.normal as THREE.BufferAttribute, shade=.5+.5*THREE.MathUtils.smoothstep(c.y,4.6,8.2)+r()*.14, col=new Float32Array(12).fill(shade);
      const out=new THREE.Vector3(c.x*.5+n.x,c.y-5.2+n.y,c.z*.5+n.z).normalize(); for(let k=0;k<4;k++)nor.setXYZ(k,out.x,out.y,out.z);
      g.setAttribute("color",new THREE.BufferAttribute(col,3)); parts.push(g);
    }
    const g=mergeGeometries(parts)!; parts.forEach(p=>p.dispose()); return g;
  };
  const crown = new THREE.InstancedMesh(canopy(0), crownMat, treeCap);
  // LOD: the nearest trees are real leaves over a smaller dark core; the rest are solid foliage.
  const NEAR_CAP = mobile ? 34 : 230, NEAR = mobile ? 42 : 85, crownNear = new THREE.InstancedMesh(foliage(mobile ? 17 : 34, mobile ? 2.3 : 1.85), leafMat, NEAR_CAP);
  const core = new THREE.InstancedMesh(canopy(0).scale(0.8, 0.84, 0.8).translate(0, 1.05, 0), crownMat, NEAR_CAP); core.count = 0; const coreCol = new THREE.Color();
  crownNear.count = 0;
  const treeM: (THREE.Matrix4 | undefined)[] = [];
  const treeMat = (k: number) => (treeM[k] ??= place(trees[k].x, 0, trees[k].z, treeRot[k], trees[k].s, trees[k].s * treeH[k], trees[k].s));
  let treeAt = { x: Infinity, z: Infinity, yaw: 0 };
  const refreshTrees = () => {
    // Only the trees in front of the camera and those close enough to shade the view are drawn.
    const e = camera.matrixWorld.elements, yaw = Math.atan2(-e[8], -e[10]), fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (Math.abs(treeAt.x - car.x) < 12 && Math.abs(treeAt.z - car.z) < 12 && Math.cos(treeAt.yaw - yaw) > 0.96) return;
    treeAt = { x: car.x, z: car.z, yaw };
    let n = 0, nn = 0;
    for (let ring = 0; ring <= 5 && n < treeCap; ring++) for (let i = -ring; i <= ring && n < treeCap; i++) for (let j = -ring; j <= ring && n < treeCap; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      for (const k of treeGrid.at(car.x + i * 100, car.z + j * 100)) {
        if (n >= treeCap) break;
        const t = trees[k], dx = t.x - car.x, dz = t.z - car.z; if (dx * fx + dz * fz < Math.hypot(dx, dz) * (mobile ? 0.5 : 0.35) && Math.hypot(dx, dz) > (mobile ? 40 : 90)) continue;
        const mm = treeMat(k);
        trunk.setMatrixAt(n, mm);
        if (nn < NEAR_CAP && Math.abs(t.x - car.x) < NEAR && Math.abs(t.z - car.z) < NEAR) { crownNear.setMatrixAt(nn, mm); crownNear.setColorAt(nn, treeCol[k]); core.setMatrixAt(nn, mm); core.setColorAt(nn, coreCol.copy(treeCol[k]).multiplyScalar(0.45)); nn++; }
        else { crown.setMatrixAt(n - nn, mm); crown.setColorAt(n - nn, treeCol[k]); }
        n++;
      }
    }
    trunk.count = n; crown.count = n - nn; crownNear.count = core.count = nn;
    core.instanceMatrix.needsUpdate = true; if (core.instanceColor) core.instanceColor.needsUpdate = true; core.computeBoundingSphere();
    crownNear.instanceMatrix.needsUpdate = true; if (crownNear.instanceColor) crownNear.instanceColor.needsUpdate = true; crownNear.computeBoundingSphere();
    trunk.instanceMatrix.needsUpdate = crown.instanceMatrix.needsUpdate = true;
    if (crown.instanceColor) crown.instanceColor.needsUpdate = true;
    trunk.computeBoundingSphere(); crown.computeBoundingSphere();
  };
  trunk.castShadow = crown.castShadow = crownNear.castShadow = true; crown.receiveShadow = crownNear.receiveShadow = true;
  scene.add(trunk, crown, crownNear, core);
  trunk.frustumCulled = crown.frustumCulled = false;

  const poleMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", roughness: 0.6, metalness: 0.4 });
  const headMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", emissive: C("#ffd59a"), emissiveIntensity: 0 });
  const deckLamps = flyovers.lamps.map(l => place(l.x, l.y, l.z, l.ry)), poles = [...lamps, ...deckLamps];
  inst(new THREE.CylinderGeometry(0.08, 0.12, 6.5, 6).translate(0, 3.25, 0), poleMat, poles, true);
  inst(new THREE.BoxGeometry(0.1, 0.1, 1.8).translate(0, 6.4, 0.9), poleMat, poles);
  inst(new THREE.BoxGeometry(0.5, 0.16, 0.7).translate(0, 6.3, 1.7), headMat, poles);
  const poolMat = new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  inst(new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2).translate(0, 0.07, 2.4), poolMat, lamps);
  inst(new THREE.PlaneGeometry(7, 12).rotateX(-Math.PI / 2).translate(0, -0.82, 3.8), poolMat, deckLamps);
  const cone = lightCone(3, 6.1); // lit air under every street lamp at night
  inst(cone.geometry.translate(0, 6.2, 1.7), cone.material, poles, false, VIEW.small);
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
  inst(merge([box(0.8, 0.75, 3, 0, 0.38, 0, "#3f7434"), box(0.66, 0.12, 2.9, 0, 0.8, 0, "#5b9646"), ...[-1, 1].flatMap(e => [...[0.35, 0.95].map(y => box(0.05, 0.05, 3, e * 0.72, y, 0, "#17191b")), ...[-1.4, -0.7, 0, 0.7].map(z => box(0.06, 1.1, 0.06, e * 0.72, 0.5, z, "#17191b"))])]), propMat, hedges, true);
  const ornate = medianLamp();
  inst(merge(ornate.iron), propMat, medianLamps, true); inst(merge(ornate.glass), globeMat, medianLamps); inst(merge(planter()), propMat, tubs, true);
  inst(new THREE.PlaneGeometry(17, 15).rotateX(-Math.PI / 2).translate(0, 0.03, 0), poolMat, medianLamps);
  // Jl. Asia Afrika: the stone globes and flags of the Asian-African Conference nations.
  // The granite balls along the kerb, each engraved with a country of the 1955 conference.
  const NATIONS = ["INDONESIA", "INDIA", "MESIR", "BURMA", "PAKISTAN", "SRI LANKA", "JEPANG", "GHANA"].slice(0, mobile ? 4 : 8);
  const granite = (name: string) => canvasTex(512, 256, g => { const r = mulberry32(name.length * 7); g.fillStyle = "#a3a19c"; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .55 ? "35,35,37" : "240,238,232"},${r() * .5})`; g.fillRect(r() * 512, r() * 256, 1.8, 1.8); } g.fillStyle = "#e9a51c"; g.font = "800 34px Arial, sans-serif"; g.textAlign = "center"; for (const x of [128, 384]) g.fillText(name, x, 140, 190); }, false);
  NATIONS.forEach((name, k) => inst(new THREE.SphereGeometry(0.44, 20, 14).translate(0, 0.44 + CURB, 0), new THREE.MeshStandardMaterial({ map: granite(name), roughness: 0.5 }), globes.filter((_, i) => i % NATIONS.length === k), true));
  inst(new THREE.CylinderGeometry(0.04, 0.05, 7, 6).translate(0, 3.5, 0), poleMat, flags);
  const flagMesh = inst(new THREE.PlaneGeometry(1.4, 0.9).translate(0.72, 6.4, 0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags);
  const FLAG_C = ["#e74c3c", "#2ecc71", "#f1c40f", "#3498db", "#ffffff", "#c0392b", "#16a085", "#e67e22"];
  flags.forEach((_, k) => flagMesh.setColorAt(k, C(FLAG_C[k % FLAG_C.length])));
  // Dago: warm string lights in the trees along Jl. Ir. H. Juanda.
  const fairyMesh = inst(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ toneMapped: false }), fairy);
  const FAIRY = ["#ffd27a", "#ffb35c", "#fff0c4", "#ff8fa3", "#ffd27a"];
  fairy.forEach((_, k) => fairyMesh.setColorAt(k, C(FAIRY[k % FAIRY.length]).multiplyScalar(2.2)));
  // The DAGO letters at Taman Cikapayang, at the back of their round plaza, read from Jl. Ir. H. Djuanda.
  const cikapayang = data.green.find(g => g.n === "Taman Cikapayang Dago");
  if (cikapayang) {
    const [cx, cz] = centre(cikapayang.p), road = nearestSegWhere(cx, cz, isDago), to = road ? segDist(cx, cz, road) : { px: cx + 1, pz: cz }, ry = Math.atan2(to.px - cx, to.pz - cz);
    const letters = new THREE.Mesh(merge(dagoLetters()), propMat); letters.castShadow = letters.receiveShadow = true;
    letters.position.set(cx - Math.sin(ry) * 9, 0, cz - Math.cos(ry) * 9); letters.rotation.y = ry; scene.add(letters); track(letters, cx, cz, 520);
  }
  // Parks: paving, hedges, benches, lamps and flower beds, built with the streets around them.
  const pitches = data.green.filter(g => /pitch/.test(g.k) && g.p.length > 2);
  const parkName = (n: string) => n.replace(/^RTH Sempadan Jalan /, "").replace(/ Kota Bandung$| Bandung$/, "").toUpperCase();
  for (const g of data.green) {
    if (g.p.length < 3 || g.n.startsWith("Alun")) continue;
    const [cx, cz] = centre(g.p), own = /pitch/.test(g.k), letters = g === cikapayang;
    if (inBounds(cx, cz)) queue(cx, cz, () => {
      const ok = (x: number, z: number) => !onRoad(x, z, 0.9) && !insideBuilding(x, z) && !(letters && Math.hypot(x - cx, z - cz) < 15) && (own || !pitches.some(t => Math.abs(t.p[0][0] - x) < 120 && pointInPoly(x, z, t.p)));
      const { parts, lamps: posts } = parkParts(g.p, g.n, g.k, { ok, rnd: mulberry32(Math.round(cx * 7 + cz)), mobile });
      const show = (m: THREE.Object3D, far: number) => { scene.add(m); track(m, cx, cz, far); m.visible = Math.abs(cx - car.x) < far && Math.abs(cz - car.z) < far; };
      for (const [x, z] of posts) parts.push(cyl(0.05, 0.08, 3.4, x, 1.7, z, IRON, 6), cyl(0.2, 0.12, 0.12, x, 3.42, z, IRON, 8));
      if (parts.length) { const m = new THREE.Mesh(merge(parts), propMat); m.castShadow = !mobile; m.receiveShadow = true; show(m, VIEW.props); }
      if (posts.length) show(new THREE.Mesh(merge(posts.map(([x, z]) => colored(new THREE.SphereGeometry(0.24, 10, 8).translate(x, 3.68, z), "#fff3d6"))), globeMat), VIEW.props);
      if (!g.n || own || polyArea(g.p) < 250) return;
      // The name stands at the edge closest to a street.
      let gate: number[] = [], bd = Infinity;
      g.p.forEach(([ax, az], i) => { const [bx, bz] = g.p[(i + 1) % g.p.length], x = (ax + bx) / 2, z = (az + bz) / 2; for (const sg of segGrid.at(x, z)) { const q2 = segDist(x, z, sg), d = q2.d - sg.w / 2; if (d > 1 && d < bd) { bd = d; gate = [x, z, Math.atan2(q2.px - x, q2.pz - z)]; } } });
      if (!gate.length) return;
      const [x, z, ry] = gate, board = new THREE.PlaneGeometry(4.2, 0.8).translate(0, 0, 0.02), sign = new THREE.Mesh(merge([board, board.clone().rotateY(Math.PI)]), new THREE.MeshStandardMaterial({ map: labelTex(parkName(g.n), "#1d5b3a", "#f7f2df", mobile ? 256 : 512, mobile ? 48 : 96), roughness: 0.6 }));
      sign.position.set(x, 1.5, z); sign.rotation.y = ry; show(sign, 160);
    });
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
  // Sate carts: a charcoal trough with real (volumetric) flames, lit for whichever cart is closest.
  const grills: THREE.Vector3[] = [];
  const sate = (hx: number, hz: number, ok: (s: Seg) => boolean) => {
    const sg = nearestSegWhere(hx, hz, ok); if (!sg || segDist(hx, hz, sg).d > 300) return;
    const q2 = segDist(hx, hz, sg), d = THREE.MathUtils.clamp(Math.hypot(q2.px - sg.ax, q2.pz - sg.az), 1.5, Math.max(1.5, sg.len - 1.5)), ry = Math.atan2(sg.ux, sg.uz);
    for (const side of [-1, 1]) {
      const [x, z] = along(sg, d, side, sg.w / 2 + 1.75);
      if (insideBuilding(x, z) || onRoad(x, z, 1.4)) continue;
      const put = (w: number, h: number, l: number, ox: number, y: number, oz: number, c: string) => { const [px, pz] = loc(x, z, ry, ox, oz); props.push(box(w, h, l, px, y, pz, c, ry)); };
      put(.8, .7, 1.9, 0, .5, 0, "#1f6a4a"); put(.84, .06, 1.94, 0, .87, 0, "#d9d2c2"); put(.02, .34, 1.5, -.41, .55, 0, "#f2e3b8"); put(.02, .34, 1.5, .41, .55, 0, "#f2e3b8");
      put(.34, .16, 1.0, 0, .98, .3, "#2a2c30"); put(.28, .02, .94, 0, 1.03, .3, "#ff5a1c"); // glowing charcoal
      for (let k = 0; k < 9; k++) { put(.46, .012, .012, 0, 1.08, -.1 + k * .1, "#c9a26a"); put(.2, .035, .04, 0, 1.09, -.1 + k * .1, "#7a3a1c"); }
      for (const ox of [-.36, .36]) for (const oz of [-.9, .9]) put(.04, 1.5, .04, ox, 1.6, oz, "#8d8a83");
      put(1.15, .07, 2.3, 0, 2.38, 0, "#c0392b"); put(1.17, .2, .03, 0, 2.27, 1.15, "#f5e6c8"); put(1.17, .2, .03, 0, 2.27, -1.15, "#f5e6c8");
      const [gx, gz] = loc(x, z, ry, 0, .3); grills.push(new THREE.Vector3(gx, 1.04, gz));
      return;
    }
  };
  sate(66, 300, s => s.n === "Jalan Asia Afrika"); sate(-130, 300, s => s.n === "Jalan Asia Afrika"); sate(120, 40, s => BIG_ROADS.has(s.k));
  sate(...ll(-6.8945, 107.6129), isDago); sate(...ll(-6.9525, 107.5948), s => s.n.includes("Cibaduyut")); sate(-420, 1500, s => s.n.includes("Otto Iskandar"));
  // Sculptures are anchored to the park polygons, with one merged mesh per site.
  const sights = [
    ...railway.crossings.map(c=>({x:c.x,z:c.z,name:"Pintu KA · "+c.name})),
    {x:-134,z:-398,name:"Viaduct"}
  ];
  /** Monuments nobody walks or rides through. */
  const plinths: { x: number; z: number; r: number }[] = [];
  for (const park of data.green) {
    const build = MONUMENTS[park.n]; if (!build) continue;
    const m = build(), [x, z] = centre(park.p), road = nearestSeg(x, z) ?? nearestSegWhere(x, z, () => true)!, q2 = segDist(x, z, road), g = monumentMesh(m, transitMat);
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(q2.px - x, q2.pz - z); scene.add(g); track(g, x, z, m.far); sights.push({ x, z, name: m.name }); plinths.push({ x, z, r: m.r });
  }
  for (const park of data.green) {
    const art = STATUES[park.n]; if (!art) continue;
    const [cx, cz] = centre(park.p), x = cx + (art.off?.[0] ?? 0), z = cz + (art.off?.[1] ?? 0), road = nearestSeg(x, z) ?? nearestSegWhere(x, z, () => true)!, q2 = segDist(x, z, road);
    const statue = new THREE.Group(), body = new THREE.Mesh(merge(art.parts()), transitMat); body.castShadow = body.receiveShadow = true; statue.add(body);
    transitSign(statue, art.label, 2.5, 0.75, "#303835"); statue.children[1].position.z = 2.3;
    statue.position.set(x, 0, z); statue.rotation.y = Math.atan2(q2.px - x, q2.pz - z); scene.add(statue); track(statue, x, z, 420);
    sights.push({ x, z, name: art.name });
  }
  // Taman Tegallega: the Bandung Lautan Api monument and the Metro Jabar Trans stop beside the park.
  const teg = data.green.find(g => g.n === "Taman Tegalega");
  if (teg) {
    const [cx, cz] = centroid(teg.p);
    props.push(box(9, 1, 9, cx, 0.5, cz, "#cfc8bb"), box(6, 0.6, 6, cx, 1.3, cz, "#b9ad96"),
      colored(new THREE.CylinderGeometry(0.25, 2.4, 38, 4).translate(cx, 20, cz), "#8b3a2b"),
      colored(new THREE.CylinderGeometry(0.2, 1.5, 26, 4).rotateY(0.8).translate(cx + 1.6, 14, cz + 0.8), "#b04a2c"),
      colored(new THREE.CylinderGeometry(0.2, 1.3, 20, 4).rotateY(0.4).translate(cx - 1.4, 11, cz - 1), "#c2562f"));
  }
  // Jl. Braga: paintings for sale leaning along the pavement.
  const paintMesh = inst(new THREE.BoxGeometry(1, 1, 0.05), new THREE.MeshStandardMaterial({ roughness: 0.6 }), paintings);
  const PAINT_C = ["#d35400", "#2980b9", "#27ae60", "#8e44ad", "#f1c40f", "#c0392b", "#16a085", "#2c3e50", "#e67e22", "#ecf0f1"];
  paintings.forEach((_, k) => paintMesh.setColorAt(k, C(pick(PAINT_C))));
  createStation({ mobile, mat: propMat, add: (m, x, z, far) => { scene.add(m); track(m, x, z, far); } });
  sights.push({ x: -660, z: -400, name: "Stasiun Bandung" });
  // ---------- pavements as places: where one can walk, stand, sell or wait for a bus ----------
  /** On the carriageway of any street that carries cars (or on the tracks). */
  const onCarriageway = (x: number, z: number, pad = 0.1) => segGrid.at(x, z).some(s => CAR_ROADS.has(s.k) && segDist(x, z, s).d < s.w / 2 + pad) || railway.near(x, z, 8);
  const walkCache = new Map<Seg, [[number, number][], [number, number][]]>();
  /** Stretches of the pavement on one side of a street that are clear of carriageways, tracks and buildings. */
  const walkSpans = (s: Seg, side: number) => {
    let c = walkCache.get(s);
    if (!c) { const f = (sd: number) => sd === s.mid ? [] : spans(s.len, 1, d => [0.35, 1.6, 2.1].every(o => { const [x, z] = along(s, d, sd, s.w / 2 + o); return !onCarriageway(x, z) && !insideBuilding(x, z) && !underDeck(x, z, -0.5) && !plinths.some(p => Math.hypot(p.x - x, p.z - z) < p.r + 0.4); })); walkCache.set(s, (c = [f(-1), f(1)])); }
    return c[side < 0 ? 0 : 1];
  };
  /** Things standing on the pavement: people pass them on the kerb side, riders cannot ride through them. */
  type Solid = { x: number; z: number; r: number; d: number; side: number; s: Seg };
  const solids = new Grid<Solid>(8), segSolids = new Map<Seg, Solid[]>();
  const addSolid = (o: Solid) => { solids.add(o, o.x - 3, o.z - 3, o.x + 3, o.z + 3); const l = segSolids.get(o.s); if (l) l.push(o); else segSolids.set(o.s, [o]); };
  const hitsSolid = (x: number, z: number, r: number) => plinths.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r) || solids.at(x, z).some(o => Math.hypot(o.x - x, o.z - z) < o.r + r);
  // Bus stops exactly where OpenStreetMap has them; only the ones tagged with a shelter get a roof.
  const stopArt: THREE.MeshStandardMaterial[] = [];
  /** A kerb where buses call: the kerb point, the street it is on, and which way the buses there travel. */
  type Halt = { x: number; z: number; s: Seg; d: number; side: number; h: number; roof: boolean; crew: Ped[] };
  const halts: Halt[] = [], haltGrid = new Grid<Halt>(40);

  for (const [sx, sz, name, kind] of survey.stops as [number, number, string, number][]) {
    if (!inBounds(sx, sz)) continue;
    let s: Seg | null = null, bd = 22; for (const c of segGrid.at(sx, sz)) if (BIG_ROADS.has(c.k)) { const d = segDist(sx, sz, c).d; if (d < bd) { bd = d; s = c; } }
    if (!s) continue;
    const lat = (sx - s.ax) * -s.uz + (sz - s.az) * s.ux, one = Math.sign(data.roads[s.road].o), side = Math.abs(lat) > 1.2 ? Math.sign(lat) : one > 0 ? -1 : one < 0 ? 1 : -1, want = (sx - s.ax) * s.ux + (sz - s.az) * s.uz, half = kind > 1 ? 3.6 : 0.4;
    // Slide along the kerb to the nearest free stretch of the same pavement.
    let best: { s: Seg; d: number } | null = null, off = 26;
    for (const c of [s, ...segGrid.at(sx, sz).filter(c => c !== s && c.n === s!.n && c.ux * s!.ux + c.uz * s!.uz > 0.9)]) for (const [a, b] of walkSpans(c, side)) { if (b - a < half * 2) continue; const w = c === s ? want : (sx - c.ax) * c.ux + (sz - c.az) * c.uz, d = Math.max(a + half, Math.min(b - half, w)); if (Math.abs(d - w) < off) { off = Math.abs(d - w); best = { s: c, d }; } }
    if (!best) continue;
    const { s: on, d } = best, [x, z] = along(on, d, side, on.w / 2 + (kind > 1 ? 1.62 : 0.5)); if (hitsSolid(x, z, 3)) continue;
    if (kind > 1) for (const o of [-2, 0, 2]) { const [px, pz] = along(on, d + o, side, on.w / 2 + 1.75); addSolid({ x: px, z: pz, r: 0.9, d: d + o, side, s: on }); }

    // Traffic keeps left, so only stops on the left of their lane can be served.
    if (one === 0 || -one === side) { const [kx, kz] = along(on, d, side, on.w / 2), halt: Halt = { x: kx, z: kz, s: on, d, side, h: Math.atan2(on.ux * -side, on.uz * -side), roof: kind > 1, crew: [] }; halts.push(halt); haltGrid.add(halt, kx - 40, kz - 40, kx + 40, kz + 40); }
    queue(x, z, () => {
      const { group, art } = busStop(name, kind, propMat); group.position.set(x, CURB, z); group.rotation.y = Math.atan2(on.ux, on.uz) + (side < 0 ? Math.PI : 0); // local +x must look at the road
      stopArt.push(art); scene.add(group); track(group, x, z, kind > 1 ? VIEW.props : VIEW.small);
    });
  }
  // Vendors on the streets that are known for them, each with a seller and a couple of customers.
  const carts: Solid[] = [], vendor = createVendors(propMat);
  VENDOR_SPOTS.forEach((spot, si) => {
    const list = segs.filter(s => spot.street.test(s.n) && s.len > 5 && Math.hypot((s.ax + s.bx) / 2 - spot.x, (s.az + s.bz) / 2 - spot.z) < spot.r).sort((a, b) => Math.hypot(a.ax - spot.x, a.az - spot.z) - Math.hypot(b.ax - spot.x, b.az - spot.z));
    let n = 0;
    for (const s of list) for (const side of [-1, 1]) for (const [a, b] of walkSpans(s, side)) for (let d = a + 2; d < b - 2 && n < spot.n; d += spot.gap) {
      const [x, z] = along(s, d, side, s.w / 2 + 1.95); if (carts.some(c => Math.hypot(c.x - x, c.z - z) < spot.gap * 0.8) || [-1.4, 0, 1.4].some(o => { const [px, pz] = along(s, d + o, side, s.w / 2 + 2); return hitsSolid(px, pz, 1.2) || insideBuilding(px, pz); })) continue;
      const cart = { x, z, r: 0.95, d, side, s }, kind = si * 5 + n * 7; n++; carts.push(cart); addSolid(cart);
      queue(x, z, () => { const g = vendor(kind); g.position.set(x, CURB, z); g.rotation.y = Math.atan2(s.ux, s.uz) + (side < 0 ? Math.PI : 0); scene.add(g); track(g, x, z, VIEW.props * 0.7); });
    }
  });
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

  // Traffic lights at the surveyed junctions. Each approach has the usual Bandung mast on its left kerb: one head at
  // eye level, one on the arm over the lanes, and a countdown. Opposite approaches share a phase; junctions are out of step.
  const heads = signals.filter(a => a.in).map(a => {
    const off = a.w / 2 + 0.75, b = STOP + 0.2, x = a.x - a.dx * b + a.dz * off, z = a.z - a.dz * b - a.dx * off, reach = Math.min(6.2, (a.out ? a.w * 0.25 : a.w * 0.45) + 0.75);
    return { a, x, z, m: place(x, 0, z, Math.atan2(-a.dx, -a.dz)), reach, state: "" };
  }).filter(h => !insideBuilding(h.x, h.z));
  // Local +z looks at the waiting traffic; the arm reaches over the road, which is on local -x.
  const headBox = (x: number, y: number) => [box(0.44, 1.3, 0.24, x, y, 0, "#17191c"), box(0.62, 1.48, 0.03, x, y, -0.13, "#101214"), box(0.66, 1.52, 0.015, x, y, -0.15, "#e9e5d6"), ...[0.4, 0, -0.4].map(d => colored(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 12, 1, true, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(x, y + d, 0.22), "#0c0d0f"))];
  inst(merge([cyl(0.1, 0.13, 6.2, 0, 3.1, 0, "#8f979c", 10), cyl(0.22, 0.24, 0.3, 0, 0.15, 0, "#6d7377", 10), ...headBox(0, 3.1), ...[0.5, 1.1, 1.7].map(y => cyl(0.136, 0.136, 0.3, 0, y, 0, "#e9b21c")), ...[0.8, 1.4].map(y => cyl(0.135, 0.135, 0.3, 0, y, 0, "#1b1c1e")), box(0.5, 0.8, 0.3, 0.05, 1.5, -0.3, "#c9ccca")]), propMat, heads.map(h => h.m), true);
  inst(merge([cyl(0.05, 0.08, 1, 0, 0, 0, "#8f979c", 8).rotateZ(Math.PI / 2).translate(-0.5, 6.05, 0)]), propMat, heads.map(h => h.m.clone().multiply(new THREE.Matrix4().makeScale(h.reach + 0.35, 1, 1))));
  const over = heads.map(h => h.m.clone().multiply(new THREE.Matrix4().makeTranslation(-h.reach, 0, 0)));
  inst(merge([...headBox(0, 5.75), box(0.95, 0.62, 0.12, 0.95, 5.75, 0, "#111315")]), propMat, over, true);
  // "Belok kiri langsung" hangs from every second mast.
  const leftSign = new THREE.MeshStandardMaterial({ roughness: 0.5, map: canvasTex(256, 192, g => { g.fillStyle = "#1554a3"; g.fillRect(0, 0, 256, 192); g.strokeStyle = "#fff"; g.lineWidth = 7; g.strokeRect(8, 8, 240, 176); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "800 34px Arial, sans-serif"; g.fillText("BELOK KIRI", 128, 62); g.fillText("LANGSUNG", 128, 102); g.beginPath(); g.moveTo(52, 146); g.lineTo(92, 120); g.lineTo(92, 136); g.lineTo(204, 136); g.lineTo(204, 156); g.lineTo(92, 156); g.lineTo(92, 172); g.fill(); }, false) });
  inst(new THREE.PlaneGeometry(0.9, 0.68).translate(0, 4.35, 0.14), leftSign, heads.filter((_, k) => k % 2 === 0).map(h => h.m));
  const lampColors = ["#ff2a1f", "#ffb000", "#19e05a"];
  const lamp3 = new THREE.MeshBasicMaterial({ toneMapped: false }), lampAt = (y: number, k: number) => new THREE.CircleGeometry(0.15, 14).translate(0, y + 0.4 - k * 0.4, 0.13);
  const lightLamps = lampColors.map((_, k) => [inst(lampAt(3.1, k), lamp3, heads.map(h => h.m)), inst(lampAt(5.75, k), lamp3, over)]);
  const CYCLE = 44, GREEN = 18, YELLOW = 3;
  /** Signal shown to phase g of junction id, and the whole seconds until it changes. */
  const lightState = (g: number, id: number): { s: "g" | "y" | "r"; left: number } => {
    const p = (elapsed + 3 + id * 7.3 + (g ? CYCLE / 2 : 0)) % CYCLE;
    return p < GREEN ? { s: "g", left: GREEN - p } : p < GREEN + YELLOW ? { s: "y", left: GREEN + YELLOW - p } : { s: "r", left: CYCLE - p };
  };
  const updateLights = () => {
    let dirty = false;
    heads.forEach((h, k) => {
      if (Math.abs(h.x - car.x) > 420 || Math.abs(h.z - car.z) > 420) return;
      const st = lightState(h.a.g, h.a.id).s; if (st === h.state) return; h.state = st; dirty = true;
      lightLamps.forEach((pair, c) => pair.forEach(m => m.setColorAt(k, C(lampColors[c]).multiplyScalar((st === "r" && c === 0) || (st === "y" && c === 1) || (st === "g" && c === 2) ? 2.2 : 0.1))));
    });
    if (dirty) lightLamps.forEach(pair => pair.forEach(m => m.commit()));
  };
  // Countdown boards: a few planes that follow the nearest masts, with one small texture per number.
  const digits = new Map<string, THREE.Material>(), digit = (n: number, c: string) => { const k = n + c; let m = digits.get(k); if (!m) digits.set(k, (m = new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(96, 64, g => { g.fillStyle = "#0b0c0e"; g.fillRect(0, 0, 96, 64); g.fillStyle = c; g.font = "800 54px 'Courier New', monospace"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(n).padStart(2, "0"), 48, 35); }, false) }))); return m; };
  const boards = Array.from({ length: mobile ? 4 : 10 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.54)); m.visible = false; scene.add(m); return m; });
  const updateBoards = () => {
    const near = heads.filter(h => Math.abs(h.x - car.x) < 90 && Math.abs(h.z - car.z) < 90).sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z));
    boards.forEach((m, k) => {
      const h = near[k]; m.visible = !!h; if (!h) return;
      const st = lightState(h.a.g, h.a.id), ry = Math.atan2(-h.a.dx, -h.a.dz), [x, z] = loc(h.x, h.z, ry, 0.95 - h.reach, 0.07);
      m.position.set(x, 5.75, z); m.rotation.y = ry; m.material = digit(st.s === "y" ? 0 : Math.min(99, Math.ceil(st.left)), st.s === "r" ? "#ff3b2a" : st.s === "y" ? "#ffb000" : "#2cf06a");
    });
  };

  const shopMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: frontSheet(false), emissiveMap: frontSheet(true), emissive: C("#ffffff"), emissiveIntensity: 0, roughness: 0.42, metalness: 0.05 });
  // Occlusion gradient where walls meet the street: cheap ambient occlusion for tiers without GTAO.
  for (const m of [bldMat, herMat, modMat]) patchLight(m, "outgoingLight *= mix(0.62, 1.0, smoothstep(-0.2, 2.6, vFogWorld.y));");
  // Buildings are generated lazily, nearest tile first, within a per-frame time budget; only the tiles
  // around the start are built before the first frame, so phones get into the game much sooner.
  const TILE_VIEW = mobile ? 500 : 900;
  /** Merge one of the tile's material lists per call; returns true when all are done. */
  function finishTile(t: Tile, ms: number, t0: number) {
    if (t.names.length) {
      // One texture per tile holds the boards of all its named buildings.
      const names = t.names.splice(0), W = crisp ? 512 : 256, H = W * 0.1875, rows = Math.ceil(names.length / 2);
      const map = canvasTex(W * 2, H * rows, g => names.forEach((n, k) => {
        const x = k % 2 * W, y = Math.floor(k / 2) * H; g.fillStyle = n.bg ?? ["#1f3a5f", "#7b2d26", "#1e5631", "#2c2c2c", "#6b4f1d", "#f3efe4"][n.text.length % 6]; g.fillRect(x, y, W, H);
        g.fillStyle = n.fg ?? (n.text.length % 6 === 5 ? "#20242a" : "#ffffff"); g.font = `800 ${H * 0.5}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(n.text, x + W / 2, y + H * 0.53, W * 0.92);
      }), false);
      const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: C("#ffffff"), emissiveIntensity: 0, roughness: 0.6 }); signMats.push(mat);
      const m = new THREE.Mesh(merge(names.map((n, k) => {
        const g = new THREE.PlaneGeometry(n.w, n.y ? n.w * 0.1875 : 0.95), uv = g.attributes.uv as THREE.BufferAttribute;
        for (let j = 0; j < uv.count; j++) uv.setXY(j, (k % 2 + uv.getX(j)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(j)) / rows);
        return g.rotateY(n.ry).translate(n.x, n.y ?? 4.5, n.z);
      })), mat);
      scene.add(m); t.meshes.push(m);
    }
    for (const [list, mat] of [[t.b, bldMat], [t.h, herMat], [t.m, modMat], [t.p, propMat], [t.s, shopMat], [t.g, shopSignMat]] as const) {
      // Thousands of parts are joined in small groups, so no single frame pays for a whole tile.
      while (list.length > 400) { if (performance.now() - t0 > ms) return false; list.push(merge(list.splice(0, 400))); }
      if (!list.length) continue;
      if (performance.now() - t0 > ms) return false;
      const m = new THREE.Mesh(merge(list), mat); m.castShadow = TIERS[tier].cast && mat !== shopMat && mat !== shopSignMat; m.receiveShadow = true;
      m.visible = Math.abs(t.x - car.x) < TILE_VIEW && Math.abs(t.z - car.z) < TILE_VIEW; scene.add(m); t.meshes.push(m); list.length = 0;
    }
    for (const m of t.art.splice(0)) { scene.add(m); t.meshes.push(m); } // signs go up once their walls stand
    t.done = true;
    return true;
  }
  /** Work on the nearest unfinished tile within reach for up to `ms`; returns false when nothing is left nearby. */
  function pumpTiles(ms: number, reach = TILE_VIEW + 250) {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      let best: Tile | null = null, bd = Infinity;
      for (const t of tiles.values()) {
        if (t.done || !(t.todo.length || t.streets.length)) continue;
        const d = Math.max(Math.abs(t.x - car.x), Math.abs(t.z - car.z));
        if (d < reach && d < bd) { bd = d; best = t; }
      }
      if (!best) return false;
      while (best.streets.length && performance.now() - t0 < ms) fillStreet(best.streets.pop()!, best);
      // From the street the fronts hide the houses behind them, so phones only fill blocks seen from a flyover.
      if (mobile && !crisp && !best.rows && !(best.x === 200 && best.z === -1000) && !flySegs.some(s => Math.abs(s.ax - best!.x) < 260 && Math.abs(s.az - best!.z) < 260)) best.rows = 34;
      while (!best.streets.length && best.rows < 34 && performance.now() - t0 < ms) fillBlock(best, best.rows++);
      if (best.streets.length || best.rows < 34) return true;
      while (best.next < best.todo.length && performance.now() - t0 < ms) genBuilding(best.todo[best.next++], best);
      if (best.next >= best.todo.length && !finishTile(best, ms, t0)) return true;
    }
    return true;
  }
  const updateTiles = () => {
    for (const t of tiles.values()) {
      // Streets left far behind give their memory back; they are rebuilt on the next visit.
      if (t.done && Math.max(Math.abs(t.x - car.x), Math.abs(t.z - car.z)) > TILE_VIEW * 2.2) {
        for (const m of t.meshes) {
          scene.remove(m); m.geometry.dispose();
          const mat = m.material as THREE.MeshStandardMaterial, own = signMats.indexOf(mat);
          if (own >= 0 && mat !== shopSignMat) { signMats.splice(own, 1); mat.map?.dispose(); mat.dispose(); }
        }
        t.meshes = []; t.next = 0; t.done = false;
      }
      const v = Math.abs(t.x - car.x) < TILE_VIEW && Math.abs(t.z - car.z) < TILE_VIEW; for (const m of t.meshes) m.visible = v; }
    for (const f of farList) f.o.visible = Math.abs(f.x - car.x) < f.far + CHUNK / 2 && Math.abs(f.z - car.z) < f.far + CHUNK / 2;
  };
  const propMesh = new THREE.Mesh(merge(props), propMat); propMesh.castShadow = propMesh.receiveShadow = true; scene.add(propMesh);

  // ---------- people ----------
  o.onProgress(0.72, "Ngumpulkeun jalma-jalma…"); await wait();
  // A pool of walkers lives on the pavements around the rider; `a..b` is the clear stretch each one is on, so nobody
  // ever steps into a carriageway. Standing people (customers, the Alun-alun, tourists) keep their place.
  type Ped = { s: Seg | null; a: number; b: number; d: number; side: number; off: number; lane: number; sp: number; x: number; z: number; ry: number; ox: number; oz: number; fall: number; grow: number; gait: number; /** Bus passengers: walking under their own steam, or aboard and out of sight. */ walk?: boolean; hide?: boolean };
  const peds: Ped[] = [];
  const PED_VIEW = mobile ? 115 : 210, POOL = mobile ? 110 : 400;
  const busy = (s: Seg) => /Asia Afrika|Braga|Dalem Kaum|Otto Iskandar|Cihampelas|Merdeka|Dipatiukur|Lengkong Kecil|juanda|Cibadak|Kepatihan/.test(s.n);
  const stand = (x: number, z: number, ry: number) => { if (!onCarriageway(x, z) && !insideBuilding(x, z)) peds.push({ s: null, a: 0, b: 0, d: 0, side: 0, off: 0, lane: 0, sp: 0, x, z, ry, ox: 0, oz: 0, fall: 0, grow: 1, gait: 0 }); };
  /** Put a walker on a pavement rMin..rMax metres away, only where the change cannot be seen. */
  function sendOut(p: Ped, rMin: number, rMax: number, hidden: boolean) {
    const mate = rand() < 0.35 ? peds[peds.indexOf(p) - 1] : undefined; // some walk side by side
    if (mate?.s && hidden === false) { Object.assign(p, { s: mate.s, a: mate.a, b: mate.b, d: Math.max(mate.a, Math.min(mate.b, mate.d + 0.3)), side: mate.side, sp: mate.sp, lane: mate.lane > 1.3 ? mate.lane - 0.65 : mate.lane + 0.65, grow: 1 }); p.off = p.lane; [p.x, p.z] = along(mate.s, p.d, p.side, mate.s.w / 2 + p.off); return true; }
    for (let t = 0; t < 8; t++) {
      const s = segNear(car.x, car.z, rMin, rMax, c => c.ya === undefined && c.len > 5 && WALK_ROADS.has(c.k)); if (!s) return false;
      if (!busy(s) && rand() < (BIG_ROADS.has(s.k) ? 0.35 : 0.6)) continue;
      const side = rand() < 0.5 ? -1 : 1, list = walkSpans(s, side).filter(([a, b]) => b - a > 4); if (!list.length) continue;
      const [a, b] = pick(list), d = a + rand() * (b - a), wide = BIG_ROADS.has(s.k) ? 1.55 : 0.7, lane = 0.55 + rand() * wide, [x, z] = along(s, d, side, s.w / 2 + lane);
      if (hidden) { const dx = x - camera.position.x, dz = z - camera.position.z, far = Math.hypot(dx, dz); camera.getWorldDirection(gaze); if (far < PED_VIEW * 0.72 && dx * gaze.x + dz * gaze.z > far * 0.2) continue; }
      Object.assign(p, { s, a, b, d, side, lane, off: lane, sp: (rand() < 0.5 ? -1 : 1) * (0.95 + rand() * 0.55), x, z, ox: 0, oz: 0, fall: 0, grow: hidden ? 0 : 1 });
      return true;
    }
    return false;
  }
  /** At the end of a stretch: carry on along the same street if its pavement does, otherwise turn round. */
  function walkOn(p: Ped) {
    const s = p.s!, end = p.sp > 0, ex = end ? s.bx : s.ax, ez = end ? s.bz : s.az, dx = s.ux * Math.sign(p.sp), dz = s.uz * Math.sign(p.sp);
    if ((end ? s.len - p.b : p.a) < 0.1) for (const c of segGrid.at(ex, ez)) {
      if (c === s || c.n !== s.n || Math.abs(c.w - s.w) > 3) continue;
      const fwd2 = Math.hypot(c.ax - ex, c.az - ez) < 0.2, back = Math.hypot(c.bx - ex, c.bz - ez) < 0.2; if (!fwd2 && !back) continue;
      const dir = fwd2 ? 1 : -1; if ((c.ux * dx + c.uz * dz) * dir < 0.6) continue;
      const side = p.side * Math.sign(p.sp) * dir, go = walkSpans(c, side).find(([a, b]) => (fwd2 ? a < 0.1 : b > c.len - 0.1) && b - a > 1); if (!go) continue;
      p.s = c; p.side = side; [p.a, p.b] = go; p.d = fwd2 ? 0 : c.len; p.sp = Math.abs(p.sp) * dir; return;
    }
    p.sp *= -1; p.d = Math.max(p.a, Math.min(p.b, p.d));
  }
  for (let k = 0; k < POOL; k++) { const p: Ped = { s: null, a: 0, b: 0, d: 0, side: 1, off: 1, lane: 1, sp: 1, x: 1e6, z: 1e6, ry: 0, ox: 0, oz: 0, fall: 0, grow: 1, gait: rand() * 6 }; peds.push(p); } // the first frames send them all out
  for (const c of carts) {
    const ry = Math.atan2(c.s.ux, c.s.uz), toRoad = Math.atan2(c.s.uz * c.side, -c.s.ux * c.side), put = (d: number, o: number, face: number) => { const [x, z] = along(c.s, c.d + d, c.side, c.s.w / 2 + o); stand(x, z, face); };
    put(0, 2.75, toRoad); for (let k = 0; k < 1 + rand() * 2.4; k++) put(-1 + k * 0.85, 0.85 + rand() * 0.15, toRoad + Math.PI + (rand() - 0.5) * 0.6); if (rand() < 0.3) put(1.9, 1.5, ry + Math.PI);
  }
  // People waiting at every halte; the hidden half is on the bus and gets off at the next call.
  for (const h of halts) for (let k = 0; k < (h.roof ? 6 : 4); k++) {
    const [x, z] = along(h.s, h.d + [-1.5, 0.9, -0.4, 1.9, -2.3, 2.7][k], h.side, h.s.w / 2 + 0.95 + (k % 2) * 0.35), before = peds.length; stand(x, z, Math.atan2(h.x - x, h.z - z));
    if (peds.length > before) { const p = peds[before]; p.a = x; p.b = z; p.hide = k % 2 > 0; h.crew.push(p); } // a, b: this person's place at the stop
  }
  const alun = data.green.find(g => g.n.startsWith("Alun-Alun"));
  if (alun) {
    const bb = bounds(alun.p);
    for (let k = 0; k < (mobile ? 90 : 300); k++) { const x = bb.x0 + rand() * (bb.x1 - bb.x0), z = bb.z0 + rand() * (bb.z1 - bb.z0); if (pointInPoly(x, z, alun.p)) stand(x, z, rand() * 6.28); }
  }
  // Ghost cosplayers who pose for photos with tourists along Jl. Asia Afrika.
  type Ghost = { x: number; z: number; kind: GhostKind; ph: number; ry: number; mesh?: THREE.Mesh; near: number };
  const ghosts: Ghost[] = [];
  const aaSegs = segs.filter(s => s.n === "Jalan Asia Afrika" && s.len > 8);
  const [jx, jz] = bridge ? [bridge.x, bridge.z] : [0, 0];
  const jpoSegs = [...aaSegs].sort((a, b) => segDist(jx, jz, a).d - segDist(jx, jz, b).d).slice(0, 3);
  for (let k = 0; k < 80 && ghosts.length < (mobile ? 12 : 22) && aaSegs.length; k++) {
    const s = pick(k < 40 && jpo ? jpoSegs : aaSegs), side = rand() < 0.5 ? -1 : 1, d = rand() * s.len, [x, z] = along(s, d, side, s.w / 2 + 2.05);
    if (insideBuilding(x, z) || ghosts.some(g => Math.hypot(g.x - x, g.z - z) < 2.4)) continue;
    ghosts.push({ x, z, kind: GHOSTS[ghosts.length % GHOSTS.length], ph: rand() * 6, near: 0, ry: Math.atan2(s.uz * side, -s.ux * side) });
    for (const o of [-1.5, 1.4, 2.3]) { const [px, pz] = along(s, d + o, side, s.w / 2 + 0.6 + rand() * 0.9); stand(px, pz, Math.atan2(x - px, z - pz)); }
  }
  // Only the people in view distance are drawn. All body parts share one matrix buffer, and the shader swings arms and legs.
  const P = Math.min(peds.length, POOL + (mobile ? 130 : 420)), gaitAttr = new THREE.InstancedBufferAttribute(new Float32Array(P * 2), 2); gaitAttr.setUsage(THREE.DynamicDrawUsage);
  const walking = (m: THREE.MeshStandardMaterial, limb2: string) => { m.customProgramCacheKey = () => "walk" + limb2; m.onBeforeCompile = sh => { sh.vertexShader = "attribute vec2 aGait;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + limb2); }; return m; };
  const LEG = "transformed.z += sign(position.x) * sin(aGait.x) * (0.92 - position.y) * 0.46 * aGait.y; transformed.y += max(0.0, sign(position.x) * cos(aGait.x)) * 0.07 * aGait.y * step(position.y, 0.5);", ARM = "if (abs(position.x) > 0.185 && position.y < 1.4) transformed.z -= sign(position.x) * sin(aGait.x) * (1.4 - position.y) * 0.55 * aGait.y;";
  const pedLegs = new THREE.InstancedMesh(merge([-1, 1].flatMap(s => [colored(new THREE.CylinderGeometry(0.082, 0.058, 0.86, 6).translate(s * 0.085, 0.47, 0), "#2b2f38"), box(0.09, 0.06, 0.22, s * 0.085, 0.03, 0.04, "#17181b")])), walking(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), LEG), P);
  const pedBody = new THREE.InstancedMesh(merge([new THREE.CapsuleGeometry(0.17, 0.3, 2, mobile ? 6 : 9).scale(1.12, 1, 0.74).translate(0, 1.14, 0), ...[-1, 1].map(s => new THREE.CylinderGeometry(0.05, 0.038, 0.58, 5).rotateZ(s * 0.07).translate(s * 0.222, 1.1, 0.01))]), walking(new THREE.MeshStandardMaterial({ roughness: 0.8 }), ARM), P);
  const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), P);
  const pedHair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 1, 1.04).translate(0, 1.615, -0.014), new THREE.MeshStandardMaterial({ roughness: 0.9 }), P);
  const SHIRT = ["#e74c3c", "#2c3e50", "#ecf0f1", "#16a085", "#f39c12", "#8e44ad", "#34495e", "#c0392b", "#2980b9", "#f5f5f5", "#1d1d1f", "#d35400", "#27ae60"];
  const HIJAB = ["#c0392b", "#2c3e50", "#ecf0f1", "#8e44ad", "#d6a2ad", "#16a085", "#e0c9a6", "#34495e"];
  const look3 = peds.map(() => [C(pick(SHIRT)), C(pick(SKIN)), C(rand() < 0.35 ? pick(HIJAB) : "#1a1512")]), height = peds.map(() => 0.9 + rand() * 0.16);
  const drawn = new Int32Array(P).fill(-1); // which person each instance shows
  for (const m of [pedLegs, pedBody, pedHead, pedHair]) { m.castShadow = m === pedBody; m.frustumCulled = false; m.instanceMatrix = pedLegs.instanceMatrix; scene.add(m); } // one shadow caster per person is enough
  pedLegs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pedLegs.geometry.setAttribute("aGait", gaitAttr); pedBody.geometry.setAttribute("aGait", gaitAttr);
  const ghostMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const costumes = new Map<GhostKind, THREE.BufferGeometry>();
  for (const g of ghosts) {
    let geo = costumes.get(g.kind); if (!geo) costumes.set(g.kind, (geo = ghostGeometry(g.kind)));
    const m = new THREE.Mesh(geo, ghostMat); m.position.set(g.x, CURB, g.z); m.rotation.y = g.ry; m.castShadow = m.receiveShadow = true; scene.add(m); track(m, g.x, g.z, 95); g.mesh = m;
  }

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
  /** While rendering a mirror image, skip trees and pedestrians: they cost most and barely show in murky water. */
  function lightMirror(r: Reflector) {
    const draw = r.onBeforeRender;
    r.onBeforeRender = (...a: Parameters<typeof draw>) => {
      const hide = [crown, crownNear, core, trunk, pedLegs, pedBody, pedHead, pedHair];
      for (const m of hide) m.visible = false;
      draw.apply(r, a);
      for (const m of hide) m.visible = true;
    };
  }
  if (puddleMirror) lightMirror(puddleMirror);
  /** Planar reflections exist only on tiers that ask for them; resizing rebuilds the render targets. */
  function setReflections(size: number) {
    for (const f of floods) {
      if (f.refl && (!size || (f.refl.getRenderTarget().width !== size))) { f.mesh.remove(f.refl); f.refl.dispose(); reflectors.splice(reflectors.indexOf(f.refl), 1); f.refl = null; }
      if (size && !f.refl) {
        const r = new Reflector(new THREE.PlaneGeometry(f.w, f.len), { textureWidth: size, textureHeight: size, clipBias: 0.003,
          shader: { name: "FloodWater", uniforms: waterU(), vertexShader: WATER_V, fragmentShader: "#define USE_REFL\n" + WATER_F } });
        r.rotation.x = -Math.PI / 2;
        lightMirror(r);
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
  const begin = o.at ?? { ...START, y: 0 };
  const car = { x: begin.x, y: begin.y, z: begin.z, h: begin.h, v: 0, steer: 0, camH: begin.h, lean: 0, brake: 0 };

  // ---------- traffic ----------
  o.onProgress(0.84, "Ngaramekeun jalan…"); await wait();
  type Ai = { g: THREE.Group; kind: Kind; pos: THREE.Vector3; h: number; speed: number; edge: number; wps: THREE.Vector3[]; r: number; id: number; lane: number; drift: number; stuck: number;
    base: THREE.Vector3; off: number; braking: boolean; mood: number; wait: number; yieldT: number; alarm: number; /** Seconds until the Persib coach comes by again. */ rest: number;
    /** Metro Jabar Trans: the halte being approached or served, seconds spent there, the last one served, and the open door. */ halt?: Halt | null; dwell?: number; served?: Halt; door?: THREE.Object3D; riders?: { p: Ped; on: boolean; at: number }[] };
  const ais: Ai[] = [];
  const allowed = (k: Kind, e: Edge) => k === "bike" ? e.seg.k !== "pedestrian" : k === "brt" || k === "bandros" || k === "persib" || k === "truck" ? BIG_ROADS.has(e.seg.k) : CAR_ROADS.has(e.seg.k);
  const laneOf = (a: Ai, e: Edge) => {
    // `lane` is this driver's habit (0 = kerb side); buses and angkot keep to the kerb, bikes wander in theirs.
    return laneOffset(e.seg.w, roadOneway(e.seg), a.lane) + a.drift;
  };
  const DOOR = 0.46; // the door sits this far behind the middle of the bus
  /** Who gets on and off at this call: everyone aboard for this stop leaves first, then the people waiting board. */
  function openDoors(a: Ai, h: Halt) {
    a.dwell = 0; a.door!.visible = true;
    const off = h.crew.filter(p => p.hide), on = h.crew.filter(p => !p.hide && !p.fall);
    a.riders = [...off.map((p, i) => ({ p, on: false, at: 0.9 + i * 1.1 })), ...on.map((p, i) => ({ p, on: true, at: 1.4 + (off.length + i) * 1.1 }))];
  }
  function closeDoors(a: Ai) {
    for (const { p, on } of a.riders ?? []) { p.walk = false; p.hide = on; p.x = p.a; p.z = p.b; }
    a.door!.visible = false; a.served = a.halt!; a.halt = null; a.riders = [];
  }
  /** Passengers walk between their place at the stop and the door. Returns false once the last one is through. */
  function stepRiders(a: Ai, dt: number) {
    const t = (a.dwell! += dt), dx = a.pos.x + Math.cos(a.h) * 1.45 - Math.sin(a.h) * DOOR, dz = a.pos.z - Math.sin(a.h) * 1.45 - Math.cos(a.h) * DOOR; let busy = t < 4;
    for (const r of a.riders!) {
      const { p } = r; if (t < r.at) { busy = true; continue; }
      if (!p.walk && (r.on ? !p.hide : p.hide)) { p.walk = true; p.hide = false; if (!r.on) { p.x = dx; p.z = dz; p.grow = 1; } }
      if (!p.walk) continue;
      const ex = (r.on ? dx : p.a) - p.x, ez = (r.on ? dz : p.b) - p.z, l = Math.hypot(ex, ez), go = Math.min(l, 1.35 * dt);
      if (l < 0.12) { p.walk = false; p.hide = r.on; if (r.on) { p.x = p.a; p.z = p.b; } else p.ry = Math.atan2(a.halt!.x - p.a, a.halt!.z - p.b); continue; }
      busy = true; p.x += ex / l * go; p.z += ez / l * go; p.gait += go * 4.6; p.ry = lerpAngle(p.ry, Math.atan2(ex, ez), 1 - Math.exp(-dt * 9));
    }
    return busy && t < 20;
  }
  /** Spot the next halte on the left, or keep track of the one being approached: metres left to roll and the sideways shift to its kerb. */
  function callAt(a: Ai) {
    const fx = Math.sin(a.h), fz = Math.cos(a.h), look2 = (h: Halt) => { const dx = h.x - a.pos.x, dz = h.z - a.pos.z; return { ahead: dx * fx + dz * fz + DOOR, left: (h.x - a.base.x) * fz - (h.z - a.base.z) * fx, same: Math.cos(h.h - a.h) }; };
    if (!a.halt) for (const h of haltGrid.at(a.pos.x, a.pos.z)) { if (h === a.served) continue; const q = look2(h); if (q.same > 0.92 && q.ahead > 7 && q.ahead < 36 && q.left > 0.8 && q.left < 9) { a.halt = h; break; } }
    if (!a.halt) return null;
    const q = look2(a.halt); if (q.same < 0.7 || q.ahead > 45 || q.ahead < -4 || q.left < -1) { a.halt = null; return null; }
    return q;
  }
  function pushEdge(a: Ai, ei: number) {
    const e = edges[ei], A = nodes[e.a], B = nodes[e.b], off = laneOf(a, e), lx = e.dz * off, lz = -e.dx * off;
    const start = new THREE.Vector3(A.x + lx, A.y, A.z + lz), end = new THREE.Vector3(B.x + lx, B.y, B.z + lz);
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
    if (a.door) { if (a.halt && a.door.visible) closeDoors(a); a.halt = null; a.served = undefined; }
    // Half of the buses start on a street with a halte ahead of them, so there is usually one to see.
    if (a.kind === "brt" && rand() < 0.6) {
      const near2 = halts.filter(h => { const r = Math.hypot(h.x - car.x, h.z - car.z), run = h.side < 0 ? h.d : h.s.len - h.d; return r > (far ? 110 : 30) && r < ACTIVE && run > 12 && h.crew.length && !ais.some(b => b.kind === "brt" && Math.hypot(b.pos.x - h.x, b.pos.z - h.z) < 70); });
      if (near2.length) {
        const h = pick(near2), ei = (segEdges.get(h.s) ?? []).find(i => edges[i].dx * Math.sin(h.h) + edges[i].dz * Math.cos(h.h) > 0.9);
        if (ei !== undefined && allowed(a.kind, edges[ei])) { a.wps = []; pushEdge(a, ei); a.pos.copy(a.wps.shift()!); a.h = Math.atan2(edges[ei].dx, edges[ei].dz); a.speed = 4; a.base.copy(a.pos); a.off = a.wait = a.yieldT = a.alarm = a.stuck = 0; a.g.position.copy(a.pos); a.g.rotation.y = a.h; return; }
      }
    }
    // Keep the traffic concentrated around the rider so the streets always feel busy.
    // Of several candidate streets, take the emptiest one and its emptier direction, so cars spread over the
    // whole neighbourhood instead of queueing on one road.
    let choice: { sg: Seg; ei: number; t: number } | null = null, least = Infinity;
    for (let tries = 0, found = 0; tries < 30 && found < 6; tries++) {
      const sg = segNear(car.x, car.z, far ? (floodAt(car.x, car.z, 250) ? 30 : 110) : 14, ACTIVE, x => x.len > 6 && (segEdges.get(x) ?? []).some(i => allowed(a.kind, edges[i])));
      if (!sg) continue;
      // Keep newly spawned vehicles outside the railway clearance envelope.
      if (railway.near((sg.ax+sg.bx)/2,(sg.az+sg.bz)/2,17+sg.len/2)) continue;
      const opts = (segEdges.get(sg) ?? []).filter(i => allowed(a.kind, edges[i]));
      if (!opts.length) continue;
      found++;
      const t = rand();
      for (const ei of opts) {
        const e = edges[ei], x = nodes[e.a].x + e.dx * sg.len * t, z = nodes[e.a].z + e.dz * sg.len * t;
        let crowd = rand() * 0.9;
        for (const b of ais) if (b !== a && Math.abs(b.pos.x - x) < 55 && Math.abs(b.pos.z - z) < 55) { const same = Math.sin(b.h) * e.dx + Math.cos(b.h) * e.dz > 0.5; crowd += same ? 1 : 0.35; if (Math.hypot(b.pos.x - x, b.pos.z - z) < 9) crowd += 6; }
        crowd /= 0.6 + Math.min(sg.w, 14) / 10; // wide roads may carry more
        if (crowd < least) { least = crowd; choice = { sg, ei, t }; }
      }
    }
    if (choice) {
      const { ei, t } = choice, e = edges[ei];
      a.wps = []; pushEdge(a, ei);
      a.pos.lerpVectors(a.wps[0], a.wps[1], t); a.wps.shift();
      a.h = Math.atan2(e.dx, e.dz); a.speed = 0; a.stuck = 0;
      a.base.copy(a.pos); a.off = a.wait = a.yieldT = a.alarm = 0;
      a.g.position.copy(a.pos); a.g.rotation.y = a.h;
      return;
    }
  }
  // Vehicles drawn from photographs of Bandung's own traffic; see drive-vehicles.ts.
  const fleet = createFleet(mobile, crisp ? (mobile ? 0.8 : 1) : 0.62, m => patchLight(m, RIM));
  fleet.materials.forEach(m => skyMirror.use(m, 1.1));
  // The open door of a Metro Jabar Trans bus: lit interior, both leaves folded out, a boarding plate and amber flashers.
  const doorMat = new THREE.MeshBasicMaterial({ vertexColors: true }), doorGeo = merge([box(0.03, 1.86, 1.5, 1.165, 1.78, -DOOR, "#c9b88e"), box(0.04, 0.5, 1.5, 1.17, 1.1, -DOOR, "#6b6352"), box(0.045, 1.5, 0.05, 1.18, 1.85, -DOOR, "#f2c230"), ...[-1, 1].flatMap(s => [box(0.4, 1.84, 0.05, 1.36, 1.78, -DOOR + s * 0.78, "#2b3a44"), box(0.05, 0.14, 0.24, 1.17, 0.95, s * 3.9, "#ffae1a")]), box(0.5, 0.05, 1.3, 1.38, 0.24, -DOOR, "#9ba1a6"), box(0.32, 0.06, 1.3, 1.28, 0.55, -DOOR, "#7d8388")]);
  const TRAFFIC = mobile ? 60 : 280, ACTIVE = mobile ? 160 : 260;
  for (let id = 0; id < TRAFFIC; id++) {
    const r = rand();
    const kind: Kind = id < 4 ? "bandros" : id < 10 ? "brt" : id === 10 ? "persib" : r < 0.46 ? "bike" : r < 0.62 ? "hatch" : r < 0.76 ? "mpv" : r < 0.92 ? "angkot" : "truck";
    const g = new THREE.Group(); g.rotation.order = "YXZ"; g.add(fleet.pick(kind, rand()));
    scene.add(g);
    const a: Ai = { g, kind, pos: new THREE.Vector3(), h: 0, speed: 0, edge: 0, wps: [], r: RADIUS[kind], id, lane: kind === "brt" || kind === "bandros" || kind === "persib" || kind === "angkot" ? rand() * 0.45 : rand(), drift: kind === "bike" ? (rand() - 0.5) * 1.5 : (rand() - 0.5) * 0.3, stuck: 0,
      base: new THREE.Vector3(), off: 0, braking: false, mood: rand(), wait: 0, yieldT: 0, alarm: 0, rest: kind === "persib" ? 20 : 0 };
    if (kind === "brt") { a.door = new THREE.Mesh(doorGeo, doorMat); a.door.visible = false; g.add(a.door); }
    spawn(a, false);
    ais.push(a);
  }

  // ---------- player: motorbike with rider ----------
  const player = new THREE.Group(); player.rotation.order = "YXZ"; scene.add(player);
  const leanPivot = new THREE.Group(); player.add(leanPivot);
  // Compact matte-black step-through. Each station defines the width and height
  // of a continuous fairing section along the wheelbase.
  const black="#24272b", graphite="#383c41", rubber="#111317";
  const pp = {
    lights: [box(.16,.12,.06,0,.9,.68,"#fff4d6")], tail: [box(.14,.08,.06,0,.8,-.72,"#ff2a2a")],
    wheels: [[0,.3,.6,.3,.1],[0,.3,-.58,.3,.1]] as [number,number,number,number,number][],
  };
  const scooter=[
    shell([[-.92,.11,.77,.83],[-.78,.22,.68,.87],[-.51,.255,.58,.86],[-.1,.23,.34,.78],[.11,.18,.27,.61]],"#ffffff"),
    shell([[.29,.18,.26,.43],[.45,.24,.32,1.04],[.62,.25,.61,1.08],[.79,.17,.7,.92],[.86,.045,.79,.83]],"#d3d8df"),
    shell([[-.81,.16,.855,.92],[-.58,.21,.83,.96],[-.14,.19,.765,.88],[.095,.15,.65,.79]],rubber),
    shell([[-.98,.11,.45,.49],[-.8,.145,.58,.73],[-.62,.16,.61,.76]],rubber),
    rbox(.42,.088,.86,0,.315,.06,rubber,.035),
    rbox(.38,.17,.22,0,1.115,.505,black,.06),
    box(.76,.047,.061,0,1.13,.48,rubber),
    box(.27,.13,.02,0,.562,-.942,"#16191c"),
    cyl(.04,.04,.7,0,.62,.6,"#9aa0a6",8),
    colored(new THREE.CylinderGeometry(.072,.089,.62,16).rotateX(Math.PI/2).translate(-.206,.395,-.55),rubber),
    rbox(.063,.114,.46,-.265,.403,-.565,graphite,.025),
    rbox(.116,.154,.58,.18,.336,-.4,"#54565a",.052),
    colored(new THREE.TorusGeometry(.066,.011,6,18).translate(-.206,.395,-.865),"#93979c")
  ];
  // Number plates, rear and front: white on black, with the month and year below.
  const plateMat = new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTex(512, 228, g => { g.fillStyle = "#0e0f11"; g.fillRect(0, 0, 512, 228); g.strokeStyle = "#f4f4f0"; g.lineWidth = 7; g.strokeRect(11, 11, 490, 206); g.fillStyle = "#f4f4f0"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "800 124px 'Arial Narrow', Arial, sans-serif"; g.fillText("D 1 GAP", 256, 96, 440); g.font = "700 46px Arial, sans-serif"; g.fillText("09 · 30", 256, 184); }, false) });
  for (const [y, z, ry, w] of [[.562, -.962, Math.PI, .27], [.66, .80, 0, .22]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * .445), plateMat); m.position.set(0, y, z); m.rotation.y = ry; leanPivot.add(m); }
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
  // Hard-surface detail: panel gaps, louvres, a dash, mudguard and a plate that is actually bolted on.
  const gapC="#0b0c0e";
  for(const side of [-1,1]){
    scooter.push(box(.006,.012,.78,side*.24,.735,-.3,gapC), box(.006,.16,.012,side*.245,.66,-.7,gapC), box(.006,.15,.012,side*.236,.63,.1,gapC));
    for(let i=0;i<4;i++) scooter.push(colored(new THREE.BoxGeometry(.01,.014,.13).rotateX(.35).translate(side*(.2-i*.006),.55+i*.045,.63),gapC));
    scooter.push(colored(new THREE.BoxGeometry(.07,.016,.15).rotateZ(side*.1).translate(side*.27,.36,-.33),"#54565a")); // folded passenger peg
  }
  scooter.push(rbox(.2,.012,.1,0,1.207,.47,"#101317",.005), box(.14,.004,.06,0,1.215,.468,"#3f8fa8"), rbox(.13,.05,.44,0,.6,.6,graphite,.02),
    box(.1,.006,.1,0,.965,-.35,gapC), rbox(.2,.14,.2,-.02,.33,-.3,"#43464b",.03));
  for(let i=0;i<5;i++) scooter.push(box(.2,.01,.19,-.02,.285+i*.022,-.3,"#2e3034")); // crankcase fins
  // Sport kit: red calipers and springs seats, gold fork legs, a smoked fly screen and side winglets.
  for(const side of [-1,1]) scooter.push(
    box(.05,.1,.07,side*.1,.39,.53,"#d8281f"), colored(new THREE.CylinderGeometry(.027,.03,.3,10).rotateX(.15).translate(side*.087,.46,.632),"#c79a3a"),
    colored(new THREE.BoxGeometry(.1,.012,.16).rotateZ(side*.35).rotateX(-.12).translate(side*.27,.66,.6),"#15171a"), box(.008,.02,.62,side*.246,.52,-.28,"#d8281f"));
  scooter.push(colored(new THREE.CylinderGeometry(.3,.27,.3,14,1,true,-.62,1.24).scale(.8,1,.5).rotateX(-.42).translate(0,1.25,.5),"#1b2730"));
  // The outer fairing is its own mesh: it is the part that shatters, and the pieces are cut from it.
  const fairing=new THREE.Mesh(merge(scooter.splice(0,2)),undefined as unknown as THREE.Material);
  const pBody=new THREE.Mesh(merge(scooter),new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.51,metalness:.23
  }));
  // Sky fill on the grazing edges keeps black paint legible against wet asphalt.
  const fairMat = pBody.material.clone(); fairMat.color.set(PAINTS[loadSave().paint][1]);
  for (const m of [pBody.material, fairMat]) patchLight(m, `{
    float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight += vec3(.11,.14,.18) * edge * edge + diffuseColor.rgb * .34;
  }`);
  const riderMesh=new THREE.Mesh(merge([
    rbox(.36,.24,.3,0,.96,-.15,"#2b2f38",.09), rbox(.4,.2,.29,0,1.09,-.145,"#292f3b",.08),
    cyl(.07,.085,.15,0,1.57,-.121,"#8d5b3e"),
    rbox(.43,.55,.32,0,1.272,-.145,"#303644",.09), box(.3,.012,.004,0,1.3,-.307,"#c8b99e"), box(.012,.42,.006,0,1.3,.017,"#171a20")
  ]),pBody.material);
  // The helmet turns on its own so the rider looks into the corner.
  const headMesh=new THREE.Mesh(merge([
    colored(new THREE.SphereGeometry(.205,18,14).translate(0,.16,.005),black), rbox(.3,.15,.2,0,.07,.07,black,.06),
    rbox(.3,.125,.12,0,.18,.135,"#384859",.05), box(.33,.018,.02,0,.255,.15,"#c8b99e"), box(.141,.02,.018,0,.15,-.198,"#c8b99e")
  ]),pBody.material);
  headMesh.position.set(0,1.6,-.1); headMesh.castShadow=true; riderMesh.add(headMesh);
  fairing.material=fairMat; fairing.castShadow=true;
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
  const hex=(x:number,y:number,z:number,ax:"x"|"z",r=.013)=>{const g=new THREE.CylinderGeometry(r,r*1.12,.012,6);fittings.push((ax==="x"?g.rotateZ(Math.PI/2):g.rotateX(Math.PI/2)).translate(x,y,z));};
  for(const side of [-1,1]) {
    for(const [y,z] of [[.8,-.62],[.8,-.05],[.48,-.52],[.45,.02],[.72,.44]]) hex(side*.258,y,z,"x");
    hex(side*.1,.52,-.957,"z",.006);
    // Twin rear shocks: a rod inside a real coil.
    fittings.push(new THREE.CylinderGeometry(.011,.011,.3,8).rotateX(-.3).translate(side*.15,.5,-.66));
    for(let i=0;i<7;i++) fittings.push(new THREE.TorusGeometry(.03,.0065,5,12).rotateX(Math.PI/2-.3).translate(side*.15,.395+i*.034,-.628-i*.0105));
  }
  for(let i=0;i<5;i++){const t=i/5*Math.PI*2;hex(.1,.3+Math.cos(t)*.045,.6+Math.sin(t)*.045,"x",.008);}
  // Front disc, drilled, with its caliper; heat shield on the exhaust.
  const disc=new THREE.Shape().absarc(0,0,.125,0,Math.PI*2); disc.holes.push(new THREE.Path().absarc(0,0,.072,0,Math.PI*2));
  for(let i=0;i<10;i++){const t=i/10*Math.PI*2;disc.holes.push(new THREE.Path().absarc(Math.cos(t)*.1,Math.sin(t)*.1,.009,0,Math.PI*2));}
  fittings.push(new THREE.ExtrudeGeometry(disc,{depth:.006,bevelEnabled:false,curveSegments:mobile?10:20}).rotateY(Math.PI/2).translate(.085,.3,.6));
  fittings.push(new THREE.BoxGeometry(.035,.09,.05).translate(.095,.39,.535), new THREE.BoxGeometry(.006,.05,.34).translate(-.285,.42,-.58));
  leanPivot.add(new THREE.Mesh(merge(fittings),metal));
  const shoulder=new THREE.Vector3(), elbow=new THREE.Vector3(), grip=new THREE.Vector3();
  const axis=new THREE.Vector3(), vertical=new THREE.Vector3(0,1,0);
  function segment(mesh:THREE.Mesh, a:THREE.Vector3,b:THREE.Vector3) {
    axis.subVectors(b,a);
    mesh.scale.y=axis.length();
    mesh.position.lerpVectors(a,b,.5);
    mesh.quaternion.setFromUnitVectors(vertical,axis.normalize());
  }
  // Legs: hip to the floorboard, same two-bone solver as the arms; the left boot goes down at a standstill.
  const jeans=new THREE.MeshStandardMaterial({color:"#2b3242",roughness:.9});
  // Unit-length limbs (scaled to the bone), with a round joint cap that stays round after that scaling.
  const limbGeo=(r0:number,r1:number,len:number)=>merge([new THREE.CylinderGeometry(r1,r0,1,10),new THREE.SphereGeometry(r1*1.02,10,8).scale(1,1/len,1).translate(0,.5,0)]);
  const thighGeo=limbGeo(.088,.068,.44), shinGeo=limbGeo(.066,.05,.42);
  const bootGeo=merge([rbox(.11,.1,.27,0,-.02,.05,"#16181c",.04),box(.112,.022,.275,0,-.072,.05,"#3a3d42")]);
  const limbs=[-1,1].map(side=>{
    const thigh=new THREE.Mesh(thighGeo,jeans), shin=new THREE.Mesh(shinGeo,jeans), boot=new THREE.Mesh(bootGeo,pBody.material);
    for(const m of [thigh,shin,boot]){m.castShadow=true;leanPivot.add(m);}
    return {side,thigh,shin,boot};
  });
  const hip=new THREE.Vector3(), knee=new THREE.Vector3(), foot=new THREE.Vector3(), pole=new THREE.Vector3(), seat=new THREE.Vector3(0,.95,-.15), turned=new THREE.Vector3();
  const spring={pitch:0,rate:0,last:0,plant:1};
  /** The whole body answers the bike: spring-loaded torso, counter-lean, head into the corner, IK limbs. */
  function poseRider(dt=0) {
    if(dt>0){
      const pull=THREE.MathUtils.clamp((car.v-spring.last)/dt,-22,16); spring.last=car.v;
      const rest=-pull*.014+Math.min(.16,Math.abs(car.v)*.007);
      spring.rate+=((rest-spring.pitch)*70-spring.rate*11)*dt; spring.pitch+=spring.rate*dt;
      spring.plant+=((Math.abs(car.v)<.7?1:0)-spring.plant)*(1-Math.exp(-dt*9));
    }
    riderMesh.rotation.set(THREE.MathUtils.clamp(spring.pitch,-.16,.42),car.steer*.07,-car.lean*.32);
    // Rotate about the seat, not the ground, and shift the hips towards the inside of the turn.
    turned.copy(seat).applyEuler(riderMesh.rotation); riderMesh.position.subVectors(seat,turned); riderMesh.position.x+=car.steer*.045;
    headMesh.rotation.set(-riderMesh.rotation.x*.8,car.steer*.42,car.lean*.5);
    for(const {side,upper,lower} of arms) {
      shoulder.set(side*.2,1.46,-.12).applyQuaternion(riderMesh.quaternion).add(riderMesh.position);
      grip.set(side*.33,1.14,.47-side*car.steer*.06);
      solveLimb(shoulder,grip,pole.set(side*.6,-1,-.25),.37,.37,elbow);
      segment(upper,shoulder,elbow); segment(lower,elbow,grip);
    }
    for(const {side,thigh,shin,boot} of limbs) {
      hip.set(side*.11,.93,-.12).applyQuaternion(riderMesh.quaternion).add(riderMesh.position);
      const down=side>0?spring.plant:0, out=Math.max(0,car.steer*side)*.5; // the inside knee opens in a turn
      foot.set(side*(.12+down*.2),.45-down*.36,.24-down*.16);
      solveLimb(hip,foot,pole.set(side*(.25+out+down*.3),.5,1),.44,.42,knee);
      segment(thigh,hip,knee); segment(shin,knee,foot);
      boot.position.copy(foot); boot.rotation.y=side*(.1+down*.25);
    }
  }
  poseRider();
  riderMesh.castShadow = true;
  // Strap the bouquet to the grab rail.
  const bouquet = new THREE.Mesh(merge([colored(new THREE.ConeGeometry(0.11, 0.26, 8).rotateX(Math.PI).translate(0.12, 1.42, -0.95), "#f4ecdb"),
    ...[[0, 0], [0.12, 0.06], [-0.12, 0.05], [0.05, -0.12], [-0.06, 0.13], [0.1, -0.08]].map(([x, z], k) => colored(new THREE.IcosahedronGeometry(0.06, 0).translate(0.12 + x * 0.5, 1.58, -0.95 + z * 0.5), ["#e63946", "#ff8fab", "#ffd166", "#ffffff", "#c77dff", "#f72585"][k]))]), pBody.material);
  bouquet.position.set(0,-.42,.22);
  bouquet.visible = false;
  pBody.castShadow = true;
  for(const side of [-1,1]){
    pp.tail.push(colored(new THREE.BoxGeometry(.172,.046,.037).rotateZ(side*.26).translate(side*.076,.79,-.918),"#ed241c"));
    pp.lights.push(colored(new THREE.BoxGeometry(.17,.076,.061).rotateZ(side*.28).translate(side*.082,.875,.803),"#fff0d2"));
    // Thin LED signatures: a running light down each side of the nose, and a bar across the tail.
    pp.lights.push(colored(new THREE.BoxGeometry(.012,.2,.012).rotateZ(side*-.5).rotateX(-.35).translate(side*.19,.9,.735),"#e9f4ff"));
    pp.tail.push(colored(new THREE.BoxGeometry(.012,.012,.2).translate(side*.2,.84,-.8),"#ff3b2a"));
  }
  const headLight = new THREE.Mesh(merge(pp.lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const tailMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  leanPivot.add(pBody, fairing, riderMesh, bouquet, headLight, new THREE.Mesh(merge(pp.tail), tailMat));
  // On foot: the rider steps off and walks (handy when the street floods).
  const walker = new THREE.Group(); walker.visible = false; scene.add(walker);
  const idle = new THREE.Mesh(standing("#30364a", false), pBody.material), posing = new THREE.Mesh(standing("#30364a", true), pBody.material); posing.visible = false; walker.add(idle, posing);
  const legs = [-0.1, 0.1].map(x => { const pv = new THREE.Group(); pv.position.set(x, 0.82, 0); pv.add(new THREE.Mesh(box(0.14, 0.82, 0.15, 0, -0.41, 0, "#2b2f38"), pBody.material)); walker.add(pv); return pv; });
  walker.traverse(m => (m.castShadow = true));
  const rimMat = new THREE.MeshStandardMaterial({ color: "#c2953c", metalness: .85, roughness: .28 }); skyMirror.use(rimMat, 1.1);
  const wheels = pp.wheels.map(([x, y, z, r, w]) => {
    const wm = new THREE.Mesh(wheelGeo(r, w), new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.8 }));
    const spokes: THREE.BufferGeometry[] = [new THREE.TorusGeometry(r*.69,.014,6,24).rotateY(Math.PI/2),
      new THREE.CylinderGeometry(.047,.047,w+.025,12).rotateZ(Math.PI/2)];
    for(let i=0;i<5;i++)spokes.push(new THREE.BoxGeometry(w+.009,.027,r*1.27).rotateX(i*Math.PI/5));
    wm.add(new THREE.Mesh(merge(spokes),rimMat));
    wm.position.set(x, y, z); wm.castShadow = true; leanPivot.add(wm);
    return { wm, r };
  });
  const spot = new THREE.SpotLight(0xfff1d6, 0, 60, 0.5, 0.6, 1.2);
  spot.position.set(0, 1, 0.8); spot.target.position.set(0, 0, 12); leanPivot.add(spot, spot.target);
  const beam = lightCone(2.1, 11), beamMesh = new THREE.Mesh(beam.geometry.rotateX(-Math.PI / 2 + 0.07).translate(0, 0.88, 0.84), beam.material); leanPivot.add(beamMesh);
  for (const [m, k] of [[pBody.material, 0.7], [fairMat, 1.1], [metal, 1.2]] as const) skyMirror.use(m, k);
  const shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex(), color: 0x000000, transparent: true, opacity: 0.7, depthWrite: false }));
  shadowBlob.position.y = 0.06; player.add(shadowBlob);

  // Missions: each target is the nearest drivable point to the real place.
  const missions = MISSIONS.flatMap(m => {
    if (m.fly) {
      const sg = nearestSegWhere(m.near![0], m.near![1], () => true, flySegs); if (!sg) return [];
      const q2 = segDist(m.near![0], m.near![1], sg); return [{ ...m, pos: { x: q2.px, y: heightOn(sg, q2.t), z: q2.pz } }];
    }
    const src = m.near ? [m.near] : m.green ? data.green.find(g => g.n === m.name)?.p : named.get(m.name)?.p;
    if (!src) return [];
    if (m.road) {
      const sg = nearestSegWhere(m.near![0], m.near![1], x => (m.road!.startsWith("Jalan ") ? x.n === m.road : x.n.includes(m.road!)) && CAR_ROADS.has(x.k));
      if (!sg || segDist(m.near![0], m.near![1], sg).d > 400) return [];
      const q2 = segDist(m.near![0], m.near![1], sg);
      return [{ ...m, pos: { x: q2.px, y: 0, z: q2.pz } }];
    }
    const [cx, cz] = centroid(src), s = nearestSegWhere(cx, cz, x => CAR_ROADS.has(x.k) || x.k === "living_street");
    if (!s) return [];
    const p = segDist(cx, cz, s);
    return [{ ...m, pos: { x: p.px, y: 0, z: p.pz } }];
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
    for (const [c, w] of [["#151820", 3], ["#ffcf7a", 0]] as const) for (const s of flySegs) { g.strokeStyle = c; g.lineWidth = Math.max(1.8, s.w * MAPK) + w; g.beginPath(); g.moveTo((s.ax + MX) * MAPK, (s.az + MZ) * MAPK); g.lineTo((s.bx + MX) * MAPK, (s.bz + MZ) * MAPK); g.stroke(); }
    for (const line of railway.main) { path(line.p);
    g.lineWidth=1.8;
    g.strokeStyle="#ffa657";
    g.setLineDash([5,4]);
    g.stroke(); }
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
  let clock = CLOCK[time], points = 0, mission = -1, combo = 1, missionLength = 0, missionStart = 0, toast: L.Line = { su: "", id: "" }, toastId = 0, bump = 0, elapsed = 0;
  let blocked = 0, stall = 0, lastLight: Arm | null = null, crash: DriveCrash = null, mapHold = false, soundOn = true, audio: DriveAudio | null = null;
  let chat: L.Chat | null = null, chatId = 0, chatTimer = 6, hornTimer = 5, crowdLevel = 0, trafficLevel = 0;
  let steerGain = 0.6, bellTimer = 0;
  let waypoint: { x: number; y: number; z: number } | null = null, route: XZ[] = [], routeTimer = 0;
  let onFoot = false, walkPh = 0, lookYaw = 0, lookPitch = 0, lookIdle = 0, drag: { x: number; y: number } | null = null;
  const save = loadSave(); points = save.points;
  /** Keep the score on this device. */
  const bank = () => { save.points = points; storeSave(save); };
  const places = [...missions.map(m => ({ name: m.place, ...m.pos, r: 26 })), ...sights.map(t => ({ name: t.name, x: t.x, y: 0, z: t.z, r: 48 }))].filter((p, i, all) => all.findIndex(o2 => o2.name === p.name) === i);
  const stampHere = () => {
    for (const p of places) if (!save.stamps.includes(p.name) && Math.abs(p.y - car.y) < 4 && Math.hypot(p.x - car.x, p.z - car.z) < p.r) {
      save.stamps.push(p.name); points += 50; save.xp += 50; bank(); audio?.chime();
      setToast({ su: `Cap anyar: ${p.name} +50`, id: `Stempel baru ${save.stamps.length}/${places.length}: ${p.name} +50` });
      return;
    }
  };
  const bike = { x: 0, y: 0, z: 0, h: 0 };
  /** Within reach of the JPO's two quote walls. */
  const atJpo = () => { if (!bridge) return false; const [u, v] = toBridge(car.x, car.z); return Math.abs(u) < JPO.wall && Math.abs(v) < JPO.half + 9; };
  /** Take a framed photo in front of one of the walls; the ride carries on exactly where it was. */
  function photo(side: JpoSide): string | null {
    if (!started || crash || !atJpo()) return null;
    const s = side === "south" ? 1 : -1, W = 1200, H = 800;
    const was = { cam: camera.position.clone(), rot: camera.quaternion.clone(), aspect: camera.aspect, fov: camera.fov, px: player.position.clone(), pr: player.rotation.y, wx: walker.position.clone(), wr: walker.rotation.y, wv: walker.visible, rider: riderMesh.visible, marker: marker.visible, far: farList.map(f => f.o.visible) };
    const limbsShown = (v: boolean) => { riderMesh.visible = v; for (const a of arms) a.upper.visible = a.lower.visible = v; for (const l of limbs) l.thigh.visible = l.shin.visible = l.boot.visible = v; };
    const facing = (u: number, v: number, tu: number, tv: number) => { const [ax, az] = fromBridge(u, v), [bx, bz] = fromBridge(tu, tv); return Math.atan2(bx - ax, bz - az); };
    const [x, z] = fromBridge(s * 6.2, s * 0.9), [mx, mz] = fromBridge(s * 6.9, s * 3.2), [cx, cz] = fromBridge(-s * 5.4, 0), [tx, tz] = fromBridge(s * JPO.wall, 0);
    walker.position.set(x, 0, z); walker.rotation.y = facing(s * 6.2, s * 0.9, -s * 5.4, 0); walker.visible = true; idle.visible = false; posing.visible = true; legs.forEach(l => (l.rotation.x = 0));
    player.position.set(mx, CURB, mz); player.rotation.y = facing(0, 0, -s * 0.45, -s); limbsShown(false); leanPivot.rotation.set(0, 0, 0);
    const hidden = ais.filter(a => { const [u, v] = toBridge(a.pos.x, a.pos.z); return Math.abs(u) < 11 && Math.abs(v) < 17; }); hidden.forEach(a => (a.g.visible = false)); marker.visible = false; glow.visible = contact.visible = false;
    camera.position.set(cx, 1.75, cz); camera.lookAt(tx, 2.45, tz); camera.fov = 35; camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.render(scene, camera);
    const card = document.createElement("canvas"); card.width = W + 80; card.height = H + 190; const g = card.getContext("2d")!;
    g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, card.width, card.height); g.drawImage(renderer.domElement, 40, 40, W, H);
    g.fillStyle = "#1b1d22"; g.font = "700 46px Georgia, serif"; g.textAlign = "left"; g.fillText("JPO Asia Afrika, Bandung", 44, H + 112); g.font = "500 26px system-ui, sans-serif"; g.fillStyle = "#6b6f76"; g.fillText("Ngurilingan Bandung", 44, H + 154);
    const url = card.toDataURL("image/jpeg", 0.92);
    // Put everything back.
    camera.position.copy(was.cam); camera.quaternion.copy(was.rot); camera.fov = was.fov; camera.aspect = was.aspect; camera.updateProjectionMatrix();
    player.position.copy(was.px); player.rotation.y = was.pr; walker.position.copy(was.wx); walker.rotation.y = was.wr; walker.visible = was.wv; idle.visible = true; posing.visible = false; limbsShown(was.rider);
    hidden.forEach(a => (a.g.visible = true)); marker.visible = was.marker; glow.visible = contact.visible = true; resize(); settle = Math.max(settle, 1); last = performance.now();
    audio?.click(); setToast(L.PHOTO);
    return url;
  }
  const nearStall = () => stalls.some(([x, z]) => Math.abs(x - car.x) < 6 && Math.abs(z - car.z) < 6);
  function setFoot(f: boolean) { onFoot = f; for(const arm of arms) arm.upper.visible = arm.lower.visible = !f; for(const l of limbs) l.thigh.visible = l.shin.visible = l.boot.visible = !f; riderMesh.visible = !f; walker.visible = f; }
  function toggleWalk() {
    if (!started || crash) return;
    if (!onFoot) {
      if (Math.abs(car.v) > 2) { setToast(L.STOP_FIRST); return; }
      Object.assign(bike, { x: car.x, y: car.y, z: car.z, h: car.h });
      car.x += Math.cos(car.h) * 0.9; car.z -= Math.sin(car.h) * 0.9; car.v = car.lean = 0; leanPivot.rotation.set(0, 0, 0);
      setFoot(true); setToast(L.WALK_OFF); audio?.click();
    } else if (Math.hypot(car.x - bike.x, car.z - bike.z) > 3) setToast(L.WALK_FAR);
    else { Object.assign(car, { x: bike.x, y: bike.y, z: bike.z, h: bike.h, v: 0, steer: 0 }); setFoot(false); setToast(L.WALK_ON); audio?.click(); }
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
    Object.assign(car, { x: (s.ax + s.bx) / 2 + uz * off, z: (s.az + s.bz) / 2 - ux * off, y: 0, h: Math.atan2(ux, uz), v: 0, steer: 0, lean: 0 });
    car.camH = car.h; blocked = stall = 0; routeTimer = 0;
    arriveHere(); setToast(L.DEAD_END);
  }
  /** After a jump across town: build the block, fill its pavements and put the camera there before the next frame. */
  function arriveHere() {
    for (let t0 = performance.now(), more = true; more && performance.now() - t0 < 900;) { const roads = pumpRoads(50, 260); more = pumpTiles(50, 260) || roads; }
    for (let k = 0; k < POOL; k++) sendOut(peds[k], 4, PED_VIEW * 0.95, false);
    refreshTrees(); updateTiles(); stepCamera(1, 0); camera.position.copy(camPos);
  }

  // The fairing is cut into solid pieces once at load (Voronoi cells of the real shells, with thickness and a
  // broken edge); a crash only wakes the rigid bodies. Glass and plastic crumbs fly off the other vehicle.
  const shards = shatter(fairing.geometry, mobile ? 12 : 22).map(piece=>{
    const mesh = new THREE.Mesh(piece.geometry,fairMat);
    mesh.visible=false; mesh.castShadow=true; scene.add(mesh);
    const body: Body = {position:mesh.position,quaternion:mesh.quaternion,velocity:new THREE.Vector3(),spin:new THREE.Vector3(),corners:piece.corners,radius:piece.radius,asleep:true};
    return {mesh,body,centre:piece.centre};
  });
  const shardBodies=shards.map(x=>x.body);
  const CRUMBS=mobile?24:48, crumbs=new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.045),new THREE.MeshStandardMaterial({roughness:.15,metalness:.1}),CRUMBS);
  crumbs.visible=crumbs.frustumCulled=false; scene.add(crumbs);
  const crumbP=Array.from({length:CRUMBS},(_,i)=>{crumbs.setColorAt(i,C(["#d8eef2","#bfe3ea","#ff8a1c","#e8322a","#d9d9d9"][i%5]));return {p:new THREE.Vector3(),v:new THREE.Vector3(),r:i};});
  const fireMaterial = volumetricFire(mobile);
  const flame=new THREE.Mesh(new THREE.BoxGeometry(),fireMaterial);
  flame.visible=false;
  const flash=new THREE.PointLight(0xff7826,0,5);
  // Real point lights that ride with the nearest vehicles and shine on everything around them. The pool is
  // fixed, so lights move between vehicles without recompiling a single shader.
  const carLights=Array.from({length:mobile?1:4},()=>{const l=new THREE.PointLight(0xffe1ad,0,13,1.6);scene.add(l);return l;});
  scene.add(flame,flash);
  // Lamp halos and brake lights: one draw call of soft sprites. On phones this stands in for bloom.
  const GLOW=TRAFFIC*4, glowPos=new Float32Array(GLOW*3), glowCol=new Float32Array(GLOW*3);
  const glowGeo=new THREE.BufferGeometry();
  glowGeo.setAttribute("position",new THREE.BufferAttribute(glowPos,3)); glowGeo.setAttribute("color",new THREE.BufferAttribute(glowCol,3));
  const glowMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uPx:{value:600}},
    vertexShader:"attribute vec3 color; varying vec3 vC; uniform float uPx; void main(){vC=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=min(uPx*.62/max(.5,-m.z),150.);gl_Position=projectionMatrix*m;}",
    fragmentShader:"varying vec3 vC; void main(){float r=length(gl_PointCoord-.5)*2.;float g=max(0.,1.-r);gl_FragColor=vec4(vC*(g*g*.5+pow(g,7.)*1.4),1.);}"});
  const glow=new THREE.Points(glowGeo,glowMat); glow.frustumCulled=false; scene.add(glow);
  // Contact shadows keep every vehicle planted even where shadow maps and GTAO are off.
  const contact=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:blobTex(),color:0x000000,transparent:true,opacity:.62,depthWrite:false}),TRAFFIC);
  contact.frustumCulled=false; scene.add(contact);
  const lampHeads=new Grid<THREE.Vector3>(40);
  for(const m of poles){const p=new THREE.Vector3(0,6.2,1.7).applyMatrix4(m);lampHeads.add(p,p.x,p.z,p.x,p.z);}
  for(const m of medianLamps)for(const side of [-1.9,1.9]){const p=new THREE.Vector3(side,5.6,0).applyMatrix4(m);lampHeads.add(p,p.x,p.z,p.x,p.z);}
  for(const m of classic){const p=new THREE.Vector3(0,4.3,0).applyMatrix4(m);lampHeads.add(p,p.x,p.z,p.x,p.z);}
  const nearCars:{a:Ai;d:number}[]=[], wetPick:{p:THREE.Vector3;c:THREE.Color;s:number}[]=Array.from({length:40},()=>({p:new THREE.Vector3(),c:new THREE.Color(),s:0}));
  const HEAD_C=C("#ffe3b3"), TAIL_C=C("#ff2414"), bright=new THREE.Color();
  function lightTraffic() {
    const on=Math.min(1,env.lamps), cx=camera.position.x, cz=camera.position.z;
    camera.getWorldDirection(gaze);
    nearCars.length=0; let w=0;
    const offer=(x:number,y:number,z:number,c:THREE.Color,k:number)=>{
      const d=Math.hypot(x-cx,z-cz), s=k*Math.max(0,1-d/62); if(s<=.01||w>=wetPick.length)return;
      const o=wetPick[w++]; o.p.set(x,y,z); o.c.copy(c).multiplyScalar(s); o.s=s/(1+d*.04)*((x-cx)*gaze.x+(z-cz)*gaze.z>0?1:.1); // what is behind the camera can't be mirrored ahead of it
    };
    ais.forEach((a,i)=>{
      const sn=Math.sin(a.h), cs=Math.cos(a.h), half=LENGTH[a.kind]/2, wide=a.kind==="bike"?0:a.kind==="brt"||a.kind==="bandros"||a.kind==="persib"?.95:.58, y=a.kind==="bike"?.88:.8;
      const dx=cx-a.pos.x, dz=cz-a.pos.z, d=Math.hypot(dx,dz)||1, facing=(dx*sn+dz*cs)/d, near=Math.max(0,1-d/130)*THREE.MathUtils.clamp((d-3)/5,0,1);
      const head=on*near*Math.max(0,facing)*1.1, tail=near*Math.max(0,-facing)*(a.braking?1.5:on*.45);
      for(let k=0;k<4;k++){
        const front=k<2, side=(k%2?1:-1)*wide, along=front?half+.05:-half-.05, j=(i*4+k)*3, v=(front?head:tail)*(wide?1:.5);
        glowPos[j]=a.pos.x+sn*along+cs*side; glowPos[j+1]=a.pos.y+y; glowPos[j+2]=a.pos.z+cs*along-sn*side;
        bright.copy(front?HEAD_C:TAIL_C).multiplyScalar(v); glowCol[j]=bright.r; glowCol[j+1]=bright.g; glowCol[j+2]=bright.b;
      }
      const sw=a.kind==="bike"?1.1:RADIUS[a.kind]>2.5?3.9:2.9;
      contact.setMatrixAt(i,m4.compose(v3.set(a.pos.x,a.pos.y+.075,a.pos.z),q.setFromAxisAngle(up,a.h),sc3.set(sw,1,LENGTH[a.kind]*1.35)));
      if(d<70){
        nearCars.push({a,d});
        if(head>.02)offer(a.pos.x+sn*half,a.pos.y+y,a.pos.z+cs*half,HEAD_C,on*Math.max(0,facing)*1.5);
        else if(tail>.02)offer(a.pos.x-sn*half,a.pos.y+y,a.pos.z-cs*half,TAIL_C,a.braking?1.7:on*.8);
      }
    });
    glowGeo.attributes.position.needsUpdate=glowGeo.attributes.color.needsUpdate=true; contact.instanceMatrix.needsUpdate=true;
    nearCars.sort((m,n)=>m.d-n.d);
    carLights.forEach((l,k)=>{
      const c=nearCars[k]; if(!c||on<.05){l.intensity=0;return;}
      const a=c.a, front=LENGTH[a.kind]/2+.7;
      l.position.set(a.pos.x+Math.sin(a.h)*front,a.pos.y+.95,a.pos.z+Math.cos(a.h)*front);
      l.intensity=on*Math.max(0,1-c.d/32)*9; // fades to zero before the light changes hands
    });
    if(env.wet>.02){
      if(on>.05)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of lampHeads.at(cx+i*40,cz+j*40))offer(p.x,p.y,p.z,LAMP_C,on*1.15);
      if(flash.intensity>.05)offer(flash.position.x,flash.position.y,flash.position.z,flash.color,1.6);
      const best=wetPick.slice(0,w).sort((m,n)=>n.s-m.s);
      roadU.uLP.value.forEach((p,k)=>{const o=best[k];if(o){p.copy(o.p);roadU.uLC.value[k].copy(o.c);}else roadU.uLC.value[k].setRGB(0,0,0);});
    }
  }
  let impactAge=Infinity;
  const FIRE_LIFE=5, wreck=new THREE.Vector3(), inner=new THREE.Vector3();
  function fracture(speed:number) {
    impactAge=0; fairing.visible=false; panels.forEach(panel=>panel.visible=false);
    leanPivot.updateWorldMatrix(true,false);
    const sn=Math.sin(car.h), cs=Math.cos(car.h);
    wreck.set(car.x+sn*1.25,car.y,car.z+cs*1.25);
    for(const {mesh,body,centre} of shards) {
      mesh.visible=true; mesh.position.copy(centre).applyMatrix4(leanPivot.matrixWorld); mesh.quaternion.setFromRotationMatrix(leanPivot.matrixWorld);
      // Blast away from the contact point, keeping some of the speed the bike had.
      inner.set(wreck.x,wreck.y+.6,wreck.z); body.velocity.subVectors(mesh.position,inner).setLength(1.4+rand()*speed*.17);
      body.velocity.x+=sn*speed*.22; body.velocity.z+=cs*speed*.22; body.velocity.y=1.4+rand()*2.6;
      body.spin.set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(18); body.asleep=false;
    }
    crumbs.visible=true;
    for(const c of crumbP){c.p.set(wreck.x+(rand()-.5)*.8,wreck.y+.5+rand()*.6,wreck.z+(rand()-.5)*.8);c.v.set((rand()-.5)*5-sn*1.5,1+rand()*3.5,(rand()-.5)*5-cs*1.5);}
  }
  function stepImpact(dt:number) {
    const t=calm?1.7:performance.now()/1000; fireMaterial.uniforms.uT.value=t;
    const flicker=.82+.18*Math.sin(t*17)*Math.sin(t*11.3);
    if(impactAge<Infinity) {
      impactAge+=dt;
      stepBodies(shardBodies,Math.min(dt,.05),wreck.y+.035);
      for(let i=0;i<CRUMBS;i++){
        const c=crumbP[i]; c.v.y-=9.81*dt; c.p.addScaledVector(c.v,dt);
        if(c.p.y<wreck.y+.05){c.p.y=wreck.y+.05;c.v.set(c.v.x*.6,Math.abs(c.v.y)*.3,c.v.z*.6);if(c.v.y<.4)c.v.y=0;}else c.r+=dt*12;
        crumbs.setMatrixAt(i,m4.compose(c.p,q.setFromAxisAngle(up,c.r),one));
      }
      crumbs.instanceMatrix.needsUpdate=true;
      if(impactAge>=8 && !crash){
        impactAge=Infinity; fairing.visible=true; panels.forEach(panel=>panel.visible=true); crumbs.visible=false; shards.forEach(x=>{x.mesh.visible=false;});
      }
    }
    const life=impactAge<FIRE_LIFE?Math.min(1,impactAge*6)*Math.min(1,(FIRE_LIFE-impactAge)*.7):0;
    if(life>0) {
      flame.visible=true; fireMaterial.uniforms.uLife.value=life; flame.scale.set(1.35,2.1,1.35); flame.position.set(wreck.x,wreck.y+1.06,wreck.z);
      flash.position.set(wreck.x,wreck.y+.9,wreck.z); flash.distance=14; flash.intensity=life*flicker*14;
      return;
    }
    // No wreck burning: the same volume burns on the nearest sate cart.
    let best:THREE.Vector3|null=null, bd=55;
    for(const g of grills){const d=Math.hypot(g.x-car.x,g.z-car.z);if(d<bd){bd=d;best=g;}}
    flame.visible=!!best;
    if(best){
      fireMaterial.uniforms.uLife.value=.85; flame.scale.set(.62,.72,.62); flame.position.set(best.x,best.y+.34,best.z);
      flash.position.set(best.x,best.y+.5,best.z); flash.distance=7; flash.intensity=flicker*Math.min(1,(55-bd)/15)*(1.2+Math.min(1,env.lamps)*3);
    } else flash.intensity=0;
  }
  function openCrash(kind: Kind, speed:number) {
    if(speed>7)fracture(speed);
    const scripted = pick(L.CRASH_LINES[kind] ?? L.CRASH_LINES.hatch), line = rand() < 0.65 ? { who: scripted.who, ...pick(spokenFor("crash")) } : scripted;
    crash = { ...line, options: L.CRASH_OPTIONS };
    car.v = 0; combo = 1; audio?.crash(); audio?.horn(1);
    setTimeout(() => { if (crash) audio?.speak(line.su); }, 450);
    o.onCrash(crash);
  }

  // Shortest-path routing over the one-way-aware street graph (binary-heap Dijkstra).
  const edgeOf = new Map<number, Edge>();
  edges.forEach(e => edgeOf.set(e.a * 100000 + e.b, e));
  const keyNode = (x: number, z: number) => nodeIds.get(`${Math.round(x * 10)},${Math.round(z * 10)}`) ?? -1;
  function nodeFor(x: number, z: number, y: number, h?: number) {
    let best: Seg | null = null, bd = Infinity;
    for (const sg of streetsAt(x, z, y)) if (sg.k !== "pedestrian") { const d = segDist(x, z, sg).d; if (d < bd) { bd = d; best = sg; } }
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
    const d = dest(), path = findRoute(nodeFor(car.x, car.z, car.y, car.h), nodeFor(d.x, d.z, d.y));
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
  let zoom = 1, mapLeft = 0, mapTop = 0, recentre = true;
  // The big map is drawn from the road data itself, so it stays sharp at any zoom; the sheet is kept until the view changes.
  const sheet = document.createElement("canvas"); let sheetKey = "", sheetIdle = 0, sheetAt = { sc: 1, ox: 0, oy: 0 };
  const layers = (() => {
    const line = (list: Seg[]) => { const p = new Path2D(); for (const s of list) { p.moveTo(s.ax, s.az); p.lineTo(s.bx, s.bz); } return p; };
    const poly = (list: XZ[][], close: boolean) => { const p = new Path2D(); for (const l of list) { l.forEach(([x, z], i) => (i ? p.lineTo(x, z) : p.moveTo(x, z))); if (close) p.closePath(); } return p; };
    const main = /trunk|primary/;
    return { green: poly(data.green.map(g => g.p), true), river: poly(data.river, false), rail: poly(railway.main.map(r => r.p), false), built: poly(data.buildings.map(b => b.p), true), small: line(segs.filter(s => !BIG_ROADS.has(s.k))), mid: line(segs.filter(s => BIG_ROADS.has(s.k) && !main.test(s.k))), big: line(segs.filter(s => main.test(s.k))), fly: line(flySegs) };
  })();
  /** One label per street, at the middle of its longest pieces. */
  const streetLabels = (() => { const m = new Map<string, { n: string; x: number; z: number; a: number; rank: number }[]>(); for (const s of segs) { if (!s.n || s.n.length < 5 || !CAR_ROADS.has(s.k) || s.len < 14) continue; const x = (s.ax + s.bx) / 2, z = (s.az + s.bz) / 2, l = m.get(s.n) ?? []; if (l.some(o2 => Math.hypot(o2.x - x, o2.z - z) < 420)) continue; let a = Math.atan2(s.uz, s.ux); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; l.push({ n: short(s.n), x, z, a, rank: /trunk|primary/.test(s.k) ? 0 : BIG_ROADS.has(s.k) ? 1 : 2 }); m.set(s.n, l); } return [...m.values()].flat().sort((a, b) => a.rank - b.rank); })();
  function drawSheet(w: number, h: number, sc: number, ox: number, oy: number, d: number) {
    sheet.width = w; sheet.height = h; const g = sheet.getContext("2d")!, k = sc * MAPK; // device pixels per metre
    g.fillStyle = "#eef0ea"; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, ox + MX * k, oy + MZ * k); g.lineCap = g.lineJoin = "round";
    const px = d / k, wide2 = (m: number, min: number) => Math.max(m, min * px);
    g.fillStyle = "#bfe0a8"; g.fill(layers.green); if (k > 0.5 * d) { g.fillStyle = "#dcd9d0"; g.fill(layers.built); }
    g.strokeStyle = "#8ecbe8"; g.lineWidth = wide2(9, 2); g.stroke(layers.river);
    if (k > 0.13 * d) { g.strokeStyle = "#c9cbc6"; g.lineWidth = wide2(6.4, 1.4); g.stroke(layers.small); g.strokeStyle = "#ffffff"; g.lineWidth = wide2(5, 0.8); g.stroke(layers.small); }
    for (const [path, edge, fill, m, min] of [[layers.mid, "#c3a75c", "#fff1b8", 10, 2.6], [layers.big, "#c98a2a", "#ffc85a", 14, 4], [layers.fly, "#a3542a", "#ff9d5c", 13, 4]] as const) { g.strokeStyle = edge; g.lineWidth = wide2(m, min) + 2.2 * px; g.stroke(path); g.strokeStyle = fill; g.lineWidth = wide2(m, min); g.stroke(path); }
    g.strokeStyle = "#565b63"; g.lineWidth = wide2(4, 2.4); g.stroke(layers.rail); g.strokeStyle = "#ffffff"; g.lineWidth = wide2(2, 1.2); g.setLineDash([7 * px, 7 * px]); g.stroke(layers.rail); g.setLineDash([]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const taken: [number, number, number, number][] = [], fits = (x: number, y: number, hw: number, hh: number) => { if (x + hw < 0 || y + hh < 0 || x - hw > w || y - hh > h || taken.some(t => Math.abs(t[0] - x) < t[2] + hw && Math.abs(t[1] - y) < t[3] + hh)) return false; taken.push([x, y, hw, hh]); return true; };
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    const at = (x: number, z: number): XZ => [ox + (x + MX) * k, oy + (z + MZ) * k];
    // Places first, then street names from the big roads down; anything that would overlap is left out.
    for (const [i, p] of places.entries()) {
      const [x, y] = at(p.x, p.z), stop = i < missions.length; g.font = `700 ${12.5 * d}px system-ui, sans-serif`;
      const label = p.name.replace("Pintu KA · ", "KA "), hw = g.measureText(label).width / 2 + 4 * d; if (x < 0 || y < 0 || x > w || y > h) continue;
      g.fillStyle = stop ? "#0f7a43" : "#8a4fb0"; g.beginPath(); g.arc(x, y, 5 * d, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.lineWidth = 1.6 * d; g.stroke(); taken.push([x, y, 6 * d, 6 * d]);
      if (!fits(x, y + 16 * d, hw, 7.5 * d)) continue; g.lineWidth = 3.4 * d; g.strokeText(label, x, y + 16 * d); g.fillStyle = stop ? "#0b5c33" : "#663088"; g.fillText(label, x, y + 16 * d);
    }
    for (const s of streetLabels) {
      if (k < [0.1, 0.32, 0.85][s.rank] * d) break; const [x, y] = at(s.x, s.z), size = [13, 12, 11][s.rank] * d; if (x < 0 || y < 0 || x > w || y > h) continue;
      g.font = `600 ${size}px system-ui, sans-serif`; const hw = g.measureText(s.n).width / 2, ca = Math.abs(Math.cos(s.a)), sa = Math.abs(Math.sin(s.a)); if (!fits(x, y, hw * ca + size * 0.6, hw * sa + size * 0.6)) continue;
      g.save(); g.translate(x, y); g.rotate(s.a); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 3.4 * d; g.strokeText(s.n, 0, 0); g.fillStyle = "#3a3f48"; g.fillText(s.n, 0, 0); g.restore();
    }
  }
  const fitMap = (c: HTMLCanvasElement) => {
    if (recentre) { // open on the rider's own neighbourhood
      recentre = false; zoom = 3; const k = Math.max(c.width / MAPW, c.height / MAPH) * zoom;
      mapLeft = (MAPW / 2 - (car.x + MX) * MAPK) * k / c.width; mapTop = (MAPH / 2 - (car.z + MZ) * MAPK) * k / c.height;
    }
    const sc = Math.max(c.width / MAPW, c.height / MAPH) * zoom; // the map always covers the whole screen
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
    missionLength = Math.hypot(missions[n].pos.x - car.x, missions[n].pos.z - car.z) * 1.35;
  };
  nextMission();

  const onKey = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && started) e.preventDefault();
    if (down && (k === "p" || k === "escape") && started) { api.setPaused(!paused); return; }
    if (down && k === "r" && started) { api.reset(); return; }
    if (down && k === "f" && started) { toggleWalk(); return; }
    if (down && k === "e" && started) { buyFlower(); return; }
    if (down && k === "h" && started) { if (!e.repeat) honk(); return; }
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
    dpr = touch ? want : Math.max(want, Math.min(devicePixelRatio, 560 / h));
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    glowMat.uniforms.uPx.value = h * dpr;
    if (composer) { composer.setPixelRatio(dpr); composer.setSize(w, h); bloom!.resolution.set(w / 2, h / 2); }
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(o.host); resize();

  const tilt = new THREE.Matrix4(), sc3 = new THREE.Vector3(), gaze = new THREE.Vector3();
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
    sun.position.set(sx, sy + car.y, sz).addScaledVector(sunDir, 160); sun.target.position.set(sx, sy + car.y, sz);
    skyMat.uniforms.sunDir.value.copy(sunDir);
    skyMat.uniforms.sunColor.value.copy(env.sun).multiplyScalar(Math.min(1, env.sunI / 2) * (1 - env.rain * 0.9));
    renderer.toneMappingExposure = env.exposure;
    scene.environmentIntensity = 0.08 + 0.32 * Math.min(env.sunI / 2.3, 1);
    headMat.emissiveIntensity = env.lamps * 1.4;
    poolMat.opacity = Math.min(env.lamps / 2, 1) * 0.85;
    const haze = Math.min(env.lamps / 3, 1) * (1 + env.rain * 0.8);
    cone.material.uniforms.uAmt.value = haze * 0.55; beam.material.uniforms.uAmt.value = haze * haze * 0.22; cone.material.visible = haze > 0.3; beamMesh.visible = haze > 0.15 && !onFoot;
    if (frame % 45 === 0) skyMirror.update(env, sunDir);
    if (shafts) {
      gaze.copy(camera.position).addScaledVector(sunDir, 500).project(camera);
      const ahead = sunDir.dot(camera.getWorldDirection(tmp)), amt = Math.max(0, Math.min(1, (ahead - 0.15) * 2)) * Math.min(env.sunI / 2, 1) * (1 - env.rain * 0.85);
      shafts.enabled = TIERS[tier].shafts && amt > 0.01;
      const u = shafts.uniforms; u.uSun.value.set(gaze.x * 0.5 + 0.5, gaze.y * 0.5 + 0.5); u.uAmt.value = amt * 0.9; u.uTint.value.copy(env.sun); u.uAspect.value = camera.aspect;
    }
    bldMat.emissiveIntensity = herMat.emissiveIntensity = modMat.emissiveIntensity = env.windows;
    shopMat.emissiveIntensity = 0.03 + env.windows * 0.62; stopArt.forEach(m => (m.emissiveIntensity = env.windows * 0.5));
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
      puddleMirror.visible=tier>=(touch?3:2) && env.wet>.45 && car.y<.5 && !floodAt(car.x,car.z,35);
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
    roadU.uWet.value = env.wet; roadU.uRain.value = env.rain; roadU.uTime.value = calm ? 0 : elapsed; roadU.uHor.value.copy(env.horizon); roadU.uTop.value.copy(env.top); cobbleMat.roughness = 1 - env.wet * 0.45; sidewalkMat.roughness = 1 - env.wet * 0.3;
    lightTraffic();
    spot.intensity = Math.min(env.lamps, 1.5) * 70;
    (headLight.material as THREE.MeshBasicMaterial).color.setScalar(.82 + Math.min(1, env.lamps) * .2);
    const dusk = Math.min(1, env.lamps / 2); fleet.night(dusk * 0.95); bridge?.night(dusk); sign?.night(dusk);
    if (frame % 2 === 0) flyovers.light(dusk, env.sunI / 2.3, calm ? 0 : elapsed);
    cloudMat.color.copy(env.horizon).lerp(C("#ffffff"), 0.55);
    mountainMat.color.copy(env.fog).lerp(C("#ffffff"), 0.55);
  }

  function stepWalk(dt: number) {
    const fwd = keys.has("arrowup") || keys.has("w") ? 1 : Math.min(1,input.throttle/.32), back = keys.has("arrowdown") || keys.has("s") ? 1 : input.brake;
    const steerIn = Math.max(-1, Math.min(1, input.steer + (keys.has("arrowleft") || keys.has("a") ? 1 : 0) - (keys.has("arrowright") || keys.has("d") ? 1 : 0)));
    const wet = car.y < 1 ? floodAt(car.x, car.z) : null;
    car.h += steerIn * 2.4 * dt;
    car.v = (fwd - back * 0.6) * (wet ? 1.3 : 2.4);
    const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
    const deck = deckAt(nx, nz, car.y, 0.9, 0.3);
    if (deck !== null || (car.y < 0.9 && !insideBuilding(nx, nz) && inBounds(nx, nz, 10))) { car.x = nx; car.z = nz; car.y = deck ?? 0; }
    walkPh += Math.abs(car.v) * dt * 4;
    legs[0].rotation.x = Math.sin(walkPh) * 0.6 * Math.min(1, Math.abs(car.v)); legs[1].rotation.x = -legs[0].rotation.x;
    walker.position.set(car.x, wet ? -0.25 : car.y, car.z); walker.rotation.y = car.h;
    player.position.set(bike.x, bike.y, bike.z); player.rotation.y = bike.h;
  }

  function stepPlayer(dt: number) {
    if (onFoot) { stepWalk(dt); return; }
    const fwdKey = keys.has("arrowup") || keys.has("w"), backKey = keys.has("arrowdown") || keys.has("s");
    // The stick requests a cruising speed. Taper drive torque near the target.
    const targetSpeed = input.throttle * 22;
    const throttle = fwdKey ? 1 : Math.min(input.throttle, Math.max(0, (targetSpeed-car.v)*.35));
    // Ramp the brake in over a tenth of a second instead of grabbing.
    car.brake += (Math.max(input.brake, backKey ? 1 : 0) - car.brake) * (1 - Math.exp(-dt * 11));
    const brake = car.brake < 0.03 ? 0 : car.brake;
    const steerIn = Math.max(-1, Math.min(1, input.steer + (keys.has("arrowleft") || keys.has("a") ? 1 : 0) - (keys.has("arrowright") || keys.has("d") ? 1 : 0)));
    const hand = input.handbrake || keys.has(" ");
    if (brake > 0 && car.v > 0.5) car.v -= 20 * brake * dt;
    else if (brake > 0) car.v = Math.max(car.v - 5 * brake * dt, -3);
    car.v += throttle * (car.v < 0 ? 16 : 15 * (1 - car.v / 31)) * dt;
    car.v -= car.v * 0.2 * dt + (throttle || brake ? 0 : Math.sign(car.v) * Math.min(Math.abs(car.v), 1.8 * dt));
    if (hand) car.v *= 1 - 2.5 * dt;
    car.v = Math.min(car.v, 30,railway.speed(car.x,car.z),railway.limit(car.x,car.z,car.h,.8));
    const fl = car.y < 1 ? floodAt(car.x, car.z) : null;
    if (fl) {
      car.v = Math.min(car.v, 3.5);
      if (!floodWarned) { floodWarned = true; setToast(fl.line); audio?.horn(0.6); }
    } else floodWarned = false;
    // Touch: a soft curve around the centre, scaled by the chosen sensitivity, less lock as speed rises, and
    // a quicker return to straight than turn-in. Keyboard keeps its direct feel.
    const sp = Math.abs(car.v), touch = input.throttle > 0 || input.steer !== 0;
    const steering = touch ? Math.sign(steerIn) * Math.pow(Math.abs(steerIn), 1.7) * steerGain / (1 + sp * 0.028) : steerIn;
    const centring = Math.abs(steering) < Math.abs(car.steer);
    car.steer += (steering - car.steer) * (1 - Math.exp(-dt * (touch ? (centring ? 8 : 4.5) : 6)));
    car.h += car.steer * 2.1 * Math.min(sp / 4, 1) * (1 - Math.min(sp / 40, 0.45)) * Math.sign(car.v || 1) * dt;
    if (touch && Math.abs(steerIn) < 0.06 && car.v > 2.5) {
      // Hands-off on a street: drift gently back to the direction of the road. Never turns a corner for you.
      const road = nearestSeg(car.x, car.z, car.y);
      if (road && road.len > 6) {
        const facing = Math.sin(car.h) * road.ux + Math.cos(car.h) * road.uz, want = Math.atan2(road.ux * Math.sign(facing), road.uz * Math.sign(facing));
        const error = Math.atan2(Math.sin(want - car.h), Math.cos(want - car.h));
        if (Math.abs(error) < 0.42) car.h += error * (1 - Math.exp(-dt * 1.5));
      }
    }
    const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
    const wheelClearance = 1.4 + .28; // discard the road query margin, then allow for the scooter width
    const floorAt = (x: number, z: number) => deckAt(x, z, car.y, 0.9, 0.28) ?? (car.y < 0.9 && (onRoad(x, z, wheelClearance) || onPavement(x, z)) && !hitsSolid(x, z, 0.3) ? 0 : null);
    const ok = (x: number, z: number) => floorAt(x, z) !== null;
    if (ok(nx, nz)) { car.x = nx; car.z = nz; }
    else if (ok(nx, car.z)) { car.x = nx; car.v *= 1 - 3 * dt; }
    else if (ok(car.x, nz)) { car.z = nz; car.v *= 1 - 3 * dt; }
    else { car.v *= -0.2; blocked += dt * 4; if (sp > 5 && bump <= 0) { const wall=pick(L.WALL); setToast(wall); audio?.speak(wall.su); audio?.crash(); bump = 1.5; } }
    const climb = (floorAt(car.x, car.z) ?? car.y) - car.y, pace = Math.max(Math.abs(car.v) * dt, 0.02);
    car.y += climb * (1 - Math.exp(-dt * 24));
    player.rotation.x += (THREE.MathUtils.clamp(-climb * (1 - Math.exp(-dt * 24)) / pace * Math.sign(car.v || 1), -0.12, 0.12) - player.rotation.x) * (1 - Math.exp(-dt * 6));
    blocked = Math.max(0, blocked - dt);
    stall = throttle > 0 && railway.limit(car.x,car.z,car.h,.8)===Infinity && sp < 0.8 ? stall + dt : 0;
    const fx0 = Math.sin(car.h), fz0 = Math.cos(car.h);
    const deadEnd = sp > 1 && deadEnds.some(id => { const n = nodes[id], dx = n.x - car.x, dz = n.z - car.z; return Math.abs(dx) < 7 && Math.abs(dz) < 7 && dx * fx0 + dz * fz0 > 0; });
    if (blocked > 2.2 || stall > 2 || (deadEnd && car.y < 0.5 && !onRoad(car.x + fx0 * 9, car.z + fz0 * 9, 0))) relocate();
    for (const a of ais) {
      const dx = car.x - a.pos.x, dz = car.z - a.pos.z;
      if (Math.abs(dx) > 8 || Math.abs(dz) > 8 || Math.abs(a.pos.y - car.y) > 2.5) continue;
      // Treat long vehicles as a line of circles along their body.
      const fx = Math.sin(a.h), fz = Math.cos(a.h), half = LENGTH[a.kind] / 2 - a.r * 0.4;
      const t = Math.max(-half, Math.min(half, dx * fx + dz * fz)), px = a.pos.x + fx * t, pz = a.pos.z + fz * t;
      const ex = car.x - px, ez = car.z - pz, d = Math.hypot(ex, ez), min = (a.kind === "bike" ? 0.6 : a.kind === "brt" || a.kind === "bandros" || a.kind === "persib" ? 1.3 : 0.95) + 0.5;
      if (d < min && d > 0.001) {
        const px2 = car.x + (ex / d) * (min - d), pz2 = car.z + (ez / d) * (min - d);
        // How hard the two really meet: closing speed along the line between them. A graze only scrubs a little speed.
        const hit = closing(car.h, car.v, a.h, a.speed, -ex / d, -ez / d);
        if (hit > 1.5) car.v *= hit > 4 ? -0.3 : 0.55; else car.v *= 1 - Math.min(1, 1.5 * dt);
        if (ok(px2, pz2)) { car.x = px2; car.z = pz2; }
        if (bump <= 0 && hit > HARD_HIT) { openCrash(a.kind,hit); bump = 3; return; }
        if (bump <= 0 && sp > 0.8) { // a nudge: no questions asked, just an angry driver
          bump = 2.6; audio?.thud(); audio?.horn(0.8); const line = pick(spokenFor("crash")), who = pick(L.CRASH_LINES[a.kind] ?? L.CRASH_LINES.hatch).who;
          chat = { who, ...line }; chatId++; chatTimer = 6; audio?.speak(line.su);
        }
      }
    }
    car.lean += (-car.steer * Math.min(sp / 14, 1) * 0.45 - car.lean) * (1 - Math.exp(-dt * 8));
    // Up on the kerb: a bump, a slower pace, and pedestrians who do not take it quietly.
    const up2 = car.y < 0.5 && !onRoad(car.x, car.z, 1.4 + 0.05) && deckAt(car.x, car.z, car.y, 0.9) === null;
    if (up2 && !kerbUp) { bumpY = 0.1; setToast(L.WALK_RIDE); audio?.thud(); }
    kerbUp = up2; if (up2) { car.v = Math.min(car.v, 7.5); } brushPeople(dt);
    lift += ((up2 ? CURB : 0) - lift) * (1 - Math.exp(-dt * 16)); bumpY *= Math.exp(-dt * 9);
    player.position.set(car.x, car.y + lift + bumpY * Math.abs(Math.sin(elapsed * 30)), car.z); player.rotation.y = car.h; leanPivot.rotation.z = car.lean;
    leanPivot.rotation.x = THREE.MathUtils.lerp(leanPivot.rotation.x, brake && car.v > 1 ? 0.04 : -throttle * 0.02, 0.12);
    poseRider(dt);
    wheels.forEach(w => (w.wm.rotation.x += (car.v * dt) / w.r));
    tailMat.color.setScalar(brake && car.v > 0.3 ? 3.2 : 1 + env.lamps * 0.4);
    // Jumping the lights means crossing the stop line while it shows red.
    if (car.y < 2) for (const a of armGrid.at(car.x, car.z)) {
      if (!a.in || fx0 * a.dx + fz0 * a.dz < 0.7) continue;
      const dx = a.x - car.x, dz = a.z - car.z, past = STOP - (dx * a.dx + dz * a.dz), side = dx * a.dz - dz * a.dx; // side: metres from the centre line, negative on the left half
      if (past < 0 || past > 2.5 || Math.abs(side) > a.w / 2 || (a.out && side > 0) || lastLight === a) continue;
      lastLight = a;
      if (sp > 4 && lightState(a.g, a.id).s === "r") { points = Math.max(0, points - 20); setToast(L.RED_LIGHT); audio?.horn(1); }
    }
    if (lastLight && Math.hypot(lastLight.x - car.x, lastLight.z - car.z) > 30) lastLight = null;
  }

  let kerbUp = false, lift = 0, bumpY = 0, protest = 0;
  /** People on the pavement jump out of the way of the bike, and complain when it touches them. */
  function brushPeople(dt: number) {
    protest -= dt;
    for (const p of peds) {
      const px = p.x + p.ox, pz = p.z + p.oz, dx = px - car.x, dz = pz - car.z;
      if (Math.abs(dx) > 2.4 || Math.abs(dz) > 2.4) continue;
      const d = Math.hypot(dx, dz) || 0.01, ahead = (dx * Math.sin(car.h) + dz * Math.cos(car.h)) * Math.sign(car.v || 1);
      if (d < 2.2 && ahead > -0.3 && Math.abs(car.v) > 1) { p.ox += dx / d * dt * 2.2; p.oz += dz / d * dt * 2.2; }
      // A hit means the bike itself touches a person who is really drawn there.
      if (d > 0.5 || ahead < -0.1 || p.grow < 1 || p.fall || Math.abs(car.v) < 0.8) continue;
      const push = 0.5 + Math.abs(car.v) * 0.12; p.ox += dx / d * push; p.oz += dz / d * push; p.fall = 1; car.v *= 0.35;
      if (protest > 0) continue;
      protest = 2.6; points = Math.max(0, points - 15); audio?.thud();
      const text = pick(L.PROTEST), voiced = rand() < 0.5 ? pick(spokenFor("ped")) : null;
      chat = voiced ? { who: text.who, ...voiced } : text; chatId++; chatTimer = 7; setToast({ su: "Nabrak nu leumpang! −15", id: "Menabrak pejalan kaki! −15" }); if (voiced) audio?.speak(voiced.su);
    }
  }
  const aiCells = new Map<number, Ai[]>();
  const aiKey = (x: number, z: number) => (Math.floor(x / 24) + 2000) * 4096 + Math.floor(z / 24) + 2000;
  const driverHorn = (a: Ai, v: number) => audio?.horn(v * Math.max(0, 1 - Math.hypot(a.pos.x - car.x, a.pos.z - car.z) / 45));
  const near5 = (a: Ai) => { const out: Ai[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of aiCells.get(aiKey(a.pos.x + i * 24, a.pos.z + j * 24)) ?? []) if (b !== a && Math.abs(b.pos.y - a.pos.y) < 2.5) out.push(b); return out; };
  /** The rider's horn: drivers ahead hear it, and most of them pull over for a moment. */
  function honk() {
    if (!started || paused || mapHold || crash) return;
    audio?.horn(1);
    const fx = Math.sin(car.h), fz = Math.cos(car.h);
    for (const a of ais) { const dx = a.pos.x - car.x, dz = a.pos.z - car.z, al = dx * fx + dz * fz; if (al > 0 && al < 24 && Math.abs(dx * fz - dz * fx) < 5 && rand() < 0.85) a.yieldT = 2.5 + rand() * 1.5; }
  }
  function stepTraffic(dt: number) {
    for (const l of aiCells.values()) l.length = 0;
    for (const b of ais) { const k = aiKey(b.pos.x, b.pos.z); let l = aiCells.get(k); if (!l) aiCells.set(k, (l = [])); l.push(b); }
    for (const a of ais) {
      if (a.rest > 0) { a.rest -= dt; if (a.rest > 0) { a.pos.y = -999; a.g.visible = false; continue; } spawn(a, true); if (a.pos.y < -99) a.rest = 2; } // not on tour just now
      if (a.wps.length < 2) { const n = nextEdge(a); if (n < 0) { spawn(a, true); continue; } pushEdge(a, n); }
      const tgt = a.wps[0]; tmp.subVectors(tgt, a.base); const dist = tmp.length();
      // Reached, or already passed it (never turn around for a waypoint behind us).
      if (dist < 0.6 || (dist < 5 && tmp.x * Math.sin(a.h) + tmp.z * Math.cos(a.h) < 0)) { a.wps.shift(); continue; }
      fwd.set(Math.sin(a.h), 0, Math.cos(a.h));
      let want = (SPEED[edges[a.edge].seg.k] ?? 7) * (a.kind === "bike" ? 1.2 : a.kind === "bandros" ? 0.75 : 1);
      const half = LENGTH[a.kind] / 2;
      const gateSpeed=railway.limit(a.pos.x,a.pos.z,a.h,half);
      want=Math.min(want,railway.speed(a.pos.x,a.pos.z),gateSpeed);
      for (const arm of a.pos.y < 2 ? armGrid.at(a.pos.x, a.pos.z) : []) {
        if (!arm.in || fwd.x * arm.dx + fwd.z * arm.dz < 0.7) continue;
        const dx = arm.x - a.pos.x, dz = arm.z - a.pos.z; if (Math.abs(dx * arm.dz - dz * arm.dx) > arm.w / 2 + 0.5) continue;
        const remaining = dx * arm.dx + dz * arm.dz - STOP - 0.6 - half; if (remaining < -1.4 || remaining > 26) continue;
        const st = lightState(arm.g, arm.id); if (st.s === "g" || (st.s === "y" && remaining < 5 && a.speed > 4)) continue;
        want = Math.min(want, Math.max(0, remaining) * 1.5, Math.sqrt(16 * Math.max(0, remaining)));
        a.speed = Math.min(a.speed, Math.max(0, remaining) / Math.max(dt, .001));
      }
      const check = (px: number, pz: number, r: number, otherHalf: number, crossing: boolean) => {
        const rx = px - a.pos.x, rz = pz - a.pos.z, ahead = rx * fwd.x + rz * fwd.z;
        if (ahead <= 0 || ahead > 14 + half + otherHalf) return;
        const lat = Math.abs(rx * fwd.z - rz * fwd.x);
        if (!crossing && lat < (a.kind === "bike" ? 0.9 : 1.4) + r) want = Math.min(want, Math.max(0, (ahead - half - otherHalf - 1.2) * 1.5));
        else if (crossing && ahead < 6 + half && lat < 1.8 + r) want = 0;
      };
      for (let ci = -1; ci <= 1; ci++) for (let cj = -1; cj <= 1; cj++) for (const b of aiCells.get(aiKey(a.pos.x + ci * 24, a.pos.z + cj * 24)) ?? []) {
        if (b === a || Math.abs(b.pos.y - a.pos.y) > 2.5 || Math.abs(b.pos.x - a.pos.x) > 24 || Math.abs(b.pos.z - a.pos.z) > 24) continue;
        const dot = Math.sin(b.h) * fwd.x + Math.cos(b.h) * fwd.z;
        if (dot > 0.4) check(b.pos.x, b.pos.z, b.kind === "bike" ? 0.3 : 0.9, LENGTH[b.kind] / 2, false);
        else if (dot > -0.4 && b.id < a.id) check(b.pos.x, b.pos.z, b.r * 0.5, 0, true);
      }
      const clear = want;
      const level = Math.abs(a.pos.y - car.y) < 2.5; // the rider may be on the flyover overhead
      if (level) check(car.x, car.z, 0.4, a.kind === "bike" ? 1.6 : 3.4, false); // stop with room to steer around the rider
      // Anticipate the rider crossing the lane before the current positions overlap.
      const horizon=.72;
      const rx=level?car.x-a.pos.x:1e4, rz=car.z-a.pos.z;
      const vx=Math.sin(car.h)*car.v-fwd.x*a.speed, vz=Math.cos(car.h)*car.v-fwd.z*a.speed;
      const closest=Math.min(horizon,-(rx*vx+rz*vz)/(vx*vx+vz*vz+.001));
      if(closest>0 && rx*fwd.x+rz*fwd.z>0 && Math.hypot(rx+vx*closest,rz+vz*closest)<a.r+1.1) { want=0; if(a.speed>4 && a.alarm<=0){ a.alarm=3; driverHorn(a,.8); } }
      // How this driver answers the rider, scaled by temperament: give way to a horn, squeeze past someone
      // dawdling in the lane, leave room alongside, and slow down to gawk at a crash.
      let sway = 0;
      a.alarm -= dt; a.yieldT -= dt;
      const ahead = rx * fwd.x + rz * fwd.z, left = rx * fwd.z - rz * fwd.x, range = Math.hypot(rx, rz);
      const near = started && range < 26, blockedByRider = near && want < clear - 0.5 && a.speed < 5;
      const room = (o: number) => { const x = a.base.x + Math.cos(a.h) * o, z = a.base.z - Math.sin(a.h) * o, r = a.kind === "bike" ? 0.4 : 1; return a.base.y > 0.9 ? deckAt(x, z, a.base.y, 1, r) !== null : onRoad(x, z, 1.4 + r); };
      if (blockedByRider) {
        a.wait += dt;
        const patience = 3.5 - a.mood * 2;
        if (a.wait > patience && a.alarm <= 0) { a.alarm = 4 + (1 - a.mood) * 5; driverHorn(a, 0.45 + a.mood * 0.4); }
      } else a.wait = Math.max(0, a.wait - dt * 0.5);
      if (a.wait > 1.6 - a.mood && ahead > -3 && a.kind !== "brt" && a.kind !== "bandros" && a.kind !== "persib") {
        // Overtake on whichever side has asphalt and no one else in it.
        const gapSide = (a.kind === "bike" ? 1.3 : 2.3);
        const lane = left + a.off; // the rider's place across the lane, measured from this driver's path
        for (const o of [lane - gapSide, lane + gapSide].sort((m, n) => Math.abs(m - a.off) - Math.abs(n - a.off))) {
          if (Math.abs(o) > 3.6 || !room(o)) continue;
          const taken = near5(a).some(b => { const bx = b.pos.x - a.base.x, bz = b.pos.z - a.base.z, al = bx * fwd.x + bz * fwd.z, la = bx * fwd.z - bz * fwd.x; return al > -2 && al < 16 && Math.abs(la - o) < b.r * 0.5 + 1.1; });
          if (taken) continue;
          // Creep while pulling out; only go past once there is clear air beside the rider.
          sway = o; want = Math.abs(left) > gapSide - 0.45 || ahead < -half ? Math.min(clear, 3.6) : ahead > half + 1.3 ? Math.min(clear, 1.5) : 0; break;
        }
      } else if (near && Math.abs(ahead) < half + 2.5 && Math.abs(left) < a.r + 1.5) { const o = -Math.sign(left) * 0.55; if (room(o)) sway = o; }
      if (a.yieldT > 0) { const o = a.kind === "bike" ? 1.1 : 0.8; if (room(o)) sway = o; want *= 0.55; } // pull to the kerb (traffic keeps left)
      if (impactAge < 7 && range < 38) want = Math.min(want, 2.4 + range * 0.06);
      if (env.rain > 0.3) { if (floodAt(a.pos.x, a.pos.z)) want = Math.min(want, 2.2); else if (floodAt(a.pos.x, a.pos.z, 160)) want = Math.min(want, 3.5); } // macét
      // Metro Jabar Trans calls at every halte on its way: pull in to the kerb, let people off and on, then move off again.
      if (a.kind === "brt" && a.pos.y < 1) {
        const call = callAt(a);
        if (call) {
          sway = Math.max(0, Math.min(5, call.left - 1.5));
          if (a.door!.visible) { want = 0; a.speed = 0; a.stuck = 0; if (!stepRiders(a, dt)) closeDoors(a); }
          else { want = Math.min(want, Math.max(0.5, Math.sqrt(2.6 * Math.max(0, call.ahead - 0.3)))); if (call.ahead < 0.35 && Math.abs(call.ahead) < 3) { a.speed = 0; openDoors(a, a.halt!); } }
        }
      }
      a.braking = want < a.speed - 0.6 || a.speed < 0.3;
      a.speed += Math.max(-12 * dt, Math.min(4 * dt, want - a.speed));
      a.speed = Math.min(a.speed,gateSpeed);
      a.stuck = a.speed < 0.2 ? a.stuck + dt : 0;
      const away = Math.hypot(a.pos.x - car.x, a.pos.z - car.z);
      if (away > ACTIVE + 40 || (a.stuck > 25 && away > 80)) { if (a.kind === "persib") a.rest = 50 + rand() * 70; else spawn(a, true); continue; } // recycle far cars, clear rare gridlocks off-screen
      a.base.addScaledVector(tmp.normalize(), Math.min(dist, a.speed * dt));
      a.h = lerpAngle(a.h, Math.atan2(tmp.x, tmp.z), 1 - Math.exp(-dt * 6));
      // Ease sideways only while rolling: a parked car can't slide.
      a.off += THREE.MathUtils.clamp(sway - a.off, -1, 1) * Math.min(1, a.speed / 1.2) * 1.5 * dt;
      a.pos.set(a.base.x + Math.cos(a.h) * a.off, a.base.y, a.base.z - Math.sin(a.h) * a.off);
      a.g.rotation.x += (-Math.asin(THREE.MathUtils.clamp(tmp.y, -0.2, 0.2)) - a.g.rotation.x) * (1 - Math.exp(-dt * 5));
      a.g.position.copy(a.pos); a.g.rotation.y = a.h + THREE.MathUtils.clamp(sway - a.off, -1, 1) * Math.min(1, a.speed / 1.2) * 0.9 / (1.6 + a.speed);
    }
  }

  function stepWorld(dt: number, t: number) {
    let n = 0, recolour = false;
    peds.forEach((p, k) => {
      const dx = p.x - car.x, dz = p.z - car.z;
      if (k < POOL && (!p.s || Math.max(Math.abs(dx), Math.abs(dz)) > PED_VIEW)) { if (k % 6 === frame % 6) sendOut(p, started ? 18 : 4, PED_VIEW * 0.97, started); return; }
      if (p.hide || n >= P || Math.abs(dx) > PED_VIEW || Math.abs(dz) > PED_VIEW) return;
      p.grow = Math.min(1, p.grow + dt * 2.5);
      let ry = p.ry, swing = 0;
      if (p.s) {
        p.d += p.sp * dt; p.gait += Math.abs(p.sp) * dt * 4.6; swing = 1;
        if (p.d < p.a || p.d > p.b) walkOn(p);
        const s = p.s, past = segSolids.get(s)?.some(o => o.side === p.side && Math.abs(o.d - p.d) < o.r + 1.8);
        p.off += ((past ? 0.42 : p.lane) - p.off) * (1 - Math.exp(-dt * 2.2));
        [p.x, p.z] = along(s, p.d, p.side, s.w / 2 + p.off); ry = p.ry = lerpAngle(p.ry, Math.atan2(s.ux * Math.sign(p.sp), s.uz * Math.sign(p.sp)), 1 - Math.exp(-dt * 7));
      } else if (p.walk) swing = 1;
      else ry += Math.sin(t * 0.3 + k) * 0.25;
      if (p.ox || p.oz || p.fall) { // stepping aside, or stumbling after a knock; they walk it off
        const e = Math.exp(-dt * 0.55); p.ox *= e; p.oz *= e; p.fall = Math.max(0, p.fall - dt * 0.7); if (Math.abs(p.ox) + Math.abs(p.oz) < 0.02) p.ox = p.oz = 0;
        ry = p.fall ? Math.atan2(car.x - p.x - p.ox, car.z - p.z - p.oz) : ry;
      }
      const h = height[k] * p.grow;
      m4.compose(v3.set(p.x + p.ox, CURB + Math.abs(Math.cos(p.gait)) * 0.03 * swing, p.z + p.oz), q.setFromAxisAngle(up, ry), sc3.set(h, h, h));
      if (p.fall) m4.multiply(tilt.makeRotationX(-Math.sin(p.fall * Math.PI) * 0.75));
      pedLegs.setMatrixAt(n, m4); gaitAttr.setXY(n, p.gait, swing);
      if (drawn[n] !== k) { drawn[n] = k; recolour = true; const [a, b, c] = look3[k]; pedBody.setColorAt(n, a); pedHead.setColorAt(n, b); pedHair.setColorAt(n, c); }
      n++;
    });
    for (const m of [pedLegs, pedBody, pedHead, pedHair]) { m.count = n; if (recolour && m.instanceColor) m.instanceColor.needsUpdate = true; }
    pedLegs.instanceMatrix.needsUpdate = gaitAttr.needsUpdate = true;
    for (const g of ghosts) {
      const m = g.mesh!; if (!m.visible) continue;
      const dx = car.x - g.x, dz = car.z - g.z, d = Math.hypot(dx, dz), turn = d < 14 ? Math.atan2(dx, dz) : g.ry;
      g.near += ((d < 5 ? 1 : 0) - g.near) * (1 - Math.exp(-dt * 7));
      m.rotation.y = lerpAngle(m.rotation.y, turn, 1 - Math.exp(-dt * 3));
      // Pocong hop, kuntilanak float, everyone else sways; all of them lunge when you come close.
      const wrapped = g.kind === "pocong" || g.kind === "pocongHitam", floats = g.kind === "kuntilanak" || g.kind === "kuntiMerah";
      m.position.y = CURB + (wrapped ? Math.abs(Math.sin(t * 3 + g.ph)) * 0.16 : floats ? 0.1 + Math.sin(t * 1.4 + g.ph) * 0.07 : 0);
      m.rotation.z = Math.sin(t * 1.3 + g.ph) * 0.05; m.rotation.x = g.near * 0.28 + Math.sin(t * 0.9 + g.ph) * 0.02;
    }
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
      camPos.set(car.x + Math.sin(a) * 9, car.y + 3.2, car.z + Math.cos(a) * 9);
      camera.position.lerp(camPos, 1 - Math.exp(-dt * 3)); camera.lookAt(car.x, car.y + 1.2, car.z);
      return;
    }
    car.camH = lerpAngle(car.camH, car.h + (car.v < -1 ? Math.PI : 0), 1 - Math.exp(-dt * 4));
    const portrait = camera.aspect < 1 ? 1.3 : 1;
    lookIdle += dt;
    if (!drag && lookIdle > 1.5) { const k = Math.exp(-dt * 2); lookYaw *= k; lookPitch *= k; }
    const dist = (onFoot ? 4.2 : wide ? 9.5 : 5.6) * portrait, h = (onFoot ? 2.3 : wide ? 4.6 : 2.5) * portrait + lookPitch * dist, yaw = car.camH + lookYaw;
    camPos.set(car.x - Math.sin(yaw) * dist, car.y + h, car.z - Math.cos(yaw) * dist);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8));
    const ahead = 4 * Math.max(0, 1 - Math.abs(lookYaw) * 1.5);
    look.set(car.x + Math.sin(car.h) * ahead, car.y + 1.3, car.z + Math.cos(car.h) * ahead);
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
    for (const s of streetsAt(car.x, car.z, car.y)) {
      const d = segDist(car.x, car.z, s).d - s.w / 2 + (s.n ? 0 : 6) - Math.abs(Math.sin(car.h) * s.ux + Math.cos(car.h) * s.uz) * 2;
      if (d < bd) { bd = d; best = s; }
    }
    if (best?.ya !== undefined && best.n.includes("Mochtar")) return "Jembatan Pasupati";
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
    const bell = railway.step(elapsed, dt, car.x, car.z); bellTimer -= dt; if (bell > 0 && bellTimer <= 0) { bellTimer = 0.55; audio?.bell(bell); }
    updateLights(); if (frame % 15 === 0) updateBoards();
    if (frame % 20 === 0) { refreshTrees(); updateTiles(); if (started) stampHere(); }
    if (!pumpRoads(mobile ? 2 : 3)) pumpTiles(mobile ? 3 : 4);
    if (started) {
      const sub = Math.ceil(dt * 60 - 1e-6) || 1;
      for (let i = 0; i < sub && !crash; i++) stepPlayer(dt / sub);
      clock = (clock + dt) % 1440;
      const m = missions[mission];
      if (Math.hypot(car.x - m.pos.x, car.z - m.pos.z) < 6 && Math.abs(car.y - m.pos.y) < 3) {
        const { stars, gain } = fare(missionLength, elapsed - missionStart, combo), rank = rankOf(save.xp), ln = pick(rand() < 0.6 ? spokenFor("arrive") : L.ARRIVE);
        points += gain; save.xp += gain; save.trips++; combo = Math.min(5, combo + 1); stampHere(); bank(); audio?.speak(ln.su); audio?.chime(); nextMission();
        const risen = rankOf(save.xp);
        if (risen > rank) setToast({ su: `Naék pangkat: ${RANKS[risen].name}!`, id: `Warna motor ${PAINTS[risen][0]} terbuka. +${gain}` });
        else setToast({ su: `${"★".repeat(stars)}${"☆".repeat(3 - stars)} ${ln.su} +${gain}`, id: `${ln.id} +${gain}${combo > 2 ? ` · beruntun ×${combo - 1}` : ""}` });
      }
      if (waypoint && Math.hypot(car.x - waypoint.x, car.z - waypoint.z) < 7 && Math.abs(car.y - waypoint.y) < 3) { waypoint = null; routeTimer = 0; setToast(L.WAYPOINT_DONE); audio?.chime(); }
      routeTimer -= dt;
      if (routeTimer <= 0) { routeTimer = 1.2; updateRoute(); }
      else if (route.length) route[0] = [car.x, car.z];
      chatTimer -= dt;
      if (chatTimer <= 0) {
        chatTimer = 9 + rand() * 9;
        const haunted = ghosts.some(g => Math.hypot(g.x - car.x, g.z - car.z) < 32);
        // Three in four remarks are real recorded voices; the rest are written lines, shown as text only.
        const spoken = SPOKEN_CHATTER.filter(c => c !== chat && (c.where === "hujan" ? env.rain > 0.4 : c.where === "hantu" ? haunted : !haunted || rand() < 0.35));
        const written = L.CHATTER.filter(c => c !== chat && (env.rain > 0.5 || c.who !== "Teteh"));
        chat = pick(rand() < 0.75 && spoken.length ? spoken : written);
        chatId++;
        audio?.speak(chat.su);
      }
      hornTimer -= dt;
      if (hornTimer <= 0) { hornTimer = 2 + rand() * 5; if (trafficLevel > 0.2) audio?.horn(0.25 + rand() * 0.5); }
    } else { player.position.set(car.x, 0, car.z); player.rotation.y = car.h; }
    stepTraffic(dt);
    stepWorld(dt, t);
    const m = missions[mission], d = dest();
    marker.position.set(d.x, d.y, d.z);
    stepCamera(dt, t);
    sky.position.copy(camera.position);
    if (frame % 3 === 0) drawMinimap();
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      const hh = Math.floor(clock / 60), mm = Math.floor(clock % 60);
      o.onHud({ speed: Math.round(Math.abs(car.v) * 3.6), street: streetName(), points, clock: `${String(hh).padStart(2, "0")}.${String(mm).padStart(2, "0")}`,
        mission: missionLine(), place: m.place, distance: Math.round(Math.hypot(car.x - m.pos.x, car.z - m.pos.z)), sign: started ? computeSign() : null,
        waypoint: !!waypoint, toast, toastId, chat, chatId, onFoot, canWalk: onFoot || !!floodAt(car.x, car.z, 30), shop: nearStall(), photo: atJpo(),
        save: { ...save, points }, combo, left: Math.ceil(parTime(missionLength) - (elapsed - missionStart)) });
    }
  }

  function render() { if (TIERS[tier].post && composer) composer.render(); else renderer.render(scene, camera); }

  /** Apply a quality tier: resolution cap, shadow map, post chain, reflections, shadow casters. */
  function setTier(t: number) {
    tier = Math.max(range.min, Math.min(range.max, t));
    const T = TIERS[tier];
    renderer.shadowMap.enabled = sun.castShadow = T.cast; // the light flag is what makes three rebuild shaders with or without shadows
    if (T.post) ensurePost();
    if (T.ao && composer && !gtao) {
      gtao = new GTAOPass(scene, camera, 512, 512);
      gtao.updateGtaoMaterial({ radius: 1.2, distanceExponent: 2, thickness: 0.8, scale: 1, samples: 12 }); gtao.blendIntensity = 0.75;
      composer.insertPass(gtao, 1);
    }
    if (gtao) gtao.enabled = T.ao;
    if (composer) for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== T.samples) { rt.samples = T.samples; rt.dispose(); }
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
  let settle = 2, cool = 0, upStreak = 0, upBlockedUntil = 0, upWait = 15;
  function adapt(dt: number) {
    if (settle > 0) { settle -= dt; win.length = 0; return; }
    win.push(dt * 1000);
    if (win.length < 50) return;
    const sorted = [...win].sort((a, b) => a - b), med = sorted[25], p90 = sorted[45]; win.length = 0;
    if (cool > 0) { cool -= 1; return; }
    const slowMed = touch ? 38 : 21, fastMed = touch ? 35 : 17.6, fastP90 = touch ? 42 : 21, floor = touch ? 0.8 : 0.75;
    if (med > slowMed) {
      upStreak = 0; cool = 2;
      if (resScale > floor) { resScale = Math.max(floor, Math.round((resScale - 0.1) * 100) / 100); resize(); settle = 0.5; }
      else if (tier > range.min) { upBlockedUntil = elapsed + (upWait *= 2); resScale = 0.9; setTier(tier - 1); }
    } else if (med < fastMed && p90 < fastP90 && elapsed > upBlockedUntil) {
      if (++upStreak < 3) return;
      upStreak = 0; cool = 3;
      if (resScale < 1) { resScale = Math.min(1, resScale + 0.1); resize(); settle = 0.5; }
      else if (tier < range.max) setTier(tier + 1);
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
    if (touch && frameSeconds < .031) return;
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
    horn() { honk(); },
    setGfx(k) { range = rangeFor(k); resScale = 1; upBlockedUntil = 0; upWait = 15; setTier(range.start); },
    where: () => ({ x: car.x, y: car.y, z: car.z, h: car.h }),
    setSteer(g) { steerGain = THREE.MathUtils.clamp(g, 0.35, 1); },
    setSound(on) { soundOn = on; audio?.setOn(on && !paused); },
    setHold(h) { mapHold = h; if (h) recentre = true; last = performance.now(); keys.clear(); },
    resolveCrash(i) {
      if (!crash) return;
      const op = L.CRASH_OPTIONS[i] ?? L.CRASH_OPTIONS[2];
      audio?.speak(i === 1 ? spokenFor("reply")[0].su : op.reply.su);
      if (op.gamble) { if (rand() < 0.5) setToast(L.ESCAPED); else { points = Math.max(0, points - 80); setToast(L.CAUGHT); } }
      else { points = Math.max(0, points - op.cost); setToast({ su: `${op.reply.su} −${op.cost}`, id: `${op.reply.id} −${op.cost}` }); }
      crash = null; o.onCrash(null); last = performance.now(); keys.clear(); bump = 2.5;
    },
    mapView(factor,x,y,dx,dy) {
      // Keep the point under the cursor where it is; fitMap clamps to the edges.
      const next = THREE.MathUtils.clamp(factor ? zoom * factor : 1, 1, 24), k = next / zoom;
      mapLeft = factor ? (x - 0.5) * (1 - k) + mapLeft * k + dx : 0; mapTop = factor ? (y - 0.5) * (1 - k) + mapTop * k + dy : 0;
      zoom=next;
    },
    drawMap(c) {
      const g = c.getContext("2d")!, { sc, ox, oy } = fitMap(c), d = c.width / (c.clientWidth || c.width), key = [c.width, c.height, sc, ox, oy].map(Math.round).join() + sc.toFixed(4);
      // While the view is moving on a phone, stretch the last sheet; redraw it sharp as soon as it rests.
      if (key === sheetKey) sheetIdle = 0; else if (!touch || !sheetKey || ++sheetIdle > 4) { drawSheet(c.width, c.height, sc, ox, oy, d); sheetKey = key; sheetIdle = 0; sheetAt = { sc, ox, oy }; }
      const f = sc / sheetAt.sc; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = "#eef0ea"; g.fillRect(0, 0, c.width, c.height); g.drawImage(sheet, ox - sheetAt.ox * f, oy - sheetAt.oy * f, sheet.width * f, sheet.height * f);
      g.setTransform(sc, 0, 0, sc, ox, oy); strokeRoute(g, 5 * d / sc); g.setTransform(1, 0, 0, 1, 0, 0);
      const S = (x: number, z: number): XZ => [ox + (x + MX) * MAPK * sc, oy + (z + MZ) * MAPK * sc], pulse = (performance.now() / 900) % 1, goal = missions[mission];
      if (goal) { const [x, y] = S(goal.pos.x, goal.pos.z); g.strokeStyle = `rgba(232,106,16,${1 - pulse})`; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y, (8 + pulse * 18) * d, 0, 7); g.stroke(); pin(g, x, y, "#e86a10", 10 * d); }
      if (waypoint) { const [x, y] = S(waypoint.x, waypoint.z); g.strokeStyle = `rgba(230,57,70,${1 - pulse})`; g.lineWidth = 3 * d; g.beginPath(); g.arc(x, y, (8 + pulse * 22) * d, 0, 7); g.stroke(); pin(g, x, y, "#e63946", 11 * d); }
      const [px, py] = S(car.x, car.z); g.fillStyle = "rgba(30,123,255,.2)"; g.beginPath(); g.arc(px, py, 20 * d, 0, 7); g.fill();
      g.translate(px, py); g.rotate(-car.h + Math.PI); g.scale(d * 0.95, d * 0.95); g.fillStyle = "#1e7bff"; g.strokeStyle = "#ffffff"; g.lineWidth = 2.6; g.lineJoin = "round";
      g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 6); g.lineTo(-10, 11); g.closePath(); g.fill(); g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0);
    },
    spawnAt() {
      if (!waypoint) return false;
      const { x, z, y } = waypoint, sg = nearestSegWhere(x, z, k => CAR_ROADS.has(k.k) || k.k === "living_street", y > 0.5 ? flySegs : segs); if (!sg) return false;
      const at = segDist(x, z, sg), one = data.roads[sg.road]?.o ?? 0, dir = one < 0 ? -1 : 1, ux = sg.ux * dir, uz = sg.uz * dir, off = roadOneway(sg) || sg.w < 5 ? 0 : sg.w / 4;
      setFoot(false); settle = Math.max(settle, 1);
      Object.assign(car, { x: at.px + uz * off, z: at.pz - ux * off, y: sg.ya === undefined ? 0 : heightOn(sg, at.t), h: Math.atan2(ux, uz), v: 0, steer: 0, lean: 0 }); car.camH = car.h;
      for (const a of ais) if (Math.hypot(a.pos.x - car.x, a.pos.z - car.z) < 16) spawn(a, true);
      arriveHere();
      blocked = stall = 0; lastLight = null; bump = 1; waypoint = null; combo = 1; missionStart = Math.min(missionStart, elapsed - 600); // no three-star time for a shortcut
      updateRoute(); setToast(L.SPAWNED); audio?.chime(); return true;
    },
    mapClick(c, px, py) {
      const { sc, ox, oy } = fitMap(c), x = (px - ox) / sc / MAPK - MX, z = (py - oy) / sc / MAPK - MZ;
      if (!inBounds(x, z)) return;
      const sg = nearestSegWhere(x, z, k => CAR_ROADS.has(k.k) || k.k === "living_street", [...segs, ...flySegs]);
      if (!sg) return;
      const q2 = segDist(x, z, sg);
      waypoint = { x: q2.px, y: sg.ya === undefined ? 0 : heightOn(sg, q2.t), z: q2.pz }; routeTimer = 0; updateRoute(); setToast(L.WAYPOINT); audio?.click();
    },
    clearWaypoint() { waypoint = null; updateRoute(); routeTimer = 0; },
    setTime(t) { time = t; target = targetEnv(time, weather); clock = CLOCK[t]; },
    setWeather(w) { weather = w; target = targetEnv(time, weather); },
    setWide(w) { wide = w; },
    setPaused(p) { if (p) { input.steer = input.brake = input.throttle = 0; input.handbrake = false; } paused = p; if (p) bank(); last = performance.now(); keys.clear(); audio?.setOn(soundOn && !p); o.onPause(p); },
    toggleWalk, buyFlower, photo, places: places.map(p => p.name),
    setPaint(i) { if (i > rankOf(save.xp)) return; save.paint = i; fairMat.color.set(PAINTS[i][1]); bank(); },
    reset() { routeTimer = 0; setFoot(false); Object.assign(car, { x: START.x, y: 0, z: START.z, h: START.h, v: 0, steer: 0, camH: START.h, lean: 0 }); },
    dispose() {
      if (disposed) return; disposed = true; if (started) bank(); audio?.dispose();
      cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", blur);
      o.host.removeEventListener("pointerdown", pd); removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); removeEventListener("pointercancel", pu);
      scene.traverse(ob => {
        const m = ob as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach(mt => { Object.values(mt).forEach(v => { if (v instanceof THREE.Texture) v.dispose(); }); mt.dispose(); });
      });
      puddleMirror?.dispose(); environmentTarget.dispose(); skyMirror.dispose(); pmrem.dispose(); composer?.passes.forEach(pass => pass.dispose()); composer?.dispose(); reflectors.forEach(r => r.dispose()); sun.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss(); // phones allow few live contexts
      removeEventListener("visibilitychange", vis);
      renderer.domElement.remove();
    },
  };
  return api;
}
