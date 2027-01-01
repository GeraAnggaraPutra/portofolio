import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { WORLDS } from "../src/lib/worlds/list.ts";
import { reel } from "../src/lib/worlds/rules.ts";

const play = (pull, hold, seconds = 40) => {
  let tension = 0.45, dist = 12;
  for (let t = 0; t < seconds; t += 1 / 30) {
    ({ tension, dist } = reel(tension, dist, hold(tension), pull, 1 / 30));
    if (tension > 1) return "snapped";
    if (dist <= 0.3) return "landed";
  }
  return "escaped";
};

test("holding the reel without a pause snaps the line", () => {
  assert.equal(play(1, () => true), "snapped");
  assert.equal(play(0.4, () => true), "snapped");
});

test("easing off lands ordinary fish, and never reeling lands nothing", () => {
  let reeling = true;
  const careful = t => (reeling = t > 0.75 ? false : t < 0.45 ? true : reeling);
  assert.equal(play(0.35, careful), "landed");
  assert.equal(play(0.35, () => false), "escaped");
});

test("a better rod strains less for the same fight", ()=> {
  assert.ok(reel(0.4, 8, true, 0.8, 0.5, 2).tension < reel(0.4, 8, true, 0.8, 0.5).tension);
});

test("every world has a card image, a module and a loader", () => {
  const shell = readFileSync(new URL("../src/components/world-game.tsx", import.meta.url), "utf8");
  for (const w of WORLDS) {
    assert.ok(existsSync(new URL(`../public/games/${w.image}.webp`, import.meta.url)), w.image);
    assert.ok(existsSync(new URL(`../src/lib/worlds/${w.slug}.ts`, import.meta.url)), w.slug);
    assert.ok(shell.includes(`worlds/${w.slug}"`), w.slug);
  }
});
