"use client";

import { Suspense, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DirectionalLight, PointLight } from "three";
import { ACTS } from "@/lib/acts";
import { scrollState, perAct, perActColor, band, smoothstep, lerp } from "@/lib/scrollStore";
import Earth from "./Earth";
import Anomaly from "./Anomaly";


const CAM_Z = ACTS.map((a) => a.camZ);

/** Key-light colour per act: harsh white → neutral → purple/cyan → orange. */
const KEY = ["#fff6e8", "#e8f0ff", "#dce8ff", "#b39ddb", "#67e8f9", "#fb923c"];
const FILL = ["#7ba7d4", "#3b82f6", "#1e3a8a", "#7c3aed", "#22d3ee", "#7c2d12"];

/**
 * Camera, lighting and the two set-piece props (Earth, the Discovery light).
 * Everything reads `scrollState` inside useFrame - no React state, no re-renders.
 */
export default function Rig({ reduce = false }: { reduce?: boolean }) {
  const { camera } = useThree();
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<PointLight>(null);
  const rim = useRef<PointLight>(null);

  useFrame((state) => {
    const p = scrollState.progress;
    const t = state.clock.elapsedTime;

    // ── camera ──────────────────────────────────────────────
    const z = perAct(p, CAM_Z);
    const sway = reduce ? 0 : Math.sin(t * 0.28) * 0.18;
    camera.position.set(sway, lerp(0.2, -0.1, p) + (reduce ? 0 : Math.cos(t * 0.22) * 0.12), z);
    camera.lookAt(0, reduce ? 0 : Math.sin(p * Math.PI) * 0.2, 0);

    // ── lighting ────────────────────────────────────────────
    const [kr, kg, kb] = perActColor(p, KEY);
    const [fr, fg, fb] = perActColor(p, FILL);
    if (key.current) {
      key.current.color.setRGB(kr, kg, kb);
      key.current.intensity = lerp(2.6, 1.5, smoothstep(band(p, 0.1, 0.5)));
    }
    if (fill.current) {
      fill.current.color.setRGB(fr, fg, fb);
      fill.current.intensity = 12 + Math.sin(t * 0.5) * 2;
    }
    // Re-entry rim light: only in the final act.
    if (rim.current) {
      const heat = smoothstep(band(p, 0.86, 0.95)) * (1 - smoothstep(band(p, 0.96, 1)));
      rim.current.intensity = heat * 45;
    }

  });

  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight ref={key} position={[3.5, 4, 3]} intensity={2.2} />
      <pointLight ref={fill} position={[-4, -1.5, 2.5]} intensity={12} distance={30} decay={2} />
      <pointLight ref={rim} position={[0, -2.4, -3]} color="#ff7a2f" intensity={0} distance={22} decay={2} />

      {/* Earth needs its own boundary. Without one its useGLTF suspends the
          whole canvas subtree, so the WebGL context is never created, the
          launch gate never clears, and a 1.6 MB model sits on the critical
          path for first view. The planet is below frame at ignition anyway. */}
      <Suspense fallback={null}>
        <Earth reduce={reduce} />
      </Suspense>

      <Anomaly />

    </>
  );
}
