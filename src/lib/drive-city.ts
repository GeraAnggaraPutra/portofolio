/**
 * City planning for /drive, free of any rendering so it can be tested: divided roads that no longer overlap,
 * flyover heights, and the houses and shops that OpenStreetMap has not mapped yet.
 */
export type XZ = [number, number];
export type Way = { n: string; k: string; w: number; o: number; p: XZ[]; b?: number; /** Deck height per point; set on flyovers only. */ y?: number[] };

const MAIN = new Set(["trunk", "primary", "secondary", "tertiary"]);
export const isFlyover = (r: Way) => r.n.startsWith("Jalan Layang");
const isDago = (r: Way) => /D?juanda/i.test(r.n) && r.k === "primary" && r.o !== 0;
const key = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
/** Jl. Ir. H. Djuanda: two lanes each way plus the cycle lane, and the brick median between them. */
export const DAGO = { lane: 8.6, median: 2.4 };
export const DECK = 10;
/** Pasupati's main decks: two lanes and a shoulder each way, with room for a parapet on both sides of the gap. */
export const PASUPATI = { lane: 8.8, median: 1.2 };
/** Jl. Merdeka between Riau and Aceh: two one-way carriageways with a fenced hedge between them. */
export const MERDEKA = { lane: 8, median: 2.8 };
export const isPasupati = (r: Way) => /Mochtar/.test(r.n) && !r.p.every(p => p[0] > -480 && p[0] < -260);

type Leg = { ax: number; az: number; bx: number; bz: number; ux: number; uz: number; len: number; road: Way };
const project = (x: number, z: number, s: Leg) => {
  const t = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.len)), px = s.ax + s.ux * t * s.len, pz = s.az + s.uz * t * s.len;
  return { d: Math.hypot(x - px, z - pz), px, pz };
};

/** Both carriageways of Jl. Merdeka run south, so "the other side" there is simply the parallel one. */
const TWIN = "Jalan Merdeka";
/** Which side of a divided one-way street, looking along a to b, has the median: +1 right, -1 left. */
export const medianSide = (r: Way, x: number) => (r.n === TWIN && r.w === MERDEKA.lane && x < 235 ? -1 : 1) * Math.sign(r.o);
/** Finds the carriageway running the other way on the same divided road. */
export function oppositeFinder(roads: Way[]) {
  const cells = new Map<string, Leg[]>(), C = 40;
  for (const r of roads) {
    if (!r.o || !r.n || !MAIN.has(r.k)) continue;
    for (let i = 1; i < r.p.length; i++) {
      let a = r.p[i - 1], b = r.p[i]; if (r.o < 0) [a, b] = [b, a];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 0.05) continue;
      const leg = { ax: a[0], az: a[1], bx: b[0], bz: b[1], ux: (b[0] - a[0]) / len, uz: (b[1] - a[1]) / len, len, road: r };
      for (let x = Math.floor((Math.min(a[0], b[0]) - 24) / C); x <= Math.floor((Math.max(a[0], b[0]) + 24) / C); x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - 24) / C); z <= Math.floor((Math.max(a[1], b[1]) + 24) / C); z++) { const k = `${x},${z}`, l = cells.get(k); if (l) l.push(leg); else cells.set(k, [leg]); }
    }
  }
  /** `ux, uz` is the direction of travel. Only looks to the right, where the other side is when traffic keeps left. */
  return (x: number, z: number, ux: number, uz: number, name: string) => {
    let best: { d: number; px: number; pz: number } | null = null;
    for (const s of cells.get(`${Math.floor(x / C)},${Math.floor(z / C)}`) ?? []) {
      const dot = s.ux * ux + s.uz * uz; if (s.road.n !== name || (name === TWIN ? Math.abs(dot) < 0.7 : dot > -0.7)) continue;
      const q = project(x, z, s);
      if (name === TWIN) { if (q.d < 24 && q.d > 3 && Math.abs((q.px - x) * -uz + (q.pz - z) * ux) > q.d * 0.8 && (!best || q.d < best.d)) best = q; continue; }
      if (q.d < 24 && q.d > 1 && (q.px - x) * -uz + (q.pz - z) * ux > q.d * 0.6 && (!best || q.d < best.d)) best = q;
    }
    return best;
  };
}

