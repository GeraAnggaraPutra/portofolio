import * as THREE from "three";
import { canvasTex, colored } from "./three-kit";
import { inside, type XZ } from "./drive-city";

/**
 * The buildings that make Jl. Merdeka and Jl. Purnawarman what they are, drawn from photographs on their surveyed
 * footprints: Bandung Indah Plaza, Istana BEC, Gramedia, the cathedral and the hotels.
 */
type Model = { h: number; wall: string; parts: THREE.BufferGeometry[]; art?: { geometry: THREE.BufferGeometry[]; map: () => THREE.Texture } };
type Edge = { len: number; nx: number; nz: number; /** `s` runs to the right as seen from the street, `o` outwards. */ at(s: number, y: number, o: number): [number, number, number]; yaw: number };

const edgesOf = (p: XZ[]): Edge[] => p.map((a, i) => {
  const b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; let nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
  if (inside(mx + nx * 0.4, mz + nz * 0.4, p)) { nx = -nx; nz = -nz; }
  return { len, nx, nz, yaw: Math.atan2(nx, nz), at: (s, y, o) => [mx + nz * s + nx * o, y, mz - nx * s + nz * o] };
});
/** A box on a façade: width, height and depth, its middle `s` along, `y` up and `o` out. */
const slab = (e: Edge, w: number, h: number, d: number, s: number, y: number, o: number, c: string) => colored(new THREE.BoxGeometry(w, h, d).rotateY(e.yaw).translate(...e.at(s, y, o)), c);
/** A picture from the building's own sheet, in pixels of a 1024 x 1024 canvas. */
const print = (e: Edge, w: number, h: number, s: number, y: number, o: number, [x, top, pw, ph]: number[]) => {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < 4; i++) uv.setXY(i, (x + uv.getX(i) * pw) / 1024, 1 - (top + (1 - uv.getY(i)) * ph) / 1024);
  return g.rotateY(e.yaw).translate(...e.at(s, y, o));
};
const text = (g: CanvasRenderingContext2D, t: string, x: number, y: number, max: number, font: string, c: string) => { g.fillStyle = c; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, max); };
const SANS = "Arial, sans-serif", GLASS = "#22323c";
/** Shop windows with mullions and a lit frieze along the foot of a façade. */
function storefront(out: THREE.BufferGeometry[], e: Edge, from: number, to: number, h: number, frame = "#3a4044") {
  const w = to - from, n = Math.max(1, Math.round(w / 3.2));
  out.push(slab(e, w, h, 0.12, (from + to) / 2, h / 2, 0.08, GLASS), slab(e, w, 0.16, 0.3, (from + to) / 2, h, 0.14, frame));
  for (let i = 0; i <= n; i++) out.push(slab(e, 0.12, h, 0.22, from + w * i / n, h / 2, 0.12, frame));
}
/** Long mall walls that face no street: joints, a service band and a few slots of glass. */
function blank(out: THREE.BufferGeometry[], e: Edge, h: number, line: string) {
  for (let y = 4; y < h - 1; y += 4) out.push(slab(e, e.len, 0.14, 0.12, 0, y, 0.04, line));
  for (let s = -e.len / 2 + 4; s < e.len / 2 - 3; s += 8) out.push(slab(e, 0.2, h, 0.1, s, h / 2, 0.04, line), slab(e, 4, 1.1, 0.1, s + 4, h - 2.6, 0.06, GLASS));
}

