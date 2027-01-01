import * as THREE from "three";
import { canvasTex, colored, merge, mulberry32 } from "./three-kit";
import type { XZ } from "./drive-city";

/**
 * The railway of /drive: every surveyed track with its ballast, sleepers and rails, the double main line between
 * Cikudapateuh and Andir with trains both ways, the viaduct, and the guarded level crossings (JPL) where streets meet it.
 */
export const LEVEL_CROSSINGS: { name: string; jpl: string; x: number; z: number }[] = [
  { name: "Jl. Braga", jpl: "JPL 162", x: 55.2, z: -372.5 }, { name: "Jl. Lembong", jpl: "JPL 163", x: 188.3, z: -355.8 },
  { name: "Jl. Sumatra", jpl: "JPL", x: 586.9, z: -301 }, { name: "Jl. Sunda", jpl: "JPL 164", x: 1069.4, z: -183.2 }, { name: "Jl. Laswi", jpl: "JPL", x: 1806.5, z: -1.8 },
];
const smooth = (v: number) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
/** The line is level with the streets at every crossing and climbs only to clear the Viaduct's road. */
export const trackHeight = (x: number, z: number) => (z < -300 && z > -470 ? 5.6 * smooth((22 - x) / 122) * smooth((x + 335) / 170) : 0);

/** Follow the straightest continuation of way `i`, piece by piece. */
export function followLine(ways: XZ[][], i: number, reversed: boolean): XZ[] {
  const ends = new Map<string, [number, boolean][]>(), key = (p: XZ) => `${p[0]},${p[1]}`;
  ways.forEach((w, k) => { for (const [p, flip] of [[w[0], false], [w[w.length - 1], true]] as const) { const l = ends.get(key(p)); if (l) l.push([k, flip]); else ends.set(key(p), [[k, flip]]); } });
  const line = reversed ? [...ways[i]].reverse() : [...ways[i]], used = new Set([i]);
  for (;;) {
    const a = line[line.length - 2], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let best = 0.8, next: XZ[] | null = null, id = -1;
    for (const [k, flip] of ends.get(key(b)) ?? []) {
      if (used.has(k)) continue;
      const w = flip ? [...ways[k]].reverse() : ways[k], n = Math.hypot(w[1][0] - w[0][0], w[1][1] - w[0][1]), cos = ((b[0] - a[0]) * (w[1][0] - w[0][0]) + (b[1] - a[1]) * (w[1][1] - w[0][1])) / (l * n || 1);
      if (cos > best) { best = cos; next = w; id = k; }
    }
    if (!next) return line;
    used.add(id); line.push(...next.slice(1));
  }
}
class Line {
  at: number[] = [0]; length: number;
  constructor(public p: XZ[]) { for (let i = 1; i < p.length; i++) this.at.push(this.at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); this.length = this.at[p.length - 1]; }
  sample(d: number): [number, number, number, number] {
    let lo = 1, hi = this.p.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.at[m] < d) lo = m + 1; else hi = m; }
    const a = this.p[lo - 1], b = this.p[lo], l = this.at[lo] - this.at[lo - 1] || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, t = d - this.at[lo - 1];
    return [a[0] + ux * t, a[1] + uz * t, ux, uz];
  }
  near(x: number, z: number) {
    let best = Infinity, d = 0;
    for (let i = 1; i < this.p.length; i++) { const [ax, az] = this.p[i - 1], l = this.at[i] - this.at[i - 1] || 1, ux = (this.p[i][0] - ax) / l, uz = (this.p[i][1] - az) / l, t = Math.max(0, Math.min(l, (x - ax) * ux + (z - az) * uz)), q = Math.hypot(ax + ux * t - x, az + uz * t - z); if (q < best) { best = q; d = this.at[i - 1] + t; } }
    return { d, off: best };
  }
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, seg = 10) => colored(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);

