"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, Mesh, MeshBasicMaterial } from "three";
import { scrollState, band, smoothstep, lerp } from "@/lib/scrollStore";

const HULL = "#d7d9de";
const SHADE = "#8d919b";
const PANEL = "#16233f";

/**
 * A station crossing the frame during the orbital acts.
 *
 * Assembled from primitives rather than loaded: it reads at the distance it is
 * seen from, costs nothing to download, and the silhouette is what does the
 * work - a truss, panels and radiators are recognisable long before any surface
 * detail would be.
 *
 * It transits once, slowly, rather than looping. Something that circles back is
 * scenery; something that passes once is a place the flight is moving through.
 */
export default function Station({ reduce = false }: { reduce?: boolean }) {
  const group = useRef<Group>(null);
  const beacon = useRef<Mesh>(null);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;

    const p = scrollState.progress;
    // Visible across the orbital stretch, between the atmosphere and the deep.
    const transit = band(p, 0.16, 0.44);
    const presence = smoothstep(band(p, 0.17, 0.22)) * (1 - smoothstep(band(p, 0.38, 0.44)));

    g.visible = presence > 0.01;
    if (!g.visible) return;

    const t = state.clock.elapsedTime;

    // One long pass from upper left to lower right, receding as it goes.
    g.position.set(lerp(-17, 15, transit), lerp(7.4, 1.6, transit), lerp(-26, -17, transit));
    g.rotation.set(
      0.24 + (reduce ? 0 : Math.sin(t * 0.05) * 0.05),
      lerp(0.75, 2.05, transit) + (reduce ? 0 : t * 0.012),
      0.14,
    );
    g.scale.setScalar(lerp(1.9, 1.15, transit));

    // Navigation strobe, the way a real one blinks against the dark.
    if (beacon.current) {
      const m = beacon.current.material as MeshBasicMaterial;
      const blink = reduce ? 0.7 : Math.pow(Math.max(0, Math.sin(t * 1.6)), 12);
      m.opacity = presence * (0.16 + blink);
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* Core module, running along the truss. */}
      <mesh>
        <cylinderGeometry args={[0.42, 0.42, 3.1, 18]} />
        <meshStandardMaterial color={HULL} roughness={0.62} metalness={0.24} />
      </mesh>

      {/* Docking node and forward module. */}
      <mesh position={[0, 1.85, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.7, 14]} />
        <meshStandardMaterial color={SHADE} roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[0, -1.95, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.26, 0.34, 1.1, 14]} />
        <meshStandardMaterial color={HULL} roughness={0.66} metalness={0.2} />
      </mesh>

      {/* Lateral truss the arrays hang from. */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <boxGeometry args={[0.14, 9.4, 0.14]} />
        <meshStandardMaterial color={SHADE} roughness={0.8} metalness={0.35} />
      </mesh>

      {/* Solar arrays: four panels, angled to catch the key light. */}
      {[-3.4, -2.1, 2.1, 3.4].map((x, i) => (
        <group key={x} position={[x, 0, 0]} rotation={[i % 2 === 0 ? 0.16 : -0.16, 0, 0]}>
          <mesh>
            <boxGeometry args={[1.15, 0.03, 2.5]} />
            <meshStandardMaterial
              color={PANEL}
              roughness={0.3}
              metalness={0.62}
              emissive={PANEL}
              emissiveIntensity={0.22}
            />
          </mesh>
          {/* Spar down the middle of each array. */}
          <mesh>
            <boxGeometry args={[1.2, 0.05, 0.06]} />
            <meshStandardMaterial color={SHADE} roughness={0.7} metalness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Thermal radiators, set perpendicular to the arrays. */}
      {[-1.0, 1.0].map((x) => (
        <mesh key={x} position={[x, 0.9, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[0.9, 0.02, 1.4]} />
          <meshStandardMaterial color="#eceef2" roughness={0.42} metalness={0.18} />
        </mesh>
      ))}

      {/* High-gain dish. */}
      <group position={[0.75, -1.15, 0.55]} rotation={[-0.9, 0.4, 0]}>
        <mesh>
          <coneGeometry args={[0.34, 0.2, 20, 1, true]} />
          <meshStandardMaterial color="#e8ebef" roughness={0.55} metalness={0.14} side={2} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.3, 6]} />
          <meshStandardMaterial color={SHADE} roughness={0.7} metalness={0.4} />
        </mesh>
      </group>

      {/* Navigation strobe. */}
      <mesh ref={beacon} position={[0, 2.3, 0]}>
        <sphereGeometry args={[0.075, 10, 10]} />
        <meshBasicMaterial color="#ff5a4d" transparent opacity={0} />
      </mesh>
    </group>
  );
}