/**
 * OSM gives every main road one nominal width, so both halves of a divided road are drawn on top of each other
 * and its median disappears. Spread Dago to its real cross-section and narrow the other pairs until they fit.
 */
export function tidyDividedRoads(roads: Way[]) {
  const opposite = oppositeFinder(roads), moved = new Map<string, XZ>();
  for (const r of roads) {
    if (!r.o || !MAIN.has(r.k)) continue;
    const gaps: number[] = [];
    r.p.forEach((p, i) => {
      const a = r.p[Math.max(0, i - 1)], b = r.p[Math.min(r.p.length - 1, i + 1)], l = (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * Math.sign(r.o), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      const q = opposite(p[0], p[1], ux, uz, r.n); if (!q) return;
      gaps.push(q.d);
      const plan = isDago(r) ? DAGO : isPasupati(r) ? PASUPATI : null, need = plan ? (plan.lane + plan.median - q.d) / 2 : 0;
      if (need > 0) moved.set(key(p), [p[0] - (q.px - p[0]) / q.d * need, p[1] - (q.pz - p[1]) / q.d * need]);
    });
    if (isDago(r)) r.w = DAGO.lane;
    else if (isPasupati(r)) r.w = PASUPATI.lane;
    else if (gaps.length) { gaps.sort((m, n) => m - n); r.w = Math.max(6, Math.min(r.w, gaps[gaps.length >> 1] - (isFlyover(r) ? 0.4 : 1.4))); }
    // The Cihampelas slip roads beside Pasupati's main decks carry a single lane.
    if (/Mochtar/.test(r.n) && r.p.every(p => p[0] > -480 && p[0] < -260)) r.w = 5.6;
  }
  // Both halves of Jl. Merdeka run south, so they have no "opposite" side: open the gap between them directly.
  for (const r of roads) if (r.n === "Jalan Merdeka" && r.p.every(p => p[1] < -935)) {
    r.w = MERDEKA.lane;
    for (const p of r.p) if (p[1] > -1270 && p[1] < -966) moved.set(key(p), [p[0] + (p[0] < 235 ? -1 : 1) * (MERDEKA.lane + MERDEKA.median - 8) / 2, p[1]]);
  }
  if (moved.size) for (const r of roads) r.p = r.p.map(p => moved.get(key(p)) ?? p);
}

/** Pasupati's ramps have no name in OpenStreetMap: follow them from the deck down to the first ordinary street. */
function nameRamps(roads: Way[]) {
  const main = roads.find(r => /Mochtar/.test(r.n)); if (!main) return;
  const loose = new Set(roads.filter(r => !r.n && r.k === "trunk")), street = new Set<string>();
  for (const r of roads) if (!loose.has(r) && !isFlyover(r)) for (const p of r.p) street.add(key(p));
  let open = new Set(roads.filter(r => r.n === main.n).flatMap(r => r.p.map(key)));
  for (let first = true; open.size; first = false) {
    const next = new Set<string>();
    for (const r of loose) if ((r.b || !first) && r.p.some(p => open.has(key(p)))) {
      loose.delete(r); r.n = main.n; r.w = 6.4; r.b = 1;
      for (const p of r.p) if (!street.has(key(p))) next.add(key(p));
    }
    open = next;
  }
}

/** Round off the corners surveyors left in the flyovers; points shared with ordinary streets stay where they are. */
function smoothFlyovers(fly: Way[], ground: Set<string>, rounds: number, still: (k: string) => boolean = () => false) {
  const at = new Map<string, XZ>(), next = new Map<string, Set<string>>(), ids = fly.map(r => r.p.map(key));
  fly.forEach((r, n) => r.p.forEach((p, i) => {
    const k = ids[n][i]; at.set(k, p); if (!next.has(k)) next.set(k, new Set());
    for (const q of [ids[n][i - 1], ids[n][i + 1]]) if (q !== undefined && q !== k) next.get(k)!.add(q);
  }));
  // At a fork the two arms that run straightest through it are the road; the ramp just follows.
  const pairs: [string, string, string][] = [];
  for (const [k, set] of next) {
    if (ground.has(k) || still(k) || set.size < 2) continue;
    const [x, z] = at.get(k)!, arms = [...set].map(q => { const p = at.get(q)!, l = Math.hypot(p[0] - x, p[1] - z) || 1; return { q, x: (p[0] - x) / l, z: (p[1] - z) / l }; });
    let best: [string, string, string] | null = null, flat = -0.5;
    for (let i = 0; i < arms.length; i++) for (let j = 0; j < i; j++) { const c = arms[i].x * arms[j].x + arms[i].z * arms[j].z; if (c < flat) { flat = c; best = [k, arms[i].q, arms[j].q]; } }
    if (best) pairs.push(best);
  }
  for (let n = 0; n < rounds; n++) {
    const moved = pairs.map(([k, a, b]): [string, XZ] => { const p = at.get(k)!, u = at.get(a)!, v = at.get(b)!; return [k, [p[0] / 2 + (u[0] + v[0]) / 4, p[1] / 2 + (u[1] + v[1]) / 4]]; });
    for (const [k, p] of moved) at.set(k, p);
  }
  fly.forEach((r, n) => { r.p = ids[n].map(k => at.get(k)!); });
}

/** Give every flyover point a height: ramps climb smoothly from wherever the deck meets an ordinary street. */
export function raiseFlyovers(roads: Way[]) {
  nameRamps(roads);
  const ground = new Set<string>(), fly = roads.filter(isFlyover), next = new Map<string, [string, number][]>();
  for (const r of roads) if (!isFlyover(r)) for (const p of r.p) ground.add(key(p));
  const link = (a: string, b: string, l: number) => { const m = next.get(a); if (m) m.push([b, l]); else next.set(a, [[b, l]]); };
  for (const r of fly) {
    const fine: XZ[] = [r.p[0]];
    for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 8); for (let j = 1; j <= n; j++) fine.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
    r.p = fine;
  }
  smoothFlyovers(fly, ground, 24);
  for (const r of fly) for (let i = 1; i < r.p.length; i++) { const a = key(r.p[i - 1]), b = key(r.p[i]), l = Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]); link(a, b, l); link(b, a, l); }
  /** Metres along the flyovers from the nearest of these points. */
  const reach = (from: string[]) => {
    const dist = new Map(from.map(k => [k, 0]));
    for (let open = from; open.length;) {
      const later: string[] = [];
      for (const k of open) for (const [n, l] of next.get(k)!) { const d = dist.get(k)! + l; if (d < (dist.get(n) ?? Infinity) - 1e-6) { dist.set(n, d); later.push(n); } }
      open = later;
    }
    return dist;
  };
  const isRamp = (r: Way) => /Mochtar/.test(r.n) && r.w < 7, decks = fly.filter(r => !isRamp(r)), onDeck = new Set(decks.flatMap(r => r.p.map(key)));
  const low = reach([...next.keys()].filter(k => ground.has(k))), high = reach([...onDeck]), climb = DECK / 0.055, HOLD = 20;
  // Twin decks land a few metres apart on the map; keep them level with each other all the way down.
  const twins = decks.filter(r => /Mochtar/.test(r.n)).flatMap(r => r.p.map(p => ({ p, r, k: key(p) }))), own = new Map(low);
  for (const t of twins) for (const o of twins) if (o.r !== t.r && Math.hypot(o.p[0] - t.p[0], o.p[1] - t.p[1]) < 15) low.set(t.k, Math.min(low.get(t.k) ?? Infinity, own.get(o.k) ?? Infinity));
  // Where only one of the pair has landed the height would jump: spread that landing back up the slope.
  for (let moved = true; moved;) { moved = false; for (const [k, links] of next) for (const [n, l] of links) if (low.get(k)! > low.get(n)! + l + 1e-6) { low.set(k, low.get(n)! + l); moved = true; } }
  for (const r of fly) {
    const ramp = isRamp(r);
    // A ramp stays level with the deck until it has swung clear of it, then comes down alongside.
    r.y = r.p.map(p => { const k = key(p), d = low.get(k) ?? Infinity, t = Math.min(1, d / (ramp ? Math.min(climb, Math.max(1, d + high.get(k)! - HOLD)) : climb)); const ease = t * t * (3 - 2 * t); return DECK * (ramp ? (ease + t) / 2 : ease); });
    if (ramp) r.p = r.p.map(p => {
      const k = key(p); if (onDeck.has(k) || ground.has(k)) return p;
      let bd = Infinity, off = 0, ox = 0, oz = 0;
      for (const m of decks) for (let i = 1; i < m.p.length; i++) {
        const [ax, az] = m.p[i - 1], dx = m.p[i][0] - ax, dz = m.p[i][1] - az, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)));
        const x = p[0] - ax - dx * t, z = p[1] - az - dz * t, d = Math.hypot(x, z); if (d < bd) { bd = d; ox = x; oz = z; off = (m.w + r.w) / 2 + 0.7; }
      }
      const push = Math.min(off, high.get(k)! * 0.27) - bd;
      return push > 0 && bd > 0.01 ? [p[0] + ox / bd * push, p[1] + oz / bd * push] as XZ : p;
    });
  }
  smoothFlyovers(fly.filter(isRamp), ground, 5, k => onDeck.has(k));
}

