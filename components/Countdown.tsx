"use client";

import { useRef } from "react";
import { motion, useTransform, useMotionValueEvent, useReducedMotion } from "motion/react";
import { scrollProgress } from "@/lib/scrollStore";
import { ACT_RANGES } from "@/lib/acts";

const [, IGNITION_END] = ACT_RANGES[0];

/**
 * Act 1 chrome: the countdown ticks down with scroll and the frame kicks once at
 * zero. Both are driven off motion values - the shake is a transform on a
 * wrapper, never a layout property.
 */
export default function Countdown() {
  const reduce = useReducedMotion();
  const numRef = useRef<HTMLSpanElement>(null);

  // Countdown runs across the first ~70% of act one.
  const t = useTransform(scrollProgress, [0, IGNITION_END * 0.7], [9, 0], { clamp: true });

  useMotionValueEvent(t, "change", (v) => {
    if (numRef.current) {
      numRef.current.textContent = `T-00:00:0${Math.max(0, Math.ceil(v))}`;
    }
  });

  // A single hard kick as the count hits zero, then it settles.
  const shake = useTransform(
    scrollProgress,
    [IGNITION_END * 0.66, IGNITION_END * 0.72, IGNITION_END * 0.82, IGNITION_END],
    [0, 1, 0.35, 0],
  );
  const x = useTransform(shake, (s) => (reduce ? 0 : Math.sin(s * 48) * s * 5));
  const y = useTransform(shake, (s) => (reduce ? 0 : Math.cos(s * 61) * s * 4));
  const glow = useTransform(shake, [0, 1], [0, 0.55]);

  return (
    <motion.div style={{ x, y }} className="flex flex-col gap-4">
      <span ref={numRef} className="tabular text-sm text-dust">
        T-00:00:09
      </span>
      <motion.div
        className="h-px w-full max-w-xs"
        style={{
          opacity: glow,
          background: "linear-gradient(90deg, transparent, #fb923c, transparent)",
        }}
      />
    </motion.div>
  );
}
