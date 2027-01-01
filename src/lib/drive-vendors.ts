import * as THREE from "three";
import { canvasTex, colored, merge } from "./three-kit";

/**
 * Street vendors, at the places where the city's own PKL listings put them (Satgasus PKL 2023, Jabarprov, OSM):
 * Lengkong Kecil, Dipatiukur, Cilaki, Burangrang, Gelap Nyawang, Citarum by Istiqomah, Tegallega, Simpang Dago and so on.
 */
export type VendorSpot = { street: RegExp; x: number; z: number; r: number; n: number; gap: number };
export const VENDOR_SPOTS: VendorSpot[] = [
  { street: /Lengkong Kecil/, x: 782, z: 556, r: 500, n: 16, gap: 9 }, { street: /Dipatiukur/, x: 1059, z: -2832, r: 420, n: 10, gap: 11 }, { street: /Jalan Cilaki/, x: 1350, z: -1500, r: 900, n: 8, gap: 12 },
  { street: /Burangrang$/, x: 1000, z: 900, r: 900, n: 10, gap: 12 }, { street: /Gelap Nyawang/, x: 200, z: -2800, r: 900, n: 9, gap: 9 }, { street: /^Jalan Citarum/, x: 1250, z: -1300, r: 500, n: 6, gap: 11 },
  { street: /Dalem Kaum/, x: -150, z: 440, r: 400, n: 8, gap: 10 }, { street: /Cihampelas/, x: -420, z: -2700, r: 700, n: 8, gap: 14 }, { street: /Suryani$/, x: -2900, z: 200, r: 900, n: 5, gap: 14 },
  { street: /Otto Iskandar|Mohammad Toha/, x: -630, z: 1690, r: 420, n: 10, gap: 10 }, { street: /juanda/i, x: 606, z: -3745, r: 260, n: 8, gap: 9 }, { street: /Diponegoro/, x: 1263, z: -1900, r: 420, n: 7, gap: 13 },
  { street: /Cibadak/, x: -1262, z: 293, r: 400, n: 9, gap: 10 }, { street: /Jalan Sumatra/, x: 640, z: -700, r: 500, n: 4, gap: 14 }, { street: /Kosambi|Ahmad Yani/, x: 1500, z: 130, r: 500, n: 6, gap: 12 }, { street: /Asia Afrika/, x: -150, z: 300, r: 160, n: 4, gap: 12 },
  { street: /Gardujati|Jendral Sudirman/, x: -1000, z: 250, r: 500, n: 6, gap: 13 }, { street: /Eyc?kman|Eijkman/, x: -1100, z: -2500, r: 900, n: 5, gap: 12 },
];
type Menu = [name: string, sub: string, body: string, accent: string, kind: "cart" | "glass" | "tent"];
const MENUS: Menu[] = [
  ["BAKSO", "Mang Udin · urat & telor", "#2f6fb0", "#ffd84a", "glass"], ["CUANKI", "Serayu rasa juara", "#e8e2d2", "#c0392b", "cart"], ["BATAGOR", "ikan tenggiri asli", "#e0762a", "#fff3d0", "glass"], ["SEBLAK", "level 1 – 10, wani?", "#c0282f", "#ffe14a", "tent"],
  ["CILOK", "bumbu kacang", "#3f8f58", "#fff6d8", "cart"], ["MIE KOCOK", "kikil sapi Bandung", "#8a5a35", "#ffe9b8", "glass"], ["ES CENDOL", "Elizabeth? sanés, Euis", "#3c9a5f", "#ffffff", "cart"], ["SURABI", "oncom · kinca", "#7b4a2b", "#ffd9a0", "tent"],
  ["KOPI GEROBAK", "hideung, amis, panas", "#26282b", "#f0c27a", "cart"], ["GORENGAN", "gehu · bala-bala", "#e3b32c", "#8a2b1e", "glass"], ["BUBUR AYAM", "diaduk / henteu", "#f0ede4", "#1f7a46", "glass"], ["LUMPIA BASAH", "haneut kénéh", "#b5322c", "#fff0c9", "cart"],
];
const sheet = () => canvasTex(1024, 96 * MENUS.length / 2, g => MENUS.forEach(([n, sub, body, accent], i) => {
  const x = i % 2 * 512, y = Math.floor(i / 2) * 96; g.fillStyle = body; g.fillRect(x, y, 512, 96); g.fillStyle = accent; g.fillRect(x, y, 512, 7); g.fillRect(x, y + 89, 512, 7); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "900 50px 'Arial Black', Arial, sans-serif"; g.fillText(n, x + 256, y + 38, 470); g.font = "700 21px Arial, sans-serif"; g.fillText(sub, x + 256, y + 74, 470);
}), false);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, s = 10) => colored(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z), c);

