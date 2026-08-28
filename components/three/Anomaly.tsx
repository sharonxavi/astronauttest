"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BackSide, DoubleSide, Group, ShaderMaterial, Vector3 } from "three";
import { scrollState, band, smoothstep, lerp } from "@/lib/scrollStore";

/**
 * The body the astronaut reaches toward at the peak of the flight.
 *
 * It began as a glowing sphere, which bloom flattened into a shapeless lamp: it
 * read as a lens flare, not a place. This is built like an actual planet
 * instead - a surface lit from the scene's own key direction, a real
 * terminator, a thin atmosphere, and a ring plane with banding and a gap.
 * Those are the things that make the eye accept it as a real object.
 */

const SUN = new Vector3(3.5, 4, 3).normalize();

const NOISE = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
             dot(p, vec3(269.5, 183.3, 246.1)),
             dot(p, vec3(113.5, 271.9, 124.6)));
    return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dot(hash3(i + vec3(0,0,0)), f - vec3(0,0,0)),
                       dot(hash3(i + vec3(1,0,0)), f - vec3(1,0,0)), u.x),
                   mix(dot(hash3(i + vec3(0,1,0)), f - vec3(0,1,0)),
                       dot(hash3(i + vec3(1,1,0)), f - vec3(1,1,0)), u.x), u.y),
               mix(mix(dot(hash3(i + vec3(0,0,1)), f - vec3(0,0,1)),
                       dot(hash3(i + vec3(1,0,1)), f - vec3(1,0,1)), u.x),
                   mix(dot(hash3(i + vec3(0,1,1)), f - vec3(0,1,1)),
                       dot(hash3(i + vec3(1,1,1)), f - vec3(1,1,1)), u.x), u.y), u.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.07; a *= 0.5; }
    return v;
  }
`;

const SPHERE_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vPos;
  varying vec3 vViewDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - world.xyz);
    vPos = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const BODY_FRAG = /* glsl */ `
  uniform vec3 uSun;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vPos;
  varying vec3 vViewDir;
  ${NOISE}

  void main() {
    // Latitude banding, warped by noise so the bands are not perfect stripes.
    float warp = fbm(vPos * 2.4) * 0.35;
    float bands = sin((vPos.y + warp) * 13.0) * 0.5 + 0.5;
    bands = mix(bands, fbm(vPos * 5.5) * 0.5 + 0.5, 0.35);

    vec3 deep = vec3(0.06, 0.13, 0.20);
    vec3 pale = vec3(0.42, 0.62, 0.70);
    vec3 surface = mix(deep, pale, bands * 0.75);

    // Lit from the scene key direction, with a real terminator.
    float lambert = dot(normalize(vNormalW), normalize(uSun));
    float day = smoothstep(-0.12, 0.42, lambert);

    // Limb brightening where the atmosphere catches the light.
    float f = 1.0 - max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0);
    float limb = pow(f, 3.4) * smoothstep(-0.5, 0.5, lambert);

    vec3 col = surface * (0.05 + 0.95 * day);
    col += vec3(0.35, 0.78, 0.95) * limb * 0.5;

    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSun;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec3 n = normalize(-vNormalW);
    float f = pow(1.0 - max(dot(n, normalize(vViewDir)), 0.0), 2.8);
    float lit = smoothstep(-0.4, 0.6, dot(n, normalize(uSun)));
    gl_FragColor = vec4(vec3(0.32, 0.72, 0.92), f * uOpacity * (0.2 + 0.8 * lit));
  }
`;

const RING_VERT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalW;
  void main() {
    vLocal = position;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  uniform vec3 uSun;
  varying vec3 vLocal;
  varying vec3 vNormalW;
  ${NOISE}

  void main() {
    float r = length(vLocal.xy);
    float t = (r - uInner) / (uOuter - uInner);
    if (t < 0.0 || t > 1.0) discard;

    // Banded density with a real division, the way a ring system looks.
    float bands = fbm(vec3(t * 26.0, 0.0, 0.0)) * 0.5 + 0.5;
    bands *= 0.55 + 0.45 * sin(t * 58.0);
    float gap = smoothstep(0.40, 0.44, t) * (1.0 - smoothstep(0.49, 0.53, t));
    float density = clamp(bands, 0.0, 1.0) * (1.0 - gap * 0.9);

    // Soft at both edges so the disc does not end on a hard line.
    density *= smoothstep(0.0, 0.09, t) * (1.0 - smoothstep(0.86, 1.0, t));

    // Ring particles scatter, so the shadowed side dims rather than vanishing.
    float lit = 0.45 + 0.55 * smoothstep(-0.3, 0.5, dot(normalize(vNormalW), normalize(uSun)));

    vec3 col = mix(vec3(0.40, 0.55, 0.62), vec3(0.80, 0.92, 0.98), density);
    gl_FragColor = vec4(col, density * uOpacity * lit * 0.85);
  }
`;

export default function Anomaly() {
  const group = useRef<Group>(null);
  const body = useRef<ShaderMaterial>(null);
  const atmo = useRef<ShaderMaterial>(null);
  const ring = useRef<ShaderMaterial>(null);

  const bodyUniforms = useMemo(
    () => ({ uSun: { value: SUN.clone() }, uOpacity: { value: 0 } }),
    [],
  );
  const atmoUniforms = useMemo(
    () => ({ uSun: { value: SUN.clone() }, uOpacity: { value: 0 } }),
    [],
  );
  const ringUniforms = useMemo(
    () => ({
      uInner: { value: 1.05 },
      uOuter: { value: 1.95 },
      uOpacity: { value: 0 },
      uSun: { value: SUN.clone() },
    }),
    [],
  );

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const p = scrollState.progress;
    const t = state.clock.elapsedTime;

    const on = smoothstep(band(p, 0.62, 0.76));
    const off = 1 - smoothstep(band(p, 0.84, 0.92));
    const v = on * off;

    g.visible = v > 0.01;
    if (!g.visible) return;

    g.position.set(2.5 - v * 0.6, 0.85, lerp(-10, -5.6, v));
    g.scale.setScalar(lerp(0.5, 1, v));
    g.rotation.y = t * 0.045;

    if (body.current) body.current.uniforms.uOpacity.value = v;
    if (atmo.current) atmo.current.uniforms.uOpacity.value = v * 0.9;
    if (ring.current) ring.current.uniforms.uOpacity.value = v;
  });

  return (
    <group ref={group} visible={false} rotation={[0, 0, 0.38]}>
      <mesh>
        <sphereGeometry args={[0.78, 64, 64]} />
        <shaderMaterial
          ref={body}
          vertexShader={SPHERE_VERT}
          fragmentShader={BODY_FRAG}
          uniforms={bodyUniforms}
          transparent
        />
      </mesh>

      <mesh scale={1.06}>
        <sphereGeometry args={[0.78, 32, 32]} />
        <shaderMaterial
          ref={atmo}
          vertexShader={SPHERE_VERT}
          fragmentShader={ATMO_FRAG}
          uniforms={atmoUniforms}
          transparent
          side={BackSide}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>

      {/* Ring plane: a real annulus with banding and a division, not a wire torus. */}
      <mesh rotation={[Math.PI / 2 - 0.34, 0, 0]}>
        <ringGeometry args={[1.05, 1.95, 160, 1]} />
        <shaderMaterial
          ref={ring}
          vertexShader={RING_VERT}
          fragmentShader={RING_FRAG}
          uniforms={ringUniforms}
          transparent
          side={DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
