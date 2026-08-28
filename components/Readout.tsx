"use client";

import { useRef } from "react";
import { useMotionValueEvent, type MotionValue } from "motion/react";

/**
 * Telemetry number that counts with scroll. The value is written straight to
 * textContent from the motion value - the component never re-renders.
 */
export default function Readout({
  value,
  format,
  className = "",
}: {
  value: MotionValue<number>;
  format: (v: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useMotionValueEvent(value, "change", (v) => {
    if (ref.current) ref.current.textContent = format(v);
  });

  return (
    <span ref={ref} className={`tabular ${className}`}>
      {format(value.get())}
    </span>
  );
}
