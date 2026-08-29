"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { scrollState, band, smoothstep } from "@/lib/scrollStore";
import { mulberry32 } from "@/lib/rand";
import { earthState } from "@/lib/earthState";

/**
 * A drifting rock field for the astronaut to fall through.
 *
 * One InstancedMesh, so the whole field costs a single draw call. Each rock
 * carries its own axis and rate, and the matrices are rebuilt per frame: at
 * this count that is a few hundred microseconds and it is what stops the field
 * reading as a static backdrop.
 *
 * The geometry is a low icosahedron with its vertices pushed around, because a
 * field of smooth spheres reads as bubbles rather than stone.
 */
/** How far outside the planet's surface rocks must stay. */
const CLEARANCE = 1.4;
/** Distance over which a rock shrinks away as it nears the planet. */
const FADE_BAND = 3.5;

export default function Asteroids({ mobile = false }: { mobile?: boolean }) {
  const mesh = useRef<InstancedMesh>(null);
  const count = mobile ? 34 : 78;

  const geometry = useMemo(() => {
    // Subdivided twice: enough facets for the displacement to carve real
    // hollows and ridges rather than just tilting a handful of big planes.
    const geo = new IcosahedronGeometry(1, 3);
    const pos = geo.attributes.position;
    const v = new Vector3();

    // Hash by direction, so vertices shared between faces always agree and the
    // silhouette stays closed.
    const hash = (x: number, y: number, z: number) => {
      const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
      return n - Math.floor(n);
    };
    const smooth = (x: number, y: number, z: number) => {
      // Cheap value noise: hash the lattice cell and blend across it.
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx = x - ix, fy = y - iy, fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx);
      const uy = fy * fy * (3 - 2 * fy);
      const uz = fz * fz * (3 - 2 * fz);
      let acc = 0;
      for (let dz = 0; dz <= 1; dz++) {
        for (let dy = 0; dy <= 1; dy++) {
          for (let dx = 0; dx <= 1; dx++) {
            const w =
              (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
            acc += w * hash(ix + dx, iy + dy, iz + dz);
          }
        }
      }
      return acc;
    };

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const d = v.clone().normalize();

      // Three octaves: broad lumps, then ridges, then grit.
      let amp = 0.30;
      let freq = 1.9;
      let disp = 0;
      for (let o = 0; o < 3; o++) {
        disp += (smooth(d.x * freq + 11, d.y * freq + 5, d.z * freq + 3) - 0.5) * amp;
        amp *= 0.46;
        freq *= 2.35;
      }

      // A couple of gouges, so each rock has a readable dent or two.
      const crater = Math.pow(
        Math.max(0, smooth(d.x * 1.15 - 7, d.y * 1.15 + 2, d.z * 1.15 + 9)),
        6,
      );
      disp -= crater * 0.26;

      v.multiplyScalar(1 + disp);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // Slight overall squash so they are not all round.
    geo.scale(1, 0.86, 1.08);
    return geo;
  }, []);

  const material = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: new Color("#7a736a"),
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });

    // Surface detail is injected into the standard material rather than
    // replaced with a custom shader, so the rocks keep the scene's lighting and
    // still respond to the act's key light. Object-space coordinates mean the
    // pattern is fixed to each rock and turns with it.
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>
varying vec3 vRockPos;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>
  vRockPos = position;`);

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vRockPos;

          float rockHash(vec3 p) {
            return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
          }
          float rockNoise(vec3 p) {
            vec3 i = floor(p), f = fract(p);
            vec3 u = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(rockHash(i), rockHash(i + vec3(1,0,0)), u.x),
                  mix(rockHash(i + vec3(0,1,0)), rockHash(i + vec3(1,1,0)), u.x), u.y),
              mix(mix(rockHash(i + vec3(0,0,1)), rockHash(i + vec3(1,0,1)), u.x),
                  mix(rockHash(i + vec3(0,1,1)), rockHash(i + vec3(1,1,1)), u.x), u.y),
              u.z);
          }
          float rockFbm(vec3 p) {
            float v = 0.0, a = 0.5;
            for (int i = 0; i < 4; i++) { v += a * rockNoise(p); p *= 2.13; a *= 0.5; }
            return v;
          }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // Regolith: broad light and dark patches, then fine grit on top.
          float mottle = rockFbm(vRockPos * 3.1);
          float grit = rockFbm(vRockPos * 17.0);
          float shade = 0.62 + mottle * 0.72 + (grit - 0.5) * 0.18;

          // Darker in the hollows, the way dust collects.
          float pit = smoothstep(0.34, 0.0, mottle);
          shade *= 1.0 - pit * 0.42;

          diffuseColor.rgb *= clamp(shade, 0.22, 1.35);

          // A few brighter mineral flecks catching the light.
          float fleck = smoothstep(0.86, 0.98, rockNoise(vRockPos * 26.0));
          diffuseColor.rgb += vec3(0.16, 0.15, 0.13) * fleck;`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          // Polished where it is exposed, dustier in the hollows.
          roughnessFactor *= 0.82 + rockFbm(vRockPos * 8.0) * 0.3;`,
        );
    };

    return mat;
  }, []);

  const rocks = useMemo(() => {
    const rand = mulberry32(0xb0d1e5);
    return Array.from({ length: count }, () => ({
      // Spread through a slab the camera passes along, kept off the centre
      // line so nothing collides with the figure.
      origin: new Vector3(
        (rand() - 0.5) * 46,
        (rand() - 0.5) * 24,
        -8 - rand() * 52,
      ),
      scale: 0.16 + Math.pow(rand(), 2.4) * 1.9,
      axis: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      spin: (0.05 + rand() * 0.22) * (rand() > 0.5 ? 1 : -1),
      drift: 0.1 + rand() * 0.5,
      phase: rand() * Math.PI * 2,
      // Warm iron-bearing rock through to cold grey, plus a few very dark ones.
      tint: new Color().setHSL(0.06 + rand() * 0.05, 0.05 + rand() * 0.14, 0.24 + Math.pow(rand(), 1.6) * 0.3),
    }));
  }, [count]);

  // Instance colours are static, so they are written once rather than per frame.
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    for (let i = 0; i < rocks.length; i++) m.setColorAt(i, rocks[i].tint);
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [rocks]);

  const scratch = useMemo(
    () => ({ m: new Matrix4(), q: new Quaternion(), p: new Vector3(), s: new Vector3() }),
    [],
  );

  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;

    const p = scrollState.progress;
    // Present through the long fall: after the atmosphere, gone before entry.
    const rise = smoothstep(band(p, 0.3, 0.46));
    const fall = 1 - smoothstep(band(p, 0.84, 0.92));
    const presence = rise * fall;

    m.visible = presence > 0.01;
    if (!m.visible) return;

    const t = state.clock.elapsedTime;

    // The field's slab overlaps where the planet sits, so rocks would otherwise
    // intersect its surface as it recedes. Anything inside the planet, or in
    // the shell just outside it, is scaled away rather than drawn.
    const guard = earthState.presence > 0.01 ? earthState.r + CLEARANCE : 0;

    for (let i = 0; i < rocks.length; i++) {
      const rock = rocks[i];
      scratch.q.setFromAxisAngle(rock.axis, t * rock.spin + rock.phase);
      scratch.p.set(
        rock.origin.x + Math.sin(t * 0.06 + rock.phase) * rock.drift,
        rock.origin.y + Math.cos(t * 0.05 + rock.phase) * rock.drift,
        // The field slides past as the flight proceeds, which is what sells
        // travel: the astronaut is not moving, the world is.
        rock.origin.z + p * 34,
      );

      // The field fades by shrinking, not by opacity, so the material can stay
      // opaque and keep correct depth ordering against the planet.
      let scale = rock.scale * presence;
      if (guard > 0) {
        const dx = scratch.p.x - earthState.x;
        const dy = scratch.p.y - earthState.y;
        const dz = scratch.p.z - earthState.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

        // Hard floor: a drawn rock is always clear of the surface.
        const floor = guard + rock.scale;
        if (dist < floor) {
          scale = 0;
        } else if (dist < floor + FADE_BAND) {
          // Shrink in over the approach so a rock never pops at the limb.
          scale *= (dist - floor) / FADE_BAND;
        }
      }

      scratch.s.setScalar(scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      m.setMatrixAt(i, scratch.m);

    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, material, count]}
      visible={false}
      frustumCulled={false}
    />
  );
}