// ---------- rolling stock ----------
const SIDE_W = 1024, SIDE_H = 192;
const kai = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.transform(1, 0, -0.28, 1, 0, 0); g.font = "900 60px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#223a8f"; g.fillText("KAI", 0, 0); g.fillStyle = "#ef6a24"; g.fillRect(-58, 30, 84, 7); g.fillRect(34, 30, 20, 7); g.restore();
};
/** CC206: white body, orange and dark blue swoosh, radiator louvres, a cab at each end. */
const locoSide = (mirror: boolean) => canvasTex(SIDE_W, SIDE_H, g => {
  g.fillStyle = "#f2f3f2"; g.fillRect(0, 0, SIDE_W, SIDE_H);
  if (mirror) { g.translate(SIDE_W, 0); g.scale(-1, 1); }
  const sweep = (c: string, a: number, b: number) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, a); g.bezierCurveTo(260, a, 300, b, 520, b); g.lineTo(SIDE_W, b); g.lineTo(SIDE_W, b + 26); g.lineTo(520, b + 26); g.bezierCurveTo(300, b + 26, 260, a + 34, 0, a + 34); g.fill(); };
  sweep("#ef6a24", 78, 130); sweep("#223a8f", 116, 158);
  g.fillStyle = "#9da3a7"; for (let x = 250; x < 800; x += 15) g.fillRect(x, 22, 8, 74); g.fillStyle = "#585e63"; for (let x = 560; x < 760; x += 9) g.fillRect(x, 26, 4, 66);
  for (const x of [58, 900]) { g.fillStyle = "#182029"; g.fillRect(x, 24, 66, 52); g.fillStyle = "#4b6475"; g.fillRect(x + 6, 29, 26, 42); g.strokeStyle = "#8d9397"; g.lineWidth = 3; g.strokeRect(x + (x < 500 ? 78 : -46), 16, 36, 150); }
  if (mirror) g.setTransform(1, 0, 0, 1, 0, 0);
  kai(g, 200, 62, 0.95); g.fillStyle = "#223a8f"; g.font = "800 24px Arial, sans-serif"; g.textAlign = "center"; g.fillText("CC 206 13 40", 860, 122);
}, false);
/** A stainless-steel coach of the new generation: ribbed sides, dark window band, orange and blue stripe. */
const coachSide = () => canvasTex(SIDE_W, SIDE_H, g => {
  g.fillStyle = "#cfd4d7"; g.fillRect(0, 0, SIDE_W, SIDE_H); g.fillStyle = "rgba(70,80,88,.28)"; for (let y = 112; y < 184; y += 8) g.fillRect(0, y, SIDE_W, 2);
  g.fillStyle = "#171d23"; g.fillRect(70, 38, SIDE_W - 140, 52); g.fillStyle = "#3e5666"; for (let x = 84; x < SIDE_W - 120; x += 62) { g.fillRect(x, 42, 52, 44); g.fillStyle = "#6d8796"; g.beginPath(); g.moveTo(x + 14, 86); g.lineTo(x + 32, 42); g.lineTo(x + 44, 42); g.lineTo(x + 26, 86); g.fill(); g.fillStyle = "#3e5666"; }
  g.fillStyle = "#ef6a24"; g.fillRect(0, 96, SIDE_W, 8); g.fillStyle = "#223a8f"; g.fillRect(0, 105, SIDE_W, 6);
  for (const x of [14, SIDE_W - 54]) { g.fillStyle = "#b5bbbf"; g.fillRect(x, 26, 40, 150); g.strokeStyle = "#6f777c"; g.lineWidth = 3; g.strokeRect(x, 26, 40, 150); g.fillStyle = "#1c242b"; g.fillRect(x + 9, 40, 22, 42); }
  kai(g, 190, 142, 0.55);
}, false);

type Opts = {
  ways: XZ[][]; mobile: boolean; inBounds(x: number, z: number): boolean;
  /** Street at a level crossing: its direction, width, and whether it is one-way (+1 along u). */
  street(x: number, z: number): { ux: number; uz: number; w: number; oneway: number } | null;
  onRoad(x: number, z: number, clear: number): boolean;
  /** Build later, when the rider comes near (x, z). */
  queue(x: number, z: number, fn: () => void): void;
  add(o: THREE.Object3D, x: number, z: number, far: number): void; scene: THREE.Scene;
};
type Crossing = { x: number; z: number; ux: number; uz: number; w: number; half: number; at: number[]; closed: boolean; arm: number; arms: THREE.Group[]; lamps: THREE.MeshBasicMaterial[]; name: string };

