"use client";

import { useRef } from "react";
import { useMotionValueEvent, useSpring, motion } from "motion/react";
import { ACTS, ACT_RANGES } from "@/lib/acts";
import { scrollProgress } from "@/lib/scrollStore";

const pad = (n: number, len: number) => Math.floor(n).toString().padStart(len, "0");

/**
 * Fixed mission HUD: act index, scroll-linked telemetry, progress spine.
 * Everything here is driven by motion values, so scrolling never re-renders it
 * (the act label is the one exception - it changes six times over the page).
 */
export default function Hud() {
  const scrollYProgress = scrollProgress;
  const labelRef = useRef<HTMLSpanElement>(null);
  const indexRef = useRef<HTMLSpanElement>(null);
  const labelMobileRef = useRef<HTMLSpanElement>(null);
  const indexMobileRef = useRef<HTMLSpanElement>(null);

  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });

  // Act label swaps on band change only.
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const i = ACT_RANGES.findIndex(
      ([s, e], idx) => p >= s && (p < e || idx === ACT_RANGES.length - 1),
    );
    const act = ACTS[i < 0 ? 0 : i];
    const counter = `${pad(act.index + 1, 2)} / ${pad(ACTS.length, 2)}`;
    for (const node of [labelRef.current, labelMobileRef.current]) {
      if (node && node.textContent !== act.title) node.textContent = act.title;
    }
    for (const node of [indexRef.current, indexMobileRef.current]) {
      if (node) node.textContent = counter;
    }
    document.documentElement.style.setProperty("--act-accent", act.accent);
  });

  return (
    <>
      {/* Small screens: act name plus a progress hairline. The side telemetry
          columns are dropped rather than crammed - there is no room for them
          without crowding the type. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 md:hidden">
        <div className="flex items-center justify-between px-5 py-4">
          <span className="hud-label text-star">ORBIT</span>
          <div className="flex items-baseline gap-2">
            <span ref={indexMobileRef} className="hud-label tabular">
              01 / 06
            </span>
            <span
              ref={labelMobileRef}
              className="text-[0.625rem] font-medium uppercase tracking-[0.22em] text-[var(--act-accent)] transition-colors duration-700"
            >
              Ignition
            </span>
          </div>
        </div>
        <div className="h-px w-full bg-border">
          <motion.div
            className="h-full w-full origin-left bg-[var(--act-accent)]"
            style={{ scaleX: smooth }}
          />
        </div>
      </div>

    <div className="pointer-events-none fixed inset-0 z-40 hidden md:block">
      {/* top bar */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-8 py-6">
        <div className="flex items-baseline gap-3">
          <span className="hud-label text-star">ORBIT</span>
          <span className="hud-label">MSN-04</span>
        </div>
        <div className="flex items-baseline gap-3">
          <span ref={indexRef} className="hud-label tabular">
            01 / 06
          </span>
          <span
            ref={labelRef}
            className="text-[0.625rem] font-medium uppercase tracking-[0.22em] text-[var(--act-accent)] transition-colors duration-700"
          >
            Ignition
          </span>
        </div>
      </div>

      {/* right progress spine */}
      <div className="absolute right-8 top-1/2 h-56 -translate-y-1/2">
        <div className="relative h-full w-px bg-border">
          <motion.div
            className="absolute inset-x-0 top-0 origin-top bg-[var(--act-accent)]"
            style={{ scaleY: smooth, height: "100%" }}
          />
          {ACT_RANGES.map(([start], i) => (
            <span
              key={i}
              className="absolute -left-[3px] size-[7px] -translate-y-1/2 rounded-full border border-border bg-void"
              style={{ top: `${start * 100}%` }}
            />
          ))}
        </div>
      </div>

    </div>
    </>
  );
}
