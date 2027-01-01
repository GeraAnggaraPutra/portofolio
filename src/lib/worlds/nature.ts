import * as THREE from "three";
import { canvasTex, colored, merge, mulberry32 } from "../three-kit";
import { solveLimb } from "../drive-physics";
import type { Stage } from "./stage";

/** Indonesian countryside kit: plants, people with IK limbs, bamboo buildings, boats and animals. */
export type Spot = { x: number; y: number; z: number; s: number; ry: number };
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0, rx = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z), c);
export const ball = (r: number, x: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1, n = 12) => colored(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(sx, sy, sz).translate(x, y, z), c);
export const pole = (a: number[], b: number[], r0: number, r1: number, c: string, n = 7) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return colored(new THREE.CylinderGeometry(r1, r0, d.length(), n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
export const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const noise2 = (x: number, z: number) => { const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- leaf textures ----------
const blade = (g: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, w: number, v: number) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = `rgb(${v * 0.88},${v},${v * 0.6})`; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.35, -w, l, 0); g.quadraticCurveTo(l * 0.35, w, 0, 0); g.fill(); g.strokeStyle = "rgba(235,250,190,.35)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.94, 0); g.stroke(); g.restore(); };
const sprig = () => canvasTex(256, 256, g => { const r = mulberry32(9); for (let k = 0; k < 15; k++) { const a = k / 15 * 6.28 + r() * 0.3, len = 76 + r() * 36; for (let d = 8; d < len; d += 11) for (const s of [-1, 1]) blade(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + s * (0.75 + r() * 0.3), 25 + r() * 9, 9, 150 + r() * 95); } }, false);
const frond = () => canvasTex(256, 128, g => { const r = mulberry32(4); for (let x = 6; x < 246; x += 5) { const l = 58 * Math.sin(Math.PI * Math.min(1, x / 250 + 0.12)) + 6; for (const s of [-1, 1]) blade(g, x, 64, s * (1.05 - x / 500), l, 4.2, 150 + r() * 90); } g.fillStyle = "#c7b56e"; g.fillRect(0, 62, 250, 4); }, false);
const banana = () => canvasTex(256, 128, g => { g.fillStyle = "#b9d972"; g.beginPath(); g.moveTo(0, 64); g.bezierCurveTo(50, 2, 190, 4, 254, 64); g.bezierCurveTo(190, 124, 50, 126, 0, 64); g.fill(); g.strokeStyle = "rgba(70,110,30,.35)"; g.lineWidth = 1.4; for (let x = 8; x < 244; x += 6) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 20, 64 + s * 60); g.stroke(); } g.globalCompositeOperation = "destination-out"; for (const [x, s] of [[70, -1], [120, 1], [165, -1], [200, 1]]) { g.beginPath(); g.moveTo(x, 64 + s * 62); g.lineTo(x + 5, 64 + s * 16); g.lineTo(x + 9, 64 + s * 62); g.fill(); } g.globalCompositeOperation = "source-over"; g.fillStyle = "#e6eeb0"; g.fillRect(0, 62, 250, 4); }, false);
const grassTex = () => canvasTex(128, 128, g => { const r = mulberry32(2); for (let i = 0; i < 26; i++) { const x = 20 + r() * 88; blade(g, x, 128, -Math.PI / 2 + (r() - 0.5) * 0.7, 62 + r() * 58, 4, 130 + r() * 115); } }, false);