/** Bandung Indah Plaza: a long white box with a blue barrel roof, and the brick-red tower with "Bip" over the entrance. */
function bip(p: XZ[]): Model {
  const h = 16, parts: THREE.BufferGeometry[] = [], art: THREE.BufferGeometry[] = [], A = p[4], B = p[0], [front] = edgesOf([A, B, [A[0] + 60, B[1]], [A[0] + 60, A[1]]]), half = front.len / 2;
  const put = (w: number, hh: number, d: number, s: number, y: number, o: number, c: string) => parts.push(slab(front, w, hh, d, s, y, o, c)), pic = (w: number, hh: number, s: number, y: number, o: number, r: number[]) => art.push(print(front, w, hh, s, y, o, r));
  for (const e of edgesOf(p)) if (e.len > 6 && e.nx > -0.9) blank(parts, e, h, "#cfccc4");
  // Clerestory slots under the eaves, and the blue vault set back behind them.
  put(front.len, 0.5, 1, 0, h + 0.1, 0.2, "#f4f2ec"); put(front.len, 0.18, 0.5, 0, 11.6, 0.15, "#cfccc4"); put(front.len, 0.18, 0.4, 0, 6.9, 0.15, "#cfccc4");
  for (let s = -half + 3; s < half - 2; s += 4.4) if (Math.abs(s) > 6) put(3, 1.1, 0.14, s, 13.6, 0.06, GLASS);
  const vault = new THREE.CylinderGeometry(6.5, 6.5, front.len - 6, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
  parts.push(colored(vault.scale(1, 0.7, 1).rotateY(front.yaw).translate(...front.at(0, h, -9)), "#2f86cf"));
  for (let s = -half + 8; s < half - 6; s += 9) parts.push(colored(new THREE.TorusGeometry(6.55, 0.1, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 0.7, 1).rotateY(front.yaw).translate(...front.at(s, h, -9)), "#8fc3ea"));
  // The red tower, ribbed like stacked brick.
  put(10.5, 13.6, 1.8, 0, 13.6, 0.9, "#a8352a"); for (let y = 7.4; y < 20.2; y += 0.8) put(10.6, 0.08, 1.9, 0, y, 0.9, "#8b281f");
  put(3.6, 2.6, 0.3, 0, 8.6, 1.86, GLASS); pic(8, 4.6, 0, 16.4, 1.88, [0, 0, 512, 294]);
  pic(40, 2.3, 0, 8.1 - 1.8, 5.3, [0, 300, 1024, 59]);
  // Entrance canopy with hanging green, slim columns and the glazed doors behind them.
  put(46, 0.5, 5.2, 0, 5.1, 2.6, "#e7e4dc"); put(46, 0.2, 5, 0, 4.82, 2.6, "#8d6b48");
  for (let i = 0; i < 46; i++) { const s = -22.5 + i; parts.push(colored(new THREE.IcosahedronGeometry(0.85, 0).scale(1.1, 0.75, 0.9).rotateY(i).translate(...front.at(s, 5.55 + (i % 3) * 0.1, 4.7)), i % 2 ? "#3f7a35" : "#568f3f")); }
  for (let s = -21; s <= 21; s += 7) put(0.45, 4.9, 0.45, s, 2.45, 4.6, "#d9d5cb");
  storefront(parts, front, -20, 20, 4.4, "#6a4a32"); put(9, 3.8, 0.5, 0, 1.9, 0.5, "#a8352a"); put(6.6, 3.1, 0.3, 0, 1.55, 0.7, "#ffe2b0");
  put(44, 0.16, 6, 0, 0.08, 3, "#b9b4a8");
  // Tenants either side, each with its own fascia.
  [["#b5202a", 0], ["#1d6b43", 1], ["#f2b61e", 2], ["#1f4f9a", 3], ["#2c2622", 4], ["#d2572a", 5], ["#6d3f8c", 6], ["#17324d", 7]].forEach(([c, k], i) => {
    const s = (i < 4 ? -1 : 1) * (29 + (i % 4) * 12.4); storefront(parts, front, s - 5.9, s + 5.9, 3.7); put(11.8, 1.3, 0.5, s, 4.5, 0.3, c as string); pic(8.6, 1.08, s, 4.5, 0.57, [0, 370 + (k as number) * 66, 512, 64]);
  });
  pic(21, 2.3, 50, 14.1, 0.5, [0, 910, 700, 76]); pic(11, 7, -38, 10.6, 0.4, [512, 370, 512, 326]); pic(9, 5.6, -56, 10.2, 0.4, [512, 700, 330, 205]); pic(9, 5.6, 30, 9.9, 0.4, [512, 700, 330, 205]);
  const map = () => canvasTex(1024, 1024, g => {
    g.fillStyle = "#ecebe5"; g.fillRect(0, 0, 1024, 1024); g.fillStyle = "#a8352a"; g.fillRect(0, 0, 512, 296); text(g, "Bip", 250, 150, 420, "italic 700 250px 'Segoe Script', 'Brush Script MT', 'Snell Roundhand', cursive", "#fff8ee");
    g.fillStyle = "#e7e4dc"; g.fillRect(0, 298, 1024, 64); text(g, "B A N D U N G   I N D A H   P L A Z A", 512, 331, 1000, `800 50px ${SANS}`, "#7b8288");
    ["KOPI & ROTI", "SUPERMARKET", "AYAM GORENG", "BANK · ATM", "BIOSKOP · LT 4", "SEPATU & TAS", "MAINAN ANAK", "OPTIK"].forEach((t, i) => { g.fillStyle = ["#b5202a", "#1d6b43", "#f2b61e", "#1f4f9a", "#2c2622", "#d2572a", "#6d3f8c", "#17324d"][i]; g.fillRect(0, 370 + i * 66, 512, 64); text(g, t, 256, 404 + i * 66, 480, `800 44px ${SANS}`, i === 2 ? "#5a1410" : "#fff"); });
    const grad = g.createLinearGradient(512, 370, 1024, 696); grad.addColorStop(0, "#ff7a3c"); grad.addColorStop(1, "#c2185b"); g.fillStyle = grad; g.fillRect(512, 370, 512, 326); text(g, "MIDNIGHT SALE", 768, 490, 470, `900 66px ${SANS}`, "#fff"); text(g, "UNTUNG TEPI KA 70%", 768, 580, 440, `800 36px ${SANS}`, "#ffe9a8");
    g.fillStyle = "#135a8c"; g.fillRect(512, 700, 330, 205); text(g, "FOOD COURT", 677, 775, 300, `900 44px ${SANS}`, "#fff"); text(g, "LANTAI 3", 677, 840, 300, `800 34px ${SANS}`, "#ffd24a");
    text(g, "MATAHARI", 350, 950, 680, `900 84px ${SANS}`, "#c8202b");
  }, false);
  return { h, wall: "#ecebe5", parts, art: { geometry: art, map } };
}

/** Istana BEC: a grid of illuminated posters over a glass ground floor, and an oval canopy floating over the forecourt. */
function bec(p: XZ[]): Model {
  const h = 21, parts: THREE.BufferGeometry[] = [], art: THREE.BufferGeometry[] = []; let k = 0;
  const poster = (i: number) => [(i % 4) * 256, 200 + Math.floor((i % 12) / 4) * 256, 256, 256];
  for (const e of edgesOf(p)) {
    const mid = e.at(0, 0, 0), street = mid[0] > 55 && mid[0] < 90 && mid[2] < -1047 && mid[2] > -1222 && e.nx > -0.95;
    if (!street) { if (e.len > 6) blank(parts, e, h, "#b9bec2"); continue; }
    parts.push(slab(e, e.len, 6.2, 0.1, 0, 3.1, 0.05, GLASS), slab(e, e.len + 0.3, 1.1, 0.5, 0, 6.9, 0.25, "#e6e8e9"), slab(e, e.len + 0.3, 0.9, 1.2, 0, h - 0.3, 0.5, "#e6e8e9"), slab(e, e.len + 0.3, 0.3, 1.3, 0, h + 0.3, 0.5, "#2d6fb5"));
    const n = Math.max(1, Math.round(e.len / 5)), w = e.len / n;
    for (let i = 0; i <= n; i++) parts.push(slab(e, 0.22, h - 1, 0.5, -e.len / 2 + i * w, h / 2, 0.2, "#c7cbce"));
    if (w < 2.4) continue;
    for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) { const s = -e.len / 2 + (i + 0.5) * w; parts.push(slab(e, w - 0.3, 5.5, 0.12, s, 10.5 + r * 6, 0.1, "#4a5055")); art.push(print(e, w - 0.7, 5, s, 10.5 + r * 6, 0.2, poster(k++ * 5 + r * 3))); }
  }
  // The forecourt between the two wings, seen from Purnawarman.
  const [gate] = edgesOf([[84, -1101], [83, -1146], [40, -1146], [40, -1101]]);
  const disc = (r: number, d: number, t: number, y: number, c: string) => colored(new THREE.CylinderGeometry(1, 1, t, 40).scale(r, 1, d).translate(74, y, -1123), c);
  parts.push(disc(17.4, 27.4, 0.5, h + 3.4, "#2d6fb5"), disc(16.9, 26.9, 0.9, h + 3, "#eceeee"), disc(9, 16, 0.1, h + 2.5, "#b8c6ce"));
  for (const [x, z] of [[82, -1104], [82, -1142], [68, -1107], [68, -1139], [87, -1123]]) parts.push(colored(new THREE.CylinderGeometry(0.5, 0.6, h + 2.6, 14).translate(x, h / 2 + 1.3, z), "#dfe2e3"));
  parts.push(colored(new THREE.BoxGeometry(24, 0.3, 36).translate(73, 0.15, -1122), "#b4b1aa"), slab(gate, 38, 0.5, 0.5, 0, 7.4, 1.4, "#c7cbce"));
  art.push(print(gate, 32, 2.2, 0, 8.8, 1.5, [0, 0, 1024, 70]));
  const [north] = edgesOf([[82, -1188], [82, -1155], [40, -1155], [40, -1188]]); art.push(print(north, 11, 4.2, 0, h + 3.1, 0.3, [0, 72, 330, 126])); parts.push(slab(north, 11.6, 4.8, 0.4, 0, h + 3.1, 0.05, "#e6e8e9"));
  const map = () => canvasTex(1024, 1024, g => {
    g.fillStyle = "#1b2f4a"; g.fillRect(0, 0, 1024, 72); text(g, "BANDUNG ELECTRONIC CENTER", 512, 38, 980, `800 52px ${SANS}`, "#ffffff"); g.fillStyle = "#ffffff"; g.fillRect(0, 72, 330, 128); text(g, "BEC", 165, 140, 300, `900 120px ${SANS}`, "#1553a5");
    const ads: [string, string, string, string][] = [["LAPTOP", "#0f4c9c", "#4bb3ff", "▭"], ["GAMING", "#1a1030", "#b04bff", "✛"], ["KAMERA", "#1f2124", "#d6a43a", "◉"], ["HP BARU", "#00897b", "#a7ffeb", "▯"], ["SERVIS", "#c62828", "#ffd1d1", "⚒"], ["PRINTER", "#f57f17", "#fff3c4", "▤"], ["AUDIO", "#4527a0", "#d1c4ff", "♫"], ["CCTV", "#263238", "#90caf9", "◎"], ["TABLET", "#ad1457", "#ffc1dc", "▢"], ["DRONE", "#01579b", "#b3e5fc", "✣"], ["SMART TV", "#212121", "#ff7043", "▬"], ["GARANSI", "#2e7d32", "#dcedc8", "✓"]];
    ads.forEach(([t, a, b, icon], i) => { const x = (i % 4) * 256, y = 200 + Math.floor(i / 4) * 256, grad = g.createLinearGradient(x, y, x + 256, y + 256); grad.addColorStop(0, a); grad.addColorStop(1, b); g.fillStyle = grad; g.fillRect(x, y, 256, 256); text(g, icon, x + 128, y + 104, 220, `700 130px 'Segoe UI Symbol', ${SANS}`, "#ffffff"); text(g, t, x + 128, y + 214, 236, `900 46px ${SANS}`, "#ffffff"); });
  }, false);
  return { h, wall: "#d4d8da", parts, art: { geometry: art, map } };
}

