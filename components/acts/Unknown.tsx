"use client";

/**
 * Layout family: editorial prose. The only act that stops and actually reads
 * like writing, stacked vertically rather than split, so it has one message.
 */
export default function Unknown() {
  return (
    <div className="scrim max-w-[62ch]">
      <span className="hud-label tabular text-[var(--act-accent)]">T+04:18:33</span>

      <h2 className="mt-4 text-[clamp(2.5rem,7vw,5.25rem)] font-light leading-[0.92] tracking-[-0.035em]">
        The unknown
      </h2>

      <div className="mt-7 space-y-5 text-base font-light leading-relaxed text-dust md:text-lg">
        <p>
          Out here the dark has colour in it, if you look long enough. Not the
          black of a closed room. Something closer to deep water, with structure
          in it that the eye keeps trying to resolve and never quite can.
        </p>
        <p>
          The radio delay stretches past a minute each way. Every question you
          ask has already gone stale by the time an answer comes back, so you
          stop asking, and the quiet turns into the thing you actually came for.
        </p>
      </div>
    </div>
  );
}
