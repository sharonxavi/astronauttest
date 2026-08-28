"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MeshStandardMaterial } from "three";
import { scrollState, lerp } from "@/lib/scrollStore";

const SUIT = "#e8e9ee";
const SUIT_DARK = "#9aa0ad";
const VISOR = "#0b1220";

/**
 * Primitive fallback astronaut. Used while the GLB streams in, and permanently
 * if it fails to load or WebGL is degraded - the scene must never be empty.
 */
export default function AstronautPrimitive({ reduce = false }: { reduce?: boolean }) {
  const root = useRef<Group>(null);
  const limbs = useRef<Group>(null);
  const visorMat = useRef<MeshStandardMaterial>(null);

  useFrame((state) => {
    const g = root.current;
    if (!g) return;

    const t = state.clock.elapsedTime;
    const p = scrollState.progress;
    const act = scrollState.act;
    const ap = scrollState.actProgress;

    if (reduce) {
      g.rotation.set(0.1, 0.5, 0.05);
      g.position.set(0, 0, 0);
      return;
    }

    // Scroll drives rotation directly. Zero-G (act 2) is the hero moment: a full
    // tumble on two axes mapped straight to scroll position.
    const tumble = act === 2 ? ap : act > 2 ? 1 : 0;
    const spin = p * Math.PI * 2.6 + tumble * Math.PI * 1.8;

    g.rotation.y = spin;
    g.rotation.x = Math.sin(p * Math.PI * 2) * 0.5 + tumble * Math.PI * 0.55;
    g.rotation.z = Math.sin(p * Math.PI * 3.1) * 0.22;

    // Idle float - never fully static, even on a paused scroll.
    const breathe = Math.sin(t * 0.7) * 0.08;
    const drift = Math.cos(t * 0.45) * 0.05;
    g.position.y = breathe + Math.sin(p * Math.PI) * 0.25;
    g.position.x = drift + Math.sin(p * Math.PI * 1.7) * 0.35;

    // Limbs relax as gravity leaves, tuck again for re-entry.
    if (limbs.current) {
      const slack = act >= 2 && act <= 4 ? 1 : act === 5 ? 1 - ap : ap;
      limbs.current.rotation.x = lerp(0, 0.5, slack) + Math.sin(t * 0.6) * 0.06;
    }

    // Visor catches the colour of wherever it is.
    if (visorMat.current) {
      visorMat.current.emissiveIntensity = 0.25 + Math.abs(Math.sin(t * 0.9)) * 0.15;
    }
  });

  return (
    <group ref={root} scale={0.85} dispose={null}>
      {/* backpack */}
      <mesh position={[0, 0.05, -0.42]} castShadow={false}>
        <boxGeometry args={[0.78, 0.95, 0.4]} />
        <meshStandardMaterial color={SUIT_DARK} roughness={0.75} metalness={0.05} />
      </mesh>

      {/* torso */}
      <mesh position={[0, 0, 0]}>
        <capsuleGeometry args={[0.44, 0.6, 6, 20]} />
        <meshStandardMaterial color={SUIT} roughness={0.62} metalness={0.04} />
      </mesh>

      {/* chest control panel */}
      <mesh position={[0, 0.12, 0.42]} rotation={[0.1, 0, 0]}>
        <boxGeometry args={[0.34, 0.24, 0.06]} />
        <meshStandardMaterial color="#2a2f3a" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* helmet */}
      <group position={[0, 0.92, 0]}>
        <mesh>
          <sphereGeometry args={[0.46, 32, 32]} />
          <meshStandardMaterial color={SUIT} roughness={0.35} metalness={0.06} />
        </mesh>
        {/* visor */}
        <mesh position={[0, 0.02, 0.16]} rotation={[0, 0, 0]}>
          <sphereGeometry args={[0.38, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
          <meshStandardMaterial
            ref={visorMat}
            color={VISOR}
            emissive="#8ab4ff"
            emissiveIntensity={0.3}
            roughness={0.08}
            metalness={0.85}
          />
        </mesh>
      </group>

      {/* limbs */}
      <group ref={limbs}>
        {/* arms */}
        <mesh position={[-0.62, 0.1, 0]} rotation={[0, 0, 0.55]}>
          <capsuleGeometry args={[0.15, 0.5, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.66} />
        </mesh>
        <mesh position={[0.62, 0.1, 0]} rotation={[0, 0, -0.55]}>
          <capsuleGeometry args={[0.15, 0.5, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.66} />
        </mesh>
        {/* gloves */}
        <mesh position={[-0.83, -0.24, 0]}>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color={SUIT_DARK} roughness={0.7} />
        </mesh>
        <mesh position={[0.83, -0.24, 0]}>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color={SUIT_DARK} roughness={0.7} />
        </mesh>
        {/* legs */}
        <mesh position={[-0.24, -0.86, 0]} rotation={[0, 0, 0.12]}>
          <capsuleGeometry args={[0.17, 0.56, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.66} />
        </mesh>
        <mesh position={[0.24, -0.86, 0]} rotation={[0, 0, -0.12]}>
          <capsuleGeometry args={[0.17, 0.56, 4, 12]} />
          <meshStandardMaterial color={SUIT} roughness={0.66} />
        </mesh>
        {/* boots */}
        <mesh position={[-0.26, -1.24, 0.06]}>
          <boxGeometry args={[0.26, 0.2, 0.34]} />
          <meshStandardMaterial color={SUIT_DARK} roughness={0.72} />
        </mesh>
        <mesh position={[0.26, -1.24, 0.06]}>
          <boxGeometry args={[0.26, 0.2, 0.34]} />
          <meshStandardMaterial color={SUIT_DARK} roughness={0.72} />
        </mesh>
      </group>
    </group>
  );
}
