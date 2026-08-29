"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { Object3D } from "three";

/**
 * Compile every material once, up front.
 *
 * Most of the scene starts hidden and only appears at its own point in the
 * flight, so its shaders were compiling the first time the reader scrolled into
 * each act. That showed up as a measured 112ms stall on the first pass and
 * nothing on the second. `compile()` walks only visible objects, so the hidden
 * ones are revealed for the duration of the call and put straight back.
 */
export default function Warmup() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    const hidden: Object3D[] = [];
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });

    gl.compile(scene, camera);

    for (const o of hidden) o.visible = false;
  }, [gl, scene, camera]);

  return null;
}
