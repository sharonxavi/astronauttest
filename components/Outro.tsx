"use client";

import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";

export default function Outro() {
  return (
    <section
      aria-label="Begin your own mission"
      className="relative flex min-h-[100dvh] w-full items-center justify-center px-6 pb-24 pt-16"
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-20%" }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-2xl text-center"
      >
        <span className="hud-label">Mission complete</span>
        <h2 className="mt-6 text-[clamp(2rem,6vw,4rem)] font-light leading-[1.02] tracking-[-0.03em]">
          Every flight starts as
          <br />
          somebody&rsquo;s impossible idea.
        </h2>
        <p className="mx-auto mt-6 max-w-[42ch] text-balance font-light leading-relaxed text-dust">
          ORBIT is a concept piece. The next one could be yours.
        </p>

        <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="#ignition"
            className="group inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-star px-7 py-3.5 text-sm font-medium text-void transition-transform duration-200 hover:scale-[1.03] active:scale-[0.99]"
          >
            Begin your mission
            <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </a>
          <a
            href="#zero-g"
            className="inline-flex cursor-pointer items-center whitespace-nowrap rounded-full border border-border px-7 py-3.5 text-sm font-light text-dust transition-colors duration-200 hover:border-[var(--act-accent)] hover:text-star"
          >
            Replay zero-g
          </a>
        </div>

        <div className="mt-20 flex items-center justify-between border-t border-border pt-6">
          <span className="hud-label">ORBIT / MSN-04</span>
          <span className="hud-label tabular">SPLASHDOWN 11:04:16</span>
        </div>
      </motion.div>
    </section>
  );
}
