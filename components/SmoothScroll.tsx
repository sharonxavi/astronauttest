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
      // Native scroll, no smoothing - the store still needs feeding so the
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
      // Never fight native touch scrolling - iOS Safari especially.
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

    // Route in-page anchors through Lenis. A native hash jump teleports the
    // scroll position, which Lenis then fights on its next frame - the result
    // is a visible snap-back. Handled here so every anchor on the page eases.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const link = (event.target as HTMLElement | null)?.closest?.('a[href^="#"]');
      if (!(link instanceof HTMLAnchorElement)) return;

      const id = link.getAttribute("href")?.slice(1);
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;

      event.preventDefault();
      lenis.scrollTo(target, { offset: 0, duration: 1.4 });
      // Keep the URL and focus honest for keyboard and screen-reader users.
      history.replaceState(null, "", `#${id}`);
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
    };
    document.addEventListener("click", onClick);

    let frameId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frameId = requestAnimationFrame(raf);
    };
    frameId = requestAnimationFrame(raf);

    return () => {
      document.removeEventListener("click", onClick);
      cancelAnimationFrame(frameId);
      lenis.destroy();
      scrollLock.stop = () => {};
      scrollLock.start = () => {};
    };
  }, [reduce]);

  return <>{children}</>;
}
