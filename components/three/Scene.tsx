"use client";

import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Stars, AdaptiveDpr, Preload } from "@react-three/drei";
import { useReducedMotion } from "motion/react";
import Astronaut from "./Astronaut";
import Nebula from "./Nebula";
import Rig from "./Rig";
import StarLayer from "./StarLayer";
import Effects from "./Effects";
import Asteroids from "./Asteroids";
import Station from "./Station";
import Warmup from "./Warmup";

/**
 * The fixed 3D layer. Sits behind the scrolling content, which is transparent
 * throughout - the canvas never scrolls, only its contents move.
 */
export default function Scene({ onReady }: { onReady?: () => void }) {
  const reduce = useReducedMotion() ?? false;
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const set = () => setMobile(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      <Canvas
        dpr={[1, mobile ? 1.5 : 2]}
        gl={{ antialias: false, powerPreference: "high-performance", alpha: true }}
        camera={{ fov: 42, near: 0.1, far: 220, position: [0, 0, 5] }}
        shadows={false}
        onCreated={(state) => {
          if (process.env.NODE_ENV !== "production") {
            (window as unknown as { __r3f?: unknown }).__r3f = state;
          }
          onReady?.();
        }}
      >
        <StarLayer mobile={mobile}>
          <Stars
            radius={90}
            depth={55}
            count={mobile ? 1200 : 4200}
            factor={3.6}
            saturation={0}
            fade
            speed={reduce ? 0 : 0.4}
          />
        </StarLayer>
        <Nebula mobile={mobile} reduce={reduce} />
        <Station reduce={reduce} />
        <Asteroids mobile={mobile} />
        <Rig reduce={reduce} />
        <Astronaut reduce={reduce} />
        <Effects mobile={mobile} />
        <Warmup />
        <AdaptiveDpr pixelated />
        <Preload all />
      </Canvas>
    </div>
  );
}
