"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group } from "three";
import { scrollState, band, smoothstep } from "@/lib/scrollStore";

/**
 * Wraps the star field so it can appear as the atmosphere thins and disappear
 * again on re-entry — drei's <Stars> has no opacity control of its own, so the
 * group's visibility and scale do the work.
 */
export default function StarLayer({
  mobile = false,
  children,
}: {
  mobile?: boolean;
  children: React.ReactNode;
}) {
  const g = useRef<Group>(null);

  useFrame(() => {
    if (!g.current) return;
    const p = scrollState.progress;
    const out = smoothstep(band(p, 0.1, 0.3));
    const home = 1 - smoothstep(band(p, 0.9, 0.98));
    g.current.visible = out * home > 0.02;
    g.current.scale.setScalar(1 + p * (mobile ? 0.05 : 0.12));
  });

  return <group ref={g}>{children}</group>;
}
