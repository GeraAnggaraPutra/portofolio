import * as THREE from "three";
import { colored, merge } from "./three-kit";
import { isFlyover, type Way } from "./drive-city";

/**
 * Elevated roads for /drive, swept along their OpenStreetMap lines, and the cable-stayed span of Pasupati
 * (Jl. Layang Prof. Mochtar Kusumaatmadja): one pylon in the median east of the Cikapundung, ten cables to the
 * west and nine to the east, washed in changing colours after dark.
 */
type V3 = [number, number, number];
type Ctx = {
  asphalt: THREE.Material; paint: THREE.Material; mobile: boolean;
  /** Is there an ordinary street here? Piers keep off it. */
  street(x: number, z: number): boolean;
  add(mesh: THREE.Object3D, x: number, z: number, far: number): void;
};
type Point = { x: number; y: number; z: number; ux: number; uz: number; w: number; road: Way };

const CONCRETE = "#bdb9af", PALE = "#dcd8cd", STEEL = "#8b9297";

/** Quads gathered into one geometry. Faces are drawn from both sides, so winding only sets the normal. */
class Skin {
  p: number[] = []; uv: number[] = []; c: number[] = [];
  quad(a: V3, b: V3, c: V3, d: V3, tint?: THREE.Color, uv = 7) {
    for (const v of [a, b, c, a, c, d]) { this.p.push(...v); this.uv.push(v[0] / uv, v[2] / uv); if (tint) this.c.push(tint.r, tint.g, tint.b); }
  }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.c.length) g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); return g;
  }
}

/** What lies next to a deck edge: clear distance to the neighbouring deck, whether that deck covers this edge, and whether it runs the other way. */
type Side = { gap: number; covered: boolean; opposed: boolean };
const OPEN: Side = { gap: Infinity, covered: false, opposed: false };

