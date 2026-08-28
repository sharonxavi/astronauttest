"use client";

/**
 * Layout family: full-width quote, anchored low. The figure owns the centre of
 * frame in every act, so copy that centres vertically lands straight on top of
 * it. This sits in the lower third and lets the beacon hold the upper right.
 */
export default function Discovery() {
  return (
    <div className="flex min-h-[72vh] flex-col justify-end">
      <figure className="scrim mx-auto max-w-3xl text-center">
        <blockquote className="text-[clamp(1.75rem,4.6vw,3.5rem)] font-light leading-[1.06] tracking-[-0.03em] text-balance">
          Something is out there. It has been waiting longer than we have existed.
        </blockquote>
        <figcaption className="hud-label mt-6">Mission log, 09:52</figcaption>
        <h2 className="sr-only">Discovery</h2>
      </figure>
    </div>
  );
}
