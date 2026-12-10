import { dmath } from "./dmath";
// Deterministic pseudo-random generator for synthetic-data demos (reproducible
// across renders/seeds, never for anything security-sensitive).

// mulberry32: https://gist.github.com/tommyettinger/46a874533244883189143505d203312
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return function rng() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Box-Muller transform: turns two uniform draws from `rng` into one
// standard-normal (mean 0, standard deviation 1) draw.
export function gaussian(rng: () => number): number {
  // Avoid log(0): u1 excludes 0 by construction (uses 1 - r instead of r).
  const u1 = 1 - rng();
  const u2 = rng();
  return Math.sqrt(-2 * dmath.log(u1)) * dmath.cos(2 * Math.PI * u2);
}
