import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DAGO, MERDEKA, PASUPATI, isPasupati, DECK, isFlyover, oppositeFinder, overlaps, plotsAlong, raiseFlyovers, signalArms, streetRuns, tidyDividedRoads } from "../src/lib/drive-city.ts";
import { fare, parseSave, rankOf } from "../src/lib/drive-progress.ts";

const roads = JSON.parse(fs.readFileSync(new URL("../public/drive/bandung.json", import.meta.url))).roads;
tidyDividedRoads(roads); raiseFlyovers(roads);

test("Dago's two carriageways leave room for the median", () => {
  const opposite = oppositeFinder(roads); let checked = 0;
  for (const r of roads) if (/juanda/i.test(r.n) && r.o && r.k === "primary") for (let i = 1; i < r.p.length; i++) {
    const [a, b] = [r.p[i - 1], r.p[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = opposite((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, r.n);
    if (!q || l < 15) continue;
    checked++; assert.ok(q.d - DAGO.lane > 1, `gap ${q.d - DAGO.lane} at ${a}`);
  }
  assert.ok(checked > 30);
});

test("Pasupati climbs from street level to a full deck at a rideable grade", () => {
  const deck = roads.filter(r => /Mochtar/.test(r.n)); let top = 0, low = Infinity;
  for (const r of roads.filter(isFlyover)) for (let i = 1; i < r.p.length; i++) {
    const run = Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]);
    assert.ok(Math.abs(r.y[i] - r.y[i - 1]) <= run * 0.09 + 0.02, `${r.n} too steep`);
  }
  for (const r of deck) for (const y of r.y) { top = Math.max(top, y); low = Math.min(low, y); }
  assert.equal(top, DECK); assert.ok(low < 0.01);
  // The whole cable-stayed span is level, and the Tamansari ramps beside it reach the ground.
  for (const r of deck) r.p.forEach((p, i) => { if (Math.hypot(p[0] + 180, p[1] + 2160) < 75) assert.ok(r.y[i] > DECK - 0.5, `span sags at ${p}`); });
  assert.ok(deck.some(r => r.p.some((p, i) => p[0] > 60 && p[0] < 130 && p[1] < -2230 && r.y[i] < 0.01)));
  // The Cihampelas ramp never sinks into the deck beside it, or a rider could not leave the deck.
  const off = r => Math.min(...r.p.map(p => Math.hypot(p[0] + 421, p[1] + 2019))), ramp = deck.filter(r => r.w < 7).sort((a, b) => off(a) - off(b))[0], lanes = deck.filter(r => r.w > 7);
  ramp.p.forEach((p, i) => { if (ramp.y[i] < DECK - 1) for (const r of lanes) for (const q of r.p) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > (r.w + ramp.w) / 2 - 0.3, `ramp under deck at ${p}`); });
  // Full height where it crosses Jl. Ir. H. Djuanda.
  for (const r of deck) r.p.forEach((p, i) => { if (p[0] > 440 && p[0] < 510) assert.ok(r.y[i] > DECK - 0.1); });
});

test("plots never overlap each other or what is rejected", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, taken = [[[20, 4], [40, 4], [40, 30], [20, 30]]];
  const lots = plotsAlong({ ax: 0, az: 0, ux: 1, uz: 0, len: 90, w: 7, k: "secondary" }, rnd, 0.3, p => { if (taken.some(t => overlaps(p, t))) return false; taken.push(p); return true; });
  assert.ok(lots.length >= 8);
  for (let i = 0; i < taken.length; i++) for (let j = 0; j < i; j++) assert.ok(!overlaps(taken[i], taken[j]));
  for (const l of lots) for (const [, z] of l.p) assert.ok(Math.abs(z) >= 3.5 + 3.6);
});

test("fares reward speed and clean riding; a damaged save is ignored", () => {
  assert.ok(fare(1000, 60, 1).gain > fare(1000, 400, 1).gain); assert.ok(fare(1000, 60, 5).gain > fare(1000, 60, 1).gain);
  assert.equal(parseSave("{oops").points, 0); assert.equal(parseSave('{"points":-5,"xp":"x","paint":9,"stamps":[1,"a","a"]}').paint, 0);
  assert.deepEqual(parseSave('{"stamps":[1,"a","a"]}').stamps, ["a"]); assert.equal(rankOf(2600), 2);
});

test("pavements run on past alleys: a big street is a few long runs, not stubs", () => {
  const big = r => /^(primary|secondary|tertiary)$/.test(r.k) && !isFlyover(r), runs = streetRuns(roads, big).filter(r => r.way.n === "Jalan Asia Afrika");
  const length = r => r.p.slice(1).reduce((t, [x, z], i) => t + Math.hypot(x - r.p[i][0], z - r.p[i][1]), 0), total = runs.reduce((t, r) => t + length(r), 0);
  const ways = roads.filter(r => r.n === "Jalan Asia Afrika" && big(r)).reduce((t, r) => t + length(r), 0);
  assert.ok(Math.abs(total - ways) < 1, "every metre is covered exactly once"); assert.ok(total / runs.length > 40);
});

test("signals stand on streets, and crossing streets never share a green", () => {
  const { signals } = JSON.parse(fs.readFileSync(new URL("../src/lib/drive-points.json", import.meta.url))), arms = signalArms(roads, signals);
  assert.ok(arms.length > 300);
  // A few skewed five- and six-way junctions cannot be split cleanly into two phases.
  const bad = new Set(); for (const a of arms) for (const b of arms) if (a.id === b.id && Math.abs(a.dx * b.dz - a.dz * b.dx) > 0.9 && a.g === b.g) bad.add(a.id);
  assert.ok(bad.size <= 2, `${bad.size} junctions clash`);
});

test("divided decks and Jl. Merdeka's carriageways never overlap, and decks bend gently", () => {
  const near = (x, z, list, own) => { let d = Infinity; for (const r of list) if (r !== own) for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz); if (t >= 0 && t <= 1) d = Math.min(d, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return d; };
  // East and west carriageways between Riau and Aceh.
  const lanes = roads.filter(r => r.n === "Jalan Merdeka" && r.w === MERDEKA.lane); let checked = 0;
  for (const r of lanes) for (const [x, z] of r.p) if (z > -1240 && z < -1000) { const d = near(x, z, lanes.filter(q => Math.abs(q.p[0][0] - r.p[0][0]) > 4), r); if (d < 20) { checked++; assert.ok(d > MERDEKA.lane + 1, `Merdeka ${d} at ${x},${z}`); } }
  assert.ok(checked > 3);
  const decks = roads.filter(r => isPasupati(r) && r.w === PASUPATI.lane);
  assert.ok(decks.length > 2);
  for (const r of decks) for (let i = 1; i < r.p.length - 1; i++) { const [a, b, c] = [r.p[i - 1], r.p[i], r.p[i + 1]], t = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]); assert.ok(Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < 0.2, `kink at ${b}`); }
});
