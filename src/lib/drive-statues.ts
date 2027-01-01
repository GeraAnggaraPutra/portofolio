import * as THREE from "three";
import { canvasTex, colored, merge } from "./three-kit";

/** Bandung's best known monuments, modelled after photographs. Every sculpture faces +z and stands on y = 0. */
type G = THREE.BufferGeometry;
type P3 = [number, number, number];
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, ry = 0) => colored(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: string, seg = 16) => colored(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c);
const ball = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) => colored(new THREE.SphereGeometry(1, 16, 12).scale(w, h, d).translate(x, y, z), c);
/** Muscle between two joints: a tapered cylinder with round ends and a belly at `bulge`. */
const limb = (a: P3, b: P3, r0: number, r1: number, c: string, bulge = 1.12): G[] => {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), pts = [new THREE.Vector2(0.001, -r0 * 0.8), new THREE.Vector2(r0 * 0.75, -r0 * 0.5), new THREE.Vector2(r0, 0), new THREE.Vector2(r0 * bulge, l * 0.3), new THREE.Vector2((r0 + r1) / 2 * 1.02, l * 0.62), new THREE.Vector2(r1, l), new THREE.Vector2(r1 * 0.75, l + r1 * 0.5), new THREE.Vector2(0.001, l + r1 * 0.8)];
  return [colored(new THREE.LatheGeometry(pts, 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(...a), c)];
};
type Pose = { hip: P3; chest: P3; neck: P3; head: P3; knees: [P3, P3]; feet: [P3, P3]; elbows: [P3, P3]; hands: [P3, P3]; c: string; shorts?: boolean; shirt?: boolean };
/** A 1.8 m bronze figure from its joints; index 0 is the figure's left (+x). */
function figure(p: Pose): G[] {
  const { c } = p, out: G[] = [], [hx, hy, hz] = p.hip, [cx, cy, cz] = p.chest, lean = new THREE.Vector3(cx - hx, cy - hy, cz - hz).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean);
  // One smooth trunk from the hips to the base of the neck, wider than deep, leaning with the spine.
  const L = Math.hypot(cx - hx, cy - hy, cz - hz), trunk = new THREE.LatheGeometry([[0.001, -0.17], [0.1, -0.16], [0.168, -0.08], [0.172, 0], [0.142, L * 0.45], [0.168, L * 0.8], [0.192, L + 0.04], [0.19, L + 0.12], [0.12, L + 0.19], [0.06, L + 0.22], [0.001, L + 0.23]].map(([r, y]) => new THREE.Vector2(r, y)), 20).scale(1.1, 1, 0.72);
  out.push(colored(trunk.applyQuaternion(q).translate(hx, hy, hz), c));
  out.push(...limb([cx, cy + 0.14, cz], p.neck, 0.062, 0.052, c, 1), ball(p.head[0], p.head[1], p.head[2], 0.086, 0.118, 0.1, c), ball(p.head[0], p.head[1] - 0.05, p.head[2] + 0.045, 0.055, 0.055, 0.055, c), ball(p.head[0], p.head[1] - 0.005, p.head[2] + 0.102, 0.014, 0.03, 0.018, c));
  for (const [i, s] of [1, -1].entries()) {
    const shoulder: P3 = [cx + s * 0.205, cy + 0.13, cz], socket: P3 = [hx + s * 0.09, hy - 0.05, hz];
    out.push(ball(...shoulder, 0.068, 0.068, 0.068, c), ...limb(shoulder, p.elbows[i], 0.06, 0.047, c, 1.03), ...limb(p.elbows[i], p.hands[i], 0.048, 0.033, c, 1.03), ball(...p.hands[i], 0.042, 0.05, 0.03, c));
    out.push(...limb(socket, p.knees[i], p.shorts ? 0.125 : 0.1, 0.064, c, 1.02), ...limb(p.knees[i], p.feet[i], 0.064, 0.042, c, 1.08), ball(p.feet[i][0], p.feet[i][1] - 0.03, p.feet[i][2] + 0.065, 0.048, 0.042, 0.125, c));
    if (p.shorts) out.push(...limb(socket, [(socket[0] + p.knees[i][0]) / 2, (socket[1] + p.knees[i][1]) / 2, (socket[2] + p.knees[i][2]) / 2], 0.13, 0.135, c, 1));
  }
  return out;
}
const grow = (g: G[], k: number, y: number) => g.map(x => x.scale(k, k, k).translate(0, y, 0));
const flowers = (r: number, n: number, y: number) => Array.from({ length: n }, (_, i) => ball(Math.cos(i * 2.4) * r * Math.sqrt((i + 1) / n), y, Math.sin(i * 2.4) * r * Math.sqrt((i + 1) / n), 0.24, 0.16, 0.24, ["#d8394c", "#f2c230", "#4f8a3a", "#e889b4", "#3f7a35"][i % 5]));
const rifle = (a: P3, b: P3, c: string): G[] => [...limb(a, b, 0.022, 0.016, c, 1), ...limb(a, [a[0] + (b[0] - a[0]) * 0.28, a[1] + (b[1] - a[1]) * 0.28, a[2] + (b[2] - a[2]) * 0.28], 0.05, 0.034, c, 1)];

