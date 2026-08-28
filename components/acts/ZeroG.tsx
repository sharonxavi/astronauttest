"use client";

/**
 * Layout family: maximum negative space. One short line, parked low and left,
 * so the tumbling body owns the frame. Nothing competes with it here.
 */
export default function ZeroG() {
  return (
    <div className="scrim flex min-h-[62vh] flex-col justify-end">
      <p className="max-w-[22ch] text-[clamp(1.75rem,4.4vw,3.25rem)] font-light leading-[1.12] tracking-[-0.02em] text-star">
        Down stops existing. You are simply falling, forever, around a planet.
      </p>
      <h2 className="sr-only">Zero Gravity</h2>
    </div>
  );
}
