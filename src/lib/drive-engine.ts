import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * "Muter Bandung": a small procedural driving game. Everything (streets, buildings,
 * landmarks, cars, weather) is generated in code, so there are no image or model assets.
 * World units are metres. Traffic keeps left, as in Indonesia.
 */

export type TimeKey = "pagi" | "siang" | "sore" | "malam";
export type WeatherKey = "cerah" | "berawan" | "hujan";
export type DriveInput = { throttle: number; brake: number; steer: number; handbrake: boolean };
export type DriveHud = {
  speed: number; street: string; points: number; clock: string;
  mission: string; place: string; distance: number; toast: string; toastId: number;
};
export type DriveApi = {
  input: DriveInput;
  start(): void; setTime(t: TimeKey): void; setWeather(w: WeatherKey): void;
  setWide(w: boolean): void; setPaused(p: boolean): void; reset(): void; dispose(): void;
};
type Opts = {
  host: HTMLDivElement; minimap: HTMLCanvasElement; time: TimeKey; weather: WeatherKey;
  onHud(h: DriveHud): void; onProgress(p: number, label: string): void; onPause(p: boolean): void;
};

const B = 70;            // block pitch (street to street)
const W = 14;            // road width
const S = B - W;         // block size
const HALF = 2 * B;      // outermost street
const LANE = 3.4;        // lane centre offset from road centre
const V_STREETS = ["Jl. Cihampelas", "Jl. Braga", "Jl. Merdeka", "Jl. Dago", "Jl. Banceuy"];
const H_STREETS = ["Jl. Diponegoro", "Jl. Riau", "Jl. Naripan", "Jl. Asia Afrika", "Jl. Lengkong"];
const MISSIONS = [
  { place: "Braga", text: "Jemput teman di Braga", x: -70, z: -35 },
  { place: "Gedung Sate", text: "Antar dokumen ke Gedung Sate", x: 35, z: -140 },
  { place: "Alun-alun", text: "Ngabuburit di Alun-alun", x: -35, z: 70 },
  { place: "Dago", text: "Beli surabi di Dago", x: 70, z: -105 },
  { place: "Cihampelas", text: "Cari jaket di Cihampelas", x: -140, z: 35 },
  { place: "Lengkong", text: "Makan batagor di Lengkong", x: 105, z: 140 },
  { place: "Asia Afrika", text: "Foto-foto di Asia Afrika", x: 35, z: 70 },
  { place: "Taman Kota", text: "Jogging sore di Taman Kota", x: 0, z: -35 },
];
const SHOPS = ["BATAGOR", "KOPI", "DISTRO", "APOTEK", "BAKSO", "ROTI", "LAUNDRY", "WARUNG", "SURABI", "OUTLET"];
const SHOP_BG = ["#c0392b", "#1f3a5f", "#111111", "#1e8449", "#d35400", "#7d3c98", "#2874a6", "#b7950b", "#6e2c00", "#17202a"];

// ---------- small helpers ----------
function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = mulberry32(1810);
const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const wait = () => new Promise<void>(r => setTimeout(r, 16));
const lerpAngle = (a: number, b: number, k: number) => { const d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; return a + d * k; };

function colored(g: THREE.BufferGeometry, c: string | THREE.Color) {
  const col = typeof c === "string" ? new THREE.Color(c) : c;
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) =>
  colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (rt: number, rb: number, h: number, x: number, y: number, z: number, c: string, seg = 10) =>
  colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
function merge(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error("merge failed");
  parts.forEach(p => p.dispose());
  return g;
}