export type Monument = { name: string; parts: G[]; /** Granite plaque: lines of text, and where it is fixed. */ plaque?: { lines: string[]; w: number; h: number; y: number; z: number; tilt?: number }; far: number; /** Radius of the plinth. */ r: number };
export const MONUMENTS: Record<string, () => Monument> = {
  // The bronze footballer at Tamblong–Lembong, in full stride beside the ball on a low disc above the flowers.
  "Tugu PERSIB": () => ({ name: "Persib", r: 3.9, far: 420, plaque: { lines: ["MONUMEN SEPAK BOLA", "PERSIB · BANDUNG"], w: 2.6, h: 0.8, y: 0.62, z: 3.3, tilt: -0.5 }, parts: [
    tube(3.6, 3.9, 0.35, 0, 0.17, 0, "#b9b4a8", 32), tube(3.2, 3.4, 0.35, 0, 0.45, 0, "#4f7f3a", 32), ...flowers(3, 34, 0.66), tube(1.5, 1.6, 0.5, 0, 0.85, 0, "#33302b", 28),
    ...grow([...figure({ c: "#55462f", shorts: true, hip: [0, 0.98, 0], chest: [0.02, 1.36, 0.14], neck: [0.02, 1.58, 0.19], head: [0.02, 1.7, 0.25], knees: [[0.13, 0.56, 0.24], [-0.14, 0.62, -0.28]], feet: [[0.14, 0.08, 0.14], [-0.17, 0.5, -0.72]], elbows: [[0.5, 1.45, -0.12], [-0.5, 1.5, 0.16]], hands: [[0.74, 1.58, 0.02], [-0.72, 1.36, 0.36]] }), ball(-0.24, 0.12, 0.5, 0.12, 0.12, 0.12, "#55462f")], 2.1, 1.1).map(g => g.rotateY(0.95)),
    box(2.9, 0.5, 0.3, 0, 0.35, 3.15, "#3b3a38")] }),
  // The white rhinoceros on its slanted plinth in Taman Balai Kota.
  "Taman Balai Kota Bandung": () => {
    const c = "#eceae3", fold = "#cfccc2", legs = [[1.05, 0.42], [1.05, -0.42], [-1.0, 0.42], [-1.0, -0.42]];
    return { name: "Badak Putih", r: 2.2, far: 320, plaque: { lines: ["BADAK PUTIH", "Taman Balai Kota Bandung"], w: 1.4, h: 0.6, y: 1.05, z: 0.98 }, parts: [
      colored(new THREE.CylinderGeometry(1.9, 2.4, 1.7, 4).rotateY(Math.PI / 4).scale(1.25, 1, 0.55).translate(0, 0.85, 0), "#6d6f70"), box(3.5, 0.12, 1.6, 0, 1.74, 0, "#85878a"),
      ...[ball(0, 2.95, 0, 1.32, 0.68, 0.64, c), ball(-0.85, 3.0, 0, 0.66, 0.68, 0.62, c), ball(0.75, 3.1, 0, 0.66, 0.66, 0.58, c), ball(1.3, 3.02, 0, 0.5, 0.46, 0.4, c), ball(1.78, 2.72, 0, 0.5, 0.3, 0.27, c), ball(2.14, 2.52, 0, 0.24, 0.21, 0.23, c)],
      colored(new THREE.ConeGeometry(0.13, 0.72, 12).rotateZ(-0.42).translate(2.22, 2.98, 0), c), colored(new THREE.ConeGeometry(0.1, 0.26, 10).translate(1.9, 3.08, 0), c),
      ...[-1, 1].flatMap(s => [colored(new THREE.ConeGeometry(0.1, 0.3, 8).rotateX(s * 0.35).translate(1.42, 3.5, s * 0.24), c), ball(1.86, 2.84, s * 0.24, 0.035, 0.035, 0.02, "#3c3a36")]),
      ...[-0.42, 0.42, 1.06].map(x => colored(new THREE.TorusGeometry(0.66, 0.035, 6, 28).rotateY(Math.PI / 2).scale(1, 1, 0.98).translate(x, 2.97, 0), fold)),
      ...legs.flatMap(([x, z], i) => [...limb([x, 2.7, z * 0.9], [x + (i % 2 ? 0.1 : -0.08), 2.0, z], 0.27, 0.2, c), tube(0.2, 0.23, 0.2, x + (i % 2 ? 0.1 : -0.08), 1.9, z, c, 12)]), ...limb([-1.48, 3.05, 0], [-1.62, 2.35, 0.05], 0.05, 0.035, c, 1)] };
  },
  // Laskar Wanita Indonesia: a reddish figure with a beret, one hand at her chest, on a low white plinth.
  "Taman Patung Laskar Wanita": () => {
    const c = "#8d4630";
    return { name: "LASWI", r: 3.1, far: 320, plaque: { lines: ["LASKAR WANITA", "INDONESIA"], w: 1.7, h: 0.7, y: 0.9, z: 1.02 }, parts: [
      tube(3, 3.2, 0.25, 0, 0.12, 0, "#d9d6cd", 32), ...flowers(2.9, 30, 0.34), box(2.3, 0.4, 2.3, 0, 0.4, 0, "#eeece5"), box(1.9, 1, 1.9, 0, 1, 0, "#f4f2ec"), box(2.1, 0.14, 2.1, 0, 1.55, 0, "#dedbd1"),
      ...grow([...figure({ c, hip: [0.02, 0.98, 0], chest: [0, 1.34, 0.02], neck: [0, 1.56, 0.03], head: [0, 1.68, 0.05], knees: [[0.12, 0.54, 0.08], [-0.13, 0.54, 0]], feet: [[0.17, 0.08, 0.02], [-0.16, 0.08, -0.04]], elbows: [[0.34, 1.22, -0.04], [-0.36, 1.2, 0.02]], hands: [[0.3, 0.98, 0.1], [-0.1, 1.34, 0.17]] }),
        colored(new THREE.CylinderGeometry(0.11, 0.125, 0.07, 16).rotateZ(0.16).translate(0, 1.79, 0.03), c), ball(0, 1.66, -0.07, 0.1, 0.13, 0.06, c), colored(new THREE.CylinderGeometry(0.175, 0.225, 0.34, 18).scale(1, 1, 0.78).translate(0.01, 0.89, 0), c), colored(new THREE.CylinderGeometry(0.168, 0.168, 0.05, 18).scale(1.02, 1, 0.78).translate(0.01, 1.07, 0), c),
        ...limb([0.2, 1.5, 0.1], [-0.16, 1.04, 0.13], 0.018, 0.018, c, 1), box(0.16, 0.13, 0.06, -0.2, 0.98, 0.1, c), ...rifle([0.24, 0.72, -0.16], [-0.16, 1.9, -0.16], c)], 1.9, 1.62)] };
  },
  // Tentara Pelajar: a dark young soldier with his rifle across the shoulders, on a tall pale stone block.
  "Taman Patung Pelajar Pejuang": () => {
    const c = "#33352f";
    return { name: "Pelajar Pejuang", r: 2.3, far: 380, plaque: { lines: ["TENTARA PELAJAR", "PELAJAR PEJUANG"], w: 1.5, h: 0.65, y: 2.5, z: 1.03 }, parts: [
      box(4.4, 0.35, 4.4, 0, 0.17, 0, "#b6b2a6"), box(3.3, 0.5, 3.3, 0, 0.6, 0, "#c9c5b9"), box(2, 3.2, 2, 0, 2.45, 0, "#dcd8cc"), box(2.25, 0.22, 2.25, 0, 4.15, 0, "#c4c0b3"), ...[1.4, 2.2, 3.0, 3.7].map(y => box(2.02, 0.025, 2.02, 0, y, 0, "#a8a497")),
      ...grow([...figure({ c, hip: [0, 0.98, 0], chest: [0, 1.36, 0], neck: [0, 1.58, 0.02], head: [0.02, 1.7, 0.05], knees: [[0.15, 0.56, 0.2], [-0.13, 0.52, -0.04]], feet: [[0.17, 0.1, 0.16], [-0.17, 0.08, -0.2]], elbows: [[0.46, 1.58, 0.04], [-0.44, 1.36, 0.1]], hands: [[0.44, 1.74, 0.0], [-0.34, 1.6, 0.06]] }),
        colored(new THREE.CylinderGeometry(0.108, 0.118, 0.08, 16).translate(0.02, 1.8, 0.03), c), box(0.17, 0.02, 0.1, 0.02, 1.78, 0.14, c), ...rifle([-0.72, 1.52, -0.02], [0.78, 1.82, -0.06], c), ...[0, 1, 2].map(i => box(0.1, 0.11, 0.06, -0.14 + i * 0.14, 1.02, 0.14, c)), ...limb([0.18, 1.52, 0.08], [-0.18, 1.04, 0.14], 0.02, 0.02, c, 1)], 1.75, 4.22)] };
  },
  // Monju: tall white fins sweep down and forwards from a recessed centre that carries the Garuda, over wide steps.
  "Taman Monumen Perjuangan": () => {
    const w = "#f3f1ea", s = "#d9d5ca", out: G[] = [];
    for (let i = 0; i < 5; i++) out.push(tube(21 - i * 1.6, 21.6 - i * 1.6, 0.32, 0, 0.16 + i * 0.32, 0, i % 2 ? "#c3bfb4" : "#d3cfc4", 48));
    for (let i = -4; i <= 4; i++) { const a = i * 0.075; out.push(box(0.84, 7.2, 0.8, Math.sin(a) * 11.5, 5.1, -Math.cos(a) * 11.5, i % 2 ? w : s, -a)); }
    for (const e of [-1, 1]) for (let k = 0; k < 8; k++) {
      const a = e * (0.46 + k * 0.205), h = 15.5 - k * 1.5, r = 11.2; out.push(box(1.9, h, 1.5, Math.sin(a) * r, 1.6 + h / 2, -Math.cos(a) * r, k % 2 ? w : "#ebe8df", -a), box(0.3, h * 0.98, 1.6, Math.sin(a + e * 0.1) * r, 1.6 + h * 0.49, -Math.cos(a + e * 0.1) * r, s, -a));
    }
    for (const e of [-1, 1]) for (let k = 0; k < 14; k++) { const a = e * (2.02 + k * 0.045), h = 3.6 - k * 0.24; out.push(box(0.56, h, 0.6, Math.sin(a) * 11.2, 1.6 + h / 2, -Math.cos(a) * 11.2, w, -a)); }
    const gold = "#8f6a2c"; out.push(ball(0, 6.1, -10.9, 0.55, 0.8, 0.3, gold), ball(0, 7.05, -10.85, 0.28, 0.3, 0.3, gold), box(0.62, 0.8, 0.2, 0, 6.05, -10.55, "#b4282a"));
    for (const e of [-1, 1]) for (let k = 0; k < 6; k++) out.push(colored(new THREE.BoxGeometry(0.22, 2.1 - k * 0.16, 0.12).rotateZ(-e * (0.5 + k * 0.14)).translate(e * (0.62 + k * 0.17), 6.4 - k * 0.04, -10.85), gold));
    out.push(box(1.8, 0.3, 0.2, 0, 4.95, -10.7, "#efe9d6"));
    return { name: "Monpera", r: 21, far: 620, plaque: { lines: ["MONUMEN PERJUANGAN", "RAKYAT JAWA BARAT"], w: 5, h: 1.3, y: 2.5, z: 14 }, parts: [...out, box(5.4, 1.1, 0.5, 0, 2.1, 13.7, "#3b3a38")] };
  },
  // White tigers burst from a tapering four-legged tower with an octagonal crown, on a stepped octagon.
  "Taman Maung Bandung": () => {
    const w = "#dedcd4", out: G[] = [colored(new THREE.CylinderGeometry(4.6, 5, 0.4, 8).rotateY(Math.PI / 8).translate(0, 0.2, 0), w), colored(new THREE.CylinderGeometry(4.64, 4.64, 0.1, 8).rotateY(Math.PI / 8).translate(0, 0.4, 0), "#c98a2c"), colored(new THREE.CylinderGeometry(3.5, 3.8, 0.4, 8).rotateY(Math.PI / 8).translate(0, 0.62, 0), w), colored(new THREE.CylinderGeometry(3.54, 3.54, 0.1, 8).rotateY(Math.PI / 8).translate(0, 0.82, 0), "#c98a2c"), box(2.5, 1.3, 2.5, 0, 1.5, 0, w)];
    for (const a of [-1, 1]) for (const b of [-1, 1]) out.push(...limb([a * 1.05, 2, b * 1.05], [a * 0.55, 7.6, b * 0.55], 0.26, 0.19, w, 1));
    ["#2f6fe0", "#e0b02c", "#c8322c", "#2f9e57"].forEach((c, i) => { const a = i * Math.PI / 2; for (let k = 0; k < 4; k++) out.push(box(1.2 - k * 0.16, 1.1, 0.07, Math.sin(a) * (0.86 - k * 0.1), 2.8 + k * 1.18, Math.cos(a) * (0.86 - k * 0.1), k % 2 ? c : "#f0e6c8", a)); });
    out.push(colored(new THREE.CylinderGeometry(1.15, 1.0, 1.1, 8).rotateY(Math.PI / 8).translate(0, 8.15, 0), w), colored(new THREE.CylinderGeometry(1.35, 1.35, 0.16, 8).rotateY(Math.PI / 8).translate(0, 8.76, 0), "#c98a2c"), colored(new THREE.ConeGeometry(1.1, 0.7, 8).rotateY(Math.PI / 8).translate(0, 9.18, 0), w));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; out.push(colored(new THREE.CircleGeometry(0.4, 20).translate(0, 8.15, 1.1).rotateY(a), "#fffdf4"), box(0.05, 0.3, 0.02, Math.sin(a) * 1.13, 8.25, Math.cos(a) * 1.13, "#1b1c1e", a)); }
    // One leaping tiger, then turned to each side.
    const maung = (): G[] => {
      const t: G[] = [ball(0, 0, 1.0, 0.36, 0.42, 0.85, w), ball(0, 0.16, 1.75, 0.38, 0.42, 0.42, w), ball(0, 0.42, 2.3, 0.28, 0.27, 0.28, w), ball(0, 0.33, 2.55, 0.17, 0.14, 0.16, w), ball(0, 0.24, 2.56, 0.12, 0.05, 0.13, "#b2453c"), ball(0, 0.4, 2.7, 0.05, 0.035, 0.03, "#3a3733"), ...limb([0, 0.05, 0.3], [0, 0.75, -0.25], 0.06, 0.04, w, 1)];
      for (const s of [-1, 1]) {
        t.push(...limb([s * 0.24, 0.02, 1.9], [s * 0.28, -0.1, 2.5], 0.14, 0.1, w), ...limb([s * 0.28, -0.1, 2.5], [s * 0.26, -0.28, 2.95], 0.1, 0.08, w), ball(s * 0.26, -0.3, 3.02, 0.1, 0.08, 0.13, w), ...limb([s * 0.24, -0.1, 0.5], [s * 0.3, -0.62, 0.65], 0.19, 0.11, w), ...limb([s * 0.3, -0.62, 0.65], [s * 0.3, -1.05, 0.3], 0.1, 0.08, w), colored(new THREE.ConeGeometry(0.09, 0.15, 8).translate(s * 0.17, 0.68, 2.22), w), ball(s * 0.11, 0.48, 2.54, 0.03, 0.03, 0.02, "#2b2a28"));
        for (let k = 0; k < 6; k++) t.push(colored(new THREE.TorusGeometry(0.37, 0.022, 4, 10, 1.1).rotateZ(s > 0 ? -0.2 : 2.24).scale(1, 1.12, 1).translate(0, 0.02, 0.45 + k * 0.26), "#3b3833"));
      }
      return t;
    };
    for (const a of [Math.PI / 2, -Math.PI / 2, 0]) out.push(...maung().map(g => g.scale(1.1, 1.1, 1.1).rotateX(-0.16).translate(0, a ? 3.7 : 5.1, 0.35).rotateY(a)));
    return { name: "Maung Bandung", r: 4, far: 420, plaque: { lines: ["MAUNG BANDUNG"], w: 2, h: 0.55, y: 1.5, z: 1.28 }, parts: out };
  },
};

