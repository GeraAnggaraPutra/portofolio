import * as THREE from "three";
import { merge, mulberry32 } from "../three-kit";
import { ball, box, Figure, fish, noise2, paint, plant, pole, saung, smooth, sparks, stiltHouse, swimming, terrain, turn, volcanoes, type Spot } from "./nature";
import { reel } from "./rules";
import { runWorld, type Game, type Hud, type Look } from "./stage";

/** Balong Priangan: a Sundanese village fish pond. Walk the banks, feed the fish, cast, strike and reel them in. */
const LOOK: Look = { top: "#2f74c4", horizon: "#f6dcb4", sun: "#ffd9a0", sunI: 3.1, el: 0.5, az: 2.5, fog: "#d9dcc6", fogNear: 70, fogFar: 620, skyLight: "#cfe4ff", groundLight: "#5f5a38", hemi: 0.75, exposure: 0.98, bloom: 0.22, clouds: 0.46 };
type Kind = { name: string; min: number; max: number; rare: number; pull: number; price: number; geo: [string, string, string, number]; note: string };
const SPECIES: Kind[] = [
  { name: "Nila", min: 0.2, max: 0.9, rare: 30, pull: 0.5, price: 32, geo: ["#6f7a72", "#d9d6c8", "#8c5a54", 1.25], note: "Enak dibakar." },
  { name: "Mas", min: 0.3, max: 2.2, rare: 24, pull: 0.62, price: 38, geo: ["#d9822b", "#f6d9a0", "#e2652a", 1.1], note: "Bahan pepes khas Sunda." },
  { name: "Lele", min: 0.2, max: 1.3, rare: 20, pull: 0.72, price: 28, geo: ["#33352f", "#9a9a86", "#2b2c28", 0.72], note: "Licin dan kuat." },
  { name: "Nilem", min: 0.1, max: 0.5, rare: 14, pull: 0.42, price: 45, geo: ["#5f7f5d", "#ece6c8", "#d0553e", 0.95], note: "Ikan asli Priangan." },
  { name: "Gurame", min: 0.6, max: 3.4, rare: 9, pull: 0.84, price: 62, geo: ["#8a8a78", "#efe6cb", "#77705c", 1.5], note: "Raja balong." },
  { name: "Ikan Dewa", min: 1.5, max: 5.5, rare: 3, pull: 1, price: 0, geo: ["#4f6f63", "#e9d9a4", "#c9a13a", 0.95], note: "Dianggap keramat, dilepas lagi." },
];
const edge = (x: number, z: number) => { const a = Math.atan2(z / 25, x / 37); return Math.hypot(x / 37, z / 25) + 0.07 * Math.sin(a * 3 + 0.6) + 0.045 * Math.sin(a * 5 + 1.9); };
function ground(x: number, z: number) {
  const e = edge(x, z), bed = -2.7 * (1 - smooth(0.25, 1.02, e)) - 0.12, n = noise2(x * 0.11, z * 0.11) * 0.5 + noise2(x * 0.4, z * 0.4) * 0.12; let y = e < 1 ? bed + 0.16 * smooth(0.86, 1, e) : 0.42 * smooth(1, 1.13, e) + n * smooth(1.1, 1.6, e);
  const up = -z - 41; if (up > 0) { const t = up / 8.5 + Math.sin(x * 0.05) * 0.5; y += (Math.floor(t) + smooth(0.78, 1, t - Math.floor(t))) * 1.35; } // rice terraces
  return y + Math.pow(Math.max(0, Math.hypot(x, z * 0.9) - 92) / 26, 2) * 3.2;
}
const DECKS: { x: number; z: number; w: number; d: number; ry: number; y: number }[] = [{ x: -18, z: 9.5, w: 4.4, d: 4, ry: 0, y: 0.72 }, { x: 15, z: 11.5, w: 4.4, d: 4, ry: 0, y: 0.72 }, { x: 22, z: -9, w: 4, d: 3.6, ry: 0, y: 0.72 }, { x: -18, z: 17.2, w: 1.5, d: 12, ry: 0, y: 0.7 }, { x: 15, z: 18.8, w: 1.5, d: 11, ry: 0, y: 0.7 }, { x: 29, z: -9, w: 11, d: 1.5, ry: 0, y: 0.7 }, { x: 0, z: 17.5, w: 1.9, d: 17, ry: 0, y: 0.7 }];
const onDeck = (x: number, z: number) => DECKS.find(d => Math.abs(x - d.x) < d.w / 2 && Math.abs(z - d.z) < d.d / 2);

