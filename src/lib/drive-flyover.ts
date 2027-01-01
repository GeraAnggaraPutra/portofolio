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

export function createFlyovers(roads: Way[], ctx: Ctx) {
  const ways = roads.filter(r => isFlyover(r) && r.y), points: Point[][] = ways.map(r => r.p.map((p, i) => {
    const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: p[0], y: r.y![i], z: p[1], ux: (b[0] - a[0]) / l, uz: (b[1] - a[1]) / l, w: r.w, road: r };
  }));
  const all = points.flat(), concrete = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
  const grey = new THREE.Color(CONCRETE), pale = new THREE.Color(PALE), steel = new THREE.Color(STEEL), dark = new THREE.Color("#8f8b82");
  /** Clear distance from the edge of this deck to the next deck on that side, or Infinity. */
  const beside = (p: Point, side: number) => {
    let best = Infinity;
    for (const q of all) {
      if (q.road === p.road || Math.abs(q.y - p.y) > 1.3) continue;
      const dx = q.x - p.x, dz = q.z - p.z, along = dx * p.ux + dz * p.uz, across = (-dx * p.uz + dz * p.ux) * side;
      if (Math.abs(along) < 9 && across > 0.6 && across < 24) best = Math.min(best, across - (p.w + q.w) / 2);
    }
    return best;
  };
  const lamps: { x: number; y: number; z: number; ry: number }[] = [];
  const at = (p: Point, o: number, y: number): V3 => [p.x - p.uz * o, p.y + y, p.z + p.ux * o];

  for (const line of points) {
    const gaps = line.map(p => [beside(p, -1), beside(p, 1)]);
    let run = 0;
    for (let from = 0; from < line.length - 1; from += 15) {
      const road = new Skin(), body = new Skin(), marks = new Skin(), solid: THREE.BufferGeometry[] = [], to = Math.min(line.length - 1, from + 15);
      for (let i = from; i < to; i++) {
        const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z), hw = a.w / 2, y0 = a.y, y1 = b.y;
        road.quad(at(a, -hw, 0.045), at(a, hw, 0.045), at(b, hw, 0.045), at(b, -hw, 0.045));
        for (const o of [-hw + 0.25, hw - 0.4]) if (Math.min(gaps[i][o > 0 ? 1 : 0], gaps[i + 1][o > 0 ? 1 : 0]) > -0.9) marks.quad(at(a, o, 0.065), at(a, o + 0.14, 0.065), at(b, o + 0.14, 0.065), at(b, o, 0.065));
        if (a.w > 6.5) for (let d = Math.ceil(run / 8) * 8 - run; d < len - 1; d += 8) {
          const k = d / len, e = Math.min(1, (d + 3) / len), mix = (t: number): Point => ({ ...a, x: a.x + (b.x - a.x) * t, y: y0 + (y1 - y0) * t, z: a.z + (b.z - a.z) * t });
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
          const gap = Math.min(gaps[i][s > 0 ? 1 : 0], gaps[i + 1][s > 0 ? 1 : 0]);
          if (gap < -0.9 || Math.max(y0, y1) < 0.3) continue; // merging decks share their asphalt
          const inner = s * hw, outer = s * (hw + 0.3), h = gap < 9 ? 0.75 : 0.95;
          body.quad(at(a, inner, 0), at(b, inner, 0), at(b, inner + s * 0.06, h), at(a, inner + s * 0.06, h), pale);
          body.quad(at(a, inner + s * 0.06, h), at(b, inner + s * 0.06, h), at(b, outer, h), at(a, outer, h), pale);
          body.quad(at(a, outer, h), at(b, outer, h), at(b, outer, 0), at(a, outer, 0), pale);
          if (gap >= 9) for (const r of [1.18, 1.4]) body.quad(at(a, outer - s * 0.1, r), at(b, outer - s * 0.1, r), at(b, outer - s * 0.1, r + 0.06), at(a, outer - s * 0.1, r + 0.06), steel);
          // Where the decks part around the pylon the median between them is a slab; each side carries half.
          if (gap > 0.3 && gap < 9) { const m = (g: number) => s * (hw + Math.min(g, 9) / 2 + 0.05), ga = gaps[i][s > 0 ? 1 : 0], gb = gaps[i + 1][s > 0 ? 1 : 0]; body.quad(at(a, outer, 0.16), at(a, m(ga), 0.16), at(b, m(gb), 0.16), at(b, outer, 0.16), pale); body.quad(at(a, outer, -0.9), at(a, m(ga), -0.9), at(b, m(gb), -0.9), at(b, outer, -0.9), dark); }
        }
        if (Math.floor(run / 32) !== Math.floor((run + len) / 32)) {
          const side = gaps[i][0] >= 9 ? -1 : gaps[i][1] >= 9 ? 1 : 0;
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
      const mid = line[Math.min(line.length - 1, from + 7)], put = (g: THREE.BufferGeometry, m: THREE.Material, far: number, cast = false) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; ctx.add(mesh, mid.x, mid.z, far); };
      put(road.geometry(), ctx.asphalt, 1100); put(marks.geometry(), ctx.paint, 420);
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
