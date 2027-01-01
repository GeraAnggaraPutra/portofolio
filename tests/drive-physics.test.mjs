import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { closing, HARD_HIT, laneOffset, shatter, solveLimb, stepBodies } from "../src/lib/drive-physics.ts";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

test("limb keeps its bone lengths and bends towards the pole", () => {
  const root = V(0, 1, 0), target = V(0.1, 0.5, 0.3), joint = V(0, 0, 0);
  solveLimb(root, target, V(0, 0, 1), 0.42, 0.4, joint);
  assert.ok(Math.abs(root.distanceTo(joint) - 0.42) < 1e-6);
  assert.ok(Math.abs(joint.distanceTo(target) - 0.4) < 1e-6);
  assert.ok(joint.z > 0.15);
});

test("limb does not stretch to an unreachable target", () => {
  const root = V(0, 0, 0), target = V(0, 0, 9), joint = V(0, 0, 0);
  solveLimb(root, target, V(0, 1, 0), 0.4, 0.4, joint);
  assert.ok(root.distanceTo(target) <= 0.8);
});

test("shattered pieces cover the original surface and are closed solids", () => {
  const box = new THREE.BoxGeometry(0.5, 0.5, 1), pieces = shatter(box, 12, 0.01);
  assert.equal(pieces.length, 12);
  const area = g => { const p = g.attributes.position; let a = 0; for (let i = 0; i < p.count; i += 3) { const [x, y, z] = [0, 1, 2].map(j => V().fromBufferAttribute(p, i + j)); a += y.sub(x).cross(z.sub(x)).length() / 2; } return a; };
  // Outer skin + inner skin + walls: at least twice the source area, and not wildly more.
  const total = pieces.reduce((s, p) => s + area(p.geometry), 0);
  assert.ok(total > 2 * 2.5 - 1e-3 && total < 2.6 * 2.5, String(total));
});

test("pieces fall, stay above the ground and come to rest", () => {
  const bodies = shatter(new THREE.BoxGeometry(0.4, 0.3, 0.6), 10).map((p, i) => ({
    position: p.centre.clone().add(V(0, 1, 0)), quaternion: new THREE.Quaternion(), velocity: V((i % 3) - 1, 2, (i % 4) - 1.5), spin: V(i % 5, 3, -i % 4), corners: p.corners, radius: p.radius, asleep: false,
  }));
  for (let i = 0; i < 360; i++) stepBodies(bodies, 1 / 30, 0);
  for (const b of bodies) {
    for (const c of b.corners) assert.ok(c.clone().applyQuaternion(b.quaternion).add(b.position).y > -0.03);
    assert.ok(b.velocity.length() < 0.5, `still moving at ${b.velocity.length()}`);
    assert.ok(Number.isFinite(b.position.x + b.position.y + b.position.z));
  }
});

test("lanes cover the whole carriageway and never cross into oncoming traffic", () => {
  const offsets = (w, one) => [...new Set(Array.from({ length: 40 }, (_, i) => +laneOffset(w, one, i / 40).toFixed(3)))];
  assert.deepEqual(offsets(13, true), [4.875, 1.625, -1.625, -4.875]); // Jl. Asia Afrika: four lanes, kerb to kerb
  assert.ok(offsets(13, false).length === 2 && offsets(13, false).every(o => o > 1));
  assert.deepEqual(offsets(5, false), [1.25]);
});

test("only a hard meeting opens the crash dialog; grazes and nudges do not", () => {
  const ahead = [0, 1], beside = [1, 0]; // heading 0 points along +z
  assert.ok(closing(0, 16, 0, 0, ...ahead) > HARD_HIT, "running into a parked car");
  assert.ok(closing(0, 8, Math.PI, 8, ...ahead) > HARD_HIT, "head-on");
  assert.ok(closing(0, 14, 0, 8, ...ahead) < HARD_HIT, "bumping moving traffic from behind");
  assert.ok(closing(0.06, 16, 0, 12, ...beside) < 1.5, "scraping along a car's side");
  assert.equal(closing(0, 5, 0, 12, ...ahead), 0, "drawing apart");
});