const shaded = (g: THREE.BufferGeometry, k: (y: number) => number) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.fill(k(p.getY(i)), i * 3, i * 3 + 3); return g.setAttribute("color", new THREE.BufferAttribute(a, 3)); };
/** A leaf strip that droops along its length, starting at the origin and heading out in direction `a`. */
function droop(len: number, width: number, a: number, rise: number, sag: number, seg = 5) {
  const g = new THREE.PlaneGeometry(len, width, seg, 2).translate(len / 2, 0, 0).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getX(i) / len, side = Math.abs(p.getZ(i)) / width; p.setXYZ(i, Math.sin(Math.min(1.4, t * (1 + sag * 0.25))) * len * 0.92, rise * len * t - sag * len * t * t - side * width * 0.5, p.getZ(i)); }
  g.rotateY(a); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.5, Math.abs(n.getY(i)) + 0.4, n.getZ(i) * 0.5); return g;
}
type Plant = { wood: THREE.BufferGeometry | null; leaf: THREE.BufferGeometry; map: () => THREE.Texture; sway: number; cast: boolean };
const PLANTS: Record<string, (mobile: boolean) => Plant> = {
  palm: m => { const w: THREE.BufferGeometry[] = []; let p = [0, 0, 0]; for (let i = 0; i < 7; i++) { const q = [Math.sin(i * 0.16) * 0.55 * i * 0.32, (i + 1) * 1.02, 0]; w.push(pole(p, q, 0.2 - i * 0.012, 0.185 - i * 0.012, i % 2 ? "#8c7a62" : "#7a6952", 8)); p = q; } for (let i = 0; i < 6; i++) w.push(ball(0.15, p[0] + Math.cos(i) * 0.22, p[1] - 0.16, Math.sin(i) * 0.22, i % 3 ? "#7c8f35" : "#8f6a31", 1, 1.15, 1, 8)); const l: THREE.BufferGeometry[] = []; const n = m ? 11 : 17; for (let i = 0; i < n; i++) l.push(droop(3.1 + (i % 3) * 0.25, 1.15, i / n * 6.28 + (i % 2) * 0.2, i % 3 === 0 ? 0.75 : 0.35, i % 3 === 0 ? 0.75 : 0.85).translate(p[0], p[1], 0)); return { wood: merge(w), leaf: shaded(merge(l), y => 0.62 + y * 0.055), map: frond, sway: 0.035, cast: true }; },
  bamboo: m => { const w: THREE.BufferGeometry[] = [], l: THREE.BufferGeometry[] = [], r = mulberry32(6); for (let i = 0; i < (m ? 8 : 14); i++) { const a = i * 2.4, d = 0.15 + r() * 0.75, h = 5.5 + r() * 3.2, lean = 0.5 + r() * 1.3, x = Math.cos(a) * d, z = Math.sin(a) * d; for (let k = 0; k < 4; k++) { const f = (t: number) => [x + Math.cos(a) * lean * t * t, h * t, z + Math.sin(a) * lean * t * t]; w.push(pole(f(k / 4), f((k + 1) / 4), 0.062 - k * 0.011, 0.055 - k * 0.011, k % 2 ? "#8fa04a" : "#a3ad58", 6)); } for (let k = 0; k < (m ? 6 : 11); k++) { const t = 0.42 + k / 11 * 0.6, s = 1.2 + r() * 0.5; l.push(new THREE.PlaneGeometry(s, s).rotateZ(r() * 6).rotateX(-0.5 + r()).rotateY(r() * 6).translate(x + Math.cos(a) * lean * t * t + (r() - 0.5), h * t, z + Math.sin(a) * lean * t * t + (r() - 0.5))); } } return { wood: merge(w), leaf: shaded(merge(l), y => 0.5 + y * 0.065), map: sprig, sway: 0.05, cast: true }; },
  tree: m => { const w = [pole([0, 0, 0], [0.1, 2.9, 0], 0.32, 0.2, "#6b5540", 9)], l: THREE.BufferGeometry[] = [], r = mulberry32(12), blobs = [[0, 4.9, 0, 1.9], [1.4, 4.2, 0.5, 1.4], [-1.3, 4.3, -0.4, 1.45], [0.2, 4.1, 1.4, 1.35], [-0.3, 4.4, -1.4, 1.3]]; for (const [x, y, z, rad] of blobs) { w.push(pole([0.08, 2.5, 0], [x * 0.75, y - 0.3, z * 0.75], 0.13, 0.05, "#6b5540", 6), ball(rad * 0.66, x, y, z, "#2f4320", 1, 0.8, 1, 8)); const n = m ? 15 : 30; for (let i = 0; i < n; i++) { const v = 1 - 2 * (i + 0.5) / n, a = i * 2.4, h = Math.sqrt(1 - v * v), s = (m ? 1.55 : 1.15) * (0.8 + r() * 0.5); if (v < -0.75) continue; const nrm = new THREE.Vector3(Math.cos(a) * h, v, Math.sin(a) * h), g = new THREE.PlaneGeometry(s, s).rotateZ(r() * 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm.clone().add(new THREE.Vector3(r() - 0.5, r() * 0.6, r() - 0.5)).normalize())).translate(x + nrm.x * rad * 0.88, y + nrm.y * rad * 0.72, z + nrm.z * rad * 0.88), q = g.attributes.normal; for (let k = 0; k < 4; k++) q.setXYZ(k, nrm.x, nrm.y * 0.8 + 0.3, nrm.z); l.push(g); } } return { wood: merge(w), leaf: shaded(merge(l), y => 0.45 + Math.max(0, y - 3) * 0.17), map: sprig, sway: 0.04, cast: true }; },
  banana: () => { const w = [pole([0, 0, 0], [0.06, 2.1, 0], 0.19, 0.12, "#a7a865", 9), pole([0.05, 0, 0.1], [0.5, 1.2, 0.3], 0.11, 0.07, "#9da35c", 7)], l: THREE.BufferGeometry[] = []; for (let i = 0; i < 8; i++) l.push(droop(1.9 + (i % 3) * 0.25, 0.68, i * 0.9, 0.95, 0.9, 6).translate(0.06, 2, 0)); for (let i = 0; i < 4; i++) l.push(droop(1.1, 0.42, i * 1.7 + 0.4, 1, 0.8, 5).translate(0.5, 1.15, 0.3)); for (let i = 0; i < 12; i++) w.push(ball(0.055, 0.34 + (i % 4) * 0.045, 1.62 - Math.floor(i / 4) * 0.14, (i % 4) * 0.05 - 0.1, "#c9c04a", 1, 2.1, 1, 6)); return { wood: merge(w), leaf: shaded(merge(l), y => 0.62 + y * 0.13), map: banana, sway: 0.05, cast: true }; },
  grass: () => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < 3; i++) { const g = new THREE.PlaneGeometry(0.9, 0.75).translate(0, 0.36, 0).rotateY(i * 1.05), n = g.attributes.normal; for (let k = 0; k < 4; k++) n.setXYZ(k, 0, 1, 0.1); l.push(g); } return { wood: null, leaf: shaded(merge(l), y => 0.55 + y * 0.7), map: grassTex, sway: 0.16, cast: false }; },
  tea: m => { const l: THREE.BufferGeometry[] = [], r = mulberry32(3), n = m ? 7 : 13; for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * 0.55; l.push(new THREE.PlaneGeometry(0.75, 0.75).rotateX(-1.2 + r() * 0.5).rotateY(r() * 6).translate(Math.cos(a) * d, 0.5 + r() * 0.16 - d * 0.25, Math.sin(a) * d)); } return { wood: ball(0.5, 0, 0.26, 0, "#35522a", 1.1, 0.72, 1.1, 8), leaf: shaded(merge(l), y => 0.55 + y * 0.6), map: sprig, sway: 0.02, cast: false }; },
  mangrove: m => { const base = PLANTS.tree(m), roots: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = i * 0.7; roots.push(pole([Math.cos(a) * 0.95, -0.9, Math.sin(a) * 0.95], [Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5], 0.05, 0.05, "#6d5743", 5), pole([Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5], [0, 1.0, 0], 0.05, 0.07, "#6d5743", 5)); } base.leaf.translate(0, 0.4, 0); return { ...base, wood: merge([base.wood!.translate(0, 0.5, 0), ...roots]) }; },
};
const mats = new WeakMap<object, Map<string, { wood: THREE.Material; leaf: THREE.MeshStandardMaterial; plant: Plant }>>();
/** Plant many of one kind. The returned handle lets a world re-scale single plants (growing, hiding). */
export function plant(s: Stage, kind: keyof typeof PLANTS & string, spots: Spot[], tint: string[] = ["#8fb356", "#7ea34b", "#9cbd62", "#729845"]) {
  let lib = mats.get(s.scene); if (!lib) mats.set(s.scene, (lib = new Map()));
  let e = lib.get(kind); if (!e) { const p = PLANTS[kind](s.mobile); lib.set(kind, (e = { plant: p, wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), leaf: s.leafy(new THREE.MeshStandardMaterial({ map: p.map(), alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78 }), p.sway) })); }
  // One instanced mesh per map cell, so cells outside the view or the shadow box cost nothing.
  const entry = e, cells = new Map<string, number[]>(), where: [THREE.InstancedMesh[], number][] = [], parts: THREE.InstancedMesh[] = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), size = kind === "grass" ? 42 : 64;
  spots.forEach((p, i) => { const k = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`, l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); });
  const set = (i: number, k = 1) => { const p = spots[i], [group, j] = where[i]; m4.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(Y, p.ry), new THREE.Vector3(p.s * k, p.s * k, p.s * k)); for (const x of group) { x.setMatrixAt(j, m4); x.instanceMatrix.needsUpdate = true; } };
  for (const list of cells.values()) {
    const group = [...(entry.plant.wood ? [new THREE.InstancedMesh(entry.plant.wood, entry.wood, list.length)] : []), new THREE.InstancedMesh(entry.plant.leaf, entry.leaf, list.length)];
    list.forEach((i, j) => { where[i] = [group, j]; set(i); group[group.length - 1].setColorAt(j, c.set(tint[i % tint.length])); });
    for (const p of group) { p.castShadow = entry.plant.cast; p.receiveShadow = true; p.computeBoundingSphere(); s.scene.add(p); if (kind === "grass") s.near.push({ mesh: p, max: s.mobile ? 62 : 130 }); } parts.push(...group);
  }
  if (kind === "grass") s.hideInMirror.push(...parts);
  return { set, parts };
}

// ---------- people ----------
export type Outfit = { shirt: string; pants: string; skin?: string; hat?: "caping" | "peci" | "hijab" | "none"; hatColor?: string };
const lit = new WeakMap<object, THREE.MeshStandardMaterial>();
/** One vertex-coloured material per world for props, people and animals. */
export const paint = (s: Stage) => { let m = lit.get(s.scene); if (!m) lit.set(s.scene, (m = s.rimmed(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 }), 0.8))); return m; };
/** A person whose arms and legs are solved with IK every frame, so hands stay on rods and oars. */
export class Figure {
  group = new THREE.Group(); body = new THREE.Group(); head: THREE.Mesh; hands = [new THREE.Vector3(-0.27, 0.82, 0.08), new THREE.Vector3(0.27, 0.82, 0.08)];
  private limbs: { a: THREE.Mesh; b: THREE.Mesh; tip: THREE.Mesh; l: [number, number]; leg: boolean; side: number }[] = []; private v = Array.from({ length: 4 }, () => new THREE.Vector3()); private phase = 0;
  constructor(s: Stage, o: Outfit) {
    const m = paint(s), skin = o.skin ?? "#9a6a48", add = (g: THREE.BufferGeometry, p: THREE.Object3D) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
    add(merge([colored(new THREE.CapsuleGeometry(0.165, 0.32, 4, 12).scale(1.14, 1, 0.74).translate(0, 1.16, 0), o.shirt), ball(0.168, 0, 0.9, 0, o.pants, 1.04, 0.72, 0.84), pole([0, 1.42, 0], [0, 1.54, 0.01], 0.062, 0.055, skin), box(0.05, 0.3, 0.012, 0, 1.2, 0.124, "#f1ead8")]), this.body);
    const h = [ball(0.122, 0, 0.1, 0.01, skin, 0.94, 1.17, 1, 14), ...[-1, 1].flatMap(k => [ball(0.014, k * 0.043, 0.115, 0.126, "#14100f", 1, 1.1, 0.6, 6), ball(0.026, k * 0.118, 0.09, 0, skin, 0.5, 1, 0.8, 6)]), box(0.022, 0.045, 0.028, 0, 0.075, 0.13, skin), box(0.05, 0.009, 0.01, 0, 0.03, 0.123, "#7c3b32")];
    if (o.hat === "caping") h.push(colored(new THREE.ConeGeometry(0.36, 0.19, 20).translate(0, 0.27, 0), o.hatColor ?? "#d9bf7c"), colored(new THREE.ConeGeometry(0.1, 0.06, 10).translate(0, 0.35, 0), "#b9965a"));
    else if (o.hat === "peci") h.push(colored(new THREE.CylinderGeometry(0.118, 0.128, 0.11, 16).translate(0, 0.225, -0.005), o.hatColor ?? "#15161a"));
    else if (o.hat === "hijab") h.push(ball(0.15, 0, 0.1, -0.028, o.hatColor ?? "#c65b6c", 0.98, 1.16, 0.98, 14), colored(new THREE.ConeGeometry(0.25, 0.3, 16).translate(0, -0.08, -0.01), o.hatColor ?? "#c65b6c"));
    if (o.hat !== "hijab" && o.hat !== "peci") h.push(colored(new THREE.SphereGeometry(0.131, 14, 8, 0, 6.3, 0, 1.5).scale(0.97, 1.13, 1.03).translate(0, 0.112, -0.016), "#17120f"));
    this.head = add(merge(h), this.body); this.head.position.y = 1.53;
    const seg = (r0: number, r1: number, c: string) => merge([colored(new THREE.CylinderGeometry(r1, r0, 1, 9), c), ball(r1 * 1.03, 0, 0.5, 0, c, 1, 0.24, 1, 8)]);
    for (const side of [-1, 1]) for (const leg of [false, true]) this.limbs.push({ side, leg, l: leg ? [0.44, 0.43] : [0.29, 0.28], a: add(leg ? seg(0.09, 0.072, o.pants) : seg(0.06, 0.05, o.shirt), this.group), b: add(leg ? seg(0.068, 0.046, o.pants) : seg(0.046, 0.036, skin), this.group), tip: add(leg ? box(0.088, 0.07, 0.23, 0, -0.01, 0.055, "#5b4028") : ball(0.046, 0, 0, 0, skin, 0.9, 1, 1.1, 8), this.group) });
    this.group.add(this.body);
  }
  /** `reach` places the hands (local space); `sit` lowers the hips to that height; speed drives the walk cycle. */
  pose(dt: number, speed = 0, o: { reach?: boolean; sit?: number; lean?: number; look?: number } = {}) {
    this.phase += dt * speed * 3.1; const k = Math.min(1, speed / 1.4), [root, tip, mid, pv] = this.v, drop = o.sit === undefined ? 0 : 0.9 - o.sit;
    this.body.position.set(0, -drop + Math.abs(Math.sin(this.phase)) * 0.035 * k, 0); this.body.rotation.set((o.lean ?? 0) + k * 0.07, Math.sin(this.phase) * 0.07 * k, 0); this.head.rotation.y = o.look ?? 0;
    for (const m of this.limbs) {
      if (m.leg) {
        const w = this.phase + (m.side > 0 ? Math.PI : 0); root.set(m.side * 0.09, 0.9 - drop, 0).applyEuler(this.body.rotation);
        if (o.sit === undefined) tip.set(m.side * 0.1, 0.05 + Math.max(0, Math.cos(w)) * 0.17 * k, Math.sin(w) * 0.34 * k); else tip.set(m.side * 0.17, 0.05, 0.42);
        pv.set(m.side * 0.15, 0.25, 1);
      } else {
        root.set(m.side * 0.2, 1.38, 0).applyEuler(this.body.rotation).add(this.body.position); if (o.reach) tip.copy(this.hands[m.side < 0 ? 0 : 1]); else tip.set(m.side * 0.27, 0.86 - drop, 0.05 - Math.sin(this.phase + (m.side > 0 ? Math.PI : 0)) * 0.3 * k);
        pv.set(m.side * 0.7, -0.7, -0.6);
      }
      solveLimb(root, tip, pv, m.l[0], m.l[1], mid); this.place(m.a, root, mid); this.place(m.b, mid, tip); m.tip.position.copy(tip);
    }
  }
  private axis = new THREE.Vector3(); private up = new THREE.Vector3(0, 1, 0);
  private place(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { this.axis.subVectors(b, a); m.scale.y = Math.max(1e-3, this.axis.length()); m.position.lerpVectors(a, b, 0.5); m.quaternion.setFromUnitVectors(this.up, this.axis.normalize()); }
}

// ---------- buildings and boats ----------
const thatch = (w: number, d: number, h: number, y: number, over = 0.5) => { const o: THREE.BufferGeometry[] = [], n = 9; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const t = i / n, x = s * (1 - t) * (w / 2 + over), yy = y + t * h, run = (w / 2 + over) / n; o.push(colored(new THREE.BoxGeometry(run * 1.75, 0.085, d + over * 2 - t * 0.5).rotateZ(-s * Math.atan2(h / n, run)).translate(x - s * run / 2, yy + h / n / 2, 0), ["#6e5535", "#7f6540", "#5f4a2f"][i % 3])); } o.push(box(0.26, 0.17, d + over * 1.5, 0, y + h + 0.03, 0, "#4b3a26")); for (const s of [-1, 1]) for (const k of [-1, 1]) o.push(pole([0, y + h, s * (d / 2 + over * 0.7)], [k * 0.5, y + h + 0.62, s * (d / 2 + over * 0.85)], 0.04, 0.02, "#4b3a26", 5)); return o; };
/** Saung: an open bamboo pavilion with a sitting deck. Origin at the deck centre, ground at y = 0. */
export function saung(w: number, d: number, deck: number, legs = 1.6) {
  const o: THREE.BufferGeometry[] = [box(w, 0.1, d, 0, deck, 0, "#a98a52")]; for (let i = 0; i < w / 0.14; i++) o.push(box(0.1, 0.025, d, -w / 2 + 0.07 + i * 0.14, deck + 0.06, 0, i % 3 ? "#c9a768" : "#b8954f"));
  for (const x of [-1, 1]) for (const z of [-1, 1]) o.push(pole([x * (w / 2 - 0.1), -legs, z * (d / 2 - 0.1)], [x * (w / 2 - 0.1), deck + 2.3, z * (d / 2 - 0.1)], 0.075, 0.065, "#b59a58", 8));
  for (const [x0, z0, x1, z1] of [[-1, -1, 1, -1], [-1, -1, -1, 1]]) { for (const h of [0.34, 0.66]) o.push(pole([x0 * (w / 2 - 0.1), deck + h, z0 * (d / 2 - 0.1)], [x1 * (w / 2 - 0.1), deck + h, z1 * (d / 2 - 0.1)], 0.035, 0.035, "#c2a765", 6)); for (let i = 1; i < 8; i++) { const x = (x0 + (x1 - x0) * i / 8) * (w / 2 - 0.1), z = (z0 + (z1 - z0) * i / 8) * (d / 2 - 0.1); o.push(pole([x, deck, z], [x, deck + 0.66, z], 0.022, 0.022, "#c2a765", 5)); } }
  return merge([...o, ...thatch(w, d, 1.25, deck + 2.25)]);
}
/** Rumah panggung: a Sundanese stilt house with woven walls, veranda and crossed gable ends. */
export function stiltHouse(w = 5, d = 6) {
  const o: THREE.BufferGeometry[] = [box(w, 0.14, d, 0, 0.75, 0, "#7c603c"), box(w - 0.1, 2.3, d - 1.5, 0, 1.95, -0.7, "#d3b57c")];
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) for (const s of [-1, 1]) o.push(box(0.03, 0.42, (d - 1.6) / 7, s * (w / 2 - 0.045), 1.05 + j * 0.44, -d / 2 + 0.2 + (i + 0.5) * (d - 1.6) / 7, "#bd9c62"));
  for (const x of [-1, -0.33, 0.33, 1]) for (const z of [-1, 0, 1]) o.push(box(0.26, 0.72, 0.26, x * (w / 2 - 0.2), 0.34, z * (d / 2 - 0.2), "#8b8a85"));
  o.push(box(0.95, 1.9, 0.07, 0.3, 1.78, d / 2 - 1.43, "#5b3f26"), ...[-1.55, 1.65].flatMap(x => [box(0.95, 0.95, 0.06, x, 2.05, d / 2 - 1.43, "#39484f"), box(1.08, 0.08, 0.1, x, 2.56, d / 2 - 1.42, "#6a4b2d"), box(0.05, 0.95, 0.08, x, 2.05, d / 2 - 1.41, "#6a4b2d")]));
  for (const x of [-1, 1]) o.push(pole([x * (w / 2 - 0.1), 0.8, d / 2 - 0.1], [x * (w / 2 - 0.1), 3.1, d / 2 - 0.1], 0.06, 0.06, "#6a4b2d", 7)); for (let i = 0; i < 4; i++) o.push(box(1.1, 0.1, 0.3, 0.3, 0.62 - i * 0.19, d / 2 + 0.16 + i * 0.27, "#7c603c"));
  return merge([...o, ...thatch(w, d, 1.9, 3.05, 0.65)]);
}
/** Open wooden hull, bow towards +z, waterline at y = 0. */
export function hull(len: number, w: number, c: string, trim: string, inside = "#8a6a43") {
  const n = 18, pos: number[] = [], col: number[] = [], idx: number[] = [], A = new THREE.Color(c), T = new THREE.Color(trim), I = new THREE.Color(inside), R = 9;
  for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, k = Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.62), sheer = 0.32 + 0.5 * Math.pow(Math.abs(t), 2.8); for (let j = 0; j < R * 2; j++) { const inn = j >= R, a = ((inn ? R * 2 - 1 - j : j) / (R - 1) - 0.5) * Math.PI, q = inn ? 0.9 : 1; pos.push(Math.sin(a) * w / 2 * k * q, (inn ? 0.05 : 0) - Math.cos(a) * 0.3 * (0.4 + 0.6 * k) + Math.pow(Math.abs(a) / (Math.PI / 2), 3) * sheer, t * len / 2 * (inn ? 0.97 : 1)); const cc = inn ? I : Math.abs(a) > 1.25 ? T : A; col.push(cc.r, cc.g, cc.b); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < R * 2; j++) { const a = i * R * 2 + j, b = i * R * 2 + (j + 1) % (R * 2); idx.push(a, b, a + R * 2, b, b + R * 2, a + R * 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Fish, nose towards +z, about one metre long; scale it down. */
export function fish(back: string, belly: string, fin: string, fat = 1) {
  const n = 12, R = 12, pos: number[] = [], col: number[] = [], idx: number[] = [], B = new THREE.Color(back), W = new THREE.Color(belly);
  for (let i = 0; i <= n; i++) { const t = i / n, z = 0.5 - t * 0.86, r = Math.pow(Math.sin(Math.PI * Math.pow(t * 0.93 + 0.02, 0.62)), 0.85) * 0.15 + 0.012; for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2, y = Math.cos(a), k = smooth(-0.5, 0.35, y); pos.push(Math.sin(a) * r * 0.58, y * r * fat * (y > 0 ? 1.08 : 0.92), z); col.push(W.r + (B.r - W.r) * k, W.g + (B.g - W.g) * k, W.b + (B.b - W.b) * k); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; idx.push(a, b, a + R, b, b + R, a + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const tri = (pts: number[][]) => { const q = new THREE.BufferGeometry(), all = [...pts, ...[...pts].reverse()].flat(); q.setAttribute("position", new THREE.Float32BufferAttribute(all, 3)); q.computeVertexNormals(); return colored(q, fin); };
  const f = fat; return merge([g, tri([[0, 0.01, -0.34], [0, 0.2 * f, -0.6], [0, 0.02, -0.5]]), tri([[0, -0.01, -0.34], [0, 0.02, -0.5], [0, -0.18 * f, -0.58]]), tri([[0, 0.14 * f, 0.16], [0, 0.27 * f, -0.02], [0, 0.1 * f, -0.2]]), tri([[0.07, -0.04, 0.2], [0.24, -0.12, 0.06], [0.07, -0.07, 0.08]]), tri([[-0.07, -0.04, 0.2], [-0.07, -0.07, 0.08], [-0.24, -0.12, 0.06]]), ball(0.02, 0.06, 0.03, 0.39, "#0d0d0d", 0.6, 1, 1, 6), ball(0.02, -0.06, 0.03, 0.39, "#0d0d0d", 0.6, 1, 1, 6)]);
}
/** Swimming motion for instanced or single fish: a wave that grows towards the tail. */
export const swimming = (s: Stage) => s.addLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.25 }), "fish", "{ float fr = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += uRim * fr; }", "{ float ph = 0.0;\n#ifdef USE_INSTANCING\nph = instanceMatrix[3].x + instanceMatrix[3].z;\n#endif\ntransformed.x += sin(uT * 8.0 + position.z * 6.0 + ph) * 0.085 * (0.5 - position.z); }");
/** Soft warm points that wander: fireflies, lamps, embers. */
export function sparks(s: Stage, n: number, area: [number, number, number, number, number, number], color: string, size: number) {
  const r = mulberry32(n), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([area[0] + r() * area[3], area[1] + r() * area[4], area[2] + r() * area[5]], i * 3); k[i] = r() * 6.28; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aK", new THREE.BufferAttribute(k, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: s.time, uC: { value: new THREE.Color(color) }, uS: { value: size } }, vertexShader: "attribute float aK; uniform float uT, uS; varying float vA; void main() { vec3 q = position + vec3(sin(uT * 0.6 + aK * 3.0), sin(uT * 0.9 + aK * 5.0) * 0.5, cos(uT * 0.5 + aK * 2.0)) * 1.1; vA = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uT * 2.1 + aK * 9.0), 2.0); vec4 m = modelViewMatrix * vec4(q, 1.0); gl_PointSize = min(90.0, uS * 320.0 / max(1.0, -m.z)); gl_Position = projectionMatrix * m; }", fragmentShader: "uniform vec3 uC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uC * (pow(max(0.0, 1.0 - r), 5.0) * 2.2 + pow(max(0.0, 1.0 - r), 2.0) * 0.3) * vA, 1.0); }" });
  const o = new THREE.Points(g, m); o.frustumCulled = false; s.scene.add(o); return o;
}
/** Terrain grid from a height function, coloured per vertex. */
export function terrain(s: Stage, size: number, cells: number, height: (x: number, z: number) => number, color: (x: number, z: number, y: number, slope: number, out: THREE.Color) => void, mat: THREE.Material) {
  const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(), e = size / cells;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const repaint = () => { for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); color(x, z, y, Math.hypot(height(x + e, z) - y, height(x, z + e) - y) / e, k); k.toArray(c, i * 3); } (g.attributes.color as THREE.BufferAttribute).needsUpdate = true; };
  g.setAttribute("color", new THREE.BufferAttribute(c, 3)); repaint(); const u = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 2.6, p.getZ(i) / 2.6);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !s.mobile; s.scene.add(m); return { mesh: m, repaint };
}
/** Distant volcanoes on the horizon. */
export function volcanoes(s: Stage, far: number, c: string, seed = 1) {
  const r = mulberry32(seed), o: THREE.BufferGeometry[] = []; for (let i = 0; i < 15; i++) { const a = i / 15 * 6.28 + r() * 0.3, h = far * (0.1 + r() * 0.17), w = h * (1.7 + r() * 1.3), g = new THREE.ConeGeometry(w, h, 22, 6, true), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = Math.max(0, (p.getY(k) + h / 2) / h), f = 1 + (noise2(p.getX(k) * 0.02 + i * 9, p.getZ(k) * 0.02) - 0.5) * 0.42 * (1 - y); p.setXYZ(k, p.getX(k) * f, Math.pow(y, 1.35) * h * (y > 0.97 ? 0.94 : 1), p.getZ(k) * f); } g.computeVertexNormals(); o.push(colored(g.translate(Math.cos(a) * far, -far * 0.012, Math.sin(a) * far), new THREE.Color(c).multiplyScalar(0.82 + r() * 0.36))); }
  const m = new THREE.Mesh(merge(o), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })); s.scene.add(m); return m;
}
/** Egrets that circle a point; wings beat in the vertex shader. */
export function flock(s: Stage, n: number, x: number, y: number, z: number, radius: number, c = "#f4f1e8") {
  const g = merge([ball(0.11, 0, 0, 0, c, 0.8, 0.8, 2.6, 8), ball(0.06, 0, 0.05, 0.34, c, 1, 1, 1, 6), box(0.03, 0.03, 0.16, 0, 0.04, 0.46, "#e0a030"), ...[-1, 1].map(k => colored(new THREE.PlaneGeometry(0.85, 0.3, 4, 1).rotateX(-Math.PI / 2).translate(k * 0.47, 0.03, 0), c))]);
  const m = s.addLight(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), "bird", "{ outgoingLight += uRim * 0.5; }", "{ float ph = 0.0;\n#ifdef USE_INSTANCING\nph = instanceMatrix[3].y * 3.0;\n#endif\nfloat q = abs(position.x); if (q > 0.12) { transformed.y += sin(uT * 7.0 + ph) * q * 0.75; transformed.x *= 1.0 - 0.18 * abs(sin(uT * 7.0 + ph)); } }");
  const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; s.scene.add(o); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return { mesh: o, update() { const t = s.time.value; for (let i = 0; i < n; i++) { const a = t * 0.16 + i * 0.35 + Math.sin(i * 7) * 0.2, r = radius * (0.75 + 0.3 * Math.sin(i * 3.7)); o.setMatrixAt(i, M.compose(v.set(x + Math.cos(a) * r, y + Math.sin(t * 0.5 + i) * 1.2 + (i % 5) * 0.8, z + Math.sin(a) * r), q.setFromEuler(e.set(0, -a, 0.22)), one)); } o.instanceMatrix.needsUpdate = true; } };
}