/** Gramedia Merdeka: white, with the red and blue stripe under the roof and a glass stair tower by the door. */
function gramedia(p: XZ[]): Model {
  const h = 15, parts: THREE.BufferGeometry[] = [], art: THREE.BufferGeometry[] = [];
  for (const e of edgesOf(p)) {
    parts.push(slab(e, e.len + 0.5, 0.55, 0.6, 0, h - 0.5, 0.3, "#23407f"), slab(e, e.len + 0.4, 0.5, 0.5, 0, h - 1.15, 0.25, "#c5252e"));
    if (e.len < 5) continue;
    for (const y of [5.4, 9.2]) { parts.push(slab(e, e.len * 0.86, 1.7, 0.1, 0, y, 0.06, GLASS), slab(e, e.len * 0.9, 0.16, 0.9, 0, y + 1.1, 0.4, "#5c6670")); for (let s = -e.len * 0.43; s < e.len * 0.43; s += 2.4) parts.push(slab(e, 0.1, 1.7, 0.18, s, y, 0.1, "#eef0f0")); }
  }
  const front = edgesOf(p)[12]; // the 19 m wall on Jl. Merdeka
  storefront(parts, front, -9, 9, 3.6); parts.push(slab(front, 6.4, 13.2, 1.1, 4.6, 6.6, 0.5, "#f3f4f3")); for (let y = 1.8; y < 13; y += 2.7) parts.push(slab(front, 5, 2.2, 0.2, 4.6, y, 1.06, "#4f7f96"));
  parts.push(slab(front, 10.8, 2.7, 0.3, -4.1, 12.1, 0.5, "#1667b1"), slab(front, 12, 0.22, 2.6, -2.6, 3.9, 1.3, "#c5252e")); art.push(print(front, 10.4, 2.3, -4.1, 12.1, 0.67, [0, 0, 1024, 226]));
  const map = () => canvasTex(1024, 1024, g => { g.fillStyle = "#1667b1"; g.fillRect(0, 0, 1024, 1024); text(g, "Gramedia", 540, 118, 820, `800 170px ${SANS}`, "#ffffff"); }, false);
  return { h, wall: "#f1f2f0", parts, art: { geometry: art, map } };
}

