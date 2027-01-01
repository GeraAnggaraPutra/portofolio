import * as THREE from "three";
import { colored } from "./three-kit";
import { inside, type XZ } from "./drive-city";
import { blockLetters } from "./drive-landmarks";

/** Parks, statues and the median furniture of Jl. Ir. H. Djuanda for /drive. Everything returns coloured parts to merge. */
type G = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const tube = (rt: number, rb: number, h: number, x: number, y: number, z: number, c: string, seg = 10) => colored(new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z), c);
const ball = (r: number, x: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1) => colored((r < 0.25 ? new THREE.IcosahedronGeometry(r, 0) : new THREE.SphereGeometry(r, 12, 9)).scale(sx, sy, sz).translate(x, y, z), c);
const wire = (pts: [number, number][], r: number, c: string) => colored(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), 14, r, 5, false), c);

// ---------- Jl. Ir. H. Djuanda ----------
/** The tall wrought-iron lamp in Dago's median: two big swan necks with hanging globes, scrollwork, a flower basket. */
export function medianLamp() {
  const iron = "#24463c", gold = "#b9924e", iw: G[] = [tube(0.3, 0.4, 0.5, 0, 0.25, 0, iron, 10), tube(0.2, 0.26, 0.5, 0, 0.72, 0, iron, 10), tube(0.24, 0.24, 0.07, 0, 1, 0, gold), tube(0.075, 0.12, 5.6, 0, 3.7, 0, iron, 8), tube(0.15, 0.15, 0.08, 0, 4.3, 0, gold), tube(0.15, 0.15, 0.08, 0, 5.5, 0, gold), tube(0.02, 0.1, 0.5, 0, 6.75, 0, iron, 6), ball(0.1, 0, 7.02, 0, gold)];
  const glass: G[] = [];
  for (const s of [-1, 1]) {
    iw.push(wire([[0, 5.5], [0.22 * s, 6.4], [0.95 * s, 7.05], [1.7 * s, 6.75], [1.9 * s, 6.1]], 0.05, iron), wire([[0, 5.9], [0.5 * s, 6.25], [1.0 * s, 6.7], [1.35 * s, 6.55], [1.15 * s, 6.3], [0.9 * s, 6.45]], 0.026, iron),
      wire([[0, 4.3], [0.4 * s, 4.85], [0.95 * s, 5.0], [1.1 * s, 4.7], [0.85 * s, 4.6]], 0.034, iron), wire([[0, 5.1], [0.35 * s, 5.0], [0.6 * s, 5.3], [0.35 * s, 5.5]], 0.022, iron),
      tube(0.07, 0.3, 0.26, 1.9 * s, 5.98, 0, iron, 12), tube(0.3, 0.3, 0.04, 1.9 * s, 5.84, 0, gold, 12));
    glass.push(ball(0.3, 1.9 * s, 5.62, 0, "#fff3d6"));
  }
  iw.push(tube(0.46, 0.22, 0.26, 0, 2.7, 0, "#3b3f3a", 12));
  for (let i = 0; i < 9; i++) iw.push(ball(0.17, Math.cos(i * 0.7) * 0.34, 2.9 + (i % 3) * 0.06, Math.sin(i * 0.7) * 0.34, i % 3 ? "#c8202c" : "#3f7a35"));
  return { iron: iw, glass };
}
/** One planter on the median: painted concrete tub with clipped shrubs. Runs along z. */
export function planter() {
  const out: G[] = [box(1.0, 0.5, 2.2, 0, 0.25, 0, "#d9d5ca"), box(1.1, 0.09, 2.3, 0, 0.52, 0, "#c0bbaf")];
  for (let i = 0; i < 5; i++) out.push(ball(0.44, (i % 2 - 0.5) * 0.24, 0.84, -0.88 + i * 0.44, ["#3f7a35", "#5a9440", "#8fae3a"][i % 3], 1, 0.9, 1), ball(0.08, (i % 2 - 0.5) * 0.5, 1.2, -0.8 + i * 0.4, ["#e0455a", "#f4c63a", "#f28ab0"][i % 3]));
  return out;
}
/** Taman Cikapayang: the four big painted letters on their stepped arc, with granite balls and coloured rings. Faces +z. */
export function dagoLetters() {
  const out: G[] = [];
  ([["D", "#e23b2e", -9], ["A", "#1fb5a6", -3.2], ["G", "#f08a24", 3.2], ["O", "#2f6fe0", 9]] as const).forEach(([ch, c, x]) => {
    const z = Math.abs(x) * 0.22;
    if (ch === "O") out.push(colored(new THREE.TorusGeometry(1.28, 0.36, 8, 24).scale(0.94, 1.1, 1.1).translate(x, 2.55, z), c));
    else { const g = blockLetters(ch, 3.6).geometry.clone(); for (const n of Object.keys(g.attributes)) if (n !== "position" && n !== "normal") g.deleteAttribute(n); out.push(colored(g.translate(x, 0.85, z), c)); }
    out.push(box(3.6, 0.85, 1.6, x, 0.42, z, "#c9c5ba"));
  });
  out.push(colored(new THREE.TorusGeometry(10.6, 0.2, 6, 48).rotateX(Math.PI / 2).translate(0, 0.1, 9), "#c9c5ba"));
  ["#e23b2e", "#f4c63a", "#2f9e57", "#2f6fe0"].forEach((c, i) => out.push(colored(new THREE.RingGeometry(3 + i * 1.7, 3.14 + i * 1.7, 48).rotateX(-Math.PI / 2).translate(0, 0.1, 9), c)));
  out.push(colored(new THREE.CircleGeometry(10.5, 48).rotateX(-Math.PI / 2).translate(0, 0.075, 9), "#a9a69d"));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3.5 + (i % 4) * 1.6; out.push(ball(0.42, Math.cos(a) * r, 0.44, 9 + Math.sin(a) * r, "#cfccc3")); }
  return out;
}

