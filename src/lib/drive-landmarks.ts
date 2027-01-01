import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Landmarks of Jl. Asia Afrika, modelled from photographs: the JPO footbridge and the ALUN ALUN BANDUNG letters. */

/**
 * The quotes on the two inner walls of the JPO, as painted: black serif on white marble.
 * `south` is the wall on the Alun-alun side of the road, `north` the one opposite. Edit the lines here to change the walls.
 */
export const JPO_WALLS = {
  north: { lines: ["“Dan Bandung bagiku bukan cuma masalah geografis,", "lebih jauh dari itu melibatkan perasaan, yang bersamaku ketika sunyi”"], by: "– Pidi Baiq" },
  south: { lines: ["“Bumi Pasundan lahir ketika Tuhan sedang tersenyum”"], by: "– M.A.W. Brouwer" },
} as const;
export type JpoSide = keyof typeof JPO_WALLS;

/** Inner wall distance from the centre line, clear height under the deck and half the bridge's width along the road. */
export const JPO = { wall: 9.25, clear: 5.5, half: 6.2, tower: 4.3 };

const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
};
const noise = (i: number) => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
const join = (parts: THREE.BufferGeometry[]) => {
  const flat = parts.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(a)) n.deleteAttribute(a); return n; });
  const m = mergeGeometries(flat)!; flat.forEach(g => g.dispose()); parts.forEach(g => g.dispose()); return m;
};
/** Box whose texture is laid in metres, so marble slabs keep one size everywhere. */
const slab = (w: number, h: number, d: number, x: number, y: number, z: number, scale = 3.2) => {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv as THREE.BufferAttribute, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [su, sv] = size[i >> 2]; uv.setXY(i, uv.getX(i) * su / scale, uv.getY(i) * sv / scale + (y - h / 2) / scale); }
  return g.translate(x, y, z);
};
const archShape = (w: number, h: number) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI); s.lineTo(-r, 0); return s; };
/** Arch-shaped frame standing proud of a wall. */
const archFrame = (w: number, h: number, t: number, depth: number, sill = false) => {
  const r = w / 2; let s: THREE.Shape;
  if (sill) { s = archShape(w + t * 2, h + t); const hole = new THREE.Path(); hole.moveTo(-r, t); hole.lineTo(-r, h - r); hole.absarc(0, h - r, r, Math.PI, 0, true); hole.lineTo(r, t); hole.lineTo(-r, t); s.holes.push(hole); }
  else { const R = r + t; s = new THREE.Shape(); s.moveTo(r, 0); s.lineTo(R, 0); s.lineTo(R, h - r); s.absarc(0, h - r, R, 0, Math.PI, false); s.lineTo(-R, 0); s.lineTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, Math.PI, 0, true); s.lineTo(r, 0); }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 });
};
const archFill = (w: number, h: number) => { const g = new THREE.ShapeGeometry(archShape(w, h), 12), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / w + 0.5, uv.getY(i) / h); return g; };

/**
 * JPO Asia Afrika. Local frame: z runs along the road, +x is the Alun-alun (south) side, origin on the centre line.
 * A heavy marble-clad span between two towers, each with an arched portal, yellow-green glass and stone lanterns;
 * arched dormers and white railings above; and the two walls with the quotes facing the road.
 */