/** Granite plaque with gilded letters. */
export function plaqueMesh(p: NonNullable<Monument["plaque"]>) {
  const H = Math.round(512 * p.h / p.w), map = canvasTex(512, H, g => {
    g.fillStyle = "#26282a"; g.fillRect(0, 0, 512, H); g.strokeStyle = "#a98b4a"; g.lineWidth = 5; g.strokeRect(9, 9, 494, H - 18); g.fillStyle = "#e6c97c"; g.textAlign = "center"; g.textBaseline = "middle";
    p.lines.forEach((t, i) => { g.font = `${i ? 600 : 800} ${Math.round(H / (p.lines.length * (i ? 2.3 : 1.9)))}px Georgia, serif`; g.fillText(t, 256, H * (i + 0.5) / p.lines.length * 0.86 + H * 0.07, 460); });
  }, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshStandardMaterial({ map, roughness: 0.4 })); m.position.set(0, p.y, p.z + 0.02); m.rotation.x = p.tilt ?? 0; return m;
}
export const monumentMesh = (m: Monument, mat: THREE.Material) => { const g = new THREE.Group(), body = new THREE.Mesh(merge(m.parts), mat); body.castShadow = body.receiveShadow = true; g.add(body); if (m.plaque) g.add(plaqueMesh(m.plaque)); return g; };
