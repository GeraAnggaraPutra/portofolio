import * as THREE from "three";
import { canvasTex, colored, merge } from "./three-kit";

/** Bus stops of Bandung. Everything is built along local z (the kerb) and opens towards the road on local +x. */
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const pipe = (r: number, h: number, x: number, y: number, z: number, c: string) => colored(new THREE.CylinderGeometry(r, r, h, 8).translate(x, y, z), c);
const quad = (w: number, h: number, x: number, y: number, z: number, ry: number, u0: number, v0: number, u1: number, v1: number) => {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i)); return g.rotateY(ry).translate(x, y, z);
};
const bus = (g: CanvasRenderingContext2D, x: number, y: number, s: number, c: string, bg: string) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = c; g.beginPath(); g.roundRect(-20, -26, 40, 46, 7); g.fill(); g.fillRect(-16, 18, 9, 9); g.fillRect(7, 18, 9, 9); g.fillStyle = bg; g.fillRect(-15, -18, 30, 19); g.beginPath(); g.arc(-11, 11, 3.5, 0, 7); g.arc(11, 11, 3.5, 0, 7); g.fill(); g.restore(); };

/** One 512 x 256 sheet per stop: the fascia, the totem face and the route panel. */
const sheet = (name: string) => canvasTex(512, 256, g => {
  const label = name.replace(/^(Halte|Shelter|Stop|BRT|TMP|TMB)\s+/i, "").toUpperCase();
  g.fillStyle = "#4a3f36"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#e9a51c"; g.fillRect(0, 58, 512, 6); bus(g, 34, 30, 0.8, "#f6efdc", "#4a3f36"); g.fillStyle = "#f6efdc"; g.textBaseline = "middle"; g.textAlign = "center"; g.font = "800 32px Arial, sans-serif"; g.fillText("HALTE " + label, 284, 31, 430);
  g.fillStyle = "#1554a3"; g.fillRect(0, 64, 96, 192); bus(g, 48, 112, 1.35, "#ffffff", "#1554a3"); g.fillStyle = "#fff"; g.font = "800 21px Arial, sans-serif"; g.fillText("HALTE", 48, 168); g.fillText("BUS", 48, 192); g.fillStyle = "#e9a51c"; g.fillRect(0, 214, 96, 6); g.fillStyle = "#fff"; g.font = "700 14px Arial, sans-serif"; g.fillText("BANDUNG", 48, 238);
  g.fillStyle = "#f2f1ec"; g.fillRect(96, 64, 416, 192); g.fillStyle = "#1554a3"; g.fillRect(96, 64, 416, 34); g.fillStyle = "#fff"; g.font = "800 20px Arial, sans-serif"; g.fillText("RUTE METRO JABAR TRANS", 304, 82, 390);
  ["#d8352a", "#1f8a4c", "#1554a3"].forEach((c, i) => { const y = 130 + i * 40; g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(130, y); g.lineTo(480, y); g.stroke(); for (let k = 0; k < 6; k++) { g.fillStyle = "#fff"; g.beginPath(); g.arc(136 + k * 68, y, 7, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); } });
}, false);
const totem = (z: number) => [box(0.09, 2.9, 0.46, 0.35, 1.45, z, "#8d949a"), box(0.3, 0.1, 0.7, 0.35, 0.05, z, "#6b7076")];
const totemFace = (z: number) => [-1, 1].map(s => quad(0.42, 0.84, 0.35 + s * 0.05, 2.4, z, s * Math.PI / 2, 0, 0, 96 / 512, 0.75));

/** A stop with a roof (kind 2) or just its pole (kind 1). */
export function busStop(name: string, kind: number, mat: THREE.Material) {
  const g = new THREE.Group(), map = sheet(name), art = new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissive: new THREE.Color("#ffffff"), emissiveMap: map, emissiveIntensity: 0 });
  if (kind < 2) {
    const body = new THREE.Mesh(merge([pipe(0.045, 2.9, 0, 1.45, 0, "#9aa1a6"), box(0.04, 0.9, 0.5, 0, 2.4, 0, "#8d949a"), pipe(0.14, 0.08, 0, 0.04, 0, "#6b7076")]), mat); body.castShadow = true;
    g.add(body, new THREE.Mesh(merge([-1, 1].map(s => quad(0.46, 0.86, s * 0.03, 2.4, 0, s * Math.PI / 2, 0, 0, 96 / 512, 0.75))), art)); return { group: g, art };
  }
  const dark = "#3b3833", roof = "#5d5046", parts = [...totem(3.3), box(1.5, 0.05, 5.6, -0.15, 0.03, 0, "#9b978d"), box(0.06, 0.42, 5.5, 0.72, 2.72, 0, "#4a3f36"), box(0.06, 0.42, 5.5, -0.98, 2.72, 0, "#4a3f36")];
  // Low gabled roof on four slim posts, glass back, a perforated steel bench.
  for (const s of [-1, 1]) parts.push(colored(new THREE.BoxGeometry(1.06, 0.07, 5.8).rotateZ(-s * 0.3).translate(-0.13 + s * 0.48, 3.06, 0), roof), pipe(0.05, 2.6, 0.55, 1.3, s * 2.45, dark), pipe(0.05, 2.6, -0.8, 1.3, s * 2.45, dark), colored(new THREE.CylinderGeometry(0.02, 0.9, 0.34, 3, 1).scale(1, 1, 0.05).translate(-0.13, 3.02, s * 2.72), "#4a3f36"));
  parts.push(box(0.04, 0.05, 4.9, -0.8, 0.5, 0, dark), box(0.04, 0.05, 4.9, -0.8, 2.3, 0, dark), ...[-1.2, 0, 1.2].map(z => pipe(0.025, 1.8, -0.8, 1.4, z, dark)), box(0.02, 1.7, 4.8, -0.81, 1.4, 0, "#9fb6bd"));
  for (let k = 0; k < 4; k++) parts.push(box(0.09, 0.035, 3.3, -0.62 + k * 0.11, 0.48, -0.5, "#a8adb0")); for (const z of [-1.9, 0.9]) parts.push(box(0.36, 0.44, 0.05, -0.46, 0.24, z, dark));
  const body = new THREE.Mesh(merge(parts), mat); body.castShadow = body.receiveShadow = true;
  const faces = [quad(5.3, 0.4, 0.755, 2.72, 0, Math.PI / 2, 0, 0.75, 1, 1), quad(5.3, 0.4, -1.015, 2.72, 0, -Math.PI / 2, 0, 0.75, 1, 1), quad(1.7, 0.8, -0.79, 1.65, 1.5, Math.PI / 2, 96 / 512, 0, 1, 0.75), ...totemFace(3.3)];
  g.add(body, new THREE.Mesh(merge(faces), art)); return { group: g, art };
}