export function createJpo() {
  const group = new THREE.Group(), { wall, clear, half, tower } = JPO, top = 10.7;
  const marble = tex(512, 512, g => {
    g.fillStyle = "#e9e8e4"; g.fillRect(0, 0, 512, 512);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const v = 224 + Math.floor(noise(i * 7 + j * 13 + 1) * 20); g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(i * 256, j * 170.7, 256, 171); }
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(130,128,122,${0.04 + noise(i) * 0.09})`; g.lineWidth = 1 + noise(i + 9) * 3; g.beginPath(); const x = noise(i + 20) * 512, y = noise(i + 40) * 512; g.moveTo(x, y); g.bezierCurveTo(x + 40, y + 30, x + 20, y + 80, x + noise(i) * 90 - 30, y + 110); g.stroke(); }
    g.strokeStyle = "#8f8d87"; g.lineWidth = 3; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(i * 256 + 1, 0); g.lineTo(i * 256 + 1, 512); g.stroke(); } for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(0, j * 170.7 + 1); g.lineTo(512, j * 170.7 + 1); g.stroke(); }
  }, true);
  const stone = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.55, emissive: 0xffdfae, emissiveIntensity: 0 });
  // The fascia of the span is weathered: rain streaks run down from the railing.
  const fasciaTex = tex(1024, 128, g => { g.fillStyle = "#dedbd0"; g.fillRect(0, 0, 1024, 128); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(110,100,74,${0.05 + noise(i) * 0.13})`; g.fillRect(noise(i + 50) * 1024, 0, 2 + noise(i + 3) * 9, 30 + noise(i + 77) * 98); } g.fillStyle = "#8f8d87"; for (let i = 0; i < 12; i++) g.fillRect(i * 86, 0, 2, 128); });
  const fascia = new THREE.MeshStandardMaterial({ map: fasciaTex, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2126, roughness: 0.35 }), iron = new THREE.MeshStandardMaterial({ color: 0x24282a, roughness: 0.6, metalness: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xf1e7cf, emissive: 0xffc778, emissiveIntensity: 0.1 }), roofMat = new THREE.MeshStandardMaterial({ color: 0xa3402c, roughness: 0.85 });
  const S: THREE.BufferGeometry[] = [], D: THREE.BufferGeometry[] = [], I: THREE.BufferGeometry[] = [], G: THREE.BufferGeometry[] = [], glass: THREE.BufferGeometry[] = [];

  // Towers, with base course, string courses and a stepped parapet.
  for (const s of [-1, 1]) {
    const cx = s * (wall + tower / 2);
    S.push(slab(tower, top, half * 2, cx, top / 2, 0), slab(tower + 0.3, 0.55, half * 2 + 0.3, cx, 0.27, 0), slab(tower + 0.36, 0.28, half * 2 + 0.36, cx, 6.95, 0), slab(tower + 0.4, 0.3, half * 2 + 0.4, cx, top, 0));
    for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || z) S.push(slab(x && z ? 1.25 : 0.95, x && z ? 1.05 : 0.6, x && z ? 1.25 : 0.95, cx + x * (tower / 2 - 0.55), top + (x && z ? 0.66 : 0.44), z * (half - 0.6)));
    for (const f of [-1, 1]) {
      const place = (g: THREE.BufferGeometry, x: number, y: number, out: number) => (f < 0 ? g.rotateY(Math.PI) : g).translate(cx + x, y, f * (half + out));
      S.push(place(archFrame(2.35, 6.05, 0.34, 0.3), 0, 0, 0)); glass.push(place(archFill(2.35, 6.05), 0, 0, 0.03));
      for (const x of [-1.15, 0, 1.15]) { S.push(place(archFrame(0.55, 1.45, 0.13, 0.12, true), x, 7.9, 0)); D.push(place(archFill(0.55, 1.45), x, 7.9, 0.03)); }
      // Lanterns on stone posts either side of the portal.
      for (const x of [-1.95, 1.95]) {
        const px = cx + x, pz = f * (half + 0.75);
        S.push(slab(0.72, 2.25, 0.72, px, 1.12, pz), slab(0.9, 0.16, 0.9, px, 2.3, pz));
        G.push(new THREE.CylinderGeometry(0.2, 0.25, 0.72, 6).translate(px, 2.86, pz)); I.push(new THREE.CylinderGeometry(0.04, 0.34, 0.26, 6).translate(px, 3.35, pz), new THREE.CylinderGeometry(0.3, 0.2, 0.12, 6).translate(px, 2.44, pz), new THREE.SphereGeometry(0.05, 6, 5).translate(px, 3.52, pz));
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; I.push(new THREE.BoxGeometry(0.035, 0.76, 0.035).translate(px + Math.cos(a) * 0.245, 2.86, pz + Math.sin(a) * 0.245)); }
      }
    }
  }
  // Gallery on the span: five eyebrow dormers a side, a red-tiled ridge behind the parapet.
  const gz = half - 1.35, gy = clear + 1.5;
  S.push(slab(wall * 2, top - gy - 0.5, gz * 2, 0, (gy + top - 0.5) / 2, 0), slab(wall * 2, 0.22, gz * 2 + 0.3, 0, top - 0.5, 0));
  const ridge = new THREE.CylinderGeometry(0.05, gz * 1.02, 0.9, 4).rotateY(Math.PI / 4).scale(wall / gz * 1.25, 1, 1.25).translate(0, top, 0);
  for (const f of [-1, 1]) for (let k = -2; k <= 2; k++) {
    const place = (g: THREE.BufferGeometry, out: number) => (f < 0 ? g.rotateY(Math.PI) : g).translate(k * 3.45, gy + 1.0, f * (gz + out));
    S.push(place(archFrame(1.75, 1.75, 0.22, 0.42), 0)); D.push(place(archFill(1.75, 1.75), 0.03));
    for (const x of [-0.43, 0.43]) S.push((f < 0 ? slab(0.74, 0.8, 0.05, 0, 0, 0).rotateY(Math.PI) : slab(0.74, 0.8, 0.05, 0, 0, 0)).translate(k * 3.45 + x, gy + 1.42, f * (gz + 0.08)));
  }
  const add = (parts: THREE.BufferGeometry[], m: THREE.Material, cast = true) => { const mesh = new THREE.Mesh(join(parts), m); mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };
  add(S, stone); add(D, dark, false); add(I, iron); add(G, lampMat, false); add([ridge], roofMat);

  const span = new THREE.Mesh(new THREE.BoxGeometry(wall * 2, 1.5, half * 2 - 0.5).translate(0, clear + 0.75, 0), [fascia, fascia, stone, new THREE.MeshStandardMaterial({ map: tex(512, 512, g => { g.fillStyle = "#b9b8b3"; g.fillRect(0, 0, 512, 512); g.strokeStyle = "#7f7e79"; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke(); } }), roughness: 0.8 }), fascia, fascia]);
  span.castShadow = span.receiveShadow = true; group.add(span);
  // Floodlights in the soffit wash the walls at night.
  const floods: THREE.BufferGeometry[] = []; for (const s of [-1, 1]) for (const z of [-3.6, 0, 3.6]) floods.push(new THREE.BoxGeometry(0.34, 0.1, 0.24).translate(s * (wall - 1.3), clear - 0.06, z)); add(floods, lampMat, false);

  // White wrought-iron railing: balusters with scrolls, cut out of one texture.
  const rail = tex(1024, 128, g => {
    g.clearRect(0, 0, 1024, 128); g.strokeStyle = g.fillStyle = "#eceae4"; g.fillRect(0, 4, 1024, 12); g.fillRect(0, 108, 1024, 12);
    for (let i = 0; i < 16; i++) { const x = i * 64; g.fillRect(x + 2, 8, 8, 112); g.lineWidth = 6; g.beginPath(); g.arc(x + 36, 46, 15, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + 36, 62); g.bezierCurveTo(x + 14, 74, x + 18, 102, x + 36, 104); g.bezierCurveTo(x + 54, 102, x + 58, 74, x + 36, 62); g.stroke(); g.fillRect(x + 33, 16, 6, 16); }
  }, true);
  rail.repeat.set(2, 1);
  const railMat = new THREE.MeshStandardMaterial({ map: rail, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6 });
  for (const f of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wall * 2, 1.0), railMat); m.position.set(0, clear + 1.98, f * (half - 0.34)); m.castShadow = true; group.add(m); }

  // Portal infill: dark doorway, grille, and the yellow-over-green glass that hangs in both arches.
  const portal = tex(256, 660, g => {
    g.fillStyle = "#12171b"; g.fillRect(0, 0, 256, 660); g.fillStyle = "#2b3238"; for (let i = 0; i < 9; i++) g.fillRect(i * 30 + 6, 0, 4, 390);
    g.fillStyle = "#e9c62a"; g.fillRect(26, 120, 204, 92); g.fillStyle = "#1d9a54"; g.beginPath(); g.moveTo(26, 212); for (let i = 0; i < 4; i++) g.quadraticCurveTo(26 + i * 51 + 25, 262, 26 + (i + 1) * 51, 212); g.fill(); g.fillStyle = "#f4de72"; g.fillRect(26, 120, 204, 12);
    g.strokeStyle = "#5d666c"; g.lineWidth = 5; g.beginPath(); g.ellipse(128, 306, 62, 40, 0, 0, 7); g.stroke(); for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(128 + i * 22, 270); g.lineTo(128 + i * 22, 342); g.stroke(); }
    g.fillStyle = "#d9d7d0"; g.fillRect(0, 378, 256, 26); g.fillStyle = "#070809"; g.fillRect(18, 404, 220, 256); g.fillStyle = "#3c4247"; g.fillRect(150, 440, 60, 90);
  });
  const portalMat = new THREE.MeshStandardMaterial({ map: portal, emissiveMap: portal, emissive: 0xffffff, emissiveIntensity: 0.05, roughness: 0.4 });
  add(glass, portalMat, false);

  // The walls everyone stops for.
  const quotes: THREE.MeshStandardMaterial[] = [];
  for (const [side, s] of [["north", -1], ["south", 1]] as [JpoSide, number][]) {
    const { lines, by } = JPO_WALLS[side], width = half * 2 - 0.5, h = 2.7;
    const t = tex(2048, Math.round(2048 * h / width), g => {
      const W = g.canvas.width, H = g.canvas.height; g.clearRect(0, 0, W, H); g.fillStyle = "#15171a"; g.textBaseline = "alphabetic";
      const face = (px: number, style = "700") => `${style} ${px}px 'Bodoni MT', 'Bodoni 72', Didot, 'Playfair Display', Georgia, 'Times New Roman', serif`;
      let px = 130; g.font = face(px); const widest = Math.max(...lines.map(l => g.measureText(l).width)); px *= Math.min(1.05, W * 0.9 / widest); g.font = face(px);
      const left = W * 0.05, y0 = H * 0.5 - (lines.length - 1) * px * 0.62, right = left + Math.max(...lines.map(l => g.measureText(l).width));
      lines.forEach((l, i) => g.fillText(l, left, y0 + i * px * 1.3));
      g.textAlign = "right"; g.font = face(px * 0.5, "700 italic"); g.fillText(by, right, y0 + (lines.length - 1) * px * 1.3 + px * 0.95);
    });
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); quotes.push(m);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, h), m); mesh.position.set(s * (wall - 0.012), 3.15, 0); mesh.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; group.add(mesh);
  }
  return { group, night: (k: number) => { stone.emissiveIntensity = k * 0.11; lampMat.emissiveIntensity = 0.1 + k * 2.2; portalMat.emissiveIntensity = 0.05 + k * 0.5; } };
}

