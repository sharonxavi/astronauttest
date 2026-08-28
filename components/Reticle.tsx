"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { subjectScreen } from "@/lib/subject";

/**
 * Tracking interface. Corner brackets lock onto the astronaut in screen space,
 * with a leader line out to a suit readout, so the chrome behaves like an
 * instrument watching the subject rather than decoration parked in a corner.
 *
 * Driven straight from the R3F frame via `subjectScreen` and written to the DOM
 * with direct style assignment: this updates every frame and must never
 * re-render React.
 */
export default function Reticle() {
  const box = useRef<HTMLDivElement>(null);
  const leader = useRef<SVGLineElement>(null);
  const callout = useRef<HTMLDivElement>(null);
  const rangeVal = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    let frame = 0;

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const el = box.current;
      if (!el) return;

      const { x, y, h, visible } = subjectScreen;
      if (!visible || h < 40) {
        el.style.opacity = "0";
        if (callout.current) callout.current.style.opacity = "0";
        if (leader.current) leader.current.style.opacity = "0";
        return;
      }

      // Frame the figure with a little air around it.
      const size = Math.max(88, h * 1.12);
      el.style.opacity = "1";
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.transform = `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`;

      // Callout sits to the upper right of the bracket, clamped on screen.
      const cx = Math.min(window.innerWidth - 190, x + size * 0.5);
      const cy = Math.min(window.innerHeight - 96, y + size * 0.42);
      if (callout.current) {
        callout.current.style.opacity = "1";
        callout.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      }
      if (leader.current) {
        leader.current.style.opacity = "1";
        leader.current.setAttribute("x1", String(x + size * 0.3));
        leader.current.setAttribute("y1", String(y + size * 0.22));
        leader.current.setAttribute("x2", String(cx - 8));
        leader.current.setAttribute("y2", String(cy + 10));
      }

      if (rangeVal.current) {
        // Apparent size stands in for range: bigger on screen means closer.
        rangeVal.current.textContent = (2400 / Math.max(1, h)).toFixed(2);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-30 hidden md:block" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full">
        <line
          ref={leader}
          stroke="var(--act-accent)"
          strokeWidth="1"
          strokeDasharray="3 4"
          opacity="0"
          style={{ transition: "opacity 400ms" }}
        />
      </svg>

      {/* Bracket: four corners, no full box. A closed rectangle reads as a
          screenshot tool; corners read as an instrument. */}
      <div
        ref={box}
        className="absolute left-0 top-0 opacity-0"
        style={{ transition: "opacity 500ms" }}
      >
        {[
          "left-0 top-0 border-l border-t",
          "right-0 top-0 border-r border-t",
          "left-0 bottom-0 border-l border-b",
          "right-0 bottom-0 border-r border-b",
        ].map((pos) => (
          <span
            key={pos}
            className={`absolute size-5 border-[var(--act-accent)] opacity-70 ${pos}`}
          />
        ))}
        {!reduce && (
          <span className="absolute left-1/2 top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--act-accent)] opacity-80" />
        )}
      </div>

      <div
        ref={callout}
        className="absolute left-0 top-0 w-[170px] opacity-0"
        style={{ transition: "opacity 500ms" }}
      >
        <div className="border-l border-[var(--act-accent)] pl-3">
          <div className="hud-label text-[var(--act-accent)]">EVA-1 tracking</div>
          <div className="mt-1 flex items-baseline justify-between gap-4">
            <span className="hud-label">Range</span>
            <span className="tabular text-[0.7rem] text-star">
              <span ref={rangeVal}>0.00</span> km
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