export function createFlyovers(roads: Way[], ctx: Ctx) {
  const ways = roads.filter(r => isFlyover(r) && r.y), k4 = (p: number[]) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
  // Where one way carries on as another, both use the same heading, so their edges meet.
  const ends = new Map<string, { r: Way; ux: number; uz: number }[]>();
  for (const r of ways) for (const [i, j] of [[0, 1], [r.p.length - 1, r.p.length - 2]]) {
    const l = Math.hypot(r.p[j][0] - r.p[i][0], r.p[j][1] - r.p[i][1]) || 1, e = { r, ux: (r.p[j][0] - r.p[i][0]) / l, uz: (r.p[j][1] - r.p[i][1]) / l }, k = k4(r.p[i]), list = ends.get(k); if (list) list.push(e); else ends.set(k, [e]);
  }
  /** The line of each way, resampled every ~4 m so that edges open and close where they really do. */
  const points: Point[][] = ways.map(r => {
    const raw = r.p.map((p, i): Point => {
      const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      if (i === 0 || i === r.p.length - 1) {
        const s = i ? 1 : -1, on = (ends.get(k4(p)) ?? []).filter(e => e.r !== r).map(e => ({ x: e.ux * s, z: e.uz * s })).sort((m, n) => n.x * ux + n.z * uz - m.x * ux - m.z * uz)[0];
        if (on && on.x * ux + on.z * uz > 0.9) { const m = Math.hypot(ux + on.x, uz + on.z); ux = (ux + on.x) / m; uz = (uz + on.z) / m; }
      }
      return { x: p[0], y: r.y![i], z: p[1], ux, uz, w: r.w, road: r };
    });
    return raw.flatMap((a, i) => { const b = raw[i + 1]; return b ? [a, { ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, ux: (a.ux + b.ux) / 2, uz: (a.uz + b.uz) / 2 }] : [a]; });
  });
  const concrete = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  const grey = new THREE.Color(CONCRETE), pale = new THREE.Color(PALE), steel = new THREE.Color(STEEL), dark = new THREE.Color("#8f8b82"), joint = new THREE.Color("#2b2d30"), amber = new THREE.Color("#f0b21c"), ink = new THREE.Color("#1d1f22");
  /** Every deck crossed by the perpendicular through p, as [offset to the left(-) or right(+), road]. */
  const cells = new Map<string, [Point, Point][]>(), C = 30;
  for (const l of points) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], k = `${Math.floor((a.x + b.x) / 2 / C)},${Math.floor((a.z + b.z) / 2 / C)}`, c = cells.get(k); if (c) c.push([a, b]); else cells.set(k, [[a, b]]); }
  const beside = (p: Point): [Side, Side] => {
    const out: [Side, Side] = [OPEN, OPEN], i = Math.floor(p.x / C), j = Math.floor(p.z / C);
    for (let m = -1; m <= 1; m++) for (let n = -1; n <= 1; n++) for (const [a, b] of cells.get(`${i + m},${j + n}`) ?? []) {
      if (a.road === p.road || Math.abs((a.y + b.y) / 2 - p.y) > 1.3) continue;
      const da = (a.x - p.x) * p.ux + (a.z - p.z) * p.uz, db = (b.x - p.x) * p.ux + (b.z - p.z) * p.uz; if (da * db > 0 || da === db) continue;
      const t = da / (da - db), o = -(a.x + (b.x - a.x) * t - p.x) * p.uz + (a.z + (b.z - a.z) * t - p.z) * p.ux, cos = a.ux * p.ux + a.uz * p.uz, half = a.w / 2 / Math.max(0.5, Math.abs(cos));
      for (const s of [-1, 1]) {
        const covered = o * s - half < p.w / 2 + 0.3 && o * s + half > p.w / 2 + 0.05, gap = o * s - half - p.w / 2, k = s > 0 ? 1 : 0;
        if (covered || (o * s > 0 && gap > 0 && gap < out[k].gap)) out[k] = { gap: covered ? 0 : gap, covered: covered || out[k].covered, opposed: cos < 0 };
      }
    }
    return out;
  };
  const lamps: { x: number; y: number; z: number; ry: number }[] = [];
  const at = (p: Point, o: number, y: number): V3 => [p.x - p.uz * o, p.y + y, p.z + p.ux * o];
  const SPAN = 32, SPLIT = 1.6;

  for (const line of points) {
    const sides = line.map(beside);
    let run = 0;
    for (let from = 0; from < line.length - 1; from += 44) {
      const road = new Skin(), body = new Skin(), marks = new Skin(), solid: THREE.BufferGeometry[] = [], to = Math.min(line.length - 1, from + 44);
      for (let i = from; i < to; i++) {
        const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), hw = a.w / 2, y0 = a.y, y1 = b.y, mix = (t: number): Point => ({ ...a, x: a.x + (b.x - a.x) * t, y: y0 + (y1 - y0) * t, z: a.z + (b.z - a.z) * t });
        road.quad(at(a, -hw, 0.045), at(a, hw, 0.045), at(b, hw, 0.045), at(b, -hw, 0.045));
        for (const s of [-1, 1]) if (!sides[i][s > 0 ? 1 : 0].covered && !sides[i + 1][s > 0 ? 1 : 0].covered) { const o = s * (hw - 0.42); marks.quad(at(a, o - 0.07, 0.065), at(a, o + 0.07, 0.065), at(b, o + 0.07, 0.065), at(b, o - 0.07, 0.065)); }
        if (a.w > 6.5) for (let d = Math.ceil(run / 8) * 8 - 8 - run; d < len; d += 8) {
          const k = Math.max(0, d / len), e = Math.min(1, (d + 3) / len); if (e - k < 0.02) continue;
          marks.quad(at(mix(k), -0.07, 0.065), at(mix(k), 0.07, 0.065), at(mix(e), 0.07, 0.065), at(mix(e), -0.07, 0.065));
        }
        // Box girder; near the ground it turns into a retaining wall.
        const low = Math.min(y0, y1) < 4.2, foot = (p: Point, h: number) => (low ? -p.y - 0.05 : h);
        if (Math.max(y0, y1) > 0.25) {
          body.quad(at(a, -hw - 0.3, -0.02), at(a, hw + 0.3, -0.02), at(b, hw + 0.3, -0.02), at(b, -hw - 0.3, -0.02), grey);
          for (const s of [-1, 1]) {
            body.quad(at(a, s * (hw + 0.3), 0), at(b, s * (hw + 0.3), 0), at(b, s * (hw + 0.3), foot(b, -0.5)), at(a, s * (hw + 0.3), foot(a, -0.5)), grey);
            if (!low) body.quad(at(a, s * (hw + 0.3), -0.5), at(b, s * (hw + 0.3), -0.5), at(b, s * hw * 0.5, -1.75), at(a, s * hw * 0.5, -1.75), dark);
          }
          if (!low) body.quad(at(a, -hw * 0.5, -1.75), at(a, hw * 0.5, -1.75), at(b, hw * 0.5, -1.75), at(b, -hw * 0.5, -1.75), dark);
        }
        for (const s of [-1, 1]) {
          const k = s > 0 ? 1 : 0, A = sides[i][k], B = sides[i + 1][k], wall = (n: number) => n >= 0 && n < line.length - 1 && !sides[n][k].covered && !sides[n + 1][k].covered && Math.max(line[n].y, line[n + 1].y) >= 0.3;
          if (!wall(i)) continue; // decks that merge share their asphalt
          const inner = s * hw, outer = s * (hw + 0.3), gap = Math.min(A.gap, B.gap), twin = gap < 9 && (A.opposed || B.opposed), h = gap < 9 ? 0.78 : 0.95;
          body.quad(at(a, inner, 0), at(b, inner, 0), at(b, inner + s * 0.08, h), at(a, inner + s * 0.08, h), pale);
          body.quad(at(a, inner + s * 0.08, h), at(b, inner + s * 0.08, h), at(b, outer, h), at(a, outer, h), pale);
          body.quad(at(a, outer, h), at(b, outer, h), at(b, outer, 0), at(a, outer, 0), pale);
          // Square ends; the nose between a ramp and its deck carries a hazard board.
          for (const [n, p, dir] of [[i - 1, a, -1], [i + 1, b, 1]] as const) if (!wall(n)) {
            body.quad(at(p, inner, 0), at(p, outer, 0), at(p, outer, h), at(p, inner + s * 0.08, h), pale);
            const S = sides[dir < 0 ? i : i + 1][k], near = sides[Math.max(0, Math.min(line.length - 1, (dir < 0 ? i : i + 1) + dir))][k];
            if ((near.covered || S.covered) && !S.opposed && a.w < 7) for (let q = 0; q < 4; q++) { const n2 = { ...p, x: p.x + p.ux * dir * 0.06, z: p.z + p.uz * dir * 0.06 }; body.quad(at(n2, outer - s * 0.75, 0.5 + q * 0.24), at(n2, outer + s * 0.05, 0.5 + q * 0.24), at(n2, outer + s * 0.05, 0.74 + q * 0.24), at(n2, outer - s * 0.75, 0.74 + q * 0.24), q % 2 ? ink : amber); }
          }
          if (gap >= 9) for (const r of [1.18, 1.4]) body.quad(at(a, outer - s * 0.1, r), at(b, outer - s * 0.1, r), at(b, outer - s * 0.1, r + 0.06), at(a, outer - s * 0.1, r + 0.06), steel);
          // The strip between twin decks is a slab; each side carries half. A ramp keeps its slab only until it has really split off.
          const reach = twin ? 9 : SPLIT, ga = Math.min(A.gap, reach), gb = Math.min(B.gap, reach);
          if (Math.max(A.gap, B.gap) < (twin ? 9 : SPLIT + 0.4)) { const m = (g: number) => s * (hw + g / 2 + 0.05), t = twin ? 0.3 : -0.01; body.quad(at(a, outer, t), at(a, m(ga), t), at(b, m(gb), t), at(b, outer, t), grey); body.quad(at(a, outer, -0.9), at(a, m(ga), -0.9), at(b, m(gb), -0.9), at(b, outer, -0.9), dark); }
        }
        if (Math.floor(run / SPAN) !== Math.floor((run + len) / SPAN)) {
          if (y0 > 1) for (const e of [0, 0.34]) { const p = { ...a, x: a.x + a.ux * e, z: a.z + a.uz * e }, q = { ...a, x: a.x + a.ux * (e + 0.1), z: a.z + a.uz * (e + 0.1) }; body.quad(at(p, -hw, 0.06), at(p, hw, 0.06), at(q, hw, 0.06), at(q, -hw, 0.06), joint); } // expansion joint
          const side = sides[i][0].gap >= 9 && !sides[i][0].covered ? -1 : sides[i][1].gap >= 9 && !sides[i][1].covered ? 1 : 0;
          if (side && y0 > 0.6) { const [x, y, z] = at(a, side * (hw + 0.2), 0.9); lamps.push({ x, y, z, ry: Math.atan2(a.ux, a.uz) + side * Math.PI / 2 }); }
          const [sx, sz] = [a.x, a.z], span = /Mochtar/.test(a.road.n) && sx > -262 && sx < -106;
          if (y0 > 4.4 && !span && ![[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].some(([m, n]) => ctx.street(sx + m, sz + n))) {
            const ry = Math.atan2(a.ux, a.uz), h = y0 - 1.75;
            solid.push(colored(new THREE.BoxGeometry(2.1, h - 1.5, 1.5).rotateY(ry).translate(sx, (h - 1.5) / 2, sz), CONCRETE),
              colored(new THREE.CylinderGeometry(Math.SQRT1_2 * 1.9, Math.SQRT1_2, 1.5, 4).rotateY(Math.PI / 4).scale(hw * 0.62, 1, 1.6).rotateY(ry).translate(sx, h - 0.75, sz), PALE));
          }
        }
        run += len;
      }
      const mid = line[Math.min(line.length - 1, from + 22)], put = (g: THREE.BufferGeometry, m: THREE.Material, far: number, cast = false) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; ctx.add(mesh, mid.x, mid.z, far); };
      put(road.geometry(), ctx.asphalt, 1100); if (marks.p.length) put(marks.geometry(), ctx.paint, 420);
      if (body.p.length) put(body.geometry(), concrete, 1100, true);
      if (solid.length) put(merge(solid), concrete, 1100, true);
    }
  }

  // ---------- Pasupati's pylon and cables ----------
  const W = new THREE.Vector3(-268.3, heightNear(points, -268, -2109), -2109.2), E = new THREE.Vector3(-102.4, W.y, -2203), dir = E.clone().sub(W).normalize(), span = W.distanceTo(E);
  const foot = W.clone().addScaledVector(dir, span * 0.66), ry = Math.atan2(dir.x, dir.z), H = 46;
  const white = "#efede6", red = "#b5202a", legs: THREE.BufferGeometry[] = [], box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string) => colored(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  for (const s of [-1, 1]) {
    // Two slim blades that lean together, white below and red above, with pale edges all the way up.
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const y0 = i / steps * H, h = H / steps, k = (i + 0.5) / steps, x = s * (1.75 - k * 0.85), d = 3.6 - k * 1.5, c = k > 0.45 ? red : white;
      legs.push(box(0.95, h + 0.02, d - 0.5, x, y0 + h / 2, 0, white)); if (c === red) for (const e of [-1, 1]) legs.push(box(0.56, h + 0.02, 0.1, x, y0 + h / 2, e * (d / 2 + 0.02), red), box(0.06, h + 0.02, d * 0.62, x + e * 0.48, y0 + h / 2, 0, red)); for (const e of [-1, 1]) legs.push(box(1.0, h + 0.02, 0.3, x, y0 + h / 2, e * (d / 2 - 0.15), white));
    }
    legs.push(box(1.3, foot.y + 1, 4.2, s * 1.85, -foot.y / 2 - 0.5, 0, CONCRETE));
  }
  for (const y of [9, 20, 29, 37, H - 0.5]) legs.push(box(2.6, 1, 1.5, 0, y, 0, white));
  legs.push(box(7.4, 1.4, 6, 0, -1.4, 0, CONCRETE));
  const pylonMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: new THREE.Color("#000"), emissiveIntensity: 1 });
  const pylon = new THREE.Mesh(merge(legs), pylonMat); pylon.castShadow = true; pylon.position.copy(foot); pylon.rotation.y = ry; ctx.add(pylon, foot.x, foot.z, 2600);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: "#ff2a1c", toneMapped: false })); beacon.position.copy(foot).setY(foot.y + H + 0.6); ctx.add(beacon, foot.x, foot.z, 2600);
  const stays: { from: THREE.Vector3; to: THREE.Vector3; order: number }[] = [];
  const fan = (n: number, sign: number, first: number, reach: number) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), d = sign * (first + (reach - first) * k); stays.push({ from: foot.clone().addScaledVector(dir, sign * 0.9).setY(foot.y + 17 + k * 26), to: foot.clone().addScaledVector(dir, d).setY(foot.y + 0.3), order: i }); } };
  fan(10, -1, 11, span * 0.645); fan(9, 1, 7, span * 0.325);
  const cableMat = new THREE.MeshBasicMaterial(), cables = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, ctx.mobile ? 4 : 6, 1, true), cableMat, stays.length * 2);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), across = new THREE.Vector3(-dir.z, 0, dir.x);
  stays.forEach(({ from, to }, i) => [-1, 1].forEach((s, j) => {
    const a = from.clone().addScaledVector(across, s * 0.28), b = to.clone().addScaledVector(across, s * 0.28), v = b.clone().sub(a), l = v.length();
    cables.setMatrixAt(i * 2 + j, m.compose(a.add(b).multiplyScalar(0.5), q.setFromUnitVectors(up, v.normalize()), new THREE.Vector3(0.085, l, 0.085)));
  }));
  cables.computeBoundingSphere(); ctx.add(cables, foot.x, foot.z, 2600);
  const anchors = new THREE.Mesh(merge(stays.map(({ to }) => colored(new THREE.BoxGeometry(1, 0.7, 1.3).rotateY(ry).translate(to.x, to.y, to.z), PALE))), concrete); ctx.add(anchors, foot.x, foot.z, 500);

  const SHOW = ["#ff2fb0", "#8a3dff", "#2f6bff", "#18d3ff", "#2fe07a", "#ffc12e", "#ff3b2e"].map(c => new THREE.Color(c)), day = new THREE.Color("#e4e4e0"), c = new THREE.Color();
  const wash = (t: number) => { const k = ((t / 7) % SHOW.length + SHOW.length) % SHOW.length, i = Math.floor(k), f = THREE.MathUtils.smoothstep(k - i, 0.55, 1); return c.copy(SHOW[i]).lerp(SHOW[(i + 1) % SHOW.length], f); };
  return {
    lamps, foot,
    /** `k` is how dark it is (0 day, 1 night), `sun` the daylight level, `t` seconds; freeze `t` for reduced motion. */
    light(k: number, sun: number, t: number) {
      stays.forEach((s, i) => {
        wash(t - s.order * 0.45).multiplyScalar(0.35 + k * 0.95).lerp(day, 1 - k); if (k < 1) c.multiplyScalar(k + (1 - k) * (0.25 + 0.75 * Math.min(1, sun)));
        cables.setColorAt(i * 2, c); cables.setColorAt(i * 2 + 1, c);
      });
      cables.instanceColor!.needsUpdate = true;
      pylonMat.emissive.copy(wash(t)).multiplyScalar(k * 0.62); beacon.visible = k > 0.3 && Math.sin(t * 3) > -0.4;
    },
  };
}
/** Deck height nearest to a point. */
function heightNear(lines: Point[][], x: number, z: number) {
  let best = 0, bd = Infinity; for (const l of lines) for (const p of l) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p.y; } } return best;
}
