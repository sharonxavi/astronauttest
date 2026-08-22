import { motionValue } from "motion/react";
import { ACTS, ACT_RANGES } from "./acts";

/**
 * Lenis is the single source of scroll truth for the whole page.
 *
 * Motion's own `useScroll()` listens for native scroll events, which Lenis does
 * not reliably emit — running both means two clocks that can drift apart. These
 * shared motion values are fed once, from Lenis, and every animated component
 * derives from them. One clock, no drift.
 */
export const scrollProgress = motionValue(0);
export const scrollYPx = motionValue(0);
export const scrollVelocity = motionValue(0);

/**
 * Module-level scroll state.
 *
 * The R3F canvas renders through its own reconciler, so passing scroll through
 * React context/state would mean re-rendering the tree on every frame. Instead a
 * single subscriber writes here and `useFrame` reads it — zero re-renders, and
 * the DOM side keeps using motion values independently.
 */
export const scrollState = {
  /** 0..1 across the whole page */
  progress: 0,
  /** index of the act currently on screen */
  act: 0,
  /** 0..1 within the current act */
  actProgress: 0,
  /** signed scroll velocity, normalised-ish; used for motion lag */
  velocity: 0,
  /** true once the loader has handed off */
  ready: false,
};

/** Set by SmoothScroll so the loader can hold the page still while it gates. */
export const scrollLock: { stop: () => void; start: () => void } = {
  stop: () => {},
  start: () => {},
};

export function writeScroll(progress: number, velocity = 0, y?: number) {
  const p = Math.min(1, Math.max(0, progress));
  scrollState.progress = p;
  scrollState.velocity = velocity;

  scrollProgress.set(p);
  scrollVelocity.set(velocity);
  if (typeof y === "number") scrollYPx.set(y);

  for (let i = 0; i < ACT_RANGES.length; i++) {
    const [start, end] = ACT_RANGES[i];
    if (p >= start && (p < end || i === ACT_RANGES.length - 1)) {
      scrollState.act = i;
      scrollState.actProgress = (p - start) / (end - start);
      break;
    }
  }
}

/** Eased 0..1 ramp between two page-progress marks. */
export function band(p: number, start: number, end: number) {
  if (end === start) return 0;
  const t = Math.min(1, Math.max(0, (p - start) / (end - start)));
  return t;
}

export function smoothstep(t: number) {
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/** Blend a numeric property defined per-act across act boundaries. */
export function perAct(p: number, values: number[]) {
  const n = ACTS.length;
  const scaled = p * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const t = smoothstep(Math.min(1, Math.max(0, scaled - i)));
  return lerp(values[i], values[i + 1], t);
}

/** Blend hex colours defined per-act. Returns [r,g,b] in 0..1. */
export function perActColor(p: number, hexes: string[]): [number, number, number] {
  const n = hexes.length;
  const scaled = p * (n - 1);
  const i = Math.min(n - 2, Math.floor(scaled));
  const t = smoothstep(Math.min(1, Math.max(0, scaled - i)));
  const a = hexToRgb(hexes[i]);
  const b = hexToRgb(hexes[i + 1]);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
  ];
}