export function createRailway(o: Opts) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }), steel = new THREE.MeshStandardMaterial({ color: "#8f8a86", roughness: 0.34, metalness: 0.85 });
  const bedMat = new THREE.MeshStandardMaterial({ roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, map: canvasTex(256, 256, g => {
    const r = mulberry32(17); g.fillStyle = "#77716a"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) { const v = 78 + r() * 92; g.fillStyle = `rgb(${v + 6},${v},${v - 7})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 4, 2 + r() * 3); }
    // Concrete sleepers, four to a repeat, with the rust that bleeds from the rail clips.
    for (let i = 0; i < 4; i++) { const y = i * 64 + 18; g.fillStyle = "rgba(20,18,16,.4)"; g.fillRect(48, y + 3, 160, 28); g.fillStyle = "#b9b4a9"; g.fillRect(48, y, 160, 26); g.fillStyle = "#cfcabf"; g.fillRect(48, y, 160, 5); for (const x of [80, 176]) { g.fillStyle = "#6b4a36"; g.fillRect(x - 13, y + 4, 26, 18); g.fillStyle = "#3b3633"; g.fillRect(x - 4, y, 8, 26); } }
    g.fillStyle = "rgba(92,58,38,.3)"; g.fillRect(70, 0, 20, 256); g.fillRect(166, 0, 20, 256);
  }) });
  bedMat.map!.anisotropy = o.mobile ? 2 : 8;
  const sites = LEVEL_CROSSINGS.filter(c => o.inBounds(c.x, c.z)), flush = (x: number, z: number) => sites.some(c => Math.hypot(c.x - x, c.z - z) < 14);

  // ---------- tracks ----------
  for (const way of o.ways) {
    const line = new Line(way), STEP = 96;
    for (let d0 = 0; d0 < line.length; d0 += STEP) {
      const d1 = Math.min(line.length, d0 + STEP), [mx, mz] = line.sample((d0 + d1) / 2);
      if (!o.inBounds(mx, mz)) continue;
      o.queue(mx, mz, () => {
        const ds = [d0]; for (let d = Math.floor(d0 / 8 + 1) * 8; d < d1 - 0.5; d += 8) ds.push(d); for (const a of line.at) if (a > d0 + 0.3 && a < d1 - 0.3) ds.push(a); ds.push(d1); ds.sort((a, b) => a - b);
        const pos: number[] = [], nrm: number[] = [], uv: number[] = [], rails: number[] = [], railN: number[] = [], walls: THREE.BufferGeometry[] = [];
        const row = (d: number) => { const [x, z, ux, uz] = line.sample(Math.max(0.001, d)), [, , vx, vz] = line.sample(Math.min(line.length, d + 0.01)), nx = -(uz + vz) / 2, nz = (ux + vx) / 2, h = trackHeight(x, z), low = flush(x, z); return { x, z, nx, nz, h, low, ux, uz }; };
        const quad = (out: number[], n: number[], a: number[], b: number[], c: number[], e: number[], nn: number[]) => { for (const v of [a, b, c, a, c, e]) { out.push(...v); n.push(...nn); } };
        for (let i = 1; i < ds.length; i++) {
          const a = row(ds[i - 1]), b = row(ds[i]), P = (q: typeof a, off: number, y: number) => [q.x + q.nx * off, q.h + y, q.z + q.nz * off];
          const profile = [[-2.35, 0.012, 0], [-1.72, 0.06, 0.13], [1.72, 0.06, 0.87], [2.35, 0.012, 1]];
          for (let k = 0; k < 3; k++) {
            const [o0, y0, u0] = profile[k], [o1, y1, u1] = profile[k + 1];
            quad(pos, nrm, P(a, o0, a.low ? 0.035 : y0), P(a, o1, a.low ? 0.035 : y1), P(b, o1, b.low ? 0.035 : y1), P(b, o0, b.low ? 0.035 : y0), [0, 1, 0]);
            const v0 = ds[i - 1] / 2.4, v1 = ds[i] / 2.4; uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
          }
          // Cape gauge: 1,067 mm between the running edges.
          for (const s of [-0.5685, 0.5685]) {
            const ta = a.low ? 0.075 : 0.2, tb = b.low ? 0.075 : 0.2;
            quad(rails, railN, P(a, s - 0.035, ta), P(a, s + 0.035, ta), P(b, s + 0.035, tb), P(b, s - 0.035, tb), [0, 1, 0]);
            for (const e of [-1, 1]) { const A = [P(a, s + e * 0.035, 0), P(a, s + e * 0.035, ta), P(b, s + e * 0.035, tb), P(b, s + e * 0.035, 0)], n = [a.nx * e, 0, a.nz * e]; if (e > 0) quad(rails, railN, A[0], A[3], A[2], A[1], n); else quad(rails, railN, A[0], A[1], A[2], A[3], n); }
          }
          const y = (a.h + b.h) / 2; if (y < 0.12) continue;
          // Up to the viaduct the line stands on a masonry embankment, opening into a girder deck over every street.
          const l = ds[i] - ds[i - 1], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, ry = Math.atan2(b.x - a.x, b.z - a.z), open = y > 3 && o.onRoad(x, z, 4.5);
          if (open) walls.push(box(5, 0.75, l + 0.05, x, y - 0.38, z, "#6d7478", ry));
          else { walls.push(box(4.9, y, l + 0.05, x, y / 2 - 0.01, z, i % 2 ? "#8b857a" : "#918b80", ry), box(5.2, 0.22, l + 0.05, x, y - 0.1, z, "#b7b0a2", ry)); }
        }
        const mesh = (p: number[], n: number[], m: THREE.Material, t?: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); if (t) g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)); const q = new THREE.Mesh(g, m); q.receiveShadow = true; o.add(q, mx, mz, o.mobile ? 320 : 560); };
        // Wind every face towards its own normal, whichever way the track was drawn.
        for (const [p, n] of [[pos, nrm], [rails, railN]]) for (let i = 0; i < p.length; i += 9) {
          const cx = (p[i + 4] - p[i + 1]) * (p[i + 8] - p[i + 2]) - (p[i + 5] - p[i + 2]) * (p[i + 7] - p[i + 1]), cy = (p[i + 5] - p[i + 2]) * (p[i + 6] - p[i]) - (p[i + 3] - p[i]) * (p[i + 8] - p[i + 2]), cz = (p[i + 3] - p[i]) * (p[i + 7] - p[i + 1]) - (p[i + 4] - p[i + 1]) * (p[i + 6] - p[i]);
          if (cx * n[i] + cy * n[i + 1] + cz * n[i + 2] < 0) { for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } if (p === pos) { const j = i / 9 * 6; for (let k = 0; k < 2; k++) { const t = uv[j + 2 + k]; uv[j + 2 + k] = uv[j + 4 + k]; uv[j + 4 + k] = t; } } }
        }
        mesh(pos, nrm, bedMat, uv); mesh(rails, railN, steel);
        if (walls.length) { const w = new THREE.Mesh(merge(walls), mat); w.castShadow = w.receiveShadow = true; o.add(w, mx, mz, o.mobile ? 420 : 760); }
      });
    }
  }

  // ---------- main line ----------
  const start = (x: number, z: number) => { let best = 0, bd = Infinity; o.ways.forEach((w, i) => { const q = new Line(w).near(x, z); if (q.off < bd) { bd = q.off; best = i; } }); return best; };
  const westward = (i: number) => o.ways[i][0][0] > o.ways[i][o.ways[i].length - 1][0];
  const main = [[1069.7, -184.9], [1069.1, -181.6]].map(([x, z]) => { const i = start(x, z); return new Line(followLine(o.ways, i, !westward(i))); });
  // The second track is driven eastwards.
  main[1] = new Line([...main[1].p].reverse());

  // ---------- viaduct ----------
  {
    const a = main[0].near(-134, -398), b = main[1].near(-134, -394), [x0, z0, ux, uz] = main[0].sample(a.d), [x1, z1] = main[1].sample(b.d), x = (x0 + x1) / 2, z = (z0 + z1) / 2, half = Math.hypot(x1 - x0, z1 - z0) / 2 + 2.7, g = new THREE.Group(), parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      // Riveted plate girder with stiffeners, a railing on top, and stone piers where the street opens.
      parts.push(box(0.34, 1.5, 62, s * half, 5.1, 0, "#35564a"), box(0.62, 0.14, 62, s * half, 5.88, 0, "#2b463c"), box(0.62, 0.14, 62, s * half, 4.34, 0, "#2b463c"), box(0.06, 0.06, 62, s * half, 6.95, 0, "#2b463c"));
      for (let k = -15; k <= 15; k++) parts.push(box(0.5, 1.4, 0.1, s * half, 5.1, k * 2, "#2f4d42"), box(0.06, 1.05, 0.06, s * half, 6.4, k * 2, "#2b463c"));
      for (const e of [-1, 1]) parts.push(box(1.5, 7.4, 1.8, s * half, 3.7, e * 31.5, "#9b9384"), box(1.9, 0.35, 2.2, s * half, 7.5, e * 31.5, "#c6bfae"));
    }
    const body = new THREE.Mesh(merge(parts), mat); body.castShadow = true; g.add(body);
    const plaque = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(1024, 128, c => { c.fillStyle = "#35564a"; c.fillRect(0, 0, 1024, 128); c.fillStyle = "#f2ead2"; c.font = "800 84px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("V I A D U C T", 512, 70); }, false) });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.1), plaque); p.position.set(s * (half + 0.27), 5.1, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(ux, uz); o.add(g, x, z, o.mobile ? 420 : 700);
  }

  // ---------- level crossings ----------
  const crossings: Crossing[] = [];
  const stripes = (len: number, a: string, b: string, at: (i: number, l: number) => THREE.BufferGeometry) => Array.from({ length: Math.max(2, Math.round(len / 0.6)) }, (_, i, l = len / Math.max(2, Math.round(len / 0.6))) => colored(at(i, l), i % 2 ? a : b));
  for (const site of sites) {
    const near = main.map(l => l.near(site.x, site.z)), pts = near.map((n, i) => main[i].sample(n.d)), x = (pts[0][0] + pts[1][0]) / 2, z = (pts[0][1] + pts[1][1]) / 2, s = o.street(x, z); if (!s) continue;
    // Half-width of the railway measured along the street, which may cross it at an angle.
    const sin = Math.abs(pts[0][2] * s.uz - pts[0][3] * s.ux) || 1, half = (Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) / 2 + 1.6) / Math.max(0.5, sin), g = new THREE.Group(), parts: THREE.BufferGeometry[] = [], c: Crossing = { x, z, ux: s.ux, uz: s.uz, w: s.w, half, at: near.map(n => n.d), closed: false, arm: 1, arms: [], lamps: [], name: site.name };
    g.position.set(x, 0, z); g.rotation.y = Math.atan2(s.ux, s.uz); // local +z runs along the street, +x is its left
    const flat = (w: number, d: number, px: number, pz: number, y: number, col: string) => parts.push(colored(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(px, y, pz), col));
    flat(s.w + 1.2, half * 2 + 1.4, 0, 0, 0.056, "#4a4c4f");
    for (let k = 0; k < 2; k++) c.lamps.push(new THREE.MeshBasicMaterial({ color: "#3a1210", toneMapped: false }));
    for (const dir of [1, -1]) { // traffic heading +z, then -z
      if (s.oneway && s.oneway !== dir) { /* no approach from this side, but the exit still gets a boom */ }
      const stop = -dir * (half + 3.4), kerb = dir * (s.w / 2 + 0.75), L = (px: number) => dir * px; // mirrored for the far side
      const lane = s.oneway ? 0 : dir * s.w / 4, lw = s.oneway ? s.w - 0.6 : s.w / 2 - 0.4;
      if (!s.oneway || s.oneway === dir) { flat(lw, 0.45, lane, stop - dir * 1.2, 0.05, "#f1efe7"); for (let k = 0; k < 3; k++) flat(lw, 0.2, lane, stop - dir * (9 + k * 0.7), 0.05, "#f1efe7"); }
      // Boom: cabinet, counterweight and a red-and-white pole that reaches the centre line (the whole street when one-way).
      parts.push(box(0.55, 1.15, 0.5, kerb, 0.57, stop, "#e9e9e4"), box(0.6, 0.1, 0.55, kerb, 1.18, stop, "#d8452c"), box(0.7, 0.12, 0.66, kerb, 0.06, stop, "#8f8b82"));
      const arm = new THREE.Group(), reach = (s.oneway ? s.w : s.w / 2) + 0.55; arm.position.set(kerb, 1.05, stop); g.add(arm); c.arms.push(arm);
      const pole = new THREE.Mesh(merge([...stripes(reach, "#f4f2ea", "#d4281f", (i, l) => new THREE.BoxGeometry(l, 0.13, 0.07).translate(-L((i + 0.5) * l), 0, 0)), box(0.55, 0.3, 0.2, L(0.42), 0, 0, "#3b3e41"), box(0.05, 0.62, 0.03, -L(reach * 0.55), -0.34, 0, "#d4281f"), box(0.85, 0.24, 0.03, -L(reach * 0.5), 0, 0.06, "#f6e13a"), box(0.85, 0.24, 0.03, -L(reach * 0.5), 0, -0.06, "#f6e13a")]), mat); pole.castShadow = true; arm.add(pole);
      // Signal post: black-and-yellow pole, St Andrew's cross for two tracks, twin red lamps, loudhailer.
      const px = kerb + L(0.55), pz = stop - dir * 0.9, face = -dir;
      parts.push(...stripes(3.6, "#f3c51d", "#1b1c1e", (i, l) => new THREE.CylinderGeometry(0.065, 0.065, l, 10).translate(px, (i + 0.5) * l, pz)));
      for (const [y, n] of [[3.35, 2], [2.78, 1]] as const) for (const t of n === 2 ? [-1, 1] : [-1, 1]) {
        const arms = n === 2 ? new THREE.BoxGeometry(1.45, 0.2, 0.05).rotateZ(t * 0.56) : new THREE.BoxGeometry(0.72, 0.2, 0.05).translate(t * 0.34, 0, 0).rotateZ(-t * 0.56);
        parts.push(colored(arms.clone().scale(1.05, 1.32, 0.8).translate(px, y, pz + face * 0.075), "#17181a"), colored(arms.translate(px, y, pz + face * 0.1), "#f6c718"));
      }
      parts.push(box(1.02, 0.1, 0.08, px, 2.2, pz, "#1b1c1e"));
      for (const [i, t] of [-1, 1].entries()) {
        parts.push(colored(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 18).rotateX(Math.PI / 2).translate(px + t * 0.36, 2.2, pz + face * 0.06), "#141517"), colored(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 14, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(px + t * 0.36, 2.2, pz + face * 0.17), "#141517"));
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.125, 18), c.lamps[i]); lamp.position.set(px + t * 0.36, 2.2, pz + face * 0.09); if (face < 0) lamp.rotation.y = Math.PI; g.add(lamp);
      }
      parts.push(colored(new THREE.ConeGeometry(0.17, 0.3, 12, 1, true).rotateX(face * -Math.PI / 2).translate(px, 3.95, pz + face * 0.16), "#c9ccce"), box(0.1, 0.1, 0.2, px, 3.95, pz, "#6a6e72"));
      // Lane separators and kerbside posts keep riders from slaloming round the booms.
      if (!s.oneway) for (let k = 0; k < 4; k++) parts.push(tube(0.06, 0.075, 0.75, 0, 0.38, stop - dir * (0.4 + k * 1.5), k % 2 ? "#f3c51d" : "#e2572b"), tube(0.064, 0.064, 0.16, 0, 0.55, stop - dir * (0.4 + k * 1.5), "#f5f4ee"));
      for (let k = 0; k < 3; k++) for (const e of [-1, 1]) parts.push(...stripes(0.9, "#f3c51d", "#1b1c1e", (i, l) => new THREE.BoxGeometry(0.14, l, 0.14).translate(e * (s.w / 2 + 1.5), (i + 0.5) * l, stop + dir * (0.6 + k * 1.1))));
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.42), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(256, 112, t => { t.fillStyle = "#f4f3ee"; t.fillRect(0, 0, 256, 112); t.strokeStyle = "#c8281e"; t.lineWidth = 8; t.strokeRect(4, 4, 248, 104); t.fillStyle = "#1b1c1e"; t.textAlign = "center"; t.font = "800 32px Arial, sans-serif"; t.fillText("HATI-HATI", 128, 46, 230); t.font = "700 23px Arial, sans-serif"; t.fillText("2 JALUR KERETA API", 128, 84, 232); }, false) }));
      plate.position.set(px, 1.72, pz + face * 0.09); if (face < 0) plate.rotation.y = Math.PI; g.add(plate);
    }
    // The guard's hut: white walls, blue band and orange stripe, a window towards the street.
    const hx = -(s.w / 2 + 3.1), hz = half + 3.2, clear = !o.onRoad(x + s.uz * hx + s.ux * hz, z - s.ux * hx + s.uz * hz, 1.8);
    if (clear) {
      parts.push(box(2.3, 2.7, 2.3, hx, 1.35, hz, "#f1f1ec"), box(2.34, 0.42, 2.34, hx, 0.55, hz, "#223a8f"), box(2.35, 0.1, 2.35, hx, 0.82, hz, "#ef6a24"), box(2.8, 0.16, 2.8, hx, 2.78, hz, "#5b6167"), box(2.36, 0.95, 1.5, hx, 1.75, hz, "#2a3a46"), box(1.5, 0.95, 2.36, hx, 1.75, hz, "#2a3a46"));
      const name = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.36), new THREE.MeshStandardMaterial({ map: canvasTex(512, 88, t => { t.fillStyle = "#223a8f"; t.fillRect(0, 0, 512, 88); t.fillStyle = "#fff"; t.font = "800 44px Arial, sans-serif"; t.textAlign = "center"; t.textBaseline = "middle"; t.fillText(`${site.jpl} · ${site.name}`.toUpperCase(), 256, 46, 480); }, false), roughness: 0.6 })); name.position.set(hx + 1.19, 2.45, hz); name.rotation.y = Math.PI / 2; g.add(name);
    }
    const body = new THREE.Mesh(merge(parts), mat); body.castShadow = body.receiveShadow = true; g.add(body); o.add(g, x, z, o.mobile ? 260 : 420); crossings.push(c);
  }

  // ---------- trains ----------
  const COACH = 20, GAP = 20.9, CARS = o.mobile ? 5 : 7, V = 18, DWELL = 26, EASE = 150;
  const body = (side: THREE.Texture[], roof: string, loco: boolean) => {
    const g = new THREE.Group(), L2 = COACH - (loco ? 4.1 : 0), parts = [box(2.9, 2.55, L2, 0, 2.28, 0, loco ? "#eff0ee" : "#c9ced1"), colored(new THREE.CylinderGeometry(1.45, 1.45, L2, 14, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.42, 1).translate(0, 3.55, 0), roof), box(2.5, 0.35, L2 - 0.6, 0, 0.86, 0, "#2c2f33")];
    for (const s of [-1, 1]) { parts.push(box(2.1, 0.5, 3.3, 0, 0.55, s * (L2 / 2 - 3), "#26282b")); for (const a of [-1.1, 1.1]) for (const e of [-0.57, 0.57]) parts.push(colored(new THREE.CylinderGeometry(0.43, 0.43, 0.12, 14).rotateZ(Math.PI / 2).translate(e, 0.44, s * (L2 / 2 - 3) + a), "#5a5d61")); parts.push(box(0.4, 0.3, 0.9, 0, 0.85, s * (L2 / 2 + 0.3), "#1d1f22")); }
    if (loco) for (const s of [-1, 1]) parts.push(box(2.94, 0.6, 0.3, 0, 1.2, s * L2 / 2, "#ef6a24"), box(2.5, 0.95, 0.12, 0, 2.95, s * (L2 / 2 + 0.02), "#141b22"), box(0.12, 0.95, 0.14, 0, 2.95, s * (L2 / 2 + 0.03), "#eff0ee"), box(2.6, 0.55, 0.2, 0, 0.62, s * (L2 / 2 + 0.06), "#d8b21f"), ...[-1, 1].flatMap(e => [colored(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 12).rotateX(Math.PI / 2).translate(e * 0.95, 1.75, s * (L2 / 2 + 0.05)), "#fff6d8")]));
    else for (let k = -2; k <= 2; k++) parts.push(box(1.5, 0.28, 2, 0, 4.12, k * 3.8, "#a4aaae"));
    const m = new THREE.Mesh(merge(parts), mat); m.castShadow = true; g.add(m);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(L2, 2.5), new THREE.MeshStandardMaterial({ map: side[s > 0 ? 0 : 1] ?? side[0], roughness: 0.4, metalness: loco ? 0.1 : 0.45 })); p.position.set(s * 1.462, 2.3, 0); p.rotation.y = s * Math.PI / 2; g.add(p); }
    return g;
  };
  const loco = body([locoSide(false), locoSide(true)], "#4a4f55", true), coach = body([coachSide()], "#b4babd", false);
  const trains = main.flatMap((line, track) => [0, 1].map(k => {
    const cars = Array.from({ length: CARS }, (_, i) => { const c = (i ? coach : loco).clone(); c.rotation.order = "YXZ"; c.visible = false; o.scene.add(c); return c; });
    let from = 0; while (from < line.length && !o.inBounds(...(line.sample(from).slice(0, 2) as XZ))) from += 20;
    let to = line.length; while (to > from && !o.inBounds(...(line.sample(to).slice(0, 2) as XZ))) to -= 20;
    const halt = line.near(-690, -459).d + 70, run = (to - from + CARS * GAP) / V + EASE / V * 2 + DWELL;
    return { line, track, cars, from, to, halt, run, shift: (k * 0.5 + track * 0.27) * run, d: 0 };
  }));
  const place = (t: (typeof trains)[number], time: number) => {
    const a = V * V / (2 * EASE), brake = V / a, t1 = (t.halt - EASE - t.from) / V; let p = (time + t.shift) % t.run;
    if (p < t1) return t.from + V * p; p -= t1;
    if (p < brake) return t.halt - EASE + V * p - a * p * p / 2; p -= brake;
    if (p < DWELL) return t.halt; p -= DWELL;
    if (p < brake) return t.halt + a * p * p / 2; return t.halt + EASE + V * (p - brake);
  };
  const LEN = CARS * GAP;
  return {
    crossings, main,
    /** Move the trains and work the booms; returns the crossing whose bell is ringing nearest to (x, z). */
    step(time: number, dt: number, x: number, z: number) {
      for (const t of trains) {
        t.d = place(t, time);
        t.cars.forEach((c, i) => {
          const d = t.d - i * GAP; if (d < t.from || d > t.to) { c.visible = false; return; }
          const [cx, cz, ux, uz] = t.line.sample(d); c.visible = Math.abs(cx - x) < (o.mobile ? 420 : 800) && Math.abs(cz - z) < (o.mobile ? 420 : 800); if (!c.visible) return;
          const [ax, az] = t.line.sample(Math.min(t.line.length, d + 7)), [bx, bz] = t.line.sample(Math.max(0, d - 7)), ha = trackHeight(ax, az), hb = trackHeight(bx, bz);
          c.position.set((ax + bx) / 2 * 0.5 + cx * 0.5, (ha + hb) / 2 + 0.18, (az + bz) / 2 * 0.5 + cz * 0.5); c.rotation.set(-Math.atan2(ha - hb, 14), Math.atan2(ax - bx || ux, az - bz || uz), 0);
        });
      }
      let ringing: Crossing | null = null, best = 70;
      for (const c of crossings) {
        c.closed = trains.some(t => { const gap = c.at[t.track] - t.d; return gap < V * 10 && gap > -(LEN + 8) && t.d > t.from + 1; });
        c.arm += THREE.MathUtils.clamp((c.closed ? 0 : 1) - c.arm, -dt / 3.2, dt / 3.2);
        c.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * c.arm * 1.4; });
        c.lamps.forEach((m, i) => m.color.set(c.closed && Math.floor(time * 2.4) % 2 === i ? "#ff2a17" : "#3a1210"));
        const d = Math.hypot(c.x - x, c.z - z); if (c.closed && d < best) { best = d; ringing = c; }
      }
      return ringing ? 1 - best / 70 : 0;
    },
    /** Advisory 20 km/h near a crossing. */
    speed(x: number, z: number) { for (const c of crossings) { const dx = x - c.x, dz = z - c.z; if (Math.abs(-dx * c.uz + dz * c.ux) < c.w / 2 + 2 && Math.abs(dx * c.ux + dz * c.uz) < c.half + 22) return 20 / 3.6; } return Infinity; },
    /** Speed that still stops a vehicle of half-length `half` in front of a closed boom. */
    limit(x: number, z: number, h: number, half: number) {
      for (const c of crossings) {
        if (!c.closed || Math.abs(x - c.x) > 45 || Math.abs(z - c.z) > 45) continue;
        const fx = Math.sin(h), fz = Math.cos(h), dx = c.x - x, dz = c.z - z, along = Math.abs(fx * c.ux + fz * c.uz); if (along < 0.5 || Math.abs(dx * c.uz - dz * c.ux) > c.w / 2 + 1.5) continue;
        const ahead = dx * fx + dz * fz - c.half - 4.6 - half; if (ahead < -2.5) continue;
        return Math.max(0, ahead * 1.25);
      }
      return Infinity;
    },
    near: (x: number, z: number, r: number) => crossings.some(c => Math.hypot(c.x - x, c.z - z) < r),
  };
}
