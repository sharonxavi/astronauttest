"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { scrollState, band, smoothstep, lerp } from "@/lib/scrollStore";

const HULL = "#c9ccd3";
const STRUT = "#9aa0aa";
const FOIL = "#c8a24a";
const RADIATOR = "#eef1f5";

/**
 * A station crossing the frame during the orbital acts.
 *
 * Built from primitives rather than loaded, but not from *few* primitives. The
 * first version was a smooth cylinder with four flat rectangles and read as a
 * toy. What sells the real thing at this distance is clutter and proportion, so
 * this has an open lattice truss rather than a solid beam, arrays that are long
 * and thin with visible cell grids, ribbed and handrailed modules, foil
 * insulation on part of the stack, and a deliberately asymmetric silhouette.
 *
 * The lattice and the ribs are merged into single geometries: built as separate
 * meshes they would be a few hundred draw calls for something a few hundred
 * pixels wide.
 */
export default function Station({ reduce = false }: { reduce?: boolean }) {
  const group = useRef<Group>(null);
  const beacon = useRef<Mesh>(null);

  /** Open lattice: four running rails, with bays of diagonals between frames. */
  const truss = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const span = 13;
    const bays = 16;
    const half = 0.19;
    const bay = span / bays;
    const m = new Matrix4();

    for (const y of [-half, half]) {
      for (const z of [-half, half]) {
        const rail = new BoxGeometry(span, 0.035, 0.035);
        rail.applyMatrix4(m.makeTranslation(0, y, z));
        parts.push(rail);
      }
    }

    for (let i = 0; i <= bays; i++) {
      const x = -span / 2 + i * bay;

      // Frame ring at every bay boundary.
      for (const y of [-half, half]) {
        const post = new BoxGeometry(0.03, 0.03, half * 2);
        post.applyMatrix4(m.makeTranslation(x, y, 0));
        parts.push(post);
      }
      for (const z of [-half, half]) {
        const post = new BoxGeometry(0.03, half * 2, 0.03);
        post.applyMatrix4(m.makeTranslation(x, 0, z));
        parts.push(post);
      }

      // Diagonals, alternating direction bay to bay.
      if (i < bays) {
        const lean = i % 2 === 0 ? 1 : -1;
        const len = Math.hypot(bay, half * 2);
        for (const z of [-half, half]) {
          const brace = new BoxGeometry(len, 0.022, 0.022);
          brace.applyMatrix4(m.makeRotationZ(Math.atan2(half * 2 * lean, bay)));
          brace.applyMatrix4(m.makeTranslation(x + bay / 2, 0, z));
          parts.push(brace);
        }
      }
    }

    return mergeGeometries(parts, false)!;
  }, []);

  /** Rib rings around the pressurised stack. */
  const ribs = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const m = new Matrix4();
    for (let i = -3; i <= 3; i++) {
      const ring = new TorusGeometry(0.312, 0.015, 6, 20);
      ring.applyMatrix4(m.makeRotationX(Math.PI / 2));
      ring.applyMatrix4(m.makeTranslation(0, i * 0.34, 0));
      parts.push(ring);
    }
    return mergeGeometries(parts, false)!;
  }, []);

  /** Handrails, the detail that gives a module human scale. */
  const handrails = useMemo(() => {
    const parts: BufferGeometry[] = [];
    const m = new Matrix4();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const bar = new CylinderGeometry(0.011, 0.011, 0.42, 5);
      bar.applyMatrix4(m.makeTranslation(Math.cos(a) * 0.33, 0.1, Math.sin(a) * 0.33));
      parts.push(bar);
    }
    return mergeGeometries(parts, false)!;
  }, []);

  /** Solar blanket: the cell grid is drawn into the material, not modelled. */
  const arrayMaterial = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: "#1b2a4d",
      roughness: 0.36,
      metalness: 0.55,
    });

    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vCell;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n  vCell = uv;`);

      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vCell;`)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // Photovoltaic cells: a fine grid with darker gaps, plus the wider
          // seams where blanket panels butt together.
          vec2 cells = vCell * vec2(6.0, 34.0);
          vec2 edge = abs(fract(cells) - 0.5);
          float grid = smoothstep(0.42, 0.5, max(edge.x, edge.y));
          diffuseColor.rgb *= 1.0 - grid * 0.55;

          float seam = smoothstep(0.46, 0.5, abs(fract(vCell.y * 4.0) - 0.5));
          diffuseColor.rgb *= 1.0 - seam * 0.45;

          // Slight per-cell variation, so the array is never perfectly uniform.
          float id = floor(cells.y) * 7.0 + floor(cells.x) * 3.0;
          diffuseColor.rgb *= 0.9 + fract(sin(id) * 43758.5453) * 0.2;`,
        );
    };

    return mat;
  }, []);

  /** Radiator: white, with its panel divisions visible. */
  const radiatorMaterial = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: RADIATOR,
      roughness: 0.46,
      metalness: 0.12,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vPanel;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n  vPanel = uv;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vPanel;`)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float rib = smoothstep(0.44, 0.5, abs(fract(vPanel.x * 9.0) - 0.5));
          diffuseColor.rgb *= 1.0 - rib * 0.3;`,
        );
    };
    return mat;
  }, []);

  /** Multi-layer insulation: gold foil, and never flat. */
  const foilMaterial = useMemo(() => {
    const mat = new MeshStandardMaterial({
      color: FOIL,
      roughness: 0.34,
      metalness: 0.78,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vFoil;`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n  vFoil = uv;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vFoil;`)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float quilt = sin(vFoil.x * 46.0) * sin(vFoil.y * 22.0);
          diffuseColor.rgb *= 0.8 + quilt * 0.3;`,
        );
    };
    return mat;
  }, []);

  useFrame((state) => {
    const g = group.current;
    if (!g) return;

    const p = scrollState.progress;
    const transit = band(p, 0.14, 0.46);
    // Wider ramps than the old bands: this drives real size now, not just a
    // visibility flag, so it needs room to read as approach and departure.
    const presence = smoothstep(band(p, 0.145, 0.245)) * (1 - smoothstep(band(p, 0.36, 0.455)));

    g.visible = presence > 0.01;
    if (!g.visible) return;

    const t = state.clock.elapsedTime;

    // It used to slide across while getting closer the whole way, then blink
    // out. Depth is a parabola instead: far, closest at mid-pass, far again, so
    // it approaches and recedes and perspective does most of the fade for us.
    const depth = 1 - 4 * (transit - 0.5) * (transit - 0.5);
    g.position.set(lerp(-20, 18, transit), lerp(9.2, 4.0, transit), lerp(-54, -27, depth));

    // The wings are thin in Y and the truss runs along X, so the station only
    // reads when it is tilted toward the camera and kept off the axis. The
    // earlier pass swept rotation.y straight through a right angle, which put
    // the truss end-on and foreshortened every array to a line.
    g.rotation.set(
      lerp(1.16, 0.82, transit) + (reduce ? 0 : Math.sin(t * 0.05) * 0.04),
      lerp(-0.38, 0.42, transit) + (reduce ? 0 : t * 0.01),
      lerp(0.1, 0.3, transit),
    );
    // Scale carries the last of the fade. At the extremes it is already far
    // enough away to be a few pixels, so shrinking the rest of the way out is
    // imperceptible rather than a pop.
    g.scale.setScalar(1.35 * presence);

    if (beacon.current) {
      const m = beacon.current.material as MeshBasicMaterial;
      const blink = reduce ? 0.7 : Math.pow(Math.max(0, Math.sin(t * 1.6)), 12);
      m.opacity = presence * (0.16 + blink);
    }
  });

  return (
    <group ref={group} visible={false}>
      {/* Lattice truss. */}
      <mesh geometry={truss}>
        <meshStandardMaterial color={STRUT} roughness={0.72} metalness={0.55} />
      </mesh>

      {/* Pressurised stack. */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 2.4, 20]} />
        <meshStandardMaterial color={HULL} roughness={0.58} metalness={0.28} />
      </mesh>
      <mesh geometry={ribs} position={[0, 0.15, 0]}>
        <meshStandardMaterial color={STRUT} roughness={0.66} metalness={0.5} />
      </mesh>
      <mesh geometry={handrails} position={[0, 0.15, 0]}>
        <meshStandardMaterial color="#e6e9ee" roughness={0.5} metalness={0.3} />
      </mesh>

      {/* Foil-wrapped service module, offset so the stack is not symmetric. */}
      <mesh position={[0, -1.62, 0]} material={foilMaterial}>
        <cylinderGeometry args={[0.27, 0.27, 1.3, 18]} />
      </mesh>

      {/* Forward node and docking ring. */}
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.55, 16]} />
        <meshStandardMaterial color={HULL} roughness={0.55} metalness={0.32} />
      </mesh>
      <mesh position={[0, 1.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.185, 0.032, 8, 20]} />
        <meshStandardMaterial color={STRUT} roughness={0.5} metalness={0.66} />
      </mesh>

      {/* Lateral module, so the silhouette is not one clean spine. */}
      <mesh position={[1.45, -0.55, 0.1]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.19, 0.19, 1.1, 14]} />
        <meshStandardMaterial color={HULL} roughness={0.6} metalness={0.26} />
      </mesh>

      {/* Solar wings: long, thin, two blankets per side. */}
      {[-4.7, -3.05, 3.05, 4.7].map((x, i) => (
        <group key={x} position={[x, 0, 0]} rotation={[i < 2 ? 0.1 : -0.1, 0, 0]}>
          <mesh material={arrayMaterial}>
            <boxGeometry args={[1.45, 0.018, 5.6]} />
          </mesh>
          {/* Deployment mast down the spine of the blanket. */}
          <mesh>
            <boxGeometry args={[1.5, 0.06, 0.1]} />
            <meshStandardMaterial color={STRUT} roughness={0.66} metalness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Rotary joints where the wings meet the truss. */}
      {[-2.1, 2.1].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.19, 0.19, 0.4, 14]} />
          <meshStandardMaterial color={STRUT} roughness={0.55} metalness={0.7} />
        </mesh>
      ))}

      {/* Thermal radiators, off-axis from the arrays. */}
      {[
        { key: "a", pos: [-1.2, 0.75, 0.4] as const, rot: [Math.PI / 2, 0, 0.12] as const },
        { key: "b", pos: [1.2, -0.95, 0.4] as const, rot: [Math.PI / 2, 0, -0.08] as const },
      ].map(({ key, pos, rot }) => (
        <mesh key={key} position={pos} rotation={rot} material={radiatorMaterial}>
          <boxGeometry args={[1.0, 0.012, 1.7]} />
        </mesh>
      ))}

      {/* High-gain dish. */}
      <group position={[0.78, -1.0, 0.5]} rotation={[-0.9, 0.4, 0]}>
        <mesh>
          <coneGeometry args={[0.28, 0.16, 18, 1, true]} />
          <meshStandardMaterial color="#e8ebef" roughness={0.5} metalness={0.2} side={2} />
        </mesh>
        <mesh position={[0, 0.13, 0]}>
          <cylinderGeometry args={[0.013, 0.013, 0.24, 6]} />
          <meshStandardMaterial color={STRUT} roughness={0.7} metalness={0.4} />
        </mesh>
      </group>

      {/* Navigation strobe. */}
      <mesh ref={beacon} position={[0, 2.12, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshBasicMaterial color="#ff5a4d" transparent opacity={0} />
      </mesh>
    </group>
  );
}
