"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { useReducedMotion } from "motion/react";
import {
  writeScroll,
  scrollProgress,
  scrollYPx,
  scrollVelocity,
  scrollLock,
} from "@/lib/scrollStore";

/**
 * Lenis owns the scroll loop and is the single source of scroll truth for both
 * layers of the page: the DOM (via shared motion values) and the R3F canvas
 * (via the plain `scrollState` object read inside `useFrame`). Feeding one
 * source keeps the 2D and 3D clocks from drifting apart, which is what makes
 * the text and the camera land on the same beat.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();

  useEffect(() => {
    const seedNative = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      writeScroll(max > 0 ? window.scrollY / max : 0, 0, window.scrollY);
    };

    if (reduce) {
      // Native scroll, no smoothing — the store still needs feeding so the
      // scene and HUD track position.
      scrollLock.stop = () => {
        document.documentElement.style.overflow = "hidden";
      };
      scrollLock.start = () => {
        document.documentElement.style.overflow = "";
      };
      seedNative();
      window.addEventListener("scroll", seedNative, { passive: true });
      return () => window.removeEventListener("scroll", seedNative);
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      // Never fight native touch scrolling — iOS Safari especially.
      syncTouch: false,
      touchMultiplier: 1.6,
    });

    lenis.on("scroll", (e: Lenis) => {
      writeScroll(e.progress, e.velocity, e.scroll);
    });
    seedNative();

    scrollLock.stop = () => lenis.stop();
    scrollLock.start = () => lenis.start();

    if (process.env.NODE_ENV !== "production") {
      const w = window as unknown as { __lenis?: Lenis; __scroll?: unknown };
      w.__lenis = lenis;
      w.__scroll = { scrollProgress, scrollYPx, scrollVelocity };
    }

    let frameId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frameId = requestAnimationFrame(raf);
    };
    frameId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(frameId);
      lenis.destroy();
      scrollLock.stop = () => {};
      scrollLock.start = () => {};
    };
  }, [reduce]);

  return <>{children}</>;
}
