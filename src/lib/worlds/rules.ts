/** Line physics for the fishing game: where tension and distance go after `dt` seconds. A better rod strains less. */
export function reel(t: number, dist: number, holding: boolean, pull: number, dt: number, rod = 0) {
  const tension = t + (holding ? (0.34 + pull * 0.62) * (1 - rod * 0.14) : -0.72 + pull * 0.3) * dt;
  return { tension: Math.max(0, tension), dist: Math.max(0, dist + (holding ? -(2.1 - pull * 1.1) : pull * 0.95) * dt) };
}
