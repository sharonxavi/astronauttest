"use client";

import { useEffect, useState, type RefObject } from "react";
import { useTransform, type MotionValue } from "motion/react";
import { scrollYPx } from "./scrollStore";

/**
 * Per-section scroll progress derived from the global Lenis-fed scroll position,
 * matching motion's ["start end", "end start"] offset: 0 when the section's top
 * reaches the bottom of the viewport, 1 when its bottom leaves the top.
 *
 * Measured on mount and on resize only - never per frame.
 */
export function useSectionProgress(ref: RefObject<HTMLElement | null>): MotionValue<number> {
  const [bounds, setBounds] = useState({ start: 0, end: 1 });

  useEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const vh = window.innerHeight;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const height = el.offsetHeight;
      const start = top - vh;
      const end = top + height;
      setBounds({ start, end: end > start ? end : start + 1 });
    };

    measure();
    window.addEventListener("resize", measure);

    // Fonts and images can shift layout after first paint.
    const ro = new ResizeObserver(measure);
    if (ref.current) ro.observe(ref.current);
    document.fonts?.ready.then(measure).catch(() => {});

    return () => {
      window.removeEventListener("resize", measure);
      ro.disconnect();
    };
  }, [ref]);

  return useTransform(scrollYPx, [bounds.start, bounds.end], [0, 1], { clamp: true });
}
