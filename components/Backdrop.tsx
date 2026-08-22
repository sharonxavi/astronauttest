"use client";

import { motion, useTransform } from "motion/react";
import { scrollProgress } from "@/lib/scrollStore";

/**
 * Fixed atmospheric gradient behind the 3D canvas: launch haze → blue sky →
 * black space → nebula → re-entry orange → ocean. Also the complete visual
 * fallback when the canvas is absent (reduced motion, WebGL failure).
 */
export default function Backdrop() {
  const scrollYProgress = scrollProgress;

  const sky = useTransform(
    scrollYProgress,
    [0, 0.12, 0.28, 0.46, 0.66, 0.84, 1],
    [
      "radial-gradient(120% 80% at 50% 100%, #f8b878 0%, #7ba7d4 32%, #0b0b10 78%)",
      "radial-gradient(120% 90% at 50% 100%, #9cc0e6 0%, #2d5f9e 38%, #05060a 82%)",
      "radial-gradient(110% 90% at 50% 95%, #1e3a8a 0%, #0a1128 42%, #05060a 84%)",
      "radial-gradient(100% 100% at 50% 50%, #0a1128 0%, #05060a 70%)",
      "radial-gradient(90% 90% at 62% 42%, #3b1a5c 0%, #120a22 45%, #05060a 80%)",
      "radial-gradient(85% 85% at 50% 60%, #7c2d12 0%, #1a0a08 48%, #05060a 82%)",
      "radial-gradient(120% 90% at 50% 8%, #1e3a5f 0%, #0a1420 46%, #05060a 86%)",
    ],
  );

  const vignette = useTransform(scrollYProgress, [0, 0.45, 1], [0.35, 0.72, 0.45]);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10">
      <motion.div className="absolute inset-0" style={{ background: sky }} />
      <motion.div
        className="absolute inset-0"
        style={{
          opacity: vignette,
          background:
            "radial-gradient(120% 90% at 50% 50%, transparent 30%, #05060a 100%)",
        }}
      />
    </div>
  );
}
