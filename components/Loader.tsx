"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useMotionValueEvent } from "motion/react";

const MIN_MS = 1100; // never flash - the gate is part of the story

/**
 * Launch gate. Holds the page until fonts and the WebGL context are up, with a
 * floor on the duration so the hand-off reads as intentional.
 *
 * The percentage is a motion value written straight to the DOM, so the bar
 * animates every frame without re-rendering the component.
 */
export default function Loader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const pct = useMotionValue(0);
  const [gone, setGone] = useState(false);
  const numRef = useRef<HTMLSpanElement>(null);

  useMotionValueEvent(pct, "change", (v) => {
    if (numRef.current) {
      numRef.current.textContent = Math.round(v * 100)
        .toString()
        .padStart(3, "0");
    }
  });

  useEffect(() => {
    const startedAt = Date.now();
    let raf = 0;
    let settled = false;

    const tick = () => {
      const floor = Math.min(1, (Date.now() - startedAt) / MIN_MS);
      // Crawls to 90% on time alone; the last 10% needs the real ready signal.
      const target = ready ? 1 : Math.min(0.9, floor * 0.9);
      const next = pct.get() + (target - pct.get()) * 0.12;
      pct.set(next > 0.999 ? 1 : next);

      if (!settled && next >= 0.995) {
        settled = true;
        window.setTimeout(() => {
          setGone(true);
          onDone();
        }, 260);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, onDone, pct]);

  return (
    <AnimatePresence>
      {!gone && (
        <motion.div
          key="loader"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-void"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="w-full max-w-sm px-8">
            <div className="mb-4 flex items-baseline justify-between">
              <span className="hud-label">Preparing for launch</span>
              <span ref={numRef} className="tabular text-xs text-dust">
                000
              </span>
            </div>
            <div className="h-px w-full bg-border">
              <motion.div className="h-full w-full origin-left bg-star" style={{ scaleX: pct }} />
            </div>
            <div className="mt-4 flex justify-between">
              <span className="hud-label">ORBIT</span>
              <span className="hud-label">MSN-04</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