export type Lot = { p: XZ[]; /** Storeys. */ l: number; /** Distance from the plot line to the façade. */ yard: number };
/**
 * Plots for the unmapped frontage of one street, side by side the way Bandung is built. `fits` rejects a plot
 * that touches a road, park, river, railway or an existing building; such a plot is retried shallower.
 */
export function plotsAlong(s: { ax: number; az: number; ux: number; uz: number; len: number; w: number; k: string }, rnd: () => number, tall: number, fits: (p: XZ[]) => boolean): Lot[] {
  const main = MAIN.has(s.k), alley = s.k === "living_street", out: Lot[] = [];
  const yard = main ? 3.7 : alley ? 0.55 : 3.5;
  for (const side of [-1, 1]) {
    for (let d = 1 + rnd() * 2; d < s.len - 4.5;) {
      const wide = Math.min(main ? 8 + rnd() * 9 : alley ? 5 + rnd() * 4 : 6.5 + rnd() * 6, s.len - 0.5 - d), deep = main ? 11 + rnd() * 10 : alley ? 6 + rnd() * 4 : 8 + rnd() * 6, back = s.w / 2 + yard + rnd() * 0.5;
      const at = (a: number, o: number): XZ => [s.ax + s.ux * a - s.uz * side * o, s.az + s.uz * a + s.ux * side * o];
      let placed = false, front = wide;
      for (const [f, k] of [[1, 1], [1, 0.55], [0.55, 0.55]]) {
        front = Math.max(4, wide * f);
        const p = [at(d, back), at(d + front, back), at(d + front, back + deep * k), at(d, back + deep * k)];
        if (!fits(p)) continue;
        out.push({ p, l: main ? Math.round(2 + rnd() * 2 + (rnd() < tall ? 2 + rnd() * 4 : 0)) : 1 + Math.round(rnd() * 1.2), yard }); placed = true; break;
      }
      d += placed ? front + (rnd() < 0.75 ? 0.12 : 1.2) : 2.5;
    }
  }
  return out;
}

