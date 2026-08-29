"use client";

import { useMemo, useRef } from "react";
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
    const geo = new IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    const v = new Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      // Push each vertex along its own normal by a fixed amount per direction,
      // so shared vertices stay welded and the silhouette stays closed.
      const key = Math.abs(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719);
      const jitter = 0.62 + (key - Math.floor(key)) * 0.72;
      v.multiplyScalar(jitter);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    // Slight overall squash so they are not all round.
    geo.scale(1, 0.86, 1.08);
    return geo;
  }, []);

  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        color: new Color("#6b6660"),
        roughness: 0.96,
        metalness: 0.02,
        flatShading: true,
      }),
    [],
  );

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
    }));
  }, [count]);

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