// ---------- statues ----------
const BRONZE = "#4a4338", STONE = "#e6e2d8";
const bust = (peci = true): G[] => [tube(0.95, 1.7, 2.7, 0, 1.45, 0, STONE, 18), box(4, 0.2, 4, 0, 0.1, 0, "#b9b4a8"), ball(0.62, 0, 3.05, 0, BRONZE, 1.15, 0.75, 0.7), tube(0.17, 0.2, 0.3, 0, 3.5, 0, BRONZE), ball(0.33, 0, 3.86, 0.02, BRONZE, 0.9, 1.15, 1), ball(0.07, 0, 3.83, 0.34, BRONZE), ...(peci ? [tube(0.3, 0.33, 0.26, 0, 4.2, 0, "#2c2822", 14)] : [ball(0.3, 0, 4.0, -0.16, "#2c2822", 1.05, 1, 1)])];
const person = (x: number, c: string, arm: number): G[] => [tube(0.16, 0.13, 1.5, x - 0.2, 2.2, 0, c, 8), tube(0.16, 0.13, 1.5, x + 0.2, 2.2, 0, c, 8), ball(0.45, x, 3.5, 0, c, 0.95, 1.4, 0.65), ball(0.26, x, 4.42, 0, c, 0.9, 1.15, 1), colored(new THREE.CylinderGeometry(0.1, 0.13, 1.5, 7).translate(0, 0.75, 0).rotateZ(arm).translate(x - Math.sign(arm) * 0.4, 3.85, 0), c)];
/** A tiger striding out of the pillar, as on the white Maung monument. */
const tiger = (ry: number): G[] => {
  const c = "#f3f1ea", out = [ball(0.5, 0, 0.1, 1.35, c, 0.85, 0.9, 1.9), ball(0.4, 0, 0.5, 2.35, c, 0.95, 0.95, 1), ball(0.2, 0, 0.38, 2.72, c, 1.1, 0.8, 1)];
  for (const s of [-1, 1]) { out.push(ball(0.13, s * 0.25, 0.86, 2.25, c), tube(0.13, 0.1, 0.95, s * 0.27, -0.45, 1.9, c, 7)); for (let i = 0; i < 3; i++) out.push(box(0.04, 0.42, 0.08, s * 0.43, 0.2, 0.8 + i * 0.4, "#55524b")); }
  return out.map(g => g.translate(0, 4.1, 0).rotateY(ry));
};
type Statue = { name: string; label: string; off?: XZ; parts(): G[] };
/** Keyed by the park each one stands in. */
export const STATUES: Record<string, Statue> = {
  "Taman Maung Bandung": { name: "Maung Bandung", label: "MAUNG BANDUNG", parts: () => [box(5, 0.5, 5, 0, 0.25, 0, "#bdb8ac"), box(3.4, 2.2, 3.4, 0, 1.5, 0, STONE), box(3.9, 0.3, 3.9, 0, 2.7, 0, STONE), ...[-1, 1].flatMap(a => [-1, 1].map(b => box(0.55, 4.6, 0.55, a * 1.05, 5, b * 1.05, STONE))), box(3.3, 0.6, 3.3, 0, 7.5, 0, STONE), box(2.4, 0.5, 2.4, 0, 8, 0, STONE), ...[0, 1, 2, 3].flatMap(i => tiger(i * Math.PI / 2))] },
  "Taman Djuanda": { name: "Ir. H. Djuanda", label: "IR. H. DJUANDA", parts: () => bust() },
  "Taman Rajiman": { name: "Dr. Radjiman", label: "DR. RADJIMAN", parts: () => bust() },
  "Taman DR Slamet": { name: "Dr. Slamet", label: "DR. SLAMET", parts: () => bust(false) },
  "Taman Lalu Lintas Ade Irma Suryani": { name: "Ade Irma Suryani", label: "ADE IRMA SURYANI", parts: () => bust(false) },
  "Taman Monumen KTT Non Blok": { name: "Monumen KTT Non-Blok", label: "KTT NON-BLOK", parts: () => [tube(4, 4.4, 0.6, 0, 0.3, 0, STONE, 24), ...[0, 1, 2, 3, 4].map(i => colored(new THREE.BoxGeometry(0.5, 7, 0.9).rotateZ(0.22).translate(1.9, 3.8, 0).rotateY(i * Math.PI * 0.4), STONE)), ball(1.7, 0, 7.6, 0, "#3f79b5"), colored(new THREE.TorusGeometry(1.95, 0.07, 6, 32).rotateX(1.2).translate(0, 7.6, 0), "#d9b04a"), colored(new THREE.TorusGeometry(1.95, 0.07, 6, 32).rotateX(-1.1).translate(0, 7.6, 0), "#d9b04a")] },
  "Taman Tugu KB": { name: "Tugu KB", label: "TUGU KB", parts: () => [tube(1.9, 2.3, 0.9, 0, 0.45, 0, STONE, 16), box(3.4, 0.6, 1.7, 0, 1.2, 0, STONE), ...person(-0.9, BRONZE, 0.5), ...person(0.9, BRONZE, -0.5), ball(0.24, 0, 2.5, 0.3, BRONZE, 1, 1.7, 1), ball(0.17, 0, 3.1, 0.3, BRONZE)] },
  "RTH Sempadan Jalan Taman Citarum": { name: "Patung Bola Dunia", label: "TAMAN CITARUM", parts: () => [box(6, 1.4, 3, 0, 0.7, 0, STONE), ball(1.25, 0, 3.3, 0, "#6d7f86"), colored(new THREE.TorusGeometry(1.28, 0.05, 6, 28).translate(0, 3.3, 0), BRONZE), colored(new THREE.TorusGeometry(1.28, 0.05, 6, 28).rotateX(Math.PI / 2).translate(0, 3.3, 0), BRONZE), ...person(-1.9, BRONZE, -0.9), ...person(1.9, BRONZE, 0.9)] },
  "Taman Balai Kota Bandung": { name: "Raden Dewi Sartika", label: "DEWI SARTIKA", off: [-24, 14], parts: () => bust(false) },
};

