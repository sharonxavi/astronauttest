/**
 * Where the planet currently is in world space.
 *
 * Published once per frame by `Earth` so other scene content can avoid it. The
 * asteroid field in particular occupies a slab that overlaps the planet's
 * volume, and without this rocks intersect the surface as the Earth recedes.
 *
 * A plain object rather than state: written every frame, never re-renders.
 */
export const earthState = {
  x: 0,
  y: -14,
  z: -16,
  /** world radius */
  r: 7.2,
  /** 0 when fully faded out */
  presence: 0,
};