export function inside(x: number, z: number, p: XZ[]) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit; }
  return hit;
}
/** Do two simple polygons overlap? */
export function overlaps(a: XZ[], b: XZ[]) {
  if (a.some(([x, z]) => inside(x, z, b)) || b.some(([x, z]) => inside(x, z, a))) return true;
  const turn = (p: XZ, q: XZ, r: XZ) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    const p = a[i], q = a[(i + 1) % a.length], r = b[j], s = b[(j + 1) % b.length];
    if (turn(p, q, r) * turn(p, q, s) < 0 && turn(r, s, p) * turn(r, s, q) < 0) return true;
  }
  return false;
}

// ---------- streets as people see them: continuous runs and signalled junctions ----------
export type Run = { p: XZ[]; /** Distance of its first point along the whole street, so dashes never restart. */ from: number; ids: Set<number>; way: Way };
/**
 * OSM cuts a street into many short ways. Join the ones that simply continue (same name, class, width and direction),
 * then cut the result into pieces of at most `max` metres, always in the middle of a straight.
 */
export function streetRuns(roads: Way[], use: (r: Way) => boolean, max = 120): Run[] {
  const ends = new Map<string, number[]>(), left = new Set<number>(), same = (a: Way, b: Way) => a.n === b.n && a.k === b.k && a.w === b.w && Math.sign(a.o) === Math.sign(b.o);
  roads.forEach((r, i) => { if (!use(r) || r.p.length < 2) return; left.add(i); for (const e of [r.p[0], r.p[r.p.length - 1]]) { const k = key(e), l = ends.get(k); if (l) l.push(i); else ends.set(k, [i]); } });
  const runs: Run[] = [];
  /** Extend line `p` past its last point while exactly one other way carries on from there. */
  const extend = (p: XZ[], way: Way, ids: Set<number>, forward: boolean) => {
    for (;;) {
      const a = p[p.length - 2], b = p[p.length - 1], next = (ends.get(key(b)) ?? []).filter(i => left.has(i) && same(roads[i], way) && !ids.has(i)).map(i => {
        const q = roads[i].p, starts = key(q[0]) === key(b); if (way.o && starts !== forward) return null;
        const l = starts ? q : [...q].reverse(), c = l[1], m = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
        return { i, l, cos: ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / m };
      }).filter(n => n && n.cos > 0.55).sort((m, n) => n!.cos - m!.cos)[0];
      if (!next) return;
      ids.add(next.i); left.delete(next.i); p.push(...next.l.slice(1));
    }
  };
  for (const i of [...left]) {
    if (!left.has(i)) continue;
    left.delete(i); const ids = new Set([i]), back = [...roads[i].p].reverse(); extend(back, roads[i], ids, false);
    const p = back.reverse(); extend(p, roads[i], ids, true);
    let cur: XZ[] = [p[0]], from = 0, run = 0;
    for (let j = 1; j < p.length; j++) {
      let a = cur[cur.length - 1]; const b = p[j]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) continue;
      while (run + l > max && l > 6) {
        const t = Math.min(l - 3, Math.max(3, max - run)), m: XZ = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l];
        cur.push(m); runs.push({ p: cur, from, ids, way: roads[i] }); from += run + t; run = 0; cur = [m]; a = m; l -= t;
      }
      cur.push(b); run += l;
    }
    if (cur.length > 1) runs.push({ p: cur, from, ids, way: roads[i] });
  }
  return runs;
}