// ---------- ALUN ALUN BANDUNG ----------
const STROKES: Record<string, [number, number][][]> = {
  A: [[[0, 0], [0.5, 1]], [[1, 0], [0.5, 1]], [[0.2, 0.34], [0.8, 0.34]]], L: [[[0, 1], [0, 0], [0.9, 0]]], U: [[[0, 1], [0, 0.22], [0.25, 0], [0.75, 0], [1, 0.22], [1, 1]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]],
  B: [[[0, 0], [0, 1], [0.72, 1], [0.95, 0.84], [0.95, 0.66], [0.72, 0.53], [0, 0.53]], [[0.72, 0.53], [1, 0.38], [1, 0.16], [0.75, 0], [0, 0]]], D: [[[0, 0], [0, 1], [0.6, 1], [1, 0.72], [1, 0.28], [0.6, 0], [0, 0]]],
  G: [[[1, 0.8], [0.75, 1], [0.25, 1], [0, 0.75], [0, 0.25], [0.25, 0], [0.75, 0], [1, 0.25], [1, 0.46], [0.58, 0.46]]],
};
/** Chunky free-standing letters, centred on x, facing +z, standing on y = 0. */
export function blockLetters(text: string, height: number) {
  const w = height * 0.74, gap = height * 0.27, t = height * 0.19, depth = height * 0.24, parts: THREE.BufferGeometry[] = []; let x = 0;
  for (const ch of text) {
    if (ch === " ") { x += w * 0.75; continue; }
    for (const line of STROKES[ch] ?? []) for (let i = 1; i < line.length; i++) {
      const sx = w - t, sy = height - t, a = [x + t / 2 + line[i - 1][0] * sx, t / 2 + line[i - 1][1] * sy], b = [x + t / 2 + line[i][0] * sx, t / 2 + line[i][1] * sy], dx = b[0] - a[0], dy = b[1] - a[1];
      parts.push(new THREE.BoxGeometry(Math.hypot(dx, dy) + t * 0.98, t, depth).rotateZ(Math.atan2(dy, dx)).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0));
    }
    x += w + gap;
  }
  const g = join(parts); return { geometry: g.translate(-(x - gap) / 2, 0, 0), width: x - gap };
}
/** The sign in front of the Alun-alun: red ALUN ALUN, white BANDUNG, under the long flat bus-stop canopy. Faces +z. */
export function createAlunSign() {
  const group = new THREE.Group(), h = 2.55, red = blockLetters("ALUN ALUN", h), white = blockLetters("BANDUNG", h), space = 1.5, total = red.width + space + white.width;
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc8161d, roughness: 0.42, emissive: 0xff2a1c, emissiveIntensity: 0 }), whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.42, emissive: 0xfff3dc, emissiveIntensity: 0 });
  const put = (g: THREE.BufferGeometry, m: THREE.Material, x: number) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, 0.32, 0); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  put(red.geometry, redMat, -total / 2 + red.width / 2); put(white.geometry, whiteMat, total / 2 - white.width / 2);
  const grey = new THREE.MeshStandardMaterial({ color: 0x4b4f52, roughness: 0.6, metalness: 0.3 }), paving = new THREE.MeshStandardMaterial({ color: 0xa9a69f, roughness: 0.9 });
  const metal: THREE.BufferGeometry[] = [new THREE.BoxGeometry(total + 5, 0.2, 3.5).translate(0, 3.85, 0.9), new THREE.BoxGeometry(total + 5, 0.1, 0.16).translate(0, 3.7, 2.6)];
  for (let x = -total / 2 - 1.6; x <= total / 2 + 1.7; x += (total + 3.2) / 6) metal.push(new THREE.BoxGeometry(0.16, 3.7, 0.16).translate(x, 1.9, -0.75));
  const roof = new THREE.Mesh(join(metal), grey); roof.castShadow = roof.receiveShadow = true; group.add(roof);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(total + 5, 0.32, 3.6).translate(0, 0.16, 0.9), paving); ground.receiveShadow = true; group.add(ground);
  const benches: THREE.BufferGeometry[] = []; for (let i = -3; i <= 3; i++) benches.push(new THREE.BoxGeometry(2.1, 0.12, 0.5).translate(i * total / 7.4, 0.76, 1.75), new THREE.BoxGeometry(1.7, 0.4, 0.34).translate(i * total / 7.4, 0.52, 1.75)); const bench = new THREE.Mesh(join(benches), redMat); bench.castShadow = true; group.add(bench);
  return { group, width: total + 5, night: (k: number) => { redMat.emissiveIntensity = k * 0.75; whiteMat.emissiveIntensity = k * 0.55; } };
}
