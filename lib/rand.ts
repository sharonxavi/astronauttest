/**
 * Deterministic PRNG.
 *
 * Scene content must be identical on every render and between server and
 * client, so `Math.random` is not an option (React's compiler lint rejects it
 * in render for exactly this reason). Seed per feature to keep fields from
 * correlating with each other.
 */
export function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
