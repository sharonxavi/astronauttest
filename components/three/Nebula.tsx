"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, Color, Points, ShaderMaterial } from "three";
import { scrollState, band, smoothstep } from "@/lib/scrollStore";

/**
 * Deterministic PRNG. The cloud must be identical on every render (and between
 * server and client) — `Math.random` in render is neither.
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
  attribute vec3 aTint;
  uniform float uTime;
  uniform float uSize;
  varying vec3 vTint;
  void main() {
    vTint = aTint;
    vec3 p = position;
    p.x += sin(uTime * 0.12 + position.z * 0.4) * 1.4;
    p.y += cos(uTime * 0.09 + position.x * 0.3) * 1.1;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * aScale * (140.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vTint;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vTint, a * a * uOpacity);
  }
`;

/**
 * Nebula field: a soft additive point cloud that blooms through the deep-space
 * and discovery acts. Count drops on small screens.
 */
export default function Nebula({ mobile = false }: { mobile?: boolean }) {
  const points = useRef<Points>(null);
  const mat = useRef<ShaderMaterial>(null);
  const count = mobile ? 500 : 1300;

  const { positions, scales, tints } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const tints = new Float32Array(count * 3);
    // Deep and desaturated. Additive blending amplifies everything, so candy
    // brights here turn the whole act into a screensaver.
    const palette = [
      new Color("#4c1d95"),
      new Color("#155e75"),
      new Color("#6d28d9"),
      new Color("#7e22ce"),
    ];
    const rand = mulberry32(0xa17b3);

    for (let i = 0; i < count; i++) {
      // Clustered shell so the cloud reads as depth, not confetti.
      const r = 18 + Math.pow(rand(), 0.6) * 34;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.55;
      positions[i * 3 + 2] = r * Math.cos(phi) - 6;

      scales[i] = 0.35 + rand() * 1.5;
      const c = palette[(rand() * palette.length) | 0];
      tints[i * 3] = c.r;
      tints[i * 3 + 1] = c.g;
      tints[i * 3 + 2] = c.b;
    }
    return { positions, scales, tints };
  }, [count]);

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 0 }, uSize: { value: 17 } }),
    [],
  );

  useFrame((state) => {
    if (!mat.current || !points.current) return;
    const p = scrollState.progress;
    // Blooms in through act 3, peaks across discovery, gone by splashdown.
    const rise = smoothstep(band(p, 0.42, 0.6));
    const fall = 1 - smoothstep(band(p, 0.82, 0.94));
    mat.current.uniforms.uTime.value = state.clock.elapsedTime;
    mat.current.uniforms.uOpacity.value = rise * fall * 0.34;
    points.current.rotation.y = state.clock.elapsedTime * 0.012 + p * 0.6;
  });

  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aScale" args={[scales, 1]} />
        <bufferAttribute attach="attributes-aTint" args={[tints, 3]} />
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