/** Cart geometries built once. Local x is across the pavement (+x faces the road), z along it. */
export function createVendors(mat: THREE.Material) {
  const map = sheet(), art = new THREE.MeshStandardMaterial({ map, roughness: 0.65 }), cache = new Map<number, THREE.BufferGeometry[]>();
  const build = (i: number) => {
    const hit = cache.get(i); if (hit) return hit;
    const [, , c, accent, kind] = MENUS[i], p: THREE.BufferGeometry[] = [], faces: THREE.BufferGeometry[] = [], wood = "#8a623e", steel = "#b9bec1";
    const face = (w: number, h: number, x: number, y: number, z: number, ry: number) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute, rows = MENUS.length / 2; for (let k = 0; k < 4; k++) uv.setXY(k, (i % 2 + uv.getX(k)) / 2, 1 - (Math.floor(i / 2) + 1 - uv.getY(k)) / rows); faces.push(g.rotateY(ry).translate(x, y, z)); };
    if (kind === "tent") {
      // Tarpaulin stall: bamboo frame, a printed banner, a table with pans and plastic stools.
      for (const x of [-0.75, 0.75]) for (const z of [-1.5, 1.5]) p.push(tube(0.03, 0.035, x > 0 ? 2.2 : 2.5, x, x > 0 ? 1.1 : 1.25, z, "#b99a5e", 6));
      p.push(colored(new THREE.BoxGeometry(1.9, 0.03, 3.4).rotateZ(-0.19).translate(0, 2.37, 0), accent === "#ffe14a" ? "#d8442e" : "#2c6db5"), box(0.6, 0.06, 2.7, 0.35, 0.82, 0, wood), box(0.05, 0.76, 2.7, 0.62, 0.4, 0, c));
      for (let k = 0; k < 4; k++) p.push(tube(0.2, 0.15, 0.12, 0.32, 0.92, -1 + k * 0.62, k % 2 ? "#2d2f31" : steel, 14), tube(0.16, 0.16, 0.02, 0.32, 0.985, -1 + k * 0.62, ["#c0482c", "#e4b04a", "#d9d2b8", "#7a3b1f"][k], 14));
      for (let k = 0; k < 3; k++) p.push(tube(0.13, 0.17, 0.42, 1.05, 0.21, -1 + k, ["#d8352a", "#2a6fbd", "#2f9e57"][k], 8)); // kerb-side stools
      face(3.2, 0.62, 0.9, 2.02, 0, Math.PI / 2); face(2.5, 0.5, 0.65, 0.48, 0, Math.PI / 2);
    } else {
      // Push cart: painted box on two spoked wheels, a handle, a roof, and a glass case or a counter with jars.
      p.push(box(0.78, 0.68, 1.7, 0, 0.82, 0, c), box(0.84, 0.05, 1.78, 0, 1.18, 0, steel), box(0.05, 0.05, 0.6, -0.34, 1.05, -1.1, wood), box(0.05, 0.05, 0.6, 0.34, 1.05, -1.1, wood), box(0.74, 0.05, 0.05, 0, 1.05, -1.38, wood), box(0.05, 0.5, 0.05, -0.3, 0.25, -0.7, wood), box(0.05, 0.5, 0.05, 0.3, 0.25, -0.7, wood));
      for (const x of [-0.43, 0.43]) p.push(colored(new THREE.TorusGeometry(0.33, 0.035, 6, 18).rotateY(Math.PI / 2).translate(x, 0.36, 0.35), "#1c1d1f"), ...[0, 1, 2].map(k => colored(new THREE.BoxGeometry(0.02, 0.64, 0.02).rotateX(k * Math.PI / 3).translate(x, 0.36, 0.35), steel)));
      for (const x of [-0.36, 0.36]) for (const z of [-0.82, 0.82]) p.push(box(0.035, 1.05, 0.035, x, 1.7, z, "#8d8a83"));
      p.push(box(1.15, 0.05, 2.15, 0, 2.25, 0, accent), box(1.0, 0.1, 2.0, 0, 2.32, 0, c));
      if (kind === "glass") { p.push(box(0.68, 0.55, 0.9, 0, 1.5, 0.34, "#a9c4cb"), box(0.7, 0.04, 0.92, 0, 1.79, 0.34, steel)); for (let k = 0; k < 4; k++) p.push(box(0.5, 0.1, 0.16, 0, 1.3 + (k % 2) * 0.22, 0.06 + k * 0.19, ["#d9a24a", "#c97a34", "#efe0b8", "#8f4a26"][k])); p.push(tube(0.24, 0.24, 0.34, 0, 1.38, -0.5, steel, 16), tube(0.25, 0.25, 0.03, 0, 1.57, -0.5, "#8f9599", 16)); }
      else for (let k = 0; k < 6; k++) p.push(tube(0.085, 0.085, 0.26, 0.18 - (k % 2) * 0.34, 1.33, -0.6 + k * 0.24, ["#e4b04a", "#7a3b1f", "#3c9a5f", "#d8352a", "#f2eee0", "#5b3a22"][k], 10), tube(0.09, 0.09, 0.04, 0.18 - (k % 2) * 0.34, 1.48, -0.6 + k * 0.24, "#c0392b", 10));
      p.push(tube(0.13, 0.13, 0.5, -0.5, 0.4, -0.95, "#3f9a4a", 12), tube(0.05, 0.05, 0.1, -0.5, 0.7, -0.95, "#3a3d40", 8)); // 3 kg gas bottle
      p.push(tube(0.15, 0.19, 0.44, 1.0, 0.22, 0.7, "#d8352a", 8), tube(0.15, 0.19, 0.44, 1.0, 0.22, -0.1, "#2a6fbd", 8));
      face(1.66, 0.5, 0.396, 0.84, 0, Math.PI / 2); face(1.66, 0.5, -0.396, 0.84, 0, -Math.PI / 2); face(2.0, 0.34, 0.59, 2.08, 0, Math.PI / 2);
    }
    const out = [merge(p), merge(faces)]; cache.set(i, out); return out;
  };
  return (i: number) => { const [body, signs] = build(i % MENUS.length), g = new THREE.Group(), m = new THREE.Mesh(body, mat); m.castShadow = m.receiveShadow = true; g.add(m, new THREE.Mesh(signs, art)); return g; };
}
