"use client";

import { useRef } from "react";
import { useTransform, useMotionValueEvent, useSpring, motion } from "motion/react";
import { ACTS, ACT_RANGES } from "@/lib/acts";
import { scrollProgress } from "@/lib/scrollStore";
import Readout from "./Readout";

const pad = (n: number, len: number) => Math.floor(n).toString().padStart(len, "0");

/**
 * Fixed mission HUD: act index, scroll-linked telemetry, progress spine.
 * Everything here is driven by motion values, so scrolling never re-renders it
 * (the act label is the one exception — it changes six times over the page).
 */
export default function Hud() {
  const scrollYProgress = scrollProgress;
  const labelRef = useRef<HTMLSpanElement>(null);
  const indexRef = useRef<HTMLSpanElement>(null);

  const smooth = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: 0.4 });

  // Telemetry: altitude climbs, peaks in deep space, falls on re-entry.
  const altitude = useTransform(
    scrollYProgress,
    [0, 0.18, 0.42, 0.72, 0.88, 1],
    [0, 84_000, 408_000, 1_240_000, 240_000, 0],
  );
  const velocity = useTransform(
    scrollYProgress,
    [0, 0.16, 0.4, 0.75, 0.93, 1],
    [0, 11_200, 27_600, 39_400, 8_100, 0],
  );

  // Act label swaps on band change only.
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const i = ACT_RANGES.findIndex(
      ([s, e], idx) => p >= s && (p < e || idx === ACT_RANGES.length - 1),
    );
    const act = ACTS[i < 0 ? 0 : i];
    if (labelRef.current && labelRef.current.textContent !== act.title) {
      labelRef.current.textContent = act.title;
    }
    if (indexRef.current) {
      indexRef.current.textContent = `${pad(act.index + 1, 2)} / ${pad(ACTS.length, 2)}`;
    }
    document.documentElement.style.setProperty("--act-accent", act.accent);
  });

  return (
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

      {/* left telemetry */}
      <div className="absolute left-8 top-1/2 -translate-y-1/2 space-y-6">
        <div>
          <div className="hud-label mb-1">Altitude</div>
          <div className="flex items-baseline gap-1">
            <Readout
              value={altitude}
              format={(v) => (v / 1000).toFixed(1)}
              className="text-2xl font-light text-star"
            />
            <span className="hud-label">Mm</span>
          </div>
        </div>
        <div className="hud-rule w-16" />
        <div>
          <div className="hud-label mb-1">Velocity</div>
          <div className="flex items-baseline gap-1">
            <Readout
              value={velocity}
              format={(v) => pad(v, 5)}
              className="text-2xl font-light text-star"
            />
            <span className="hud-label">km/h</span>
          </div>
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

      {/* bottom scroll cue — fades out after the first act */}
      <motion.div
        className="absolute inset-x-0 bottom-6 flex justify-center"
        style={{ opacity: useTransform(scrollYProgress, [0, 0.06], [1, 0]) }}
      >
        <span className="hud-label">Scroll to fly</span>
      </motion.div>
    </div>
  );
}
