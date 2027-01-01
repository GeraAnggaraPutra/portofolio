import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { GFX_KEYS, isLite, setGradeChunk, tierRange, tiersFor } from "../src/lib/drive-gfx.ts";

test("phones never render below 1.2x, and a chosen preset stays put", () => {
  for (const t of tiersFor(true)) assert.ok(t.dpr >= 1.2);
  for (const touch of [true, false]) for (const k of GFX_KEYS) { const r = tierRange(k, touch, 8, 8); assert.ok(r.min <= r.start && r.start <= r.max && r.max < tiersFor(touch).length); if (k !== "auto") assert.equal(r.min, r.max); }
  assert.equal(tierRange("auto", true, 4, 8).start, 0); assert.equal(tierRange("auto", true, undefined, 6).start, 1);
  assert.ok(isLite("tinggi", true) && !isLite("ultra", true) && isLite("hemat", false) && !isLite("auto", false));
});

test("the colour grade is really patched into three's tone mapping", () => {
  setGradeChunk(); assert.match(THREE.ShaderChunk.tonemapping_pars_fragment, /CustomToneMapping\( vec3 color \) \{\s+vec3 c = ACESFilmicToneMapping/);
});
