"use client";

import { useTransform, type MotionValue } from "motion/react";
import { scrollProgress } from "./scrollStore";

/**
 * One flight profile, shared by the HUD and the Ascent readouts, so a number
 * shown in two places can never disagree with itself.
 *
 * These figures are narrative, not engineering claims. ORBIT is a concept
 * piece and says so on the page.
 */
export function useAltitude(): MotionValue<number> {
  return useTransform(
    scrollProgress,
    [0, 0.18, 0.42, 0.72, 0.88, 1],
    [0, 84_000, 408_000, 1_240_000, 240_000, 0],
  );
}

export function useVelocity(): MotionValue<number> {
  return useTransform(
    scrollProgress,
    [0, 0.16, 0.4, 0.75, 0.93, 1],
    [0, 11_200, 27_600, 39_400, 8_100, 0],
  );
}

/** Dynamic pressure: peaks in the thick air of early ascent, then falls away. */
export function usePressure(): MotionValue<number> {
  return useTransform(scrollProgress, [0, 0.07, 0.13, 0.3, 1], [0, 21.4, 34.8, 0.2, 0]);
}

/** Cabin load in g, heaviest at staging and again on entry. */
export function useLoad(): MotionValue<number> {
  return useTransform(
    scrollProgress,
    [0, 0.09, 0.2, 0.45, 0.86, 0.93, 1],
    [1, 3.2, 1.4, 0, 0, 4.1, 1],
  );
}

export const pad = (n: number, len: number) =>
  Math.max(0, Math.floor(n)).toString().padStart(len, "0");
