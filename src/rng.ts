// Runtime randomness: one seedable stream so a session can be replayed and tests can pin their luck.
// (The city itself is built from its own seeded RNG in geo.ts.) Use `rand01()` instead of Math.random().
let s = (Date.now() ^ 0x9e3779b9) >>> 0;

/** Re-seed the runtime stream (tests call this to get repeatable behaviour). */
export function reseedRuntime(seed: number): void { s = seed >>> 0; }

/** Uniform float in [0, 1), mulberry32. */
export function rand01(): number {
  s = (s + 0x6d2b79f5) >>> 0;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
