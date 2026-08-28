"use client";

import { useRef } from "react";
import { motion, useTransform, useReducedMotion } from "motion/react";
import type { Act } from "@/lib/acts";
import { useSectionProgress } from "@/lib/useSectionProgress";

/**
 * Scroll shell for one act: pins a full-height stage and eases its contents in
 * and out with scroll position. It owns no composition of its own. Each act
 * supplies its own layout, so no two sections read as the same template.
 */
export default function ActSection({
  act,
  children,
}: {
  act: Act;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  const scrollYProgress = useSectionProgress(ref);

  const opacity = useTransform(scrollYProgress, [0.12, 0.32, 0.68, 0.88], [0, 1, 1, 0]);
  const y = useTransform(scrollYProgress, [0.12, 0.5, 0.88], [40, 0, -40]);
  const blur = useTransform(scrollYProgress, [0.12, 0.32, 0.68, 0.88], [8, 0, 0, 8]);
  const filter = useTransform(blur, (b) => `blur(${b.toFixed(1)}px)`);

  // Under reduced motion the copy is simply present. Keeping the scroll-linked
  // fade would leave a reader parked mid-section looking at 0-opacity text.
  const style = reduce ? undefined : { opacity, y, filter };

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
          <motion.div style={style}>{children}</motion.div>
        </div>
      </div>
    </section>
  );
}