export const create = (o: { host: HTMLElement; onHud(h: Hud): void; onProgress(p: number): void }) => runWorld(o, LOOK, "air", async (s, sound, step) => {
  const r = mulberry32(21), floor = (x: number, z: number) => onDeck(x, z)?.y ?? ground(x, z), mat = paint(s), low = s.mobile;
  terrain(s, 260, low ? 130 : 230, ground, (x, z, y, slope, c) => {
    const e = edge(x, z); if (y < 0.06) c.set("#8a7448").lerp(new THREE.Color("#4f5a36"), smooth(0.5, 2.4, -y)); else if (e < 1.17) c.set("#96774c"); else if (z < -43 && Math.abs(x) < 84) c.set(slope > 0.5 ? "#59482a" : ["#7fae2c", "#a6c336", "#5f9430", "#c9bd3f"][Math.abs(Math.floor((-z - 41) / 8.5 + Math.sin(x * 0.05) * 0.5) + Math.floor(x / 26)) % 4]); else c.set("#6f9440").lerp(new THREE.Color("#9a9a4c"), noise2(x * 0.09 + 3, z * 0.09) * 0.8);
  }, s.groundMaterial(0, "#3a5236", 1.1));
  const pond = s.water({ x0: -46, z0: -34, size: 92, level: 0, shallow: "#7f9a5a", deep: "#1f4034", clarity: 0.62, chop: 0.34, height: ground, maxDepth: 3, foam: 0.12 });
  volcanoes(s, 620, "#6f8fa0", 3); await step(0.3);

  // ---------- planting ----------
  const spot = (x: number, z: number, k: number): Spot => ({ x, y: ground(x, z) - 0.06, z, s: k, ry: r() * 6.28 });
  const ring = (n: number, r0: number, r1: number, k: number, ok: (x: number, z: number) => boolean = () => true) => { const l: Spot[] = []; for (let t = 0; t < n * 12 && l.length < n; t++) { const a = r() * 6.28, d = r0 + r() * (r1 - r0), x = Math.cos(a) * 37 * d, z = Math.sin(a) * 25 * d; if (!onDeck(x, z) && ok(x, z) && Math.hypot(x, z) < 108) l.push(spot(x, z, k * (0.8 + r() * 0.45))); } return l; };
  const open = (x: number, z: number) => z > -40 && !(z > 24 && Math.abs(x) < 16) && !(Math.abs(x + 38) < 9 && Math.abs(z - 25) < 9);
  plant(s, "palm", ring(low ? 20 : 44, 1.2, 2.7, 1.25, open)); plant(s, "bamboo", ring(low ? 12 : 30, 1.3, 2.5, 1.15, (x, z) => open(x, z) && Math.abs(x) > 20)); plant(s, "banana", ring(low ? 18 : 48, 1.17, 2.1, 1.1, open)); plant(s, "tree", ring(low ? 16 : 40, 1.6, 3, 1.15, open));
  plant(s, "grass", ring(low ? 600 : 2600, 1.04, 2.3, 1, (x, z) => z > -41), ["#a8bf58", "#8fb04a", "#c2c86a"]); await step(0.45);
  // Rice: rows of tufts on every terrace.
  const rice: Spot[] = []; for (let x = -78; x < 78; x += low ? 2.5 : 1.35) for (let k = 0; k < (low ? 4 : 6); k++) for (const v of low ? [0.3] : [0.14, 0.36, 0.58]) { const z = -41 - (k + v - Math.sin(x * 0.05) * 0.5) * 8.5; rice.push({ x: x + r() * 0.3, y: ground(x, z) - 0.03, z, s: 0.95, ry: r() }); } plant(s, "grass", rice, ["#b9cc4f", "#9fbf43", "#d6cf63"]);
  // Lotus: pads that float, with a few open flowers.
  const pads: THREE.BufferGeometry[] = []; for (let i = 0; i < (low ? 46 : 90); i++) { const c = [[-27, -8], [8, -15], [28, 6], [-6, 12]][i % 4], a = r() * 6.28, d = Math.sqrt(r()) * 6.5, x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, q = 0.35 + r() * 0.42; if (edge(x, z) > 0.93 || onDeck(x, z)) continue; const g = new THREE.CircleGeometry(q, 18, 0.25, 5.8).rotateX(-Math.PI / 2).rotateY(r() * 6.28), p = g.attributes.position; for (let k = 1; k < p.count; k++) p.setY(k, 0.035); pads.push(ballTint(g.translate(x, 0.02, z), i % 3 ? "#5f8c3a" : "#7aa349")); if (i % 7 === 0) for (let k = 0; k < 16; k++) { const b = k * 2.4, t = k / 16; pads.push(ball(0.085, x + Math.cos(b) * (0.05 + t * 0.13), 0.24 + (1 - t) * 0.12, z + Math.sin(b) * (0.05 + t * 0.13), t < 0.3 ? "#f6d35a" : t < 0.65 ? "#fbe3ea" : "#ec9ab4", 0.55, 1.5, 0.55, 6)); } }
  const lotus = new THREE.Mesh(merge(pads), mat); lotus.receiveShadow = true; s.scene.add(lotus);

  // ---------- village ----------
  const still: THREE.BufferGeometry[] = [], put = (g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0) => still.push(g.rotateY(ry).translate(x, y, z));
  for (const d of DECKS.slice(0, 3)) put(saung(d.w, d.d, 0.68, 3), d.x, 0, d.z); for (const d of DECKS.slice(3)) { put(box(d.w, 0.09, d.d, 0, 0.64, 0, "#a5854e"), d.x, 0, d.z); const long = Math.max(d.w, d.d), along = d.d > d.w; for (let i = 0; i < long / 0.2; i++) { const t = -long / 2 + 0.1 + i * 0.2; put(along ? box(d.w, 0.03, 0.15, 0, 0.7, t, i % 3 ? "#c6a566" : "#b18d4b") : box(0.15, 0.03, d.d, t, 0.7, 0, i % 3 ? "#c6a566" : "#b18d4b"), d.x, 0, d.z); } for (let t = -long / 2; t <= long / 2; t += 2.4) for (const k of [-1, 1]) put(along ? pole([k * d.w / 2, -3, t], [k * d.w / 2, 0.85, t], 0.06, 0.055, "#8f7845") : pole([t, -3, k * d.d / 2], [t, 0.85, k * d.d / 2], 0.06, 0.055, "#8f7845"), d.x, 0, d.z); }
  for (const [x, z, a] of [[-38, 25, 2.3], [-50, 14, 1.9], [36, 29, -2.5], [51, 15, -1.9], [-10, 41, Math.PI], [9, 43, Math.PI]]) put(stiltHouse(), x, ground(x, z), z, a);
  // Warung, drying racks, stones and a stepped path of flat rocks around the water.
  put(saung(3.4, 2.4, 0.5, 0.6), 5.6, ground(5.6, 29), 29, 0.1); put(merge([box(3, 0.85, 0.5, 0, 0.95, 1.1, "#b5763c"), box(3.2, 0.07, 0.7, 0, 1.4, 1.1, "#e0c388"), ...[0, 1, 2, 3, 4, 5].map(i => ball(0.1, -1.2 + i * 0.45, 1.53, 1.1, ["#d84a34", "#f0b13a", "#6e9b3c"][i % 3], 1, 1, 1, 8)), box(2.6, 0.42, 0.05, 0, 2.35, 1.35, "#c0392b")]), 5.6, ground(5.6, 29), 29, Math.PI + 0.1);
  for (let i = 0; i < (low ? 60 : 130); i++) { const a = r() * 6.28, d = 0.98 + r() * 0.12, x = Math.cos(a) * 37 * d, z = Math.sin(a) * 25 * d; if (edge(x, z) < 0.94 || edge(x, z) > 1.14) continue; const k = 0.16 + r() * 0.42; const g = new THREE.IcosahedronGeometry(k, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const f = 0.8 + noise2(p.getX(j) * 4 + i, p.getY(j) * 4 + p.getZ(j) * 3) * 0.45; p.setXYZ(j, p.getX(j) * f, p.getY(j) * f * 0.66, p.getZ(j) * f); } g.computeVertexNormals(); still.push(ballTint(g.translate(x, ground(x, z) + k * 0.16, z), ["#8d8c85", "#77776f", "#a09c90"][i % 3])); }
  const village = new THREE.Mesh(merge(still), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 })); village.castShadow = village.receiveShadow = true; s.scene.add(village);
  // Bamboo waterwheel with its spout feeding the pond.
  const wheel = new THREE.Mesh(merge([...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.28; return [pole([0, 0, 0], [0, Math.sin(a) * 1.9, Math.cos(a) * 1.9], 0.04, 0.035, "#b59a58"), box(0.75, 0.06, 0.34, 0, 0, 0, "#8d6f42").rotateX(-a).translate(0, Math.sin(a) * 1.95, Math.cos(a) * 1.95), pole([-0.3, Math.sin(a) * 1.75, Math.cos(a) * 1.75], [0.3, Math.sin(a + 0.1) * 1.8, Math.cos(a + 0.1) * 1.8], 0.055, 0.055, "#a8ab5c")]; }).flat(), ...[-0.34, 0.34].map(x => ballTint(new THREE.TorusGeometry(1.86, 0.04, 6, 40).rotateY(Math.PI / 2).translate(x, 0, 0), "#9c8149"))]), mat); wheel.castShadow = true; wheel.position.set(-36.6, 1.15, -6); s.scene.add(wheel);

  // ---------- anglers ----------
  const rodMat = new THREE.MeshStandardMaterial({ color: "#c0a25a", roughness: 0.5 }), lineMat = new THREE.LineBasicMaterial({ color: "#f4f6f4", transparent: true, opacity: 0.55 });
  /** A rod of hinged joints that bends with load, and a line that sags when slack. */
  const makeRod = (parent: THREE.Object3D, len: number) => {
    const joints: THREE.Group[] = []; let p = parent; for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.position.y = i ? len / 6 : 0; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.018 - i * 0.0026, 0.021 - i * 0.0026, len / 6, 6).translate(0, len / 12, 0), rodMat); m.castShadow = true; g.add(m); p.add(g); p = g; joints.push(g); }
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), lineMat); line.frustumCulled = false; s.scene.add(line); const float = new THREE.Mesh(merge([ball(0.055, 0, 0.02, 0, "#e8402c", 1, 1.3, 1, 8), ball(0.05, 0, -0.045, 0, "#f6f4ec", 1, 1.1, 1, 8), pole([0, 0.05, 0], [0, 0.2, 0], 0.009, 0.006, "#f2c12e", 5)]), mat); s.scene.add(float); const tip = new THREE.Vector3();
    return { joints, line, float, tip, show(v: boolean) { line.visible = float.visible = v; }, update(bend: number, side: number, target: THREE.Vector3, slack: number) { joints.forEach((j, i) => { j.rotation.x += ((i ? bend * (0.1 + i * 0.045) : 0) - j.rotation.x) * 0.3; j.rotation.z += ((i ? side * (0.03 + i * 0.02) : 0) - j.rotation.z) * 0.3; }); joints[5].updateWorldMatrix(true, false); tip.set(0, len / 6, 0).applyMatrix4(joints[5].matrixWorld); const a = line.geometry.attributes.position; for (let i = 0; i < 14; i++) { const t = i / 13; a.setXYZ(i, tip.x + (target.x - tip.x) * t, tip.y + (target.y - tip.y) * t - Math.sin(t * Math.PI) * slack, tip.z + (target.z - tip.z) * t); } a.needsUpdate = true; float.position.copy(target); } };
  };
  type Angler = { f: Figure; rod: ReturnType<typeof makeRod>; hold: THREE.Group; to: THREE.Vector3; clock: number; fish: THREE.Mesh | null };
  const outfits = [{ shirt: "#3d6a8c", pants: "#3a3d45", hat: "caping" }, { shirt: "#b8463a", pants: "#2c3340", hat: "peci" }, { shirt: "#e0d6bd", pants: "#5a4a38", hat: "caping" }, { shirt: "#5d8a4c", pants: "#31353d", hat: "none" }, { shirt: "#8a5a9c", pants: "#2b2f38", hat: "hijab" }, { shirt: "#d79a34", pants: "#3c3f46", hat: "caping" }] as const;
  const swim = swimming(s), shapes = SPECIES.map(k => fish(...k.geo)), anglers: Angler[] = [[-18, 7.9, Math.PI], [16.2, 10, Math.PI], [20.4, -9, -Math.PI / 2], [-0.55, 15.5, -Math.PI / 2], [-33.5, 7, 1.9], [26, 15.5, -2.5]].slice(0, low ? 4 : 6).map(([x, z, a], i) => {
    const f = new Figure(s, outfits[i]); f.group.position.set(x, floor(x, z) + 0.02, z); f.group.rotation.y = a; s.scene.add(f.group); const stool = new THREE.Mesh(box(0.42, 0.34, 0.36, 0, 0.17, -0.05, "#7b5a34"), mat); stool.castShadow = true; f.group.add(stool);
    const hold = new THREE.Group(); hold.position.set(0.1, 0.78, 0.42); hold.rotation.x = 0.95; f.group.add(hold); f.hands[0].set(-0.05, 0.86, 0.47); f.hands[1].set(0.13, 0.78, 0.37); const rod = makeRod(hold, 2.9), d = 6 + r() * 3;
    return { f, rod, hold, to: new THREE.Vector3(x + Math.sin(a) * d, 0.02, z + Math.cos(a) * d), clock: 4 + r() * 16, fish: null };
  });
  // Children feeding the fish, a couple watching, ducks and chickens.
  const idlers = [[4.3, 26.2, 2.8, "#e5b93c", "none"], [6.8, 26, -2.9, "#c65b6c", "hijab"], [-16.6, 24.6, 0.4, "#4c8ca8", "peci"], [12.5, 26, 0.5, "#d06a3c", "none"]].map(([x, z, a, c, hat]) => { const f = new Figure(s, { shirt: c as string, pants: "#3a3f4a", hat: hat as "none" }); f.group.position.set(x as number, floor(x as number, z as number), z as number); f.group.rotation.y = a as number; if (hat === "none") f.group.scale.setScalar(0.72); s.scene.add(f.group); return f; });
  const duck = merge([ball(0.19, 0, 0.08, 0, "#f3efe2", 0.85, 0.7, 1.35), ball(0.095, 0, 0.33, 0.2, "#f3efe2"), pole([0, 0.14, 0.16], [0, 0.3, 0.2], 0.06, 0.05, "#f3efe2"), box(0.07, 0.03, 0.11, 0, 0.32, 0.31, "#e99a2a"), ball(0.08, 0, 0.16, -0.27, "#dcd6c4", 0.6, 0.6, 1.3, 7), ball(0.012, 0.055, 0.35, 0.26, "#111"), ball(0.012, -0.055, 0.35, 0.26, "#111")]), ducks = Array.from({ length: low ? 4 : 7 }, (_, i) => { const m = new THREE.Mesh(duck, mat); m.castShadow = true; s.scene.add(m); return { m, a: i * 0.16, d: 0.5 + (i % 3) * 0.05 }; });
  sparks(s, low ? 26 : 60, [-38, 0.4, -24, 76, 1.8, 48], "#9fe0ff", 0.05); await step(0.7);

  // ---------- fish under water ----------
  const N = low ? 16 : 34, schools = shapes.slice(0, 5).map((g, k) => { const m = new THREE.InstancedMesh(g, swim, Math.ceil(N / 5) + 1); m.count = 0; m.frustumCulled = false; s.scene.add(m); return { m, k }; });
  const shoal = Array.from({ length: N }, (_, i) => { const a = r() * 6.28, d = r() * 0.7; return { x: Math.cos(a) * 37 * d, z: Math.sin(a) * 25 * d, y: -0.5 - r() * 0.7, h: r() * 6.28, v: 0.7, k: i % 5, size: 0.42 + r() * 0.4, tx: 0, tz: 0, think: 0 }; });
  const hooked = new THREE.Mesh(shapes[0], swim); hooked.visible = false; hooked.castShadow = true; s.scene.add(hooked);
  const feed: { x: number; z: number; t: number }[] = [], crumbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 5, 4), new THREE.MeshStandardMaterial({ color: "#c98d3c" }), 90); crumbs.count = 0; crumbs.frustumCulled = false; s.scene.add(crumbs);
  const bits: { p: THREE.Vector3; v: THREE.Vector3; t: number }[] = [];

  // ---------- player ----------
  const me = new Figure(s, { shirt: "#22577a", pants: "#39404c", hat: "caping" }); s.scene.add(me.group); const grip = new THREE.Group(); grip.position.set(0.16, 0.98, 0.36); me.group.add(grip); const rod = makeRod(grip, 3.1); rod.show(false);
  type Mode = "walk" | "aim" | "fly" | "wait" | "bite" | "fight" | "show"; const P = { x: 0, z: 11, h: Math.PI, yaw: Math.PI, v: 0 };
  let mode: Mode = "walk", power = 0, clock = 0, tension = 0, dist = 0, slack = 0, caught = 0, money = 0, bait = 5, prey = SPECIES[0], weight = 0, toast = "", toastId = 0, album = new Set<string>(), best = 0, won = false, swing = 0;
  const lure = new THREE.Vector3(), from = new THREE.Vector3(), cam = new THREE.Vector3(), look = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), W = new THREE.Vector3();
  const say = (t: string) => { toast = t; toastId++; };
  const choose = () => { const big = feed.some(f => Math.hypot(f.x - lure.x, f.z - lure.z) < 5) ? 1.8 : 1, pool = SPECIES.map(k => k.rare * (k.rare < 12 ? big : 1)); let q = r() * pool.reduce((a, b) => a + b, 0); for (let i = 0; i < pool.length; i++) if ((q -= pool[i]) <= 0) return SPECIES[i]; return SPECIES[0]; };
  const back = (m: string, bad = false) => { mode = "walk"; rod.show(false); hooked.visible = false; if (m) say(m); if (bad) sound()?.bad(); };
  const reset = () => { Object.assign(P, { x: 0, z: 11, h: Math.PI, yaw: Math.PI, v: 0 }); caught = money = best = 0; bait = 5; album = new Set(); won = false; back(""); cam.set(0, 4, 20); say("Cari tempat di tepi balong, lalu lempar kail."); }; reset();
  const faceWater = () => { for (const d of [5, 8]) if (ground(P.x + Math.sin(P.h) * d, P.z + Math.cos(P.h) * d) < -0.3) return true; return false; };

  const game: Game = {
    restart: reset,
    hud: () => {
      const bar = mode === "aim" ? { label: "Tenaga lempar", value: power } : mode === "fight" ? { label: tension > 0.8 ? "Kendurkan!" : tension < 0.25 ? "Tarik!" : "Tegangan senar", value: tension, from: 0.25, to: 0.8 } : undefined;
      const prompt = mode === "walk" ? (faceWater() ? "Tahan: lempar kail" : undefined) : mode === "aim" ? "Lepas!" : mode === "wait" ? "Angkat kail" : mode === "bite" ? "SENTAK!" : mode === "fight" ? "Tahan: gulung" : undefined;
      return { goal: mode === "fight" ? `${prey.name} melawan! Sisa ${dist.toFixed(1)} m` : mode === "bite" ? "Pelampung tenggelam!" : mode === "wait" ? "Sabar… tunggu pelampungnya" : `Lengkapi buku ikan: ${album.size}/${SPECIES.length} jenis`, stats: [["Jenis", `${album.size}/${SPECIES.length}`], ["Ikan", String(caught)], ["Terberat", best ? `${best.toFixed(1)} kg` : "–"], ["Uang", `Rp${money} rb`]], bar, prompt, alt: mode === "walk" || mode === "wait" ? `Tebar pakan (${bait})` : undefined, toast: toast ? { id: toastId, text: toast } : undefined, done: won ? { won: true, title: "Buku ikan lengkap!", text: `${caught} ikan, terberat ${best.toFixed(1)} kg, dapat Rp${money} ribu.` } : undefined };
    },
    update(dt, c) {
      const t = s.time.value; clock += dt;
      // Walking is camera-relative; water and steep banks stop you, jetties do not.
      const len = Math.min(1, Math.hypot(c.x, c.y)), free = mode === "walk"; let speed = 0;
      if (free && len > 0.12) { const want = P.yaw + Math.atan2(-c.x, c.y); P.h = turn(P.h, want, 1 - Math.exp(-dt * 9)); speed = 3.6 * len; const go = (h: number) => { const x = P.x + Math.sin(h) * speed * dt, z = P.z + Math.cos(h) * speed * dt; if (Math.hypot(x, z) < 88 && (onDeck(x, z) || ground(x, z) > -0.06) && Math.abs(floor(x, z) - floor(P.x, P.z)) < 0.75) { P.x = x; P.z = z; return true; } return false; }; if (!go(P.h) && !go(P.h + 0.9)) go(P.h - 0.9); if (c.y > -0.3) P.yaw = turn(P.yaw, P.h, 1 - Math.exp(-dt * 1.5)); }
      P.v += (speed - P.v) * (1 - Math.exp(-dt * 10)); me.group.position.set(P.x, floor(P.x, P.z) + 0.02, P.z); me.group.rotation.y = P.h;

      if (c.altHit && (mode === "walk" || mode === "wait")) { if (bait > 0 && faceWater()) { bait--; sound()?.splash(); const d = mode === "wait" ? Math.hypot(lure.x - P.x, lure.z - P.z) : 6, x = P.x + Math.sin(P.h) * d, z = P.z + Math.cos(P.h) * d; feed.push({ x, z, t: 14 }); for (let i = 0; i < 16; i++) bits.push({ p: new THREE.Vector3(P.x + Math.sin(P.h) * 0.4, me.group.position.y + 1.2, P.z + Math.cos(P.h) * 0.4), v: new THREE.Vector3((x - P.x) * 0.95 + (r() - 0.5) * 2.4, 3.4 + r(), (z - P.z) * 0.95 + (r() - 0.5) * 2.4), t: 14 }); say("Pakan ditebar, ikan berkumpul."); } else if (!bait) say("Pakan habis. Tangkap ikan untuk beli lagi."); }
      swing *= Math.exp(-dt * 5); let bend = 0, side = 0; const range = () => Math.hypot(lure.x - P.x, lure.z - P.z);
      if (mode === "walk" && c.actHit && faceWater()) { mode = "aim"; power = 0; clock = 0; }
      else if (mode === "aim") { power = 0.5 - 0.5 * Math.cos(clock * 2.6); if (!c.act) { mode = "fly"; clock = 0; swing = 1; from.copy(rod.tip); if (!from.lengthSq()) from.set(P.x, 2, P.z); const d = 4 + power * 13; lure.set(P.x + Math.sin(P.h) * d, 0.02, P.z + Math.cos(P.h) * d); rod.show(true); sound()?.hiss(0.35, 0.5, 2400); } }
      else if (mode === "fly") { const k = Math.min(1, clock / 0.75); V.lerpVectors(from, lure, k); V.y += Math.sin(k * Math.PI) * 2.6; rod.update(0.5 * (1 - k), 0, V, 0.1); if (k === 1) { if (ground(lure.x, lure.z) > -0.25 || onDeck(lure.x, lure.z)) back("Kail nyangkut di darat. Arahkan ke air."); else { mode = "wait"; pond.ring(lure.x, lure.z, 1.2); sound()?.splash(); const near = feed.some(f => Math.hypot(f.x - lure.x, f.z - lure.z) < 5); clock = -(near ? 1.5 + r() * 2.5 : 3 + r() * 5.5); } } }
      else if (mode === "wait") { V.copy(lure).setY(0.03 + Math.sin(t * 2.2) * 0.012 - (clock > -1.3 && Math.sin(t * 15) > 0.4 ? 0.05 : 0)); rod.update(0.05, 0, V, 0.5); if (c.actHit) back("Kail diangkat."); else if (clock > 0) { mode = "bite"; clock = 0; prey = choose(); weight = prey.min + Math.pow(r(), 2) * (prey.max - prey.min); pond.ring(lure.x, lure.z, 1.6); sound()?.tone(640, 0.15, 0.16); sound()?.tone(820, 0.15, 0.16, "sine", 0.13); } }
      else if (mode === "bite") { V.copy(lure).setY(-0.14 + Math.sin(t * 22) * 0.04); rod.update(0.5, Math.sin(t * 9) * 0.3, V, 0.1); bend = 0.5; if (c.actHit) { mode = "fight"; clock = 0; tension = 0.45; dist = range(); slack = 0; hooked.geometry = shapes[SPECIES.indexOf(prey)]; hooked.scale.setScalar(0.45 + Math.cbrt(weight) * 0.34); hooked.visible = true; } else if (clock > 1.25) back("Terlambat, umpannya dimakan.", true); }
      else if (mode === "fight") {
        const burst = Math.max(0, Math.sin(clock * 1.7 + Math.sin(clock * 0.9) * 2)) * prey.pull * (0.7 + 0.3 * Math.min(1, weight / prey.max + 0.3)), q = reel(tension, dist, c.act, burst, dt); tension = q.tension; dist = Math.min(q.dist, 24); slack = tension < 0.05 ? slack + dt : 0; side = Math.sin(clock * 1.3) * (0.4 + burst);
        const a = P.h + side * 0.35; lure.set(P.x + Math.sin(a) * (dist + 1.1), 0.01, P.z + Math.cos(a) * (dist + 1.1)); if (Math.floor(clock * 3) !== Math.floor((clock - dt) * 3)) { pond.ring(lure.x, lure.z, 0.7 + burst); if (burst > 0.45) sound()?.splash(); }
        bend = 0.35 + tension * 1.25; V.copy(lure); rod.update(bend, side * 0.6, V, Math.max(0, 0.4 - tension)); hooked.position.set(lure.x, -0.16 + burst * 0.16, lure.z); hooked.rotation.set(0, a + Math.sin(t * 5) * 0.5, 0, "YXZ");
        if (tension > 1) back("Senar putus! Jangan ditarik terus.", true); else if (slack > 1.7) back("Ikan lepas, senarnya terlalu kendur.", true); else if (dist <= 0.3) { mode = "show"; clock = 0; caught++; best = Math.max(best, weight); const fresh = !album.has(prey.name); album.add(prey.name); money += Math.round(prey.price * weight); bait = Math.min(9, bait + 1); sound()?.good(); say(`${fresh ? "Baru! " : ""}${prey.name} ${weight.toFixed(1)} kg. ${prey.note}`); if (album.size === SPECIES.length) won = true; }
      } else if (mode === "show") { V.set(P.x + Math.sin(P.h) * 0.62, me.group.position.y + 1.25 + Math.sin(t * 9) * 0.02, P.z + Math.cos(P.h) * 0.62); hooked.position.copy(V); hooked.rotation.set(-1.35 + Math.sin(t * 11) * 0.12, P.h + Math.PI / 2, 0, "YXZ"); W.copy(V).y += 0.25; rod.update(0.6, 0, W, 0.02); if (clock > 2.6) back(""); }
      // Hands: both on the rod whenever it is out.
      const out = mode !== "walk"; grip.visible = out; grip.rotation.x = (mode === "aim" ? -0.75 - power * 0.3 : 0.72 - swing * 1.1 - (mode === "fight" ? tension * 0.45 : 0)); me.hands[1].set(0.16, 0.95, 0.36); me.hands[0].set(0.05, 1.12 + Math.sin(t * 12) * (mode === "fight" && c.act ? 0.035 : 0), 0.42); me.pose(dt, P.v, { reach: out, lean: mode === "fight" ? -0.1 - tension * 0.14 : 0 });

      // ---------- everyone else ----------
      for (const a of anglers) { a.clock -= dt; const busy = a.clock < 0 && a.clock > -3.4, land = a.clock < -2.2; if (a.clock < 0 && !a.fish) { a.fish = new THREE.Mesh(shapes[Math.floor(r() * 5)], swim); a.fish.scale.setScalar(0.55); s.scene.add(a.fish); pond.ring(a.to.x, a.to.z, 1.2); } W.copy(a.to); if (busy) { const k = smooth(-2.2, -3.2, a.clock); W.lerp(V.copy(a.f.group.position).add(new THREE.Vector3(Math.sin(a.f.group.rotation.y) * 1.3, 1.7, Math.cos(a.f.group.rotation.y) * 1.3)), k); W.x += Math.sin(t * 6) * 0.3 * (1 - k); } else W.y += Math.sin(t * 2 + a.to.x) * 0.012; a.hold.rotation.x += ((busy ? 0.25 : 0.95) - a.hold.rotation.x) * (1 - Math.exp(-dt * 4)); a.rod.update(busy ? 1.1 : 0.06, busy ? Math.sin(t * 5) * 0.4 : 0, W, busy ? 0.05 : 0.45); if (a.fish) { a.fish.position.copy(W); a.fish.position.y -= land ? 0.3 : 0.1; a.fish.rotation.set(land ? -1.4 : 0, t * 2, 0); } if (a.clock < -4.4) { a.clock = 9 + r() * 20; if (a.fish) { s.scene.remove(a.fish); a.fish = null; } } a.f.pose(dt, 0, { reach: true, sit: 0.42, lean: busy ? -0.16 : 0.1, look: Math.sin(t * 0.5 + a.to.x) * 0.35 }); }
      idlers.forEach((f, i) => { const near = Math.hypot(f.group.position.x - P.x, f.group.position.z - P.z) < 6; f.hands[1].set(0.34, near ? 1.62 : 1.05, 0.22 + Math.sin(t * (near ? 9 : 2) + i) * 0.09); f.hands[0].set(-0.24, 0.95, 0.2); f.pose(dt, 0, { reach: true, look: Math.sin(t * 0.7 + i * 2) * 0.4 }); });
      ducks.forEach((d, i) => { const a = t * 0.07 + d.a, x = Math.cos(a) * 37 * d.d, z = Math.sin(a) * 25 * d.d; d.m.position.set(x, Math.sin(t * 2 + i) * 0.015, z); d.m.rotation.y = Math.atan2(-Math.sin(a) * 37, Math.cos(a) * 25); if (i === 0 && Math.floor(t) % 3 === 0 && Math.floor(t) !== Math.floor(t - dt)) pond.ring(x, z, 0.3); }); wheel.rotation.x = t * 0.5;

      // Fish wander, gather around feed, and keep clear of the banks.
      for (let i = feed.length - 1; i >= 0; i--) if ((feed[i].t -= dt) <= 0) feed.splice(i, 1); schools.forEach(q => (q.m.count = 0));
      for (const f of shoal) { f.think -= dt; if (f.think <= 0) { const g = feed.length ? feed[Math.floor(r() * feed.length)] : null, a = r() * 6.28, d = Math.sqrt(r()) * 0.78; f.think = g ? 0.6 + r() : 2 + r() * 4; f.tx = g ? g.x + (r() - 0.5) * 2.4 : Math.cos(a) * 37 * d; f.tz = g ? g.z + (r() - 0.5) * 2.4 : Math.sin(a) * 25 * d; } const d = Math.hypot(f.tx - f.x, f.tz - f.z); f.h = turn(f.h, Math.atan2(f.tx - f.x, f.tz - f.z), 1 - Math.exp(-dt * 2.2)); f.v += ((feed.length ? 2 : 0.65) * Math.min(1, d * 0.6) - f.v) * dt * 2; f.x += Math.sin(f.h) * f.v * dt; f.z += Math.cos(f.h) * f.v * dt; const y = Math.max(ground(f.x, f.z) + 0.2, feed.length && d < 2 ? -0.16 : f.y), q = schools[f.k].m; M.compose(V.set(f.x, Math.min(-0.1, y), f.z), Q.setFromEuler(E.set(0, f.h, 0)), W.setScalar(f.size)); q.setMatrixAt(q.count++, M); } schools.forEach(q => (q.m.instanceMatrix.needsUpdate = true));
      crumbs.count = 0; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; if (b.p.y > 0.02) { b.v.y -= 9 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y <= 0.02) { b.p.y = 0.02; if (i % 5 === 0) pond.ring(b.p.x, b.p.z, 0.4); } } if (b.t <= 0 || i > 88) { bits.splice(i, 1); continue; } crumbs.setMatrixAt(crumbs.count++, M.makeTranslation(b.p.x, b.p.y, b.p.z)); } crumbs.instanceMatrix.needsUpdate = true;

      // ---------- camera ----------
      const tall = s.camera.aspect < 1 ? 1.25 : 1, show = mode === "show", far = (show ? 2.9 : out ? 4.5 : 6.4) * tall, high = (show ? 1.7 : out ? 2.3 : 3.1) * tall, y = me.group.position.y, a = show ? P.h + 2.5 : out ? P.h + 0.3 : P.yaw; if (out) P.yaw = turn(P.yaw, P.h, 1 - Math.exp(-dt * 3));
      V.set(P.x - Math.sin(a) * far, 0, P.z - Math.cos(a) * far); V.y = Math.max(y + high, ground(V.x, V.z) + 0.9); cam.lerp(V, 1 - Math.exp(-dt * 5)); s.camera.position.copy(cam); W.set(P.x + Math.sin(P.h) * (show ? 0.4 : out ? 4 : 1.4), y + (show ? 1.2 : out ? 0.75 : 1.25), P.z + Math.cos(P.h) * (show ? 0.4 : out ? 4 : 1.4)); look.lerp(W, 1 - Math.exp(-dt * 7)); s.camera.lookAt(look); s.focus.set(P.x, y, P.z);
    },
  };
  return game;
});
function ballTint(g: THREE.BufferGeometry, c: string) { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); return g.setAttribute("color", new THREE.BufferAttribute(a, 3)); }
