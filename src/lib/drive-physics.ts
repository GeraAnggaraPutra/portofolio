import * as THREE from "three";

/**
 * Small, render-free building blocks for /drive: two-bone IK, a fracture step that cuts a shell into
 * solid pieces, and a rigid-body step for those pieces. Kept apart from the engine so they can be tested.
 */

const axis = new THREE.Vector3(), bend = new THREE.Vector3();

/**
 * Two-bone IK. Writes the middle joint (elbow/knee) to `joint` and pulls `target` in when it is out of
 * reach, so the limb never stretches. `pole` is the direction the joint should point.
 */
export function solveLimb(root: THREE.Vector3, target: THREE.Vector3, pole: THREE.Vector3, l1: number, l2: number, joint: THREE.Vector3) {
  axis.subVectors(target, root);
  const reach = Math.max(1e-4, axis.length());
  const d = Math.min(Math.max(reach, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
  axis.multiplyScalar(1 / reach);
  target.copy(root).addScaledVector(axis, d);
  // Distance along the limb where the joint projects (law of cosines), then out towards the pole.
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  bend.copy(pole).addScaledVector(axis, -pole.dot(axis));
  if (bend.lengthSq() < 1e-8) bend.set(1, 0, 0).addScaledVector(axis, -axis.x);
  joint.copy(root).addScaledVector(axis, along).addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, l1 * l1 - along * along)));
}

export type Piece = { geometry: THREE.BufferGeometry; centre: THREE.Vector3; radius: number; corners: THREE.Vector3[] };

/**
 * Cut a surface into `count` solid pieces: split large triangles, assign each to its nearest seed
 * (Voronoi cells), then give every cell a thickness with side walls along the break.
 */
