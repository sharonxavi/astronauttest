"use client";

import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  EffectComposer,
  Bloom,
  Vignette,
  ChromaticAberration,
  Noise,
} from "@react-three/postprocessing";
import { BlendFunction, KernelSize } from "postprocessing";
import { Vector2 } from "three";
import { scrollState, band, smoothstep, lerp } from "@/lib/scrollStore";

/**
 * Cinematic grade. Without this the render is technically correct and visually
 * flat: the visor, the beacon and the Earth limb all have real luminance that
 * never blooms, so nothing reads as a light source.
 *
 * Bloom does the heavy lifting. Aberration and vignette are kept low enough to
 * be felt rather than seen, and both lift during the deep-space and re-entry
 * acts where the optics should feel stressed.
 */
export default function Effects({ mobile = false }: { mobile?: boolean }) {
  // Mutated in the frame loop and handed to the pass once. Reading a ref
  // during render is disallowed, and this value never needs to re-render.
  const aberration = useMemo(() => new Vector2(0.0004, 0.0004), []);

  useFrame(() => {
    const p = scrollState.progress;
    // Optics strain: mild through orbit, strongest at the discovery light and
    // again in the plasma of re-entry.
    const peak = smoothstep(band(p, 0.62, 0.78));
    const entry = smoothstep(band(p, 0.86, 0.95));
    const strain = Math.max(peak, entry);
    const v = lerp(0.0004, 0.0022, strain);
    aberration.set(v, v);
  });

  return (
    <EffectComposer multisampling={mobile ? 0 : 2}>
      <Bloom
        intensity={mobile ? 0.9 : 1.35}
        luminanceThreshold={0.22}
        luminanceSmoothing={0.32}
        kernelSize={mobile ? KernelSize.SMALL : KernelSize.LARGE}
        mipmapBlur
      />
      <ChromaticAberration
        offset={aberration}
        radialModulation
        modulationOffset={0.35}
        blendFunction={BlendFunction.NORMAL}
      />
      <Vignette offset={0.28} darkness={0.72} eskil={false} />
      <Noise premultiply blendFunction={BlendFunction.OVERLAY} opacity={0.16} />
    </EffectComposer>
  );
}