/** The neo-gothic cathedral of St Peter: a steep slate roof, lancet windows, buttresses and one slender spire. */
function cathedral(p: XZ[]): Model {
  const h = 9, parts: THREE.BufferGeometry[] = [], white = "#f2efe6", slate = "#4c5359";
  const prism = (len: number, w: number, rise: number, x: number, y: number, z: number, turn: number) => colored(new THREE.CylinderGeometry(1, 1, len, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(w / 1.732, rise / 1.5, 1).translate(0, rise / 3, 0).rotateY(turn).translate(x, y, z), slate);
  parts.push(prism(46, 19, 9, 239, h, -405, Math.PI / 2), prism(22, 11, 8, 250, h, -405, 0));
  for (const e of edgesOf(p)) for (let s = -e.len / 2 + 1.6; s < e.len / 2 - 1; s += 3.6) parts.push(slab(e, 0.6, h - 1, 0.9, s, (h - 1) / 2, 0.4, white), slab(e, 1.1, 3.6, 0.12, s + 1.8, 4.4, 0.05, "#39566b"), colored(new THREE.ConeGeometry(0.72, 1.3, 4).rotateY(Math.PI / 4).scale(1, 1, 0.16).rotateY(e.yaw).translate(...e.at(s + 1.8, 6.8, 0.05)), "#39566b"));
  const box = (w: number, hh: number, x: number, y: number, z: number, c: string) => colored(new THREE.BoxGeometry(w, hh, w).translate(x, y, z), c), tx = 217.5, tz = -415;
  parts.push(box(5.6, 21, tx, 10.5, tz, white), box(6.2, 0.5, tx, 21, tz, "#d8d3c6"), colored(new THREE.ConeGeometry(3.9, 15, 8).translate(tx, 28.6, tz), slate), box(0.16, 2.6, tx, 37, tz, "#c9a64a"), colored(new THREE.BoxGeometry(0.14, 0.16, 1.4).translate(tx, 37.3, tz), "#c9a64a"));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push(colored(new THREE.ConeGeometry(0.6, 3.6, 6).translate(tx + a * 2.5, 23, tz + b * 2.5), slate));
  for (const [dx, dz] of [[-2.85, 0], [2.85, 0], [0, -2.85], [0, 2.85]]) parts.push(colored(new THREE.BoxGeometry(dx ? 0.1 : 1.3, 4, dx ? 1.3 : 0.1).translate(tx + dx, 16.6, tz + dz), "#39566b"));
  parts.push(colored(new THREE.CylinderGeometry(1.7, 1.7, 0.14, 20).rotateZ(Math.PI / 2).translate(214.6, 10.6, -408), "#39566b"), colored(new THREE.BoxGeometry(0.3, 4.2, 3).translate(214.5, 2.1, -408), "#6b4327"));
  return { h, wall: white, parts };
}

const BUILD: Record<string, (p: XZ[]) => Model> = { "Bandung Indah Plaza": bip, "Istana BEC": bec, Gramedia: gramedia, "Gereja Katedral Santo Petrus Bandung": cathedral };
/** Open ground in front of these buildings, as [x0, z0, x1, z1]: no made-up shop may stand there. */
export const FORECOURTS = [[242, -1182, 256, -1020], [55, -1230, 94, -1040], [211, -1184, 227, -1156], [194, -428, 222, -384]];
/** The model of a landmark, or null. Gramedia has other branches, so each one must also stand where it should. */
export function landmarkBuilding(name: string | undefined, p: XZ[]) { return name && BUILD[name] && p[0][0] > -60 && p[0][0] < 420 && p[0][1] < -380 && p[0][1] > -1300 ? BUILD[name](p) : null; }

/** House colours of the tenants people steer by: wall, fascia and lettering. Lettering only, no logos. */
export const TENANTS: Record<string, { h: number; wall: string; bg: string; fg: string; roof?: boolean }> = {
  HokBen: { h: 11, wall: "#f4efe4", bg: "#d8222a", fg: "#ffe14a" }, KFC: { h: 8, wall: "#f4f1ea", bg: "#c8102e", fg: "#ffffff" }, "Dunkin'": { h: 7.5, wall: "#fbf3ea", bg: "#ff6a13", fg: "#ffffff" }, "J.Co": { h: 6.5, wall: "#efe6d6", bg: "#3a2618", fg: "#f6b233" },
  "Tunas Toyota": { h: 11, wall: "#eceff0", bg: "#c4161c", fg: "#ffffff" }, "Bank Permata": { h: 9, wall: "#e9ece8", bg: "#4a8b2c", fg: "#ffffff" }, "FTL Gym": { h: 9, wall: "#3b3e42", bg: "#f0c419", fg: "#17191c" }, "CIMB Niaga": { h: 16, wall: "#e9e6e1", bg: "#8c1116", fg: "#ffffff" }, Lawson: { h: 6, wall: "#eef3f6", bg: "#1a6fb8", fg: "#ffffff" },
  "Asaba Building": { h: 14, wall: "#dfe4e6", bg: "#1f4f8a", fg: "#ffffff" }, "Bandung Youth Arena": { h: 11, wall: "#e8e2d4", bg: "#1f8a5c", fg: "#ffffff" }, "Ganesha Operation Purnawarman": { h: 12, wall: "#e6e9ee", bg: "#1b3f94", fg: "#ffd23a" },
  "Best Western": { h: 42, wall: "#e9e4d8", bg: "#12356e", fg: "#ffffff", roof: true }, "La Grande": { h: 44, wall: "#e6dfcf", bg: "#5a3a22", fg: "#f6e3b8", roof: true }, "Hotel The 101": { h: 30, wall: "#dcd9d4", bg: "#17191c", fg: "#ffffff", roof: true }, "El Royale Apartement": { h: 62, wall: "#e9dfc9", bg: "#5b2a1c", fg: "#f6e3b8", roof: true },
};
