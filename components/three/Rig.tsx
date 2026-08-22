"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  DirectionalLight,
  Group,
  MeshBasicMaterial,
  PointLight,
  ShaderMaterial,
} from "three";
import { ACTS } from "@/lib/acts";
import { scrollState, perAct, perActColor, band, smoothstep, lerp } from "@/lib/scrollStore";
import Earth from "./Earth";

const HALO_VERT = /* glsl */ `
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormalV = normalize(normalMatrix * normal);
    vViewDir = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const HALO_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vNormalV;
  varying vec3 vViewDir;
  void main() {
    // Brightest through the centre, falling off to nothing at the edge.
    float d = max(dot(normalize(vNormalV), normalize(vViewDir)), 0.0);
    float glow = pow(d, 2.4);
    vec3 col = mix(vec3(0.13, 0.62, 0.78), vec3(0.85, 0.99, 1.0), glow);
    gl_FragColor = vec4(col, glow * uOpacity);
  }
`;

const CAM_Z = ACTS.map((a) => a.camZ);

/** Key-light colour per act: harsh white → neutral → purple/cyan → orange. */
const KEY = ["#fff6e8", "#e8f0ff", "#dce8ff", "#b39ddb", "#67e8f9", "#fb923c"];
const FILL = ["#7ba7d4", "#3b82f6", "#1e3a8a", "#7c3aed", "#22d3ee", "#7c2d12"];

/**
 * Camera, lighting and the two set-piece props (Earth, the Discovery light).
 * Everything reads `scrollState` inside useFrame — no React state, no re-renders.
 */
export default function Rig({ reduce = false }: { reduce?: boolean }) {
  const { camera } = useThree();
  const key = useRef<DirectionalLight>(null);
  const fill = useRef<PointLight>(null);
  const rim = useRef<PointLight>(null);
  const beacon = useRef<Group>(null);
  const beaconMat = useRef<MeshBasicMaterial>(null);
  const haloMat = useRef<ShaderMaterial>(null);
  const beaconLight = useRef<PointLight>(null);
  const haloUniforms = useMemo(() => ({ uOpacity: { value: 0 } }), []);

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

    // ── Discovery beacon: the emotional peak ────────────────
    if (beacon.current && beaconMat.current) {
      const on = smoothstep(band(p, 0.66, 0.78));
      const off = 1 - smoothstep(band(p, 0.84, 0.9));
      const v = on * off;
      const pulse = 1 + Math.sin(t * 1.4) * 0.07;
      beacon.current.visible = v > 0.01;
      beacon.current.scale.setScalar(lerp(0.3, 1.15, v) * pulse);
      beacon.current.position.set(2.5, 1.0, -5.2 + v * 2.0);
      beaconMat.current.opacity = v;
      if (haloMat.current) haloMat.current.uniforms.uOpacity.value = v * 0.85;
      if (beaconLight.current) beaconLight.current.intensity = v * 9;
    }
  });

  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight ref={key} position={[3.5, 4, 3]} intensity={2.2} />
      <pointLight ref={fill} position={[-4, -1.5, 2.5]} intensity={12} distance={30} decay={2} />
      <pointLight ref={rim} position={[0, -2.4, -3]} color="#ff7a2f" intensity={0} distance={22} decay={2} />

      <Earth />

      {/* Discovery beacon — additive glow, not a lit sphere. Without post
          bloom an emissive material just reads as a flat grey ball. */}
      <group ref={beacon} visible={false}>
        <mesh>
          <sphereGeometry args={[0.18, 20, 20]} />
          <meshBasicMaterial
            ref={beaconMat}
            color="#e6feff"
            transparent
            opacity={0}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
        <mesh scale={5.5}>
          <sphereGeometry args={[0.18, 24, 24]} />
          <shaderMaterial
            ref={haloMat}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            uniforms={haloUniforms}
            vertexShader={HALO_VERT}
            fragmentShader={HALO_FRAG}
          />
        </mesh>
        <pointLight color="#67e8f9" intensity={0} distance={14} decay={2} ref={beaconLight} />
      </group>
    </>
  );
}
