"use client";

import Countdown from "../Countdown";

/**
 * Layout family: anchored display type. Left column, weighted to the lower half
 * so the figure keeps the upper frame to itself. A centred stack put the
 * headline straight across the astronaut's legs.
 */
export default function Ignition() {
  return (
    <div className="flex min-h-[52vh] flex-col justify-end pb-[12vh]">
      <div className="scrim max-w-[46ch]">
        <Countdown />

        <h2 className="mt-5 text-[clamp(3rem,10vw,7.5rem)] font-light leading-[0.86] tracking-[-0.04em]">
          Ignition
        </h2>

        <p className="mt-5 max-w-[38ch] text-base font-light leading-relaxed text-dust md:text-lg">
          Nine seconds of held breath, then seven million pounds of thrust.
        </p>
      </div>
    </div>
  );
}
