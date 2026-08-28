"use client";

import Readout from "../Readout";
import { useAltitude, useVelocity, usePressure, useLoad, pad } from "@/lib/telemetry";

/**
 * Layout family: instrument rail. Headline on the left, live scroll-linked
 * flight data stacked on the right. The numbers are the second read.
 */
export default function Ascent() {
  const altitude = useAltitude();
  const velocity = useVelocity();
  const pressure = usePressure();
  const load = useLoad();

  const rows = [
    { label: "Altitude", value: altitude, unit: "km", format: (v: number) => pad(v / 1000, 3) },
    { label: "Velocity", value: velocity, unit: "km/h", format: (v: number) => pad(v, 5) },
    { label: "Dynamic pressure", value: pressure, unit: "kPa", format: (v: number) => v.toFixed(1) },
    { label: "Cabin load", value: load, unit: "g", format: (v: number) => v.toFixed(2) },
  ];

  return (
    <div className="grid gap-12 md:grid-cols-12 md:items-end md:gap-10">
      <div className="scrim md:col-span-6">
        <h2 className="text-[clamp(2.75rem,8vw,6rem)] font-light leading-[0.9] tracking-[-0.035em]">
          Ascent
        </h2>
        <p className="mt-5 max-w-[34ch] text-balance text-base font-light leading-relaxed text-dust md:text-lg">
          The blue thins to nothing. Nobody tells you how fast it goes.
        </p>
      </div>

      <dl className="scrim md:col-span-5 md:col-start-8">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-baseline justify-between gap-4 border-t border-border py-3"
          >
            <dt className="hud-label">{row.label}</dt>
            <dd className="flex items-baseline gap-1.5">
              <Readout
                value={row.value}
                format={row.format}
                className="text-xl font-light text-star md:text-2xl"
              />
              <span className="hud-label">{row.unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