// ---------- parks ----------
/** Centre of area of an outline. */
export function centre(p: XZ[]): XZ {
  let area = 0, cx = 0, cz = 0;
  for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length], k = a * d - c * b; area += k; cx += (a + c) * k; cz += (b + d) * k; }
  return Math.abs(area) < 1e-6 ? p[0] : [cx / (3 * area), cz / (3 * area)];
}
type Spot = { ok(x: number, z: number): boolean; rnd(): number; mobile: boolean };
/** Paths, plaza, hedges, benches, lamps and flower beds fitted to one park outline; sport courts get their lines. */
export function parkParts(p: XZ[], name: string, kind: string, spot: Spot) {
  const xs = p.map(q => q[0]), zs = p.map(q => q[1]), n = p.length, out: G[] = [], lamps: XZ[] = [];
  const [cx, cz] = centre(p); let area = 0; for (let i = 0; i < n; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % n]; area += a * d - c * b; }
  area = Math.abs(area / 2);
  const free = (x: number, z: number) => inside(x, z, p) && spot.ok(x, z);
  const edges = (step: number, inset: number, fn: (x: number, z: number, ry: number, len: number, k: number) => void) => {
    let k = 0;
    for (let i = 0; i < n; i++) {
      const [ax, az] = p[i], [bx, bz] = p[(i + 1) % n], l = Math.hypot(bx - ax, bz - az); if (l < 1.2) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, parts = Math.max(1, Math.round(l / step)), s = inside((ax + bx) / 2 - uz * 0.4, (az + bz) / 2 + ux * 0.4, p) ? 1 : -1;
      for (let j = 0; j < parts; j++, k++) { const d = (j + 0.5) * l / parts; fn(ax + ux * d - uz * inset * s, az + uz * d + ux * inset * s, Math.atan2(ux, uz), l / parts, k); }
    }
  };
  if (/pitch/.test(kind)) {
    edges(12, 0.4, (x, z, ry, l) => out.push(box(0.12, 0.03, l, x, 0.07, z, "#f1efe6", ry)));
    return { parts: out, lamps };
  }
  if (area < 90) { edges(6, 0.2, (x, z, ry, l) => out.push(box(0.25, 0.3, l, x, 0.15, z, "#c9c4b8", ry))); return { parts: out, lamps }; }
  // Kerb all round, a clipped hedge inside it that opens every few metres for the gates.
  edges(7, 0.15, (x, z, ry, l) => { if (!spot.ok(x, z)) return; out.push(box(0.25, 0.28, l, x, 0.14, z, "#c9c4b8", ry)); });
  edges(5, 1, (x, z, ry, l, k) => { if (k % 4 === 1 || !spot.ok(x, z)) return; out.push(box(0.62, 0.6, l * 0.97, x, 0.34, z, k % 2 ? "#3f6f2f" : "#4d8238", ry)); if (k % 4 === 3) out.push(box(0.5, 0.1, l * 0.8, x, 0.68, z, ["#c7394f", "#e6b93a", "#d977a8"][k % 3], ry)); });
  const r = Math.min(11, Math.sqrt(area) * 0.2), plaza = name !== "Taman Cikapayang Dago" && free(cx, cz) && [0, 1, 2, 3].every(i => free(cx + Math.cos(i * 1.57) * r * 0.9, cz + Math.sin(i * 1.57) * r * 0.9));
  if (plaza) {
    out.push(tube(r, r, 0.1, cx, 0.06, cz, "#b9b2a3", 28), tube(r * 0.72, r * 0.72, 0.1, cx, 0.075, cz, "#a2674f", 28), tube(r * 0.6, r * 0.6, 0.1, cx, 0.085, cz, "#c9c2b2", 28));
    // Two paths from the plaza to the nearest and farthest gates.
    for (const a of [0.3, 1.87, 3.44, 5.01]) { let d = r; while (d < 90 && free(cx + Math.cos(a) * (d + 2), cz + Math.sin(a) * (d + 2))) d += 2; if (d > r + 3) out.push(box(2.2, 0.08, d - r + 1, cx + Math.cos(a) * (r + d) / 2, 0.06, cz + Math.sin(a) * (r + d) / 2, "#bdb6a7", Math.PI / 2 - a)); }
    const seats = Math.min(spot.mobile ? 4 : 8, Math.floor(r * 1.1));
    for (let i = 0; i < seats; i++) { const a = (i + 0.5) / seats * Math.PI * 2, x = cx + Math.cos(a) * r * 0.84, z = cz + Math.sin(a) * r * 0.84, ry = -a; out.push(box(0.5, 0.09, 1.7, x, 0.5, z, "#8a5a35", ry), box(0.08, 0.5, 1.7, x + Math.cos(a) * 0.26, 0.8, z + Math.sin(a) * 0.26, "#8a5a35", ry), box(0.42, 0.42, 0.1, x, 0.25, z, "#2b3033", ry)); }
  }
  const tries = Math.min(spot.mobile ? 8 : 26, Math.ceil(area / 110)), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (let i = 0; i < tries * 2; i++) {
    const x = x0 + spot.rnd() * (x1 - x0), z = z0 + spot.rnd() * (z1 - z0), d = Math.hypot(x - cx, z - cz); if (!free(x, z) || (plaza && d < r + 1.6)) continue;
    if (i % 3 === 0) { lamps.push([x, z]); continue; }
    const c = ["#d8394c", "#f2c230", "#e889b4", "#f4f1e8", "#8f5fc0"][i % 5];
    out.push(tube(1.15, 1.25, 0.24, x, 0.14, z, "#7a5a3c", 12), ball(1.0, x, 0.28, z, "#4f8a3a", 1, 0.45, 1)); for (let k = 0; k < (spot.mobile ? 4 : 8); k++) out.push(ball(0.13, x + Math.cos(k * 0.8) * 0.62, 0.66, z + Math.sin(k * 0.8) * 0.62, c));
  }
  // What makes the well-known ones recognisable.
  if (name === "Taman Pasopati") for (let i = 0; i < 46; i++) { const a = i * 2.39, d = 1.4 + Math.sqrt(i) * 2.1, x = cx + Math.cos(a) * d * 1.9, z = cz + Math.sin(a) * d * 0.55, h = 0.45 + (i % 3) * 0.3; if (free(x, z)) out.push(box(0.9, h, 0.9, x, h / 2 + 0.06, z, ["#e23b2e", "#f4c63a", "#2f9e57", "#2f6fe0", "#f08a24", "#8f5fc0"][i % 6], a)); }
  if (name === "Taman Film") { for (let i = 0; i < 6; i++) out.push(box(13, 0.4 * (i + 1), 1.5, cx, 0.2 * (i + 1), cz + 2 + i * 1.5, i % 2 ? "#4f9a3a" : "#64b04a")); out.push(box(9, 4.6, 0.3, cx, 3.6, cz - 9, "#15181c"), box(8.5, 4.1, 0.05, cx, 3.6, cz - 8.8, "#4d7fae"), box(0.3, 2, 0.3, cx - 3.6, 0.9, cz - 9, "#3a3f44"), box(0.3, 2, 0.3, cx + 3.6, 0.9, cz - 9, "#3a3f44")); }
  if (name === "Taman Skate") for (const s of [-1, 1]) { out.push(colored(new THREE.CylinderGeometry(2, 2, 5, 3, 1).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(cx + s * 6, 0.3, cz), "#9aa0a4"), box(0.06, 0.06, 5, cx + s * 2, 0.6, cz, "#e0b23a")); }
  if (name === "Taman Gasibu" && area > 4000) for (let i = 0; i < 3; i++) edges(9, 7 + i * 1.6, (x, z, ry, l) => out.push(box(1.45, 0.05, l * 1.05, x, 0.07, z, i % 2 ? "#a8432f" : "#b95138", ry)));
  return { parts: out, lamps };
}
