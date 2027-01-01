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

type Leg = { ax: number; az: number; bx: number; bz: number; ux: number; uz: number; len: number; road: Way };
const project = (x: number, z: number, s: Leg) => {
  const t = Math.max(0, Math.min(1, ((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.len)), px = s.ax + s.ux * t * s.len, pz = s.az + s.uz * t * s.len;
  return { d: Math.hypot(x - px, z - pz), px, pz };
};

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
      if (s.road.n !== name || s.ux * ux + s.uz * uz > -0.7) continue;
      const q = project(x, z, s);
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
      const need = (DAGO.lane + DAGO.median - q.d) / 2;
      if (isDago(r) && need > 0) moved.set(key(p), [p[0] - (q.px - p[0]) / q.d * need, p[1] - (q.pz - p[1]) / q.d * need]);
    });
    if (isDago(r)) r.w = DAGO.lane;
    else if (gaps.length) { gaps.sort((m, n) => m - n); r.w = Math.max(6, Math.min(r.w, gaps[gaps.length >> 1] - (isFlyover(r) ? 0.4 : 1.4))); }
    // The Cihampelas slip roads beside Pasupati's main decks carry a single lane.
    if (/Mochtar/.test(r.n) && r.p.every(p => p[0] > -480 && p[0] < -260)) r.w = 5.6;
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

/** Give every flyover point a height: ramps climb smoothly from wherever the deck meets an ordinary street. */
export function raiseFlyovers(roads: Way[]) {
  nameRamps(roads);
  const ground = new Set<string>(), fly = roads.filter(isFlyover), next = new Map<string, [string, number][]>();
  for (const r of roads) if (!isFlyover(r)) for (const p of r.p) ground.add(key(p));
  const link = (a: string, b: string, l: number) => { const m = next.get(a); if (m) m.push([b, l]); else next.set(a, [[b, l]]); };
  for (const r of fly) {
    const fine: XZ[] = [r.p[0]];
    for (let i = 1; i < r.p.length; i++) { const [ax, az] = r.p[i - 1], [bx, bz] = r.p[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 14); for (let j = 1; j <= n; j++) fine.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
    r.p = fine;
    for (let i = 1; i < fine.length; i++) { const a = key(fine[i - 1]), b = key(fine[i]), l = Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]); link(a, b, l); link(b, a, l); }
  }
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
  for (const r of fly) {
    const ramp = isRamp(r);
    // A ramp stays level with the deck until it has swung clear of it, then comes down alongside.
    r.y = r.p.map(p => { const k = key(p), d = low.get(k) ?? Infinity, t = Math.min(1, d / (ramp ? Math.min(climb, Math.max(1, d + high.get(k)! - HOLD)) : climb)); const ease = t * t * (3 - 2 * t); return DECK * (ramp ? (ease + t) / 2 : ease); });
    if (ramp) r.p = r.p.map(p => {
      const k = key(p); if (onDeck.has(k) || ground.has(k)) return p;
      let bd = Infinity, off = 0, ox = 0, oz = 0;
      for (const m of decks) for (let i = 1; i < m.p.length; i++) {
        const [ax, az] = m.p[i - 1], dx = m.p[i][0] - ax, dz = m.p[i][1] - az, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)));
        const x = p[0] - ax - dx * t, z = p[1] - az - dz * t, d = Math.hypot(x, z); if (d < bd) { bd = d; ox = x; oz = z; off = (m.w + r.w) / 2 + 0.5; }
      }
      const push = Math.min(off, high.get(k)! * 0.27) - bd;
      return push > 0 && bd > 0.01 ? [p[0] + ox / bd * push, p[1] + oz / bd * push] as XZ : p;
    });
  }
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
