"use client";

import { useRef } from "react";
import { motion, useTransform, useReducedMotion } from "motion/react";
import type { Act } from "@/lib/acts";
import { useSectionProgress } from "@/lib/useSectionProgress";
import Countdown from "./Countdown";

/**
 * One act of the flight. Each act owns a different text composition so no two
 * sections read as the same template — the layout family is chosen by index.
 */
export default function ActSection({ act, children }: { act: Act; children?: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  const scrollYProgress = useSectionProgress(ref);

  // Text lives in the middle of the act and fades at both edges.
  const opacity = useTransform(scrollYProgress, [0.12, 0.32, 0.68, 0.88], [0, 1, 1, 0]);
  const y = useTransform(scrollYProgress, [0.12, 0.5, 0.88], [40, 0, -40]);
  const blur = useTransform(scrollYProgress, [0.12, 0.32, 0.68, 0.88], [8, 0, 0, 8]);
  const filter = useTransform(blur, (b) => `blur(${b.toFixed(1)}px)`);

  const style = reduce ? { opacity } : { opacity, y, filter };

  // Alternate composition per act so the page never repeats a layout family.
  const align =
    act.index === 0
      ? "items-center text-center"
      : act.index % 2 === 1
        ? "items-start text-left"
        : "items-end text-right";

  return (
    <section
      ref={ref}
      id={act.id}
      aria-label={act.title}
      className="relative flex w-full items-center justify-center"
      style={{ height: `${act.vh}vh` }}
    >
      <div className="sticky top-0 flex h-[100dvh] w-full items-center">
        <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
          <motion.div style={style} className={`flex flex-col gap-5 ${align}`}>
            {act.index === 0 ? (
              <Countdown />
            ) : (
              <div className="flex items-center gap-3">
                <span className="hud-label tabular text-[var(--act-accent)]">{act.label}</span>
                <span className="hud-rule w-10 md:w-16" />
              </div>
            )}

            <h2 className="text-[clamp(2.75rem,9vw,7rem)] font-light leading-[0.92] tracking-[-0.03em]">
              {act.title}
            </h2>

            <p className="max-w-[38ch] text-balance text-base font-light leading-relaxed text-dust md:text-lg">
              {act.line}
            </p>

            {children}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
