import * as THREE from "three";
import { canvasTex, colored, merge } from "./three-kit";

/** Stasiun Bandung: the white Art Deco hall on the south side, the newer north hall, the platforms, and the steam engine in the garden. */
type G = THREE.BufferGeometry;
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, seg = 14) => colored(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);
const WHITE = "#f4f2ec", GREY = "#8f9497", GLASS = "#5f7480";
const sign = (text: string, w: number, h: number, bg: string | null, fg: string, font = "800") => {
  const H = Math.round(1024 * h / w), map = canvasTex(1024, H, g => { g.clearRect(0, 0, 1024, H); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1024, H); } g.fillStyle = fg; g.font = `${font} ${Math.round(H * 0.72)}px Arial, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 512, H * 0.54, 1000); }, false);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: !bg, alphaTest: bg ? 0 : 0.4, roughness: 0.5, emissive: new THREE.Color("#ffffff"), emissiveMap: map, emissiveIntensity: 0.12 }));
};
/** Gridded window: dark glass behind white mullions. Centre (x, y), front at z. */
const windows = (w: number, h: number, x: number, y: number, z: number, cols: number, rows: number): G[] => [box(w, h, 0.1, x, y, z - 0.02, GLASS), ...Array.from({ length: cols + 1 }, (_, i) => box(0.11, h, 0.16, x - w / 2 + i * w / cols, y, z + 0.04, WHITE)), ...Array.from({ length: rows + 1 }, (_, i) => box(w, 0.09, 0.16, x, y - h / 2 + i * h / rows, z + 0.04, WHITE))];

/** South hall. Local origin: middle of the front door, +z towards Jl. Stasiun Timur. */
function south(): G[] {
  const p: G[] = [box(23, 13, 15, 0, 6.5, -7.6, WHITE), box(23.8, 0.5, 15.8, 0, 13.1, -7.6, GREY), box(24.2, 0.22, 16.2, 0, 13.46, -7.6, "#d9d6cd"), box(20, 1, 12, 0, 14, -7.6, WHITE)];
  // Dentils under the cornice.
  for (let i = 0; i < 47; i++) p.push(box(0.22, 0.5, 0.2, -11.5 + i * 0.5, 12.5, 0.02, GREY));
  // Giant central window between stepped pilasters, a slimmer one in each bay beside it.
  p.push(...windows(9.6, 6.2, 0, 8.4, 0, 12, 4));
  for (const s of [-1, 1]) p.push(box(0.9, 12.4, 0.7, s * 5.4, 6.2, 0.2, WHITE), box(0.5, 12, 0.5, s * 6.2, 6, 0.1, "#e6e2d7"), ...windows(3, 6.2, s * 8.3, 8.4, 0, 4, 4), box(0.9, 12.4, 0.5, s * 11.05, 6.2, 0.1, WHITE));
  // Concrete canopy over the doors on T-shaped pillars.
  p.push(box(19, 0.45, 5.4, 0, 4.35, 2.4, "#e9e6dd"), box(19.2, 0.16, 5.6, 0, 4.64, 2.4, GREY));
  for (const x of [-8, -4, 4, 8]) p.push(box(0.5, 4.1, 0.5, x, 2.05, 4.2, WHITE), box(2.2, 0.35, 0.5, x, 3.98, 4.2, WHITE), box(0.62, 0.5, 0.62, x, 0.25, 4.2, GREY));
  p.push(box(13, 3.3, 0.12, 0, 1.85, 0.02, "#33454f")); for (let i = 0; i <= 10; i++) p.push(box(0.12, 3.3, 0.16, -6.5 + i * 1.3, 1.85, 0.06, "#d5d9da"));
  // Long low wings with a continuous flat canopy, ribbon windows above it, and doors below.
  for (const [s, len] of [[-1, 78], [1, 40]] as const) {
    const x = s * (11.5 + len / 2); p.push(box(len, 6.2, 11, x, 3.1, -8.4, WHITE), box(len + 0.3, 0.35, 11.6, x, 6.3, -8.4, GREY), box(len, 0.28, 3.4, x, 3.7, -1.6, "#e9e6dd"), box(len, 0.1, 3.5, x, 3.88, -1.6, GREY));
    const n = Math.floor(len / 4); for (let i = 0; i < n; i++) { const cx = x - len / 2 + (i + 0.5) * len / n; p.push(...windows(2.8, 1.2, cx, 5, -2.88, 4, 1), box(2.6, 2.5, 0.1, cx, 1.55, -2.86, i % 3 ? "#6d8490" : "#6f5136"), box(0.1, 2.5, 0.16, cx, 1.55, -2.82, WHITE)); if (i % 2 === 0) p.push(tube(0.11, 0.11, 3.6, cx + 2, 1.8, -0.2, WHITE)); }
  }
  // Red-and-white flags on the roof.
  for (const x of [-9, -3, 3, 9]) p.push(tube(0.05, 0.06, 4.4, x, 16.6, -2, "#c9ccce", 6), box(1.5, 0.5, 0.03, x + 0.78, 18.5, -2, "#d8281f"), box(1.5, 0.5, 0.03, x + 0.78, 18, -2, "#f7f6f2"));
  return p;
}
/** North hall. Local +z looks at Jl. Kebon Kawung. */
function north(): G[] {
  const p: G[] = [box(78, 8, 22, 0, 4, -14, WHITE), box(79, 0.5, 23, 0, 8.2, -14, GREY), box(28, 11.5, 18, 0, 5.75, -10, WHITE), box(29, 0.5, 19, 0, 11.7, -10, "#d9d6cd"), ...windows(22, 6.4, 0, 7.4, -0.95, 16, 4), box(20, 3.4, 0.14, 0, 1.75, -0.95, "#33454f")];
  for (const s of [-1, 1]) { p.push(...windows(22, 2.2, s * 26.5, 5.6, -2.95, 14, 2), box(22, 2.6, 0.12, s * 26.5, 1.7, -2.95, "#6d8490")); for (let i = 0; i < 7; i++) p.push(box(0.3, 3, 0.2, s * (16 + i * 3.5), 1.6, -2.9, WHITE)); }
  // White steel canopy on slim paired columns.
  p.push(box(64, 0.2, 7, 0, 4.4, 2.2, "#f7f7f4"), box(64.4, 0.42, 0.14, 0, 4.4, 5.72, "#223a8f"), box(64.4, 0.1, 0.16, 0, 4.14, 5.72, "#ef6a24")); for (let i = 0; i < 9; i++) { const x = -30 + i * 7.5; p.push(tube(0.09, 0.09, 4.3, x - 0.25, 2.15, 4.8, "#e3e5e5", 8), tube(0.09, 0.09, 4.3, x + 0.25, 2.15, 4.8, "#e3e5e5", 8), box(0.14, 0.3, 7, x, 4.2, 2.2, "#d4d8d9")); }
  return p;
}
/** TC 10 08, the black two-foot-gauge tank engine on its plinth. Runs along x. */
function steamEngine(): G[] {
  const k = "#191a1c", red = "#b3241d", brass = "#b6903f", lie = (r: number, l: number, x: number, y: number, c: string, seg = 20) => colored(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2).translate(x, y, 0), c);
  const p: G[] = [lie(0.62, 3.1, 0.75, 1.85, k), lie(0.66, 0.5, 2.5, 1.85, k), lie(0.5, 0.06, 2.78, 1.85, "#2b2d30"), box(4.7, 0.22, 1.5, 0.2, 1.08, 0, k), box(0.16, 0.4, 1.8, 2.75, 0.95, 0, red), box(0.16, 0.4, 1.8, -2.3, 0.95, 0, red), tube(0.19, 0.14, 0.9, 2.45, 2.85, 0, k), tube(0.25, 0.25, 0.1, 2.45, 3.32, 0, brass), tube(0.24, 0.26, 0.45, 1.3, 2.6, 0, k), tube(0.2, 0.24, 0.2, 1.3, 2.9, 0, brass), tube(0.17, 0.17, 0.35, 0.4, 2.6, 0, brass)];
  for (const s of [-1, 1]) {
    p.push(box(2.2, 0.85, 0.36, 0.55, 1.72, s * 0.8, k), box(2.22, 0.05, 0.38, 0.55, 2.13, s * 0.8, brass), box(0.7, 0.3, 0.3, 2.25, 0.78, s * 0.72, k), box(2.5, 0.09, 0.07, 0.9, 0.58, s * 0.78, "#a9adb0"));
    for (const x of [-1.2, 0.1, 1.4]) p.push(colored(new THREE.TorusGeometry(0.4, 0.07, 8, 22).translate(x, 0.55, s * 0.62), red), ...[0, 1, 2].map(i => colored(new THREE.BoxGeometry(0.06, 0.78, 0.07).rotateZ(i * Math.PI / 3).translate(x, 0.55, s * 0.62), red)), colored(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10).rotateX(Math.PI / 2).translate(x, 0.55, s * 0.63), brass));
    p.push(box(1.5, 0.95, 0.07, -1.5, 1.66, s * 0.86, k), box(0.09, 0.85, 0.07, -2.2, 2.55, s * 0.86, k), box(0.09, 0.85, 0.07, -0.8, 2.55, s * 0.86, k), box(0.5, 0.2, 0.03, -1.5, 1.75, s * 0.91, brass));
  }
  p.push(box(1.9, 0.1, 2.05, -1.5, 3.02, 0, k), box(0.07, 1, 1.7, -0.8, 1.7, 0, k), box(0.06, 0.95, 1.7, -2.24, 1.65, 0, k), tube(0.13, 0.13, 0.16, 2.84, 2.55, 0, "#fff0c2"));
  for (const z of [-0.45, 0.45]) p.push(box(6.4, 0.1, 0.08, 0.2, 0.1, z, "#6b6f72")); for (let i = 0; i < 10; i++) p.push(box(0.2, 0.08, 1.5, -2.6 + i * 0.62, 0.04, 0, "#4c3a2c"));
  return p;
}
type Opts = { mobile: boolean; mat: THREE.Material; add(o: THREE.Object3D, x: number, z: number, far: number): void };
export function createStation({ mobile, mat, add }: Opts) {
  const RY = -0.0637, make = (parts: G[], x: number, z: number, ry: number, far: number) => { const g = new THREE.Group(), m = new THREE.Mesh(merge(parts), mat); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(x, 0, z); g.rotation.y = ry; add(g, x || -668, z || -440, far); return g; };
  const far = mobile ? 420 : 820, s = make(south(), -669.5, -416.6, RY, far), put = (g: THREE.Group, m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); g.add(m); };
  put(s, sign("KAI  Bandung", 8, 1.05, "#f7f6f2", "#223a8f", "italic 900"), 0, 5.28, 5.13); put(s, sign("STASIUN BANDUNG", 10, 0.85, null, "#33383b"), 0, 11.95, 0.14);
  const n = make(north(), -664, -546, Math.PI + RY, far); put(n, sign("STASIUN BANDUNG  +709 M", 13, 0.9, "#f7f6f2", "#d8281f"), 0, 11.1, -0.82);
  // Three island platforms between the surveyed tracks, each with its butterfly roof.
  const P: G[] = [];
  for (const [x0, z0, x1, z1, w] of [[-728, -470.5, -606, -463.8, 5], [-735, -484.8, -606, -476.3, 4.8], [-728, -456.8, -606, -449.8, 3], [-790, -445.4, -606, -434.6, 3.4]]) {
    const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, at = (d: number, o: number): [number, number] => [cx + Math.sin(ry) * d + Math.cos(ry) * o, cz + Math.cos(ry) * d - Math.sin(ry) * o];
    P.push(box(w, 0.9, l, cx, 0.45, cz, "#b3aea3", ry)); for (const e of [-1, 1]) { const [x, z] = at(0, e * (w / 2 - 0.25)); P.push(box(0.35, 0.03, l, x, 0.92, z, "#e9b21c", ry)); const [rx, rz] = at(0, e * (w * 0.27)); P.push(colored(new THREE.BoxGeometry(w * 0.62, 0.1, l * 0.94).rotateZ(e * 0.14).rotateY(ry).translate(rx, 4.95, rz), "#dfe2e1")); }
    for (let d = -l / 2 + 6; d < l / 2 - 4; d += 10) { const [x, z] = at(d, 0); P.push(box(0.26, 3.9, 0.26, x, 2.85, z, "#3f6b5c", ry), box(w * 0.9, 0.16, 0.2, x, 4.72, z, "#3f6b5c", ry), box(0.45, 0.45, 1.8, ...([at(d + 4, 0)[0], 1.15, at(d + 4, 0)[1]] as [number, number, number]), "#8a5a35", ry)); }
  }
  make(P, 0, 0, 0, far); // built in map coordinates
  // Forecourt and the round garden with the old tank engine.
  const yard = make([box(150, 0.05, 30, 0, 0.03, 0, "#aaa69b")], -672, -398, RY, far); yard.children[0].castShadow = false;
  const garden = [tube(7, 7.2, 0.4, 0, 0.2, 0, "#c9c5b9", 40), tube(6.6, 6.6, 0.42, 0, 0.24, 0, "#4f8a3a", 40), box(8, 0.7, 2.8, 0, 0.7, 0, "#77736a"), ...steamEngine().map(g => g.scale(1.2, 1.2, 1.2).translate(0, 1.05, 0))];
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, x = Math.cos(a) * 6.85, z = Math.sin(a) * 6.85; garden.push(tube(0.025, 0.025, 1, x, 0.9, z, "#17181a", 5), colored(new THREE.ConeGeometry(0.05, 0.14, 6).translate(x, 1.46, z), "#c9a040")); } for (const y of [0.65, 1.25]) garden.push(colored(new THREE.TorusGeometry(6.85, 0.025, 5, 60).rotateX(Math.PI / 2).translate(0, y, 0), "#17181a"));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 4.9 + (i % 3) * 0.6; garden.push(colored(new THREE.IcosahedronGeometry(0.28, 0).translate(Math.cos(a) * r, 0.6, Math.sin(a) * r), ["#d8394c", "#f2c230", "#e889b4"][i % 3])); }
  make(garden, -647, -396, RY + 0.25, far);
  const palms: G[] = []; for (const x of [-728, -712, -627, -613]) { const z = -400 + (x + 670) * 0.0637; palms.push(tube(0.16, 0.26, 7, x, 3.5, z, "#8b7a62", 8)); for (let k = 0; k < 11; k++) { const a = k * 0.571; palms.push(colored(new THREE.ConeGeometry(0.3, 2.9, 4).scale(1, 1, 0.25).translate(0, 1.45, 0).rotateZ(-1.85 - (k % 3) * 0.16).rotateY(a).translate(x, 7.1, z), k % 2 ? "#4f8a3a" : "#3f7a35")); } }
  make(palms, 0, 0, 0, far);
}
