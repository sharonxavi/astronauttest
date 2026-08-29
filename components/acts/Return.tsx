"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Layout family: sequence list. Re-entry is a checklist in real life, so it is
 * one here too. Steps cascade in rather than arriving all at once.
 */
const STEPS = [
  { time: "10:41:02", name: "Deorbit burn", note: "Retrograde, 4 minutes 38 seconds." },
  { time: "10:58:17", name: "Entry interface", note: "Atmosphere at 122 km. Plasma builds." },
  { time: "11:01:44", name: "Peak heating", note: "Shield face reaches 1,650 C." },
  { time: "11:03:09", name: "Drogues", note: "Two chutes, stabilising the roll." },
  { time: "11:03:51", name: "Mains", note: "Three canopies. Descent slows to 8 m/s." },
  { time: "11:04:16", name: "Splashdown", note: "Recovery ship holding 900 m off." },
];

export default function ReturnAct() {
  const reduce = useReducedMotion();

  return (
    <div className="scrim max-w-[34rem]">
      <span className="hud-label tabular text-[var(--act-accent)]">Re-entry sequence</span>

      <h2 className="mt-4 text-[clamp(2.25rem,6vw,4.5rem)] font-light leading-[0.92] tracking-[-0.035em]">
        Return
      </h2>

      <ol className="mt-8 grid gap-y-0.5">
        {STEPS.map((step, i) => (
          <motion.li
            key={step.name}
            initial={reduce ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.5, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-[auto_1fr] items-baseline gap-4 py-2"
          >
            <span className="tabular text-xs text-dim">{step.time}</span>
            <span>
              <span className="block text-base font-medium text-star md:text-lg">
                {step.name}
              </span>
              <span className="mt-0.5 block text-sm font-light leading-relaxed text-dust">
                {step.note}
              </span>
            </span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}