export function shatter(source: THREE.BufferGeometry, count: number, thickness = 0.014, maxEdge = 0.15): Piece[] {
  const flat = source.index ? source.toNonIndexed() : source;
  const pos = flat.attributes.position, col = flat.attributes.color as THREE.BufferAttribute | undefined;
  type Tri = { v: THREE.Vector3[]; c: [number, number, number]; mid: THREE.Vector3 };
  const tris: Tri[] = [];
  const split = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, k: [number, number, number], depth: number) => {
    const e = [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)], m = Math.max(...e);
    if (m > maxEdge && depth < 6) {
      // Always halve the longest edge; neighbours share that edge, so the pieces still tile the surface.
      const [p, q, r] = m === e[0] ? [a, b, c] : m === e[1] ? [b, c, a] : [c, a, b];
      const h = p.clone().add(q).multiplyScalar(0.5);
      split(p, h, r, k, depth + 1); split(h, q, r, k, depth + 1);
      return;
    }
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (n.lengthSq() < 1e-12) return;
    tris.push({ v: [a, b, c], c: k, mid: a.clone().add(b).add(c).multiplyScalar(1 / 3) });
  };
  for (let i = 0; i < pos.count; i += 3) {
    const v = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(pos, i + j));
    split(v[0], v[1], v[2], col ? [col.getX(i), col.getY(i), col.getZ(i)] : [1, 1, 1], 0);
  }
  if (flat !== source) flat.dispose();
  if (!tris.length) return [];
  // Farthest-point seeds spread the cells evenly over the shell.
  const seeds = [tris[0].mid], near = tris.map(t => t.mid.distanceToSquared(seeds[0]));
  while (seeds.length < Math.min(count, tris.length)) {
    let far = 0; near.forEach((d, i) => { if (d > near[far]) far = i; });
    if (near[far] < 1e-8) break;
    seeds.push(tris[far].mid);
    tris.forEach((t, i) => { near[i] = Math.min(near[i], t.mid.distanceToSquared(tris[far].mid)); });
  }
  const cells: Tri[][] = seeds.map(() => []);
  for (const t of tris) {
    let best = 0, bd = Infinity;
    seeds.forEach((s, i) => { const d = s.distanceToSquared(t.mid); if (d < bd) { bd = d; best = i; } });
    cells[best].push(t);
  }
  const key = (v: THREE.Vector3) => `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
  return cells.filter(c => c.length).map(cell => {
    const centre = new THREE.Vector3(); cell.forEach(t => centre.add(t.mid)); centre.multiplyScalar(1 / cell.length);
    const p: number[] = [], c: number[] = [], edges = new Map<string, { a: THREE.Vector3; b: THREE.Vector3; n: THREE.Vector3; k: [number, number, number]; uses: number }>();
    const put = (k: number[], ...vs: THREE.Vector3[]) => vs.forEach(v => { p.push(v.x - centre.x, v.y - centre.y, v.z - centre.z); c.push(k[0], k[1], k[2]); });
    for (const { v: [a, b, d], c: k } of cell) {
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize().multiplyScalar(-thickness);
      const raw: [number, number, number] = [k[0] * 0.55 + 0.05, k[1] * 0.55 + 0.05, k[2] * 0.55 + 0.05]; // unpainted plastic inside
      put(k, a, b, d); put(raw, d.clone().add(n), b.clone().add(n), a.clone().add(n));
      for (const [e0, e1] of [[a, b], [b, d], [d, a]]) {
        const ka = key(e0), kb = key(e1), id = ka < kb ? ka + "|" + kb : kb + "|" + ka, seen = edges.get(id);
        if (seen) seen.uses++; else edges.set(id, { a: e0, b: e1, n, k: raw, uses: 1 });
      }
    }
    for (const { a, b, n, k, uses } of edges.values()) if (uses === 1) { // the broken edge
      const a2 = a.clone().add(n), b2 = b.clone().add(n); put(k, b, a, a2); put(k, b, a2, b2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const { min, max } = geometry.boundingBox!;
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z));
    return { geometry, centre, radius: geometry.boundingSphere!.radius, corners };
  });
}

export type Body = { position: THREE.Vector3; quaternion: THREE.Quaternion; velocity: THREE.Vector3; spin: THREE.Vector3; corners: THREE.Vector3[]; radius: number; asleep: boolean };

const arm = new THREE.Vector3(), vel = new THREE.Vector3(), impulse = new THREE.Vector3(), cross = new THREE.Vector3(), turn = new THREE.Quaternion(), gap = new THREE.Vector3();

/** One step: gravity, rotation, corner contacts with the ground (bounce and friction), and piece-to-piece pushes. */
export function stepBodies(bodies: Body[], dt: number, ground = 0.03) {
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (let s = 0; s < n; s++) {
    for (const b of bodies) {
      if (b.asleep) continue;
      b.velocity.y -= 9.81 * h;
      b.position.addScaledVector(b.velocity, h);
      const w = b.spin.length();
      if (w > 1e-5) b.quaternion.premultiply(turn.setFromAxisAngle(cross.copy(b.spin).multiplyScalar(1 / w), w * h)).normalize();
      if (b.position.y > ground + b.radius * 1.8) continue;
      const inertia = 0.4 * b.radius * b.radius; // unit mass
      let deepest = 0;
      for (const c of b.corners) {
        arm.copy(c).applyQuaternion(b.quaternion);
        const depth = ground - (b.position.y + arm.y);
        if (depth <= 0) continue;
        deepest = Math.max(deepest, depth);
        vel.crossVectors(b.spin, arm).add(b.velocity);
        if (vel.y >= 0) continue;
        const grip = 1 + (arm.x * arm.x + arm.z * arm.z) / inertia, jn = (-(1 + (vel.y < -0.8 ? 0.28 : 0)) * vel.y) / grip;
        const slide = Math.hypot(vel.x, vel.z), jt = Math.min(0.55 * jn, slide / (1 + arm.lengthSq() / inertia));
        impulse.set(slide > 1e-5 ? (-vel.x / slide) * jt : 0, jn, slide > 1e-5 ? (-vel.z / slide) * jt : 0);
        b.velocity.add(impulse); b.spin.addScaledVector(cross.crossVectors(arm, impulse), 1 / inertia);
      }
      b.position.y += deepest;
      if (deepest > 0) { b.spin.multiplyScalar(1 - 2.5 * h); b.velocity.x *= 1 - 1.5 * h; b.velocity.z *= 1 - 1.5 * h; }
      if (deepest > 0 && b.velocity.lengthSq() < 0.02 && b.spin.lengthSq() < 0.25) { b.asleep = true; b.velocity.set(0, 0, 0); b.spin.set(0, 0, 0); }
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j]; if (a.asleep && b.asleep) continue;
      gap.subVectors(b.position, a.position); const d = gap.length(), min = (a.radius + b.radius) * 0.45;
      if (d >= min || d < 1e-5) continue;
      gap.multiplyScalar(1 / d);
      const close = vel.subVectors(b.velocity, a.velocity).dot(gap);
      if (close < 0) { a.velocity.addScaledVector(gap, close * 0.6); b.velocity.addScaledVector(gap, -close * 0.6); if (close < -0.3) a.asleep = b.asleep = false; }
    }
  }
}

/**
 * Sideways offset (metres, + = left of travel) of a driver on a street `width` wide. One-way streets use the
 * full width, two-way streets the left half; `slot` in [0, 1) picks the lane, counted from the kerb.
 */
export function laneOffset(width: number, oneway: boolean, slot: number) {
  const usable = oneway ? width : width / 2, lanes = Math.max(1, Math.floor(usable / (oneway ? 3 : 2.9)));
  const index = Math.min(lanes - 1, Math.floor(slot * lanes)), lane = usable / lanes;
  return width / 2 - lane * (index + 0.5);
}

/** Closing speed (m/s) between the rider and a vehicle along the unit line (nx, nz) pointing from rider to vehicle. */
export const closing = (h: number, v: number, otherH: number, otherV: number, nx: number, nz: number) =>
  Math.max(0, (Math.sin(h) * v - Math.sin(otherH) * otherV) * nx + (Math.cos(h) * v - Math.cos(otherH) * otherV) * nz);
/** Only a crash harder than this (about 32 km/h) stops the ride and opens the dialog. */
export const HARD_HIT = 9;
