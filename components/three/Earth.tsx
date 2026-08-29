"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AdditiveBlending,
  BackSide,
  Box3,
  Group,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
} from "three";
import { scrollState, band, smoothstep, lerp } from "@/lib/scrollStore";
import { earthState } from "@/lib/earthState";
import { asset } from "@/lib/asset";

const MODEL = asset("/models/earth.glb");
/** World radius the camera rig is tuned around. */
const RADIUS = 7.2;

const ATMO_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    // BackSide shell: flip the normal so the glow sits on the limb.
    vec3 n = normalize(-vNormalW);
    float fres = pow(1.0 - max(dot(n, normalize(vViewDir)), 0.0), 2.6);
    float lit = smoothstep(-0.45, 0.55, dot(n, normalize(uSun)));
    gl_FragColor = vec4(uColor, fres * uOpacity * (0.22 + 0.78 * lit));
  }
`;

/**
 * Earth: the supplied GLB, normalised to the rig's radius, wrapped in a fresnel
 * atmosphere shell that thickens on re-entry. Scroll owns its position through
 * the flight; its own rotation clip is ignored in favour of scroll-linked spin.
 */
export default function Earth({ reduce = false }: { reduce?: boolean }) {
  const group = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const atmoMat = useRef<ShaderMaterial>(null);

  const { scene } = useGLTF(MODEL);

  const model = useMemo(() => scene.clone(true), [scene]);
  const tuned = useRef(false);

  const atmoUniforms = useMemo(
    () => ({
      uSun: { value: new Vector3(3.5, 4, 3).normalize() },
      uColor: { value: new Vector3(0.36, 0.65, 1.0) },
      uOpacity: { value: 1 },
    }),
    [],
  );

  // Measure after mount, never during render - see AstronautModel for why.
  useLayoutEffect(() => {
    const box = new Box3().setFromObject(model);
    const size = new Vector3();
    const center = new Vector3();
    box.getSize(size);
    box.getCenter(center);
    const diameter = Math.max(size.x, size.y, size.z);
    const scale = diameter > 0.001 ? (RADIUS * 2) / diameter : 1;
    if (inner.current) {
      inner.current.scale.setScalar(scale);
      inner.current.position.copy(center.multiplyScalar(-scale));
    }
  }, [model]);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const p = scrollState.progress;
    const t = state.clock.elapsedTime;

    // Presence envelope. Earth used to be switched off with a hard
    // `visible = p < 0.7`, which made it vanish between one frame and the next
    // right as the altitude readout passed ~1180 Mm. Now it eases out as it
    // recedes, and eases back in for the return leg.
    const fadeOut = 1 - smoothstep(band(p, 0.58, 0.72));
    const fadeIn = smoothstep(band(p, 0.86, 0.94));
    const presence = Math.max(fadeOut, fadeIn);

    const near = smoothstep(band(p, 0.08, 0.34));
    const gone = smoothstep(band(p, 0.42, 0.72));
    const home = smoothstep(band(p, 0.88, 1));

    // Position tracks swap while presence is ~0, so the cut is never seen.
    if (p < 0.79) {
      // Outbound: drops away, pushes back, and slides aside so it leaves frame
      // rather than simply shrinking on the spot.
      g.position.set(gone * 11, lerp(-14, -3.4, near) - gone * 12, lerp(-16, -9, near) - gone * 30);
    } else {
      g.position.set(0, lerp(-30, -2.4, home), lerp(-42, -6.5, home));
    }

    // Position stays scroll-driven (the reader is in control of that); only the
    // autonomous spin stops.
    // Publish position so other content can keep clear of the planet.
    earthState.x = g.position.x;
    earthState.y = g.position.y;
    earthState.z = g.position.z;
    earthState.r = RADIUS * g.scale.x;
    earthState.presence = presence;
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as { __earthState?: unknown }).__earthState = earthState;
    }

    g.rotation.y = (reduce ? 0 : t * 0.018) + p * 0.5;
    g.rotation.z = 0.28; // axial tilt - a dead-straight globe reads as CGI

    g.visible = presence > 0.01;

    // Walk the mounted subtree rather than a render-derived list: this is a
    // single-mesh model, so the traversal is free, and mutating through the ref
    // keeps render values untouched.
    //
    const first = !tuned.current;
    inner.current?.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as MeshStandardMaterial;
      if (!mat || !("roughness" in mat)) return;
      if (first) {
        mesh.frustumCulled = false;
        mat.roughness = 0.88;
        mat.metalness = 0.0;
        mat.envMapIntensity = 0.6;
        // Set once: flipping `transparent` per frame recompiles the shader.
        mat.transparent = true;

        // The model ships a detailed normal map. At default strength almost
        // none of that relief reaches the eye and terrain reads as a flat
        // photograph pasted on a ball.
        mat.normalScale?.set(2.4, 2.4);

        // Oceans are mirrors and land is not. A single roughness for the whole
        // globe is the other half of why it looked printed: with this, the key
        // light throws a real glint off water and the coastlines separate.
        mat.onBeforeCompile = (shader) => {
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
            // diffuseColor already holds the sampled albedo at this point.
            float sea = smoothstep(0.02, 0.20, diffuseColor.b - diffuseColor.r);
            roughnessFactor = mix(roughnessFactor, 0.26, sea);`,
          );
        };
        mat.needsUpdate = true;
      }
      mat.opacity = presence;
      mat.depthWrite = presence > 0.995;
    });
    tuned.current = true;

    // Atmosphere thickens on re-entry, and fades with the planet.
    if (atmoMat.current) {
      atmoMat.current.uniforms.uOpacity.value = (0.9 + home * 0.9) * presence;
    }
  });

  return (
    <group ref={group} position={[0, -14, -16]}>
      <group ref={inner}>
        <primitive object={model} />
      </group>

      <mesh scale={RADIUS * 1.055}>
        <sphereGeometry args={[1, 64, 64]} />
        <shaderMaterial
          ref={atmoMat}
          vertexShader={ATMO_VERT}
          fragmentShader={ATMO_FRAG}
          uniforms={atmoUniforms}
          transparent
          side={BackSide}
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

useGLTF.preload(MODEL);
