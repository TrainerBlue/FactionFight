// Small seeded RNG (mulberry32) so a match can be replayed from its seed and commands.
export function rng(state) {
  // kept as an unsigned 32-bit number, so it never loses precision however many draws a match makes
  let t = (state.seed = (state.seed + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