/** Facade texture: 4 bays x 4 floors of windows; a second map lights some of them at night. */
function facadeTextures() {
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = 256; return c; };
  const a = mk(), e = mk(); const g = a.getContext("2d")!, ge = e.getContext("2d")!;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
  ge.fillStyle = "#000000"; ge.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 64 + 17, y = j * 64 + 14;
    g.fillStyle = "#e2dccf"; g.fillRect(x - 3, y - 3, 36, 44);
    g.fillStyle = "#4a5866"; g.fillRect(x, y, 30, 38);
    g.fillStyle = "#6f8193"; g.fillRect(x, y, 30, 10);
    g.fillStyle = "#d6cfc0"; g.fillRect(x - 4, y + 38, 38, 4);
    if ((i * 7 + j * 3) % 5 < 3) { ge.fillStyle = (i + j) % 3 ? "#ffd38a" : "#ffe9c4"; ge.fillRect(x, y, 30, 38); }
  }
  const tex = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map: tex(a), emissive: tex(e) };
}
/** Box whose side UVs tile the facade texture at 4 m per bay and 3.5 m per floor. */
function buildingGeo(w: number, h: number, d: number) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv as THREE.BufferAttribute;
  const dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [fw, fh] = dims[f];
    if (!fw) uv.setXY(i, 0.005, 0.005); else uv.setXY(i, (uv.getX(i) * fw) / 16, (uv.getY(i) * fh) / 14);
  }
  return g;
}
function labelTexture(text: string, bg: string, w = 512, h = 112, border = false) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (border) { g.strokeStyle = "#ffffff"; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); }
  g.fillStyle = "#ffffff"; g.font = `800 ${Math.round(h * 0.5)}px system-ui, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, h / 2 + 2, w - 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function blobTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,214,150,1)"); gr.addColorStop(0.5, "rgba(255,190,110,.35)"); gr.addColorStop(1, "rgba(255,180,100,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function asphaltTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!; g.fillStyle = "#8a8d92"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 110 + Math.floor(rand() * 60); g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(rand() * 256, rand() * 256, 1.5, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 70); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ---------- vehicles ----------
type CarKind = "hatch" | "mpv" | "angkot" | "truck" | "bike";
type CarParts = { body: THREE.BufferGeometry[]; lights: THREE.BufferGeometry[]; tail: THREE.BufferGeometry[]; wheels: [number, number, number, number, number][] };
const GLASS = "#1c2631", TRIM = "#222326";
const CAR_COLORS = ["#d93a2b", "#f2f2f2", "#1d1d1f", "#9aa3ad", "#2d5aa8", "#c9c3b6", "#7a1f2b", "#3f6f58", "#e7e3da", "#5b6470"];
const ANGKOT = [["#2f8f5b", "#f4d03f"], ["#3b7dd8", "#f2f2f2"], ["#e8e8e8", "#2f8f5b"], ["#e67e22", "#2c3e50"], ["#8e44ad", "#f2f2f2"]];

function carParts(kind: CarKind, color: string, accent = "#f2f2f2"): CarParts {
  const p: CarParts = { body: [], lights: [], tail: [], wheels: [] };
  if (kind === "bike") {
    p.body.push(box(0.26, 0.4, 1.5, 0, 0.6, 0, color), box(0.3, 0.12, 0.6, 0, 0.86, -0.2, TRIM),
      box(0.44, 0.62, 0.3, 0, 1.26, -0.18, accent), colored(new THREE.SphereGeometry(0.21, 10, 8).translate(0, 1.78, -0.12), pick(["#f2f2f2", "#111", "#c0392b", "#2d5aa8"])));
    p.lights.push(box(0.16, 0.12, 0.06, 0, 0.86, 0.78, "#fff4d6"));
    p.tail.push(box(0.14, 0.08, 0.05, 0, 0.82, -0.78, "#ff2a2a"));
    p.wheels.push([0, 0.3, 0.58, 0.3, 0.1], [0, 0.3, -0.58, 0.3, 0.1]);
    return p;
  }
  const dims = { hatch: [1.78, 3.9], mpv: [1.82, 4.45], angkot: [1.72, 4.2], truck: [1.95, 5.0] }[kind];
  const [w, l] = dims;
  if (kind === "hatch" || kind === "mpv") {
    const bh = kind === "mpv" ? 0.74 : 0.64, cl = kind === "mpv" ? 2.9 : 2.05, ch = kind === "mpv" ? 0.74 : 0.62;
    p.body.push(
      box(w, bh, l, 0, 0.3 + bh / 2, 0, color),
      box(w * 0.9, ch, cl, 0, 0.3 + bh + ch / 2, -0.25, color),
      box(w * 0.92, ch * 0.66, cl - 0.1, 0, 0.3 + bh + ch * 0.48, -0.25, GLASS),
      box(w * 1.02, 0.24, 0.22, 0, 0.42, l / 2, TRIM), box(w * 1.02, 0.24, 0.22, 0, 0.42, -l / 2, TRIM),
    );
    for (const s of [-1, 1]) {
      p.lights.push(box(0.44, 0.14, 0.06, s * 0.56, 0.3 + bh * 0.8, l / 2 + 0.01, "#fff4d6"));
      p.tail.push(box(0.38, 0.16, 0.06, s * 0.6, 0.3 + bh * 0.8, -l / 2 - 0.01, "#ff2a2a"));
    }
  } else if (kind === "angkot") {
    p.body.push(
      box(w, 1.5, l, 0, 1.08, 0, color),
      box(w + 0.03, 0.2, l + 0.02, 0, 0.95, 0, accent),
      box(w + 0.02, 0.5, l - 1.3, 0, 1.48, -0.45, GLASS),
      box(w * 0.9, 0.55, 0.05, 0, 1.45, l / 2 + 0.01, GLASS),
      box(w * 1.02, 0.24, 0.22, 0, 0.42, l / 2, TRIM),
      box(w * 0.7, 0.1, 1.4, 0, 1.88, -0.6, TRIM),
    );
    for (const s of [-1, 1]) {
      p.lights.push(box(0.36, 0.2, 0.06, s * 0.55, 0.78, l / 2 + 0.02, "#fff4d6"));
      p.tail.push(box(0.26, 0.3, 0.06, s * 0.66, 0.9, -l / 2 - 0.01, "#ff2a2a"));
    }
  } else {
    p.body.push(
      box(w, 1.45, 1.7, 0, 1.12, l / 2 - 0.85, color),
      box(w * 0.92, 0.6, 0.05, 0, 1.45, l / 2 + 0.01, GLASS),
      box(w + 0.08, 2.2, l - 1.9, 0, 1.6, -0.9, "#efede8"),
      box(w + 0.1, 0.25, l, 0, 0.5, 0, TRIM),
    );
    for (const s of [-1, 1]) {
      p.lights.push(box(0.36, 0.2, 0.06, s * 0.6, 0.8, l / 2 + 0.02, "#fff4d6"));
      p.tail.push(box(0.26, 0.26, 0.06, s * 0.8, 0.8, -l / 2 + 0.02, "#ff2a2a"));
    }
  }
  const r = kind === "truck" ? 0.45 : 0.34;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.wheels.push([sx * (w / 2 - 0.04), r, sz * (l / 2 - (kind === "truck" ? 1.0 : 0.78)), r, 0.26]);
  return p;
}
const wheelGeo = (r: number, w: number) => colored(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), "#151515");

// ---------- lighting presets ----------
type Env = {
  top: THREE.Color; horizon: THREE.Color; fog: THREE.Color; hemiSky: THREE.Color; hemiGround: THREE.Color; sun: THREE.Color;
  fogNear: number; fogFar: number; hemi: number; sunI: number; sunEl: number; sunAz: number;
  lamps: number; windows: number; stars: number; bloom: number; exposure: number; rain: number; wet: number;
};
const C = (h: string) => new THREE.Color(h);
const PRESETS: Record<TimeKey, () => Env> = {
  pagi: () => ({ top: C("#5d9fd8"), horizon: C("#ffd7b0"), fog: C("#efd8c2"), hemiSky: C("#d4e7ff"), hemiGround: C("#6b5a45"), sun: C("#ffcf9a"), fogNear: 70, fogFar: 560, hemi: 0.95, sunI: 2.3, sunEl: 0.28, sunAz: 1.25, lamps: 0, windows: 0.05, stars: 0, bloom: 0.25, exposure: 1.0, rain: 0, wet: 0 }),
  siang: () => ({ top: C("#2f7fd9"), horizon: C("#cfe6fb"), fog: C("#cde0ef"), hemiSky: C("#d8ecff"), hemiGround: C("#76694f"), sun: C("#fff4e2"), fogNear: 110, fogFar: 700, hemi: 1.1, sunI: 3.0, sunEl: 1.05, sunAz: 0.45, lamps: 0, windows: 0, stars: 0, bloom: 0.15, exposure: 0.95, rain: 0, wet: 0 }),
  sore: () => ({ top: C("#45559c"), horizon: C("#ff9f62"), fog: C("#eba27a"), hemiSky: C("#ffcfa6"), hemiGround: C("#4a3a40"), sun: C("#ff944d"), fogNear: 60, fogFar: 500, hemi: 0.8, sunI: 2.5, sunEl: 0.13, sunAz: -1.35, lamps: 0.7, windows: 0.25, stars: 0, bloom: 0.45, exposure: 1.05, rain: 0, wet: 0 }),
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

// ---------- road graph ----------
const inside = (i: number, j: number) => i >= -2 && i <= 2 && j >= -2 && j <= 2;
const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function onRoad(x: number, z: number, r: number) {
  const lim = HALF + W / 2 - r;
  if (Math.abs(x) > lim || Math.abs(z) > lim) return false;
  const nx = Math.max(-2, Math.min(2, Math.round(x / B))) * B, nz = Math.max(-2, Math.min(2, Math.round(z / B))) * B;
  return Math.abs(x - nx) <= W / 2 - r || Math.abs(z - nz) <= W / 2 - r;
}

export async function createDrive(o: Opts): Promise<DriveApi> {
  const mobile = matchMedia("(hover: none), (max-width: 760px)").matches;
  o.onProgress(0.05, "Nyiapin mesin grafis…");
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  let dpr = Math.min(devicePixelRatio, mobile ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  o.host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0xffffff, 60, 500); scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1500);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.4;
  room.dispose();

  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: mobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let bloomOn = !mobile;

  // Lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 420 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);

  // Sky dome, stars, mountains, clouds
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

  o.onProgress(0.15, "Ngaspal jalan…"); await wait();
  const mountains: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.2, d = 480 + rand() * 140, r = 70 + rand() * 90, h = 50 + rand() * 110;
    const g = new THREE.ConeGeometry(r, h, 7, 1).translate(Math.cos(a) * d, h / 2 - 2, Math.sin(a) * d);
    mountains.push(colored(g, new THREE.Color("#4e7552").lerp(C("#6a83a0"), rand() * 0.6)));
  }
  // A wide, flat-topped volcano to the north, like the one above Bandung.
  mountains.push(colored(new THREE.CylinderGeometry(70, 300, 130, 9, 1).scale(1.5, 1, 0.8).translate(80, 63, -640), "#4f6e5c"));
  const mountainMesh = new THREE.Mesh(merge(mountains), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  scene.add(mountainMesh);

  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1, fog: false, transparent: true, opacity: 0.92 });
  const clouds: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i++) {
    const parts: THREE.BufferGeometry[] = [];
    const n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) parts.push(new THREE.IcosahedronGeometry(14 + rand() * 14, 1).scale(1.6, 0.7, 1).translate(k * 18 - n * 9, rand() * 6, rand() * 14));
    const g = mergeGeometries(parts)!; parts.forEach(p => p.dispose());
    const m = new THREE.Mesh(g, cloudMat);
    const a = rand() * Math.PI * 2, d = 200 + rand() * 380;
    m.position.set(Math.cos(a) * d, 130 + rand() * 70, Math.sin(a) * d);
    clouds.push(m); scene.add(m);
  }

  // Ground, asphalt, sidewalks and markings
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#6f8f50", roughness: 1 }));
  grass.position.y = -0.06; grass.receiveShadow = true; scene.add(grass);
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTexture(), color: "#7d8086", roughness: 0.92, metalness: 0 });
  const roadSize = 2 * (HALF + W / 2) + 2;
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(roadSize, roadSize).rotateX(-Math.PI / 2), asphaltMat);
  asphalt.receiveShadow = true; scene.add(asphalt);

  const paint = new THREE.MeshStandardMaterial({ color: "#f3f1ea", roughness: 0.6 });
  const dashes: THREE.Matrix4[] = [], zebra: THREE.Matrix4[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const place = (x: number, y: number, z: number, ry: number, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(v3.set(x, y, z), q.setFromAxisAngle(up, ry), new THREE.Vector3(sx, sy, sz));
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    for (const [dx, dz] of DIRS) {
      if (!inside(i + dx, j + dz)) continue;
      const x = i * B, z = j * B, ry = dx ? Math.PI / 2 : 0;
      for (let k = -2.5; k <= 2.5; k++) {
        const off = W / 2 + 2.2, px = x + dx * off + (dz ? k * 2.0 : 0), pz = z + dz * off + (dx ? k * 2.0 : 0);
        zebra.push(place(px, 0.02, pz, ry));
      }
      if (dx > 0 || dz > 0) for (let s = W / 2 + 6; s < B - W / 2 - 4; s += 6) dashes.push(place(x + dx * s, 0.02, z + dz * s, ry));
    }
  }
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, mats: THREE.Matrix4[], shadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, mats.length);
    mats.forEach((x, k) => m.setMatrixAt(k, x)); m.receiveShadow = true; m.castShadow = shadow; scene.add(m); return m;
  };
  inst(new THREE.BoxGeometry(0.2, 0.02, 3), paint, dashes);
  inst(new THREE.BoxGeometry(1.1, 0.02, 3.2), paint, zebra);

  // ---------- city ----------
  o.onProgress(0.3, "Bangun gedung…"); await wait();
  const tex = facadeTextures();
  const bldMat = new THREE.MeshStandardMaterial({ map: tex.map, emissiveMap: tex.emissive, emissive: C("#ffc977"), emissiveIntensity: 0, vertexColors: true, roughness: 0.82 });
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  const bld: THREE.BufferGeometry[] = [], props: THREE.BufferGeometry[] = [];
  const FACADE = ["#f4e9d8", "#ead4b2", "#f1c6a8", "#cfe3d6", "#f6f1e7", "#d9a48f", "#a9c6de", "#f2d07a", "#c96f5b", "#9fb8ae", "#e7b9c4", "#d8d3ea"];
  const COLONIAL = ["#f6efe0", "#efe1c6", "#e8d1d1", "#d7e6dc", "#f3e3b8", "#dfe7ef"];
  const AWNING = ["#c0392b", "#1e8449", "#2874a6", "#d35400", "#7d3c98", "#b7950b", "#34495e"];
  type Sign = { x: number; z: number; y: number; ry: number; w: number };
  const signs = new Map<number, Sign[]>();
  const trees: { x: number; z: number; s: number; c: THREE.Color }[] = [];
  const lamps: { x: number; z: number; ry: number }[] = [];
  const TREE_C = ["#4f7f3a", "#5d8f44", "#3f6e35", "#6e9b4c", "#557f3e"];
  const treeColor = () => C(rand() < 0.14 ? "#8a6bbf" : rand() < 0.08 ? "#d8603c" : pick(TREE_C));

  /** Building whose street-facing front edge is centred on (fx, fz), facing direction n. */
  function building(fx: number, fz: number, n: [number, number], lotW: number, opts: { colonial?: boolean; minH?: number; maxH?: number } = {}) {
    const depth = 9 + rand() * 4, bw = lotW - 0.35;
    const h = opts.colonial ? 7 + rand() * 4 : (opts.minH ?? 8) + rand() * ((opts.maxH ?? 22) - (opts.minH ?? 8));
    const alongX = n[0] !== 0, cx = fx - n[0] * depth / 2, cz = fz - n[1] * depth / 2;
    const gw = alongX ? depth : bw, gd = alongX ? bw : depth;
    bld.push(colored(buildingGeo(gw, h, gd).translate(cx, h / 2 + 0.25, cz), pick(opts.colonial ? COLONIAL : FACADE)));
    props.push(box(gw + 0.3, 0.5, gd + 0.3, cx, h + 0.5, cz, rand() < 0.5 ? "#7d7a74" : "#9c4b36"));
    const front = (d: number) => [fx + n[0] * d, fz + n[1] * d] as const;
    if (opts.colonial) { const [px, pz] = front(-0.2); const [a, b] = alongX ? [0.5, bw * 0.45] : [bw * 0.45, 0.5]; props.push(box(a, 1.8, b, px, h + 1.4, pz, "#f4ecdc")); }
    { const [px, pz] = front(0.04); const [a, b] = alongX ? [0.08, bw * 0.84] : [bw * 0.84, 0.08]; props.push(box(a, 2.5, b, px, 1.55, pz, "#27323c")); }
    { const [px, pz] = front(0.85); props.push(box(alongX ? 1.7 : bw * 0.92, 0.14, alongX ? bw * 0.92 : 1.7, px, 3.25, pz, pick(AWNING))); }
    if (rand() < 0.45) props.push(cyl(0.9, 0.9, 1.6, cx + (rand() - 0.5) * gw * 0.4, h + 1.6, cz + (rand() - 0.5) * gd * 0.4, "#d6dbe0"));
    if (rand() < 0.75) {
      const [px, pz] = front(0.07), id = Math.floor(rand() * SHOPS.length);
      if (!signs.has(id)) signs.set(id, []);
      signs.get(id)!.push({ x: px, z: pz, y: 4.25, ry: Math.atan2(n[0], n[1]), w: Math.min(bw * 0.74, 6) });
    }
  }
  function lots(start: number, end: number, fn: (mid: number, w: number) => void) {
    let c = start;
    while (c < end - 4) { let w = 8 + rand() * 7; if (end - c - w < 6) w = end - c; fn(c + w / 2, w); c += w; }
  }
  type Side = { n: [number, number]; t: [number, number]; full: boolean };
  const SIDES: Side[] = [{ n: [0, -1], t: [1, 0], full: true }, { n: [0, 1], t: [1, 0], full: true }, { n: [1, 0], t: [0, 1], full: false }, { n: [-1, 0], t: [0, 1], full: false }];
  const fr = S / 2 - 3;
  function streetFurniture(cx: number, cz: number) {
    for (const sd of SIDES) for (let u = -S / 2 + 6; u <= S / 2 - 6; u += 14) {
      const tx = cx + sd.n[0] * (S / 2 - 1) + sd.t[0] * u, tz = cz + sd.n[1] * (S / 2 - 1) + sd.t[1] * u;
      trees.push({ x: tx, z: tz, s: 0.8 + rand() * 0.5, c: treeColor() });
      const lu = u + 7; if (lu > S / 2 - 4) continue;
      lamps.push({ x: cx + sd.n[0] * (S / 2 - 0.5) + sd.t[0] * lu, z: cz + sd.n[1] * (S / 2 - 0.5) + sd.t[1] * lu, ry: Math.atan2(sd.n[0], sd.n[1]) });
    }
  }
  function cityBlock(cx: number, cz: number, colonialSide: number) {
    SIDES.forEach((sd, si) => {
      const lim = sd.full ? fr : fr - 13.5;
      const centre = Math.hypot(cx, cz) < 60;
      lots(-lim, lim, (mid, w) => building(cx + sd.n[0] * fr + sd.t[0] * mid, cz + sd.n[1] * fr + sd.t[1] * mid, sd.n, w,
        { colonial: si === colonialSide, minH: centre ? 12 : 8, maxH: centre ? 34 : 22 }));
    });
    for (let k = 0; k < 5; k++) trees.push({ x: cx + (rand() - 0.5) * 18, z: cz + (rand() - 0.5) * 18, s: 1 + rand() * 0.6, c: treeColor() });
  }
  function lawn(cx: number, cz: number, c = "#6c9a4e") { props.push(box(S - 2, 0.32, S - 2, cx, 0.16, cz, c)); }
  function gedungSate(cx: number, cz: number) {
    lawn(cx, cz);
    const z = cz - 4;
    bld.push(colored(buildingGeo(40, 8, 12).translate(cx, 4.3, z), "#f4efe4"));
    bld.push(colored(buildingGeo(9, 7, 22).translate(cx - 18, 3.8, z + 5), "#f4efe4"), colored(buildingGeo(9, 7, 22).translate(cx + 18, 3.8, z + 5), "#f4efe4"));
    props.push(box(41, 0.6, 13, cx, 8.6, z, "#8b4a36"), box(10, 0.6, 23, cx - 18, 7.6, z + 5, "#8b4a36"), box(10, 0.6, 23, cx + 18, 7.6, z + 5, "#8b4a36"));
    props.push(box(9, 5, 9, cx, 11.3, z, "#f4efe4"), box(7, 3, 7, cx, 15.2, z, "#f4efe4"), box(5.4, 2.4, 5.4, cx, 17.9, z, "#efe7d8"));
    props.push(colored(new THREE.ConeGeometry(4.6, 4.2, 4).rotateY(Math.PI / 4).translate(cx, 21.2, z), "#4a4f57"));
    props.push(cyl(0.12, 0.12, 6, cx, 25.5, z, "#3b3b3b", 6));
    for (let k = 0; k < 6; k++) props.push(colored(new THREE.SphereGeometry(0.36, 8, 6).translate(cx, 23.4 + k * 0.75, z), "#e8e3d8"));
    props.push(box(6, 0.36, 22, cx, 0.2, cz - 17, "#e7e0cf"));
    for (let k = 0; k < 10; k++) trees.push({ x: cx + (k < 5 ? -1 : 1) * (22 + rand() * 3), z: cz - 24 + (k % 5) * 3.6, s: 0.8, c: treeColor() });
  }
  function masjid(cx: number, cz: number) {
    props.push(box(S - 2, 0.32, S - 2, cx, 0.16, cz, "#e6dfcf"));
    props.push(box(18, 0.34, 14, cx - 14, 0.18, cz + 16, "#6c9a4e"), box(18, 0.34, 14, cx + 14, 0.18, cz + 16, "#6c9a4e"));
    bld.push(colored(buildingGeo(26, 9, 22).translate(cx, 4.8, cz - 6), "#f3ecdc"));
    [[17, 9.4], [12, 13.2], [7, 16.6]].forEach(([r, y], k) => props.push(colored(new THREE.ConeGeometry(r, 4.6 - k * 0.6, 4).rotateY(Math.PI / 4).translate(cx, y + 2, cz - 6), "#3f7d5a")));
    props.push(cyl(0.14, 0.14, 4, cx, 22, cz - 6, "#c9a64a", 6));
    for (const s of [-1, 1]) {
      const x = cx + s * 16, z = cz + 6;
      props.push(cyl(1.3, 1.7, 62, x, 31, z, "#f4f0e6", 12), cyl(2.3, 2.3, 0.6, x, 40, z, "#e2dccf", 12), cyl(2.1, 2.1, 0.6, x, 52, z, "#e2dccf", 12));
      props.push(colored(new THREE.ConeGeometry(1.6, 6, 12).translate(x, 65, z), "#3f7d5a"));
    }
  }
  function park(cx: number, cz: number) {
    lawn(cx, cz, "#74a453");
    props.push(cyl(9, 9, 0.2, cx + 6, 0.38, cz + 4, "#4e86a8", 24), box(3, 0.36, S - 6, cx - 12, 0.2, cz, "#e7e0cf"));
    for (let k = 0; k < 26; k++) {
      const a = rand() * Math.PI * 2, d = 12 + rand() * 13;
      trees.push({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d, s: 0.9 + rand() * 0.7, c: treeColor() });
    }
  }

  for (let bx = 0; bx < 4; bx++) for (let bz = 0; bz < 4; bz++) {
    const cx = (bx - 1.5) * B, cz = (bz - 1.5) * B, key = `${bx},${bz}`;
    props.push(box(S, 0.25, S, cx, 0.125, cz, "#d6d0c4"));
    streetFurniture(cx, cz);
    if (key === "2,0") gedungSate(cx, cz);
    else if (key === "1,2") masjid(cx, cz);
    else if (key === "2,1") park(cx, cz);
    else cityBlock(cx, cz, bx === 0 ? 2 : bx === 1 ? 3 : -1);
  }
  // Outer ring: a wall of buildings facing the city on every side.
  const ring = HALF + W / 2, ringFront = ring + 3;
  for (const [nx, nz] of DIRS) {
    const along: [number, number] = nx ? [0, 1] : [1, 0], full = nz !== 0, lim = full ? ringFront + 13 : ringFront;
    props.push(box(nx ? 3 : 2 * (ringFront + 14), 0.25, nx ? 2 * ringFront : 3, -nx * (ring + 1.5), 0.125, -nz * (ring + 1.5), "#d6d0c4"));
    lots(-lim, lim, (mid, w) => building(-nx * ringFront + along[0] * mid, -nz * ringFront + along[1] * mid, [nx, nz], w, { minH: 10, maxH: 40 }));
    for (let u = -ring + 10; u < ring - 6; u += 20) lamps.push({ x: -nx * (ring + 0.6) + along[0] * u, z: -nz * (ring + 0.6) + along[1] * u, ry: Math.atan2(nx, nz) });
  }
  for (let k = 0; k < 140; k++) {
    const a = rand() * Math.PI * 2, d = 200 + rand() * 230;
    trees.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, s: 1.2 + rand() * 1.2, c: treeColor() });
  }

  const city = new THREE.Mesh(merge(bld), bldMat); city.castShadow = city.receiveShadow = true; scene.add(city);
  const propMesh = new THREE.Mesh(merge(props), propMat); propMesh.castShadow = propMesh.receiveShadow = true; scene.add(propMesh);

  // Shop signs: one instanced mesh per sign label.
  const signGeo = new THREE.PlaneGeometry(1, 1.1);
  const signMats: THREE.MeshStandardMaterial[] = [];
  signs.forEach((list, id) => {
    const mat = new THREE.MeshStandardMaterial({ map: labelTexture(SHOPS[id], SHOP_BG[id]), roughness: 0.5, emissive: C("#ffffff"), emissiveIntensity: 0 });
    mat.emissiveMap = mat.map; signMats.push(mat);
    inst(signGeo, mat, list.map(s => place(s.x, s.y, s.z, s.ry, s.w, 1, 1)));
  });

  // Street-name signs at every intersection (green, like Indonesian street signs).
  const nameBoards = new Map<string, THREE.Matrix4[]>();
  const pushBoard = (name: string, mtx: THREE.Matrix4) => { if (!nameBoards.has(name)) nameBoards.set(name, []); nameBoards.get(name)!.push(mtx); };
  const signPosts: THREE.Matrix4[] = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const x = i * B + W / 2 + 1.2, z = j * B - W / 2 - 1.2;
    signPosts.push(place(x, 1.8, z, 0));
    for (const flip of [0, Math.PI]) { pushBoard(H_STREETS[j + 2], place(x, 3.3, z, flip)); pushBoard(V_STREETS[i + 2], place(x, 3.85, z, Math.PI / 2 + flip)); }
  }
  inst(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 6), new THREE.MeshStandardMaterial({ color: "#3a3a3a" }), signPosts, true);
  const boardGeo = new THREE.PlaneGeometry(3.2, 0.62).translate(1.5, 0, 0.03);
  nameBoards.forEach((mats, name) => inst(boardGeo, new THREE.MeshStandardMaterial({ map: labelTexture(name, "#1f6b45", 512, 100, true), roughness: 0.6 }), mats));

  // Bunting across Jl. Braga.
  o.onProgress(0.55, "Pasang umbul-umbul…"); await wait();
  const flagGeo = new THREE.BufferGeometry();
  flagGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.32, 0, 0, 0.32, 0, 0, 0, -0.62, 0], 3));
  flagGeo.computeVertexNormals();
  const FLAG_C = ["#e74c3c", "#f1c40f", "#2ecc71", "#3498db", "#9b59b6", "#e67e22", "#ffffff", "#ff6fa5"];
  const flagBase: { x: number; y: number; z: number; ph: number }[] = [];
  const strings: THREE.BufferGeometry[] = [];
  for (let z = -HALF + 6; z <= HALF - 6; z += 8) {
    if (Math.abs(z - Math.round(z / B) * B) < W / 2 + 4) continue;
    strings.push(box(W + 1, 0.03, 0.03, -B, 6.4, z, "#333333"));
    for (let k = 0; k < 12; k++) { const x = -B - W / 2 + 0.6 + k * ((W - 1.2) / 11), sag = Math.sin((k / 11) * Math.PI) * 0.7; flagBase.push({ x, y: 6.4 - sag, z, ph: rand() * 6 }); }
  }
  const flagMesh = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flagBase.length);
  flagBase.forEach((_, k) => flagMesh.setColorAt(k, C(FLAG_C[k % FLAG_C.length])));
  scene.add(flagMesh, new THREE.Mesh(merge(strings), propMat));

  // Trees
  o.onProgress(0.65, "Nanam pohon…"); await wait();
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 2.6, 6).translate(0, 1.3, 0), new THREE.MeshStandardMaterial({ color: "#5d4636", roughness: 1 }), trees.length);
  const crownGeo = mergeGeometries([new THREE.IcosahedronGeometry(1.7, 0).translate(0, 3.6, 0), new THREE.IcosahedronGeometry(1.25, 0).translate(0.7, 4.6, 0.3), new THREE.IcosahedronGeometry(1.1, 0).translate(-0.8, 4.3, -0.4)])!;
  const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), trees.length);
  trees.forEach((t, k) => { const mm = place(t.x, 0.25, t.z, rand() * 6, t.s, t.s, t.s); trunk.setMatrixAt(k, mm); crown.setMatrixAt(k, mm); crown.setColorAt(k, t.c); });
  trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
  scene.add(trunk, crown);

  // Street lamps with warm pools of light on the road at night.
  const poleMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", roughness: 0.6, metalness: 0.4 });
  const headMat = new THREE.MeshStandardMaterial({ color: "#2d2f33", emissive: C("#ffd59a"), emissiveIntensity: 0 });
  const lampPoles = lamps.map(l => place(l.x, 0.25, l.z, l.ry));
  inst(new THREE.CylinderGeometry(0.08, 0.11, 6, 6).translate(0, 3, 0), poleMat, lampPoles, true);
  inst(new THREE.BoxGeometry(0.1, 0.1, 1.6).translate(0, 6, 0.8), poleMat, lampPoles);
  inst(new THREE.BoxGeometry(0.5, 0.16, 0.7).translate(0, 5.92, 1.5), headMat, lampPoles);
  const poolMat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  inst(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2).translate(0, 0.04, 2.2), poolMat, lampPoles);

  // Pedestrians walking around block sidewalks.
  const peds: { cx: number; cz: number; t: number; sp: number }[] = [];
  for (let bx = 0; bx < 4; bx++) for (let bz = 0; bz < 4; bz++) for (let k = 0; k < (mobile ? 2 : 5); k++)
    peds.push({ cx: (bx - 1.5) * B, cz: (bz - 1.5) * B, t: rand(), sp: (rand() < 0.5 ? -1 : 1) * (0.006 + rand() * 0.004) });
  const pedBody = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.26, 1.15, 7).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), peds.length);
  const pedHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6).translate(0, 1.6, 0), new THREE.MeshStandardMaterial({ color: "#8d5b3e", roughness: 0.8 }), peds.length);
  peds.forEach((_, k) => pedBody.setColorAt(k, C(pick(["#e74c3c", "#2c3e50", "#ecf0f1", "#16a085", "#f39c12", "#8e44ad", "#34495e", "#c0392b"]))));
  pedBody.castShadow = true; scene.add(pedBody, pedHead);

  // ---------- vehicles ----------
  o.onProgress(0.8, "Manasin mesin…"); await wait();
  const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.35 });
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  type Ai = { g: THREE.Group; pos: THREE.Vector3; h: number; speed: number; max: number; node: [number, number]; dir: [number, number]; wps: THREE.Vector3[]; r: number; id: number };
  const ais: Ai[] = [];
  const nodePos = (i: number, j: number) => new THREE.Vector3(i * B, 0, j * B);
  function plan(a: Ai) {
    const [i, j] = a.node;
    let opts = DIRS.filter(d => inside(i + d[0], j + d[1]) && !(d[0] === -a.dir[0] && d[1] === -a.dir[1]));
    if (!opts.length) opts = DIRS.filter(d => inside(i + d[0], j + d[1]));
    const straight = opts.find(d => d[0] === a.dir[0] && d[1] === a.dir[1]);
    const d = straight && rand() < 0.55 ? straight : pick(opts);
    const A = nodePos(i, j), Bn = nodePos(i + d[0], j + d[1]), left = new THREE.Vector3(d[1], 0, -d[0]).multiplyScalar(LANE), dv = new THREE.Vector3(d[0], 0, d[1]);
    a.wps.push(A.clone().addScaledVector(dv, W / 2 + 2).add(left), Bn.clone().addScaledVector(dv, -(W / 2 + 2)).add(left));
    a.node = [i + d[0], j + d[1]]; a.dir = d;
  }
  const trafficCount = mobile ? 16 : 30;
  for (let k = 0; k < trafficCount; k++) {
    const kind: CarKind = k % 5 === 0 ? "bike" : k % 7 === 1 ? "angkot" : k % 9 === 2 ? "truck" : k % 3 ? "hatch" : "mpv";
    const [c1, c2] = kind === "angkot" ? pick(ANGKOT) : [pick(CAR_COLORS), pick(["#e74c3c", "#2c3e50", "#f1c40f", "#ecf0f1"])];
    const p = carParts(kind, c1, c2);
    const wheels = p.wheels.map(([x, y, z, r, w]) => wheelGeo(r, w).translate(x, y, z));
    const g = new THREE.Group();
    const body = new THREE.Mesh(merge([...p.body, ...wheels]), carMat); body.castShadow = true;
    g.add(body, new THREE.Mesh(merge([...p.lights, ...p.tail]), lightMat));
    scene.add(g);
    const a: Ai = { g, pos: new THREE.Vector3(), h: 0, speed: 0, max: kind === "bike" ? 11 + rand() * 4 : kind === "truck" ? 8 : 9 + rand() * 4, node: [0, 0], dir: [1, 0], wps: [], r: kind === "bike" ? 0.8 : kind === "truck" ? 2.2 : 1.7, id: k };
    do { a.node = [Math.floor(rand() * 5) - 2, Math.floor(rand() * 5) - 2]; a.dir = pick(DIRS); a.wps = []; plan(a); }
    while (a.wps[0].distanceTo(new THREE.Vector3(-73.4, 0, 110)) < 30);
    a.pos.lerpVectors(a.wps[0], a.wps[1], rand()); a.wps.shift();
    const dir = a.wps[0].clone().sub(a.pos); a.h = Math.atan2(dir.x, dir.z);
    ais.push(a);
  }

  // Player car (separate wheels so they spin and steer).
  const player = new THREE.Group(); scene.add(player);
  const pp = carParts("hatch", "#f36c21");
  pp.body.push(box(1.62, 0.06, 1.7, 0, 1.6, -0.25, "#222"), box(1.5, 0.05, 0.4, 0, 1.0, 1.7, "#e35a12"));
  const pBody = new THREE.Mesh(merge(pp.body), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.5 }));
  pBody.castShadow = true;
  const headLights = new THREE.Mesh(merge(pp.lights), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const tailMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const tailLights = new THREE.Mesh(merge(pp.tail), tailMat);
  const bodyPivot = new THREE.Group(); bodyPivot.add(pBody, headLights, tailLights); player.add(bodyPivot);
  const wheelMeshes = pp.wheels.map(([x, y, z, r, w]) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const wm = new THREE.Mesh(wheelGeo(r, w), new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.8 }));
    wm.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#c9ccd1", metalness: 0.8, roughness: 0.3 })));
    wm.castShadow = true; pivot.add(wm); player.add(pivot);
    return { pivot, wm, front: z > 0, r };
  });
  const spot = new THREE.SpotLight(0xfff1d6, 0, 70, 0.55, 0.55, 1.2);
  spot.position.set(0, 0.9, 1.9); spot.target.position.set(0, 0, 14); player.add(spot, spot.target);
  const shadowBlob = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadowBlob.position.y = 0.03; player.add(shadowBlob);

  // Mission marker and guide arrow.
  const markerMat = new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const marker = new THREE.Group();
  marker.add(new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 40, 32, 1, true).translate(0, 20, 0), markerMat));
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.2, 48).rotateX(-Math.PI / 2).translate(0, 0.06, 0), new THREE.MeshBasicMaterial({ color: "#ffb15e", toneMapped: false, transparent: true, opacity: 0.9 }));
  marker.add(ringMesh); scene.add(marker);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 4).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ff8a2a", toneMapped: false }));
  scene.add(arrow);

  // Rain
  const DROPS = mobile ? 1200 : 3000;
  const rainPos = new Float32Array(DROPS * 6);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  for (let k = 0; k < DROPS; k++) { const x = (rand() - 0.5) * 80, y = rand() * 40, z = (rand() - 0.5) * 80; rainPos.set([x, y, z, x + 0.12, y - 1, z], k * 6); }
  const rainMat = new THREE.LineBasicMaterial({ color: "#b9c6d4", transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; scene.add(rain);

  // Minimap base layer (roads), drawn once.
  const MAP = 150, E = HALF + 20, mapBase = document.createElement("canvas"); mapBase.width = mapBase.height = MAP * 2;
  { const g = mapBase.getContext("2d")!, k = (MAP * 2) / (2 * E);
    g.fillStyle = "rgba(14,16,20,0.72)"; g.fillRect(0, 0, MAP * 2, MAP * 2);
    g.fillStyle = "rgba(120,160,90,.35)"; [[35, -105], [-35, 35], [35, -35]].forEach(([x, z]) => g.fillRect((x - S / 2 + E) * k, (z - S / 2 + E) * k, S * k, S * k));
    g.fillStyle = "#e9e3d6";
    for (let i = -2; i <= 2; i++) { g.fillRect((i * B - W / 2 + E) * k, (-HALF - W / 2 + E) * k, W * k, (2 * HALF + W) * k); g.fillRect((-HALF - W / 2 + E) * k, (i * B - W / 2 + E) * k, (2 * HALF + W) * k, W * k); } }
  const mctx = o.minimap.getContext("2d")!; o.minimap.width = o.minimap.height = MAP * 2;

  // ---------- state ----------
  const START = { x: -B - LANE, z: 110, h: Math.PI };
  const car = { x: START.x, z: START.z, h: START.h, v: 0, steer: 0, camH: START.h };
  const input: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  const keys = new Set<string>();
  let started = false, paused = false, wide = false, disposed = false;
  let time: TimeKey = o.time, weather: WeatherKey = o.weather;
  const env = targetEnv(time, weather); let target = targetEnv(time, weather);
  const CLOCK: Record<TimeKey, number> = { pagi: 6 * 60 + 30, siang: 12 * 60, sore: 17 * 60 + 15, malam: 20 * 60 };
  let clock = CLOCK[time], points = 0, mission = 0, missionStart = 0, toast = "", toastId = 0, bumpCooldown = 0, elapsed = 0;
  const setToast = (s: string) => { toast = s; toastId++; };
  const nextMission = () => { let n = mission; while (n === mission) n = Math.floor(rand() * MISSIONS.length); mission = n; missionStart = elapsed; const m = MISSIONS[mission]; marker.position.set(m.x, 0, m.z); };
  nextMission();

  const onKey = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k) && started) e.preventDefault();
    if (down && (k === "p" || k === "escape") && started) { api.setPaused(!paused); return; }
    if (down && k === "r" && started) { api.reset(); return; }
    if (down) keys.add(k); else keys.delete(k);
  };
  const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false);
  const blur = () => keys.clear();
  addEventListener("keydown", kd); addEventListener("keyup", ku); addEventListener("blur", blur);

  const resize = () => {
    const w = o.host.clientWidth || 1, h = o.host.clientHeight || 1;
    renderer.setSize(w, h, false); composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(o.host); resize();

  const sunDir = new THREE.Vector3(), tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), look = new THREE.Vector3();
  let frameCount = 0, hudTimer = 0, slowFrames = 0, sampled = 0, qualitySteps = 0;

  function applyEnv(dt: number) {
    lerpEnv(env, target, 1 - Math.exp(-dt * 1.6));
    skyMat.uniforms.top.value.copy(env.top); skyMat.uniforms.horizon.value.copy(env.horizon);
    fog.color.copy(env.fog); fog.near = env.fogNear; fog.far = env.fogFar;
    hemi.color.copy(env.hemiSky); hemi.groundColor.copy(env.hemiGround); hemi.intensity = env.hemi;
    sunDir.set(Math.cos(env.sunEl) * Math.sin(env.sunAz), Math.sin(env.sunEl), Math.cos(env.sunEl) * Math.cos(env.sunAz));
    sun.color.copy(env.sun); sun.intensity = env.sunI;
    sun.position.set(car.x, 0, car.z).addScaledVector(sunDir, 160); sun.target.position.set(car.x, 0, car.z);
    skyMat.uniforms.sunDir.value.copy(sunDir);
    skyMat.uniforms.sunColor.value.copy(env.sun).multiplyScalar(Math.min(1, env.sunI / 2) * (1 - env.rain * 0.9));
    renderer.toneMappingExposure = env.exposure;
    scene.environmentIntensity = 0.08 + 0.32 * Math.min(env.sunI / 2.3, 1);
    headMat.emissiveIntensity = env.lamps * 1.4;
    poolMat.opacity = Math.min(env.lamps / 2, 1) * 0.85;
    bldMat.emissiveIntensity = env.windows;
    signMats.forEach(m => (m.emissiveIntensity = env.windows * 0.5));
    starMat.opacity = env.stars;
    bloom.strength = env.bloom;
    rainMat.opacity = env.rain * 0.55; rain.visible = env.rain > 0.02;
    asphaltMat.roughness = 0.92 - env.wet * 0.6; asphaltMat.color.set("#7d8086").lerp(C("#4a4d53"), env.wet);
    spot.intensity = Math.min(env.lamps, 1.5) * 40;
    (headLights.material as THREE.MeshBasicMaterial).color.setScalar(1 + env.lamps);
    lightMat.color.setScalar(1 + env.lamps * 0.8);
    cloudMat.color.copy(env.horizon).lerp(C("#ffffff"), 0.55);
    mountainMesh.material.color.copy(env.fog).lerp(C("#ffffff"), 0.6);
  }

  function stepPlayer(dt: number) {
    const kb = { up: keys.has("arrowup") || keys.has("w"), down: keys.has("arrowdown") || keys.has("s"), left: keys.has("arrowleft") || keys.has("a"), right: keys.has("arrowright") || keys.has("d") };
    const throttle = Math.max(input.throttle, kb.up ? 1 : 0), brake = Math.max(input.brake, kb.down ? 1 : 0);
    const steerIn = Math.max(-1, Math.min(1, input.steer + (kb.left ? 1 : 0) - (kb.right ? 1 : 0)));
    const hand = input.handbrake || keys.has(" ");
    if (brake > 0 && car.v > 0.5) car.v -= 26 * brake * dt;
    else if (brake > 0) car.v = Math.max(car.v - 9 * brake * dt, -7);
    car.v += throttle * (car.v < 0 ? 22 : 15 * (1 - car.v / 26)) * dt;
    car.v -= car.v * 0.18 * dt + (throttle || brake ? 0 : Math.sign(car.v) * Math.min(Math.abs(car.v), 2.2 * dt));
    if (hand) car.v *= 1 - 1.8 * dt;
    car.v = Math.min(car.v, 25);
    car.steer += (steerIn - car.steer) * (1 - Math.exp(-dt * 7));
    const sp = Math.abs(car.v);
    const yaw = car.steer * (hand ? 2.6 : 1.9) * Math.min(sp / 7, 1) * (1 - Math.min(sp / 45, 0.45)) * Math.sign(car.v || 1);
    car.h += yaw * dt;
    const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
    if (onRoad(nx, nz, 1.2)) { car.x = nx; car.z = nz; }
    else if (onRoad(nx, car.z, 1.2)) { car.x = nx; car.v *= 1 - 2.5 * dt; }
    else if (onRoad(car.x, nz, 1.2)) { car.z = nz; car.v *= 1 - 2.5 * dt; }
    else { car.v *= -0.25; if (sp > 6 && bumpCooldown <= 0) { setToast("Aduh, nabrak trotoar!"); bumpCooldown = 1.5; } }
    for (const a of ais) {
      const dx = car.x - a.pos.x, dz = car.z - a.pos.z, d = Math.hypot(dx, dz), min = a.r + 1.6;
      if (d < min && d > 0.001) {
        car.x += (dx / d) * (min - d); car.z += (dz / d) * (min - d); car.v *= -0.3;
        if (bumpCooldown <= 0) { points = Math.max(0, points - 10); setToast("Eits, hati-hati! −10"); bumpCooldown = 1.5; }
      }
    }
    player.position.set(car.x, 0, car.z); player.rotation.y = car.h;
    bodyPivot.rotation.z = -car.steer * Math.min(sp / 25, 1) * 0.05;
    bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, (brake && car.v > 1 ? 0.025 : 0) - throttle * 0.015, 0.1);
    wheelMeshes.forEach(w => { w.wm.rotation.x += (car.v * dt) / w.r; if (w.front) w.pivot.rotation.y = car.steer * 0.42; });
    tailMat.color.setScalar(brake && car.v > 0.3 ? 3.2 : 1 + env.lamps * 0.4);
  }

  function stepTraffic(dt: number) {
    const fwd = new THREE.Vector3();
    for (const a of ais) {
      if (!a.wps.length) plan(a);
      const tgt = a.wps[0]; tmp.subVectors(tgt, a.pos); const dist = tmp.length();
      if (dist < 0.9) { a.wps.shift(); continue; }
      fwd.set(Math.sin(a.h), 0, Math.cos(a.h));
      let want = a.max * (a.wps.length === 1 && dist < 10 ? 0.6 : 1);
      const check = (px: number, pz: number, r: number, crossing: boolean) => {
        const rx = px - a.pos.x, rz = pz - a.pos.z, ahead = rx * fwd.x + rz * fwd.z, lat = Math.abs(rx * fwd.z - rz * fwd.x);
        if (ahead > 0 && ahead < 11 && lat < 1.6 + r && !crossing) want = Math.min(want, Math.max(0, (ahead - 4.5) * 1.6));
        else if (ahead > 0 && ahead < 7 && lat < 2 + r && crossing) want = 0;
      };
      for (const b of ais) {
        if (b === a) continue;
        const dot = Math.sin(b.h) * fwd.x + Math.cos(b.h) * fwd.z;
        if (dot > 0.3) check(b.pos.x, b.pos.z, b.r * 0.5, false);
        else if (dot > -0.3 && b.id < a.id) check(b.pos.x, b.pos.z, b.r * 0.5, true);
      }
      check(car.x, car.z, 1, false);
      a.speed += Math.max(-14 * dt, Math.min(5 * dt, want - a.speed));
      a.pos.addScaledVector(tmp.normalize(), Math.min(dist, a.speed * dt));
      a.h = lerpAngle(a.h, Math.atan2(tmp.x, tmp.z), 1 - Math.exp(-dt * 5));
      a.g.position.copy(a.pos); a.g.rotation.y = a.h;
    }
  }

  function stepWorld(dt: number, t: number) {
    const e = S / 2 - 1.8, per = 8 * e;
    peds.forEach((p, k) => {
      p.t = (p.t + p.sp * dt * 2 + 1) % 1;
      let s = p.t * per, x: number, z: number, ry: number;
      const dirSign = Math.sign(p.sp);
      if (s < 2 * e) { x = -e + s; z = -e; ry = Math.PI / 2; } else if ((s -= 2 * e) < 2 * e) { x = e; z = -e + s; ry = 0; }
      else if ((s -= 2 * e) < 2 * e) { x = e - s; z = e; ry = -Math.PI / 2; } else { s -= 2 * e; x = -e; z = e - s; ry = Math.PI; }
      if (dirSign < 0) ry += Math.PI;
      const bob = Math.abs(Math.sin(t * 9 + k)) * 0.05;
      m4.compose(v3.set(p.cx + x, 0.25 + bob, p.cz + z), q.setFromAxisAngle(up, ry), one);
      pedBody.setMatrixAt(k, m4); pedHead.setMatrixAt(k, m4);
    });
    pedBody.instanceMatrix.needsUpdate = pedHead.instanceMatrix.needsUpdate = true;
    flagBase.forEach((f, k) => {
      m4.compose(v3.set(f.x, f.y, f.z), q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.sin(t * 3 + f.ph) * 0.35 * (1 + env.rain)), one);
      flagMesh.setMatrixAt(k, m4);
    });
    flagMesh.instanceMatrix.needsUpdate = true;
    clouds.forEach((c, k) => { c.position.x += dt * (1.5 + (k % 3)); if (c.position.x > 650) c.position.x = -650; });
    if (rain.visible) {
      for (let k = 0; k < DROPS; k++) {
        const i = k * 6; let y = rainPos[i + 1] - dt * 32;
        if (y < 0) y += 40;
        rainPos[i + 1] = y; rainPos[i + 4] = y - 1;
      }
      rainGeo.attributes.position.needsUpdate = true;
      rain.position.set(camera.position.x, 0, camera.position.z);
    }
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    ringMesh.scale.set(pulse, 1, pulse); markerMat.opacity = 0.22 + Math.sin(t * 2) * 0.08;
  }

  function stepCamera(dt: number, t: number) {
    if (!started) {
      const a = t * 0.12;
      camPos.set(car.x + Math.sin(a) * 15, 5.5, car.z + Math.cos(a) * 15);
      camera.position.lerp(camPos, 1 - Math.exp(-dt * 3));
      camera.lookAt(car.x, 1.2, car.z);
      return;
    }
    car.camH = lerpAngle(car.camH, car.h + (car.v < -1 ? Math.PI : 0), 1 - Math.exp(-dt * 4));
    const portrait = camera.aspect < 1 ? 1.35 : 1;
    const dist = (wide ? 13 : 8.5) * portrait, h = (wide ? 6.2 : 3.5) * portrait;
    camPos.set(car.x - Math.sin(car.camH) * dist, h, car.z - Math.cos(car.camH) * dist);
    camera.position.lerp(camPos, 1 - Math.exp(-dt * 8));
    look.set(car.x + Math.sin(car.h) * 4, 1.3, car.z + Math.cos(car.h) * 4);
    camera.lookAt(look);
    const fov = (wide ? 62 : 56) + (portrait > 1 ? 12 : 0) + Math.min(Math.abs(car.v) / 25, 1) * 8;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 3)); camera.updateProjectionMatrix(); }
  }

  function drawMinimap() {
    const k = (MAP * 2) / (2 * E), X = (x: number) => (x + E) * k;
    mctx.clearRect(0, 0, MAP * 2, MAP * 2);
    mctx.drawImage(mapBase, 0, 0);
    mctx.fillStyle = "rgba(160,160,170,.9)";
    for (const a of ais) mctx.fillRect(X(a.pos.x) - 2, X(a.pos.z) - 2, 4, 4);
    const m = MISSIONS[mission];
    mctx.fillStyle = "#ff8a2a"; mctx.beginPath(); mctx.arc(X(m.x), X(m.z), 7 + Math.sin(elapsed * 4) * 2, 0, Math.PI * 2); mctx.fill();
    mctx.save(); mctx.translate(X(car.x), X(car.z)); mctx.rotate(-car.h + Math.PI);
    mctx.fillStyle = "#ffffff"; mctx.strokeStyle = "#111"; mctx.lineWidth = 2;
    mctx.beginPath(); mctx.moveTo(0, -11); mctx.lineTo(8, 9); mctx.lineTo(0, 5); mctx.lineTo(-8, 9); mctx.closePath(); mctx.fill(); mctx.stroke();
    mctx.restore();
  }

  function streetName() {
    const nx = Math.round(car.x / B), nz = Math.round(car.z / B);
    const onV = Math.abs(car.x - nx * B) < W / 2 + 1, onH = Math.abs(car.z - nz * B) < W / 2 + 1;
    const alongX = Math.abs(Math.sin(car.h)) > Math.abs(Math.cos(car.h));
    if (onV && onH) return alongX ? H_STREETS[nz + 2] : V_STREETS[nx + 2];
    return onH ? H_STREETS[Math.max(-2, Math.min(2, nz)) + 2] : V_STREETS[Math.max(-2, Math.min(2, nx)) + 2];
  }

  function step(dt: number, t: number) {
    elapsed += dt; bumpCooldown -= dt;
    applyEnv(dt);
    if (started) {
      stepPlayer(dt);
      clock = (clock + dt) % 1440;
      const m = MISSIONS[mission], d = Math.hypot(car.x - m.x, car.z - m.z);
      if (d < 6.5) { const gain = 100 + Math.max(0, Math.round((75 - (elapsed - missionStart)) * 2)); points += gain; setToast(`Mantap! +${gain}`); nextMission(); }
    } else { player.position.set(car.x, 0, car.z); player.rotation.y = car.h; }
    stepTraffic(dt);
    stepWorld(dt, t);
    const m = MISSIONS[mission];
    arrow.visible = started;
    arrow.position.set(car.x, 2.9 + Math.sin(t * 3) * 0.08, car.z);
    arrow.rotation.y = Math.atan2(m.x - car.x, m.z - car.z);
    sky.position.copy(camera.position);
    stepCamera(dt, t);
    if (++frameCount % 3 === 0) drawMinimap();
    hudTimer -= dt;
    if (hudTimer <= 0) {
      hudTimer = 0.1;
      const hh = Math.floor(clock / 60), mm = Math.floor(clock % 60);
      o.onHud({ speed: Math.round(Math.abs(car.v) * 3.6), street: streetName(), points, clock: `${String(hh).padStart(2, "0")}.${String(mm).padStart(2, "0")}`,
        mission: m.text, place: m.place, distance: Math.round(Math.hypot(car.x - m.x, car.z - m.z)), toast, toastId });
    }
  }

  function render() { if (bloomOn) composer.render(); else renderer.render(scene, camera); }
  function adapt(dt: number) {
    if (qualitySteps >= 3 || frameCount < 60) return;
    sampled++; if (dt > 1 / 40) slowFrames++;
    if (sampled < 120) return;
    if (slowFrames > 50) {
      qualitySteps++;
      if (bloomOn) bloomOn = false;
      else if (dpr > 1) { dpr = 1; renderer.setPixelRatio(1); composer.setPixelRatio(1); resize(); }
      else { renderer.shadowMap.enabled = false; scene.traverse(ob => { const mm = (ob as THREE.Mesh).material as THREE.Material | undefined; if (mm) mm.needsUpdate = true; }); }
    }
    sampled = slowFrames = 0;
  }

  // Warm up shaders so the first frame after "start" does not hitch.
  o.onProgress(0.92, "Ngecek ban…"); await wait();
  applyEnv(10); stepCamera(1, 0); camera.position.copy(camPos);
  renderer.compile(scene, camera);
  render();

  let last = performance.now(), raf = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (document.hidden || paused) return;
    step(dt, now / 1000);
    render();
    adapt(dt);
  };
  raf = requestAnimationFrame(loop);
  o.onProgress(1, "Siap!");

  const api: DriveApi = {
    input,
    start() { started = true; car.camH = car.h; o.host.focus?.(); },
    setTime(t) { time = t; target = targetEnv(time, weather); clock = CLOCK[t]; },
    setWeather(w) { weather = w; target = targetEnv(time, weather); },
    setWide(w) { wide = w; },
    setPaused(p) { paused = p; last = performance.now(); keys.clear(); o.onPause(p); },
    reset() { Object.assign(car, { x: START.x, z: START.z, h: START.h, v: 0, steer: 0, camH: START.h }); },
    dispose() {
      if (disposed) return; disposed = true;
      cancelAnimationFrame(raf); ro.disconnect();
      removeEventListener("keydown", kd); removeEventListener("keyup", ku); removeEventListener("blur", blur);
      scene.traverse(ob => {
        const m = ob as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach(mt => { Object.values(mt).forEach(v => { if (v instanceof THREE.Texture) v.dispose(); }); mt.dispose(); });
      });
      scene.environment?.dispose(); pmrem.dispose(); composer.dispose(); rt.dispose(); renderer.dispose();
      renderer.domElement.remove();
    },
  };
  return api;
}
