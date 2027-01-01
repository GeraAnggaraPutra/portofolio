import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The ghost cosplayers of Jl. Asia Afrika, after photographs: face paint, hooded robes, long wigs and props.
 * Each costume is one merged, vertex-coloured mesh about 1.8 m tall, facing +z, standing on y = 0.
 */
export type GhostKind = "pocong" | "pocongHitam" | "kuntilanak" | "kuntiMerah" | "genderuwo" | "setanMerah" | "suster" | "biarawati" | "tuyul" | "leak" | "zombi" | "noni";
export const GHOSTS: GhostKind[] = ["pocong", "kuntilanak", "setanMerah", "genderuwo", "pocongHitam", "kuntiMerah", "suster", "biarawati", "tuyul", "leak", "zombi", "noni"];

const tint = (g: THREE.BufferGeometry, c: string) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); return g.setAttribute("color", new THREE.BufferAttribute(a, 3)); };
const ball = (r: number, x: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1, seg = 12) => tint(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)).scale(sx, sy, sz).translate(x, y, z), c);
const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, rx = 0, rz = 0) => tint(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), c);
const bone = (r0: number, r1: number, a: number[], b: number[], c: string) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); return tint(new THREE.CylinderGeometry(r1, r0, d.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
/** Cloth hanging from [y, radius] rings, with folds that deepen towards the hem and a darker crease in each fold. */
function robe(rings: [number, number][], c: string, folds = 9, depth = 0.16, squash = 0.78, ragged = 0) {
  const seg = 54, pos: number[] = [], col: number[] = [], idx: number[] = [], base = new THREE.Color(c);
  rings.forEach(([y, r], j) => {
    const low = 1 - j / (rings.length - 1);
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, f = Math.sin(a * folds + Math.sin(a * 3) * 0.8), R = r * (1 + f * depth * low); pos.push(Math.cos(a) * R, y + (j === 0 ? Math.abs(Math.sin(a * folds * 1.7)) * ragged : 0), Math.sin(a) * R * squash); const k = 0.82 + 0.2 * f * low + 0.06; col.push(base.r * k, base.g * k, base.b * k); }
    if (j) for (let i = 0; i < seg; i++) { const p = (j - 1) * (seg + 1) + i, q = p + seg + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** A painted face: sunken eye sockets, staring eyes, nose, mouth and streaks. */
function face(o: THREE.BufferGeometry[], y: number, z: number, skin: string, eye: string, lips: string, sockets = "#15100f", grin = 0.07, r = 0.118) {
  o.push(ball(r, 0, y, z, skin, 0.9, 1.2, 0.98, 16), block(0.026, 0.05, 0.03, 0, y - 0.012, z + r * 0.97, skin, -0.25));
  for (const s of [-1, 1]) o.push(ball(0.036, s * 0.045, y + 0.026, z + r * 0.84, sockets, 1.15, 1, 0.5, 9), ball(0.014, s * 0.045, y + 0.026, z + r * 0.99, eye, 1, 1, 0.6, 8), block(0.05, 0.008, 0.01, s * 0.048, y + 0.068, z + r * 0.9, sockets, 0, s * -0.35), block(0.009, 0.075, 0.008, s * 0.048, y - 0.035, z + r * 0.9, sockets, -0.15));
  o.push(tint(new THREE.TorusGeometry(grin * 0.62, 0.011, 5, 12, Math.PI).rotateZ(Math.PI).scale(1, 0.55, 1).translate(0, y - 0.062, z + r * 0.86), lips), block(grin, 0.008, 0.012, 0, y - 0.064, z + r * 0.9, "#efe9dc"));
}
/** Dried blood running down cloth: thin uneven drips, not dots. */
function drips(o: THREE.BufferGeometry[], y: number, z: number, n: number, width: number, c = "#7a1013") {
  for (let i = 0; i < n; i++) { const x = (Math.sin(i * 5.3) * 0.5) * width, l = 0.08 + (Math.sin(i * 9.1) * 0.5 + 0.5) * 0.26; o.push(bone(0.011, 0.004, [x, y - (i % 3) * 0.03, z], [x * 1.06, y - l, z + 0.012], c)); }
}
/** Long straight hair: many narrow strands, some falling in front of the shoulders. */
function hair(o: THREE.BufferGeometry[], y: number, len: number, c: string, front = 5, z = 0) {
  o.push(ball(0.137, 0, y + 0.035, z - 0.022, c, 0.96, 1.16, 1, 14));
  for (let i = 0; i < 26; i++) { const a = Math.PI * (0.96 + i / 25 * 1.08), w = Math.sin(i * 7.3) * 0.5 + 0.5, x = Math.cos(a) * 0.14, zz = z + Math.sin(a) * 0.125, l = len * (0.78 + w * 0.26); o.push(bone(0.019, 0.006, [x, y + 0.05, zz], [x * 1.5, y - l, zz * 1.25 - 0.05], c)); }
  for (let i = 0; i < front; i++) for (const s of [-1, 1]) { const x = s * (0.1 + i * 0.011); o.push(bone(0.016, 0.006, [x, y + 0.09, z + 0.06 - i * 0.012], [s * (0.13 + i * 0.03), y - len * (0.55 + (i % 3) * 0.12), z + 0.17 - i * 0.02], c)); }
}
/** Arms from the shoulders; `reach` 0 hangs, 1 stretches out to scare. Long nails included. */
function arms(o: THREE.BufferGeometry[], y: number, sleeve: string, skin: string, reach: number, nails = "#14100f", wide = 0.075) {
  for (const s of [-1, 1]) {
    const sh = [s * 0.2, y, 0], el = [s * (0.33 - reach * 0.05), y - 0.24 + reach * 0.1, 0.06 + reach * 0.16], ha = [s * (0.3 - reach * 0.06), y - 0.42 + reach * 0.4, 0.16 + reach * 0.32];
    o.push(bone(0.062, wide, sh, el, sleeve), bone(wide, wide * 1.35, el, [(el[0] + ha[0]) / 2, (el[1] + ha[1]) / 2, (el[2] + ha[2]) / 2], sleeve), bone(0.034, 0.027, el, ha, skin), ball(0.037, ha[0], ha[1], ha[2], skin, 1, 0.8, 1.1, 8));
    for (let k = -1.5; k <= 1.5; k++) { const tip = [ha[0] + k * 0.021, ha[1] - 0.035 + reach * 0.03, ha[2] + 0.085]; o.push(bone(0.0095, 0.007, [ha[0] + k * 0.016, ha[1], ha[2] + 0.02], tip, skin), bone(0.006, 0.001, tip, [tip[0], tip[1] - 0.02, tip[2] + 0.045], nails)); }
  }
}
const gown: [number, number][] = [[0.03, 0.4], [0.3, 0.34], [0.7, 0.27], [1.0, 0.205], [1.22, 0.215], [1.4, 0.19], [1.48, 0.08]];

function pocong(o: THREE.BufferGeometry[], cloth: string, skin: string) {
  o.push(robe([[0.02, 0.2], [0.14, 0.17], [0.2, 0.23], [0.7, 0.265], [1.15, 0.27], [1.38, 0.235], [1.52, 0.19], [1.7, 0.185], [1.86, 0.14], [1.95, 0.05]], cloth, 7, 0.07, 0.82));
  // The shroud is tied at the feet, waist and crown, and opens around the face.
  for (const [y, r] of [[0.15, 0.185], [0.86, 0.285], [1.93, 0.075]]) o.push(tint(new THREE.TorusGeometry(r, 0.014, 5, 22).rotateX(Math.PI / 2).scale(1, 1, 0.84).translate(0, y, 0), "#b9b09a"));
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; o.push(bone(0.03, 0.045, [Math.cos(a) * 0.03, 1.93, Math.sin(a) * 0.03], [Math.cos(a) * 0.1, 2.1, Math.sin(a) * 0.1], cloth)); }
  o.push(tint(new THREE.TorusGeometry(0.125, 0.03, 7, 20).scale(0.9, 1.2, 1).translate(0, 1.66, 0.115), cloth)); face(o, 1.66, 0.055, skin, "#e7e2d2", "#2a1513", "#120d0c", 0.06, 0.11);
  for (const s of [-1, 1]) o.push(ball(0.016, s * 0.022, 1.64, 0.175, "#e9e6dc", 1, 0.8, 0.8, 7)); // cotton in the nostrils
  for (let i = 0; i < 7; i++) o.push(ball(0.05 + (i % 3) * 0.02, Math.sin(i * 2.4) * 0.16, 0.35 + i * 0.16, 0.2 + Math.cos(i) * 0.02, "#a08a66", 1, 0.5, 0.14, 7)); // grave soil
}
const BUILD: Record<GhostKind, (o: THREE.BufferGeometry[]) => void> = {
  pocong: o => pocong(o, "#efece2", "#8b948b"),
  pocongHitam: o => { pocong(o, "#dcd6c6", "#2c2a2a"); o.push(ball(0.03, -0.05, 1.68, 0.17, "#d8261c", 1, 1, 0.5, 8)); },
  kuntilanak: o => { o.push(robe(gown, "#f1eee6", 10, 0.2, 0.8, 0.09)); arms(o, 1.38, "#f1eee6", "#d9ddd6", 0.75); face(o, 1.62, 0.02, "#e9ece6", "#111111", "#a11216", "#1b1516", 0.085); hair(o, 1.64, 0.95, "#0f0c0c", 6); drips(o, 1.36, 0.16, 9, 0.24); },
  kuntiMerah: o => { o.push(robe(gown, "#a3121b", 11, 0.2, 0.8, 0.05)); arms(o, 1.38, "#a3121b", "#cfd6cb", 0.35); face(o, 1.62, 0.02, "#dfe5da", "#c81e1e", "#5d0a0d"); hair(o, 1.64, 0.85, "#15100f", 5); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI; o.push(ball(0.032, Math.cos(a) * 0.14, 1.76 + Math.sin(a) * 0.05, 0.03 + Math.sin(a) * 0.03, i % 2 ? "#f4f1ea" : "#d42a35", 1, 1, 1, 7)); } },
  genderuwo: o => { // shaggy black giant
    o.push(ball(0.3, 0, 1.22, 0, "#16110f", 1.15, 1.35, 0.85, 14), ball(0.27, 0, 0.82, 0.02, "#1b1512", 1.05, 1, 0.9, 12));
    for (const s of [-1, 1]) o.push(bone(0.13, 0.1, [s * 0.14, 0.8, 0], [s * 0.17, 0.1, 0], "#16110f"), ball(0.11, s * 0.17, 0.07, 0.05, "#16110f", 1, 0.6, 1.5, 9), bone(0.12, 0.09, [s * 0.32, 1.48, 0], [s * 0.47, 1.05, 0.12], "#16110f"), bone(0.09, 0.07, [s * 0.47, 1.05, 0.12], [s * 0.38, 0.72, 0.3], "#16110f"));
    for (let i = 0; i < 150; i++) { const a = i * 2.39996, y = 0.15 + (i / 150) * 1.6, r = y > 0.6 ? 0.33 - Math.abs(y - 1.2) * 0.1 : 0.24, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.85; o.push(bone(0.03, 0.003, [x, y + 0.06, z], [x * 1.2, y - 0.14, z * 1.25], i % 4 ? "#1d1613" : "#2f251f")); }
    face(o, 1.72, 0.1, "#4a3429", "#f2451d", "#7c1410", "#0d0908", 0.13, 0.15); o.push(ball(0.19, 0, 1.78, -0.03, "#16110f", 1.05, 1.1, 1, 12)); for (const s of [-1, 1]) o.push(bone(0.014, 0.002, [s * 0.045, 1.63, 0.245], [s * 0.05, 1.7, 0.27], "#f0ead9"));
  },
  setanMerah: o => { // hooded black robe, red horned face
    o.push(robe([[0.02, 0.43], [0.4, 0.36], [0.9, 0.28], [1.3, 0.25], [1.48, 0.2], [1.56, 0.12]], "#17161a", 10, 0.2, 0.82, 0.06), tint(new THREE.SphereGeometry(0.19, 18, 12, Math.PI * 0.75, Math.PI * 1.5).rotateY(Math.PI * -0.5 + Math.PI).scale(1, 1.2, 1).translate(0, 1.68, -0.02), "#1b1a1f")); arms(o, 1.42, "#17161a", "#a3231b", 0.9, "#0c0a0a", 0.1);
    face(o, 1.67, 0.035, "#b3221a", "#ffe14a", "#1c0605", "#260504", 0.1, 0.125); for (const s of [-1, 1]) { o.push(bone(0.04, 0.03, [s * 0.075, 1.77, 0.06], [s * 0.15, 1.89, 0.05], "#2a1512"), bone(0.03, 0.004, [s * 0.15, 1.89, 0.05], [s * 0.13, 2.04, 0.1], "#1a0d0b")); }
    o.push(tint(new THREE.CylinderGeometry(0.016, 0.016, 1.75, 7).translate(0.38, 0.9, 0.3), "#3b2a1c")); for (const x of [-0.09, 0, 0.09]) o.push(bone(0.014, 0.004, [0.38 + x, 1.76, 0.3], [0.38 + x * 0.9, 1.99, 0.3], "#8d9296")); o.push(block(0.2, 0.025, 0.025, 0.38, 1.76, 0.3, "#8d9296"));
  },
  suster: o => { o.push(robe([[0.42, 0.25], [0.7, 0.24], [0.98, 0.19], [1.2, 0.205], [1.4, 0.185], [1.48, 0.08]], "#e9ece8", 6, 0.08, 0.8)); for (const s of [-1, 1]) o.push(bone(0.06, 0.045, [s * 0.09, 0.5, 0], [s * 0.1, 0.06, 0.02], "#cdd5cd"), block(0.09, 0.07, 0.2, s * 0.1, 0.035, 0.05, "#f2f2ee")); arms(o, 1.38, "#e9ece8", "#cdd5cd", 0.55); face(o, 1.62, 0.02, "#dfe5dd", "#1a1a1a", "#8d1519"); hair(o, 1.64, 0.42, "#120e0d", 4); o.push(block(0.24, 0.09, 0.14, 0, 1.79, 0.03, "#f4f4f0"), block(0.07, 0.018, 0.01, 0, 1.79, 0.103, "#c81d23"), block(0.018, 0.07, 0.01, 0, 1.79, 0.103, "#c81d23")); drips(o, 1.38, 0.152, 14, 0.26); drips(o, 0.98, 0.178, 7, 0.3); },
  biarawati: o => { o.push(robe([[0.02, 0.4], [0.4, 0.34], [0.95, 0.24], [1.3, 0.23], [1.46, 0.18], [1.52, 0.09]], "#121215", 9, 0.14, 0.82), robe([[1.0, 0.33], [1.35, 0.25], [1.6, 0.185], [1.8, 0.16], [1.86, 0.05]], "#17171b", 5, 0.05, 0.86)); arms(o, 1.38, "#121215", "#d4dad2", 0.1, "#1a1a1a", 0.1); o.push(tint(new THREE.TorusGeometry(0.125, 0.026, 7, 20).scale(0.92, 1.2, 1).translate(0, 1.64, 0.1), "#eeece5"), tint(new THREE.SphereGeometry(0.2, 14, 6, 0, Math.PI, 0, Math.PI * 0.5).scale(1, 0.7, 0.55).rotateX(0.35).translate(0, 1.33, 0.09), "#eeece5")); face(o, 1.64, 0.045, "#e1e5dd", "#f0d21c", "#0f0b0b", "#0d0a0a", 0.075, 0.113); o.push(block(0.022, 0.15, 0.014, 0, 1.15, 0.235, "#a8872f"), block(0.085, 0.022, 0.014, 0, 1.185, 0.235, "#a8872f")); },
  tuyul: o => { for (const s of [-1, 1]) o.push(bone(0.055, 0.045, [s * 0.065, 0.46, 0], [s * 0.08, 0.05, 0.02], "#9fb39a"), ball(0.05, s * 0.08, 0.03, 0.05, "#9fb39a", 0.9, 0.6, 1.5, 8), bone(0.042, 0.03, [s * 0.14, 0.82, 0], [s * 0.24, 0.66, 0.16], "#9fb39a"), ball(0.036, s * 0.24, 0.66, 0.16, "#9fb39a")); o.push(ball(0.15, 0, 0.68, 0, "#a9bca3", 1, 1.25, 0.85), ball(0.155, 0, 0.47, 0, "#f1eee4", 1.02, 0.62, 0.95)); face(o, 1.02, 0.02, "#b3c6ac", "#1a1a1a", "#4b1f1c", "#39453a", 0.09, 0.165); for (const s of [-1, 1]) o.push(ball(0.05, s * 0.155, 1.0, 0, "#b3c6ac", 0.4, 1.2, 0.8, 8)); o.push(ball(0.09, 0.28, 0.6, 0.2, "#7a5a2c", 1, 1.1, 1, 9)); },
  leak: o => { // Balinese mask: bulging eyes, fangs, long tongue, white mane
    o.push(robe([[0.05, 0.36], [0.5, 0.3], [1.0, 0.24], [1.36, 0.22], [1.48, 0.1]], "#e8e3d3", 12, 0.16, 0.85, 0.05)); for (let i = 0; i < 6; i++) o.push(tint(new THREE.TorusGeometry(0.31 - i * 0.02, 0.018, 5, 24).rotateX(Math.PI / 2).scale(1, 1, 0.85).translate(0, 0.42 + i * 0.15, 0), i % 2 ? "#151313" : "#b3201a")); arms(o, 1.38, "#151313", "#d9c7a0", 0.95, "#e9e2cc", 0.085);
    o.push(ball(0.16, 0, 1.68, 0.03, "#a51f19", 1.05, 1.1, 1, 16)); for (const s of [-1, 1]) o.push(ball(0.052, s * 0.065, 1.72, 0.155, "#f5f1e4", 1, 1, 0.8, 10), ball(0.022, s * 0.065, 1.72, 0.2, "#101010", 1, 1, 0.5, 8), bone(0.014, 0.002, [s * 0.065, 1.6, 0.17], [s * 0.09, 1.7, 0.21], "#f5f1e4"), ball(0.05, s * 0.18, 1.7, 0, "#d9a92a", 0.4, 1.3, 0.9, 8)); o.push(block(0.15, 0.03, 0.03, 0, 1.6, 0.17, "#f5f1e4"), ball(0.035, 0, 1.68, 0.19, "#d9a92a")); o.push(bone(0.035, 0.026, [0, 1.585, 0.17], [0, 1.28, 0.25], "#d3262a"));
    for (let i = 0; i < 60; i++) { const a = Math.PI * (0.9 + i / 59 * 1.2), y = 1.84 - (i % 5) * 0.05; o.push(bone(0.018, 0.005, [Math.cos(a) * 0.13, y, Math.sin(a) * 0.12], [Math.cos(a) * 0.34, y - 0.5 - (i % 4) * 0.12, Math.sin(a) * 0.28], i % 3 ? "#e9e6da" : "#bdb7a4")); } o.push(tint(new THREE.ConeGeometry(0.1, 0.16, 8).translate(0, 1.92, 0), "#d9a92a"));
  },
  zombi: o => { for (const s of [-1, 1]) o.push(bone(0.085, 0.07, [s * 0.09, 0.85, 0], [s * 0.11, 0.08, s * 0.05], "#39404a"), block(0.1, 0.08, 0.25, s * 0.11, 0.04, 0.05 + s * 0.05, "#1b1a19")); o.push(tint(new THREE.CapsuleGeometry(0.19, 0.34, 4, 12).scale(1.1, 1, 0.75).translate(0, 1.15, 0), "#7b7466"), block(0.09, 0.4, 0.01, 0.02, 1.18, 0.148, "#7e1a17")); arms(o, 1.38, "#7b7466", "#7f9a72", 1, "#2c331f", 0.06); face(o, 1.62, 0.03, "#86a177", "#f3eecb", "#5d1311", "#272c1f", 0.1); o.push(ball(0.13, 0, 1.68, -0.02, "#2a241c", 1, 1.05, 1)); drips(o, 1.36, 0.143, 12, 0.26); },
  noni: o => { // the "Noni Belanda": ivory colonial gown, wide hat and parasol
    o.push(robe([[0.02, 0.5], [0.35, 0.42], [0.75, 0.29], [1.0, 0.17], [1.22, 0.2], [1.4, 0.18], [1.49, 0.08]], "#efe4d0", 14, 0.13, 0.95)); for (let i = 0; i < 3; i++) o.push(tint(new THREE.TorusGeometry(0.47 - i * 0.085, 0.022, 5, 34).rotateX(Math.PI / 2).scale(1, 1, 0.95).translate(0, 0.16 + i * 0.27, 0), "#d9b9a7")); arms(o, 1.38, "#efe4d0", "#dfe3da", 0.5, "#7d1b22", 0.07); face(o, 1.62, 0.02, "#e8ebe4", "#35639c", "#8e1a22"); hair(o, 1.64, 0.3, "#c79a4a", 3);
    o.push(tint(new THREE.CylinderGeometry(0.3, 0.31, 0.02, 28).rotateX(0.1).translate(0, 1.78, 0), "#f2e9d8"), tint(new THREE.CylinderGeometry(0.13, 0.145, 0.11, 18).translate(0, 1.84, -0.01), "#f2e9d8"), tint(new THREE.TorusGeometry(0.143, 0.017, 5, 20).rotateX(Math.PI / 2).translate(0, 1.805, -0.01), "#9a2832"));
    o.push(bone(0.011, 0.011, [0.28, 1.12, 0.3], [0.42, 2.12, 0.1], "#5b3f28"), tint(new THREE.ConeGeometry(0.5, 0.24, 12, 1, true).rotateZ(-0.16).translate(0.43, 2.1, 0.1), "#ead6c4"));
  },
};
export function ghostGeometry(kind: GhostKind) {
  const out: THREE.BufferGeometry[] = []; BUILD[kind](out);
  const flat = out.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "color"].includes(a)) n.deleteAttribute(a); return n; });
  const geo = mergeGeometries(flat)!; flat.forEach(g => g.dispose()); return geo;
}