/** One street meeting a signalled junction. (x, z) is where its kerb line ends, (dx, dz) points into the junction. */
export type Arm = { x: number; z: number; dx: number; dz: number; w: number; /** Traffic may drive in / out here. */ in: boolean; out: boolean; g: 0 | 1; id: number };
/** Distance from an arm's kerb line back to its stop line. */
export const STOP = 5;
/** Junctions with real traffic signals, worked out from the surveyed signal positions. */
export function signalArms(roads: Way[], signals: XZ[]): Arm[] {
  type Node = { p: XZ; arms: { w: Way; i: number; d: 1 | -1 }[] };
  const nodes = new Map<string, Node>(), legs: Leg[] = [];
  for (const r of roads) {
    if (!MAIN.has(r.k) || r.y) continue;
    r.p.forEach((p, i) => {
      const k = key(p); let n = nodes.get(k); if (!n) nodes.set(k, (n = { p, arms: [] }));
      if (i) n.arms.push({ w: r, i, d: -1 }); if (i < r.p.length - 1) n.arms.push({ w: r, i, d: 1 });
      if (i) { const a = r.p[i - 1], len = Math.hypot(p[0] - a[0], p[1] - a[1]); if (len > 0.05) legs.push({ ax: a[0], az: a[1], bx: p[0], bz: p[1], ux: (p[0] - a[0]) / len, uz: (p[1] - a[1]) / len, len, road: r }); }
    });
  }
  const near = (a: XZ, b: XZ, r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r, cross = [...nodes.values()].filter(n => n.arms.length > 2), hit = new Set<Node>();
  for (const s of signals) { let best: Node | null = null, bd = 32; for (const n of cross) { const d = Math.hypot(n.p[0] - s[0], n.p[1] - s[1]); if (d < bd) { bd = d; best = n; } } if (best) hit.add(best); }
  const out: Arm[] = []; let id = 0;
  const pool = new Set(hit);
  for (const seed of hit) {
    if (!pool.has(seed)) continue;
    const group = [seed]; pool.delete(seed);
    for (let i = 0; i < group.length; i++) for (const n of cross) if (!group.includes(n) && near(n.p, group[i].p, 26) && near(n.p, seed.p, 48)) { group.push(n); pool.delete(n); }
    const inside = new Set(group), around = legs.filter(l => near([l.ax, l.az], seed.p, 130) || near([l.bx, l.bz], seed.p, 130)), arms: Arm[] = [];
    for (const n of group) for (const a of n.arms) {
      // Walk outwards along the street; a link to another node of the same junction is not an arm.
      const line: XZ[] = [n.p]; let w = a.w, i = a.i, d: number = a.d, len = 0, internal = false;
      while (len < 60) {
        const q = w.p[i + d]; if (!q) break;
        len += Math.hypot(q[0] - line[line.length - 1][0], q[1] - line[line.length - 1][1]); line.push(q); i += d;
        const at = nodes.get(key(q))!; if (inside.has(at) && len < 50) { internal = true; break; }
        if (w.p[i + d]) continue;
        const [px, pz] = line[line.length - 2], ux = q[0] - px, uz = q[1] - pz, go = at.arms.filter(b => !(b.w === w && b.d === -d) && b.w.n === a.w.n && (() => { const c = b.w.p[b.i + b.d]; return ux * (c[0] - q[0]) + uz * (c[1] - q[1]) > 0; })())[0];
        if (!go) break; w = go.w; i = go.i; d = go.d;
      }
      if (internal || len < STOP + 6) continue;
      const point = (s: number) => { let k = 1, t = s; for (; k < line.length - 1; k++) { const l = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]); if (t < l) break; t -= l; } const l = Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]) || 1, ux = (line[k][0] - line[k - 1][0]) / l, uz = (line[k][1] - line[k - 1][1]) / l; return [line[k - 1][0] + ux * t, line[k - 1][1] + uz * t, ux, uz]; };
      let s = 1;
      const free = (at: number) => { const [x, z, ux, uz] = point(at); return [-1, 0, 1].every(e => !around.some(l => Math.abs(l.ux * uz - l.uz * ux) > 0.4 && project(x - uz * e * a.w.w / 2, z + ux * e * a.w.w / 2, l).d < l.road.w / 2 + 0.4)); };
      while (s < len - STOP - 3 && !(free(s) && free(s + 2))) s += 0.5;
      if (s >= len - STOP - 3) continue;
      const [x, z, ux, uz] = point(s + 0.5), [, , vx, vz] = point(s + 3), m = Math.hypot(ux + vx, uz + vz) || 1, dx = -(ux + vx) / m, dz = -(uz + vz) / m, way = a.w.o * a.d; // >0: traffic leaves
      if (arms.some(b => Math.hypot(b.x - x, b.z - z) < 3.5 && b.dx * dx + b.dz * dz > 0.8)) continue;
      arms.push({ x, z, dx, dz, w: a.w.w, in: way <= 0, out: way >= 0, g: 0, id });
    }
    if (arms.length < 2 || !arms.some(a => a.in)) continue;
    // Two phases: everything roughly in line with one street, then the rest. Take the street that leaves the fewest crossing
    // streets in the same phase, and the widest of those.
    const phase = (m: Arm, a: Arm): 0 | 1 => (Math.abs(a.dx * m.dx + a.dz * m.dz) > 0.7 ? 0 : 1);
    const clash = (m: Arm) => arms.reduce((t, a) => t + arms.filter(b => Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.9 && phase(m, a) === phase(m, b)).length, 0);
    const main = arms.map(a => ({ a, c: clash(a) })).sort((p, q) => p.c - q.c || q.a.w - p.a.w)[0].a; for (const a of arms) a.g = phase(main, a);
    if (!arms.some(a => a.g)) continue;
    out.push(...arms); id++;
  }
  return out;
}
