"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, Points, ShaderMaterial } from "three";
import { scrollState, band, smoothstep } from "@/lib/scrollStore";

/**
 * Deterministic PRNG. The field must be identical on every render (and between
 * server and client) - `Math.random` in render is neither.
 */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERT = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute vec3 aTint;
  uniform float uTime;
  uniform float uSize;
  varying vec3 vTint;
  varying float vTwinkle;
  void main() {
    vTint = aTint;
    // Slow, uneven twinkle. Stars that all pulse together read as a screensaver.
    vTwinkle = 0.62 + 0.38 * sin(uTime * 0.9 + aPhase * 6.2831);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = uSize * aScale * vTwinkle * (150.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vTint;
  varying float vTwinkle;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;

    // Tight core rather than a soft disc. A wide falloff plus bloom is what
    // turns a star field into out-of-focus bokeh.
    float core = pow(max(0.0, 1.0 - d * 2.0), 7.0);

    // Four-point diffraction spikes, the way a real lens renders a point source.
    float sx = pow(max(0.0, 1.0 - abs(c.x) * 16.0), 3.0)
             * pow(max(0.0, 1.0 - abs(c.y) * 2.6), 2.0);
    float sy = pow(max(0.0, 1.0 - abs(c.y) * 16.0), 3.0)
             * pow(max(0.0, 1.0 - abs(c.x) * 2.6), 2.0);

    float a = core + (sx + sy) * 0.42;
    gl_FragColor = vec4(vTint, a * uOpacity * vTwinkle);
  }
`;

/**
 * The deep field: sharp, twinkling stars with lens spikes. Density and colour
 * lift through the deep-space and discovery acts, then fall away on re-entry.
 */
export default function Nebula({
  mobile = false,
  reduce = false,
}: {
  mobile?: boolean;
  reduce?: boolean;
}) {
  const points = useRef<Points>(null);
  const mat = useRef<ShaderMaterial>(null);
  const count = mobile ? 1400 : 3600;

  const { positions, scales, tints, phases } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const tints = new Float32Array(count * 3);
    const phases = new Float32Array(count);

    // Real star colour: mostly white and blue-white, a few warm, a rare cyan.
    const palette = [
      new Color("#ffffff"),
      new Color("#eaf2ff"),
      new Color("#cfe0ff"),
      new Color("#ffffff"),
      new Color("#ffd9b0"),
      new Color("#a5e9ff"),
    ];
    const rand = mulberry32(0xa17b3);

    for (let i = 0; i < count; i++) {
      const r = 16 + Math.pow(rand(), 0.55) * 44;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.72;
      positions[i * 3 + 2] = r * Math.cos(phi) - 6;

      // Mostly faint pinpricks, a handful of bright ones.
      scales[i] = 0.35 + Math.pow(rand(), 3.2) * 2.6;
      phases[i] = rand();

      const c = palette[(rand() * palette.length) | 0];
      tints[i * 3] = c.r;
      tints[i * 3 + 1] = c.g;
      tints[i * 3 + 2] = c.b;
    }
    return { positions, scales, tints, phases };
  }, [count]);

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 0 }, uSize: { value: 6.5 } }),
    [],
  );

  useFrame((state) => {
    if (!mat.current || !points.current) return;
    const p = scrollState.progress;
    // Present once the sky goes black, brightest out in the deep.
    const rise = smoothstep(band(p, 0.14, 0.34));
    const fall = 1 - smoothstep(band(p, 0.9, 0.98));
    const deep = 0.55 + 0.45 * smoothstep(band(p, 0.42, 0.68));

    mat.current.uniforms.uTime.value = reduce ? 0 : state.clock.elapsedTime;
    mat.current.uniforms.uOpacity.value = rise * fall * deep;
    points.current.rotation.y = (reduce ? 0 : state.clock.elapsedTime * 0.008) + p * 0.35;
  });

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[scales, 1]} />
        <bufferAttribute attach="attributes-aTint" args={[tints, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={mat}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
