"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import {
  Box3,
  Group,
  LoopRepeat,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { scrollState, lerp } from "@/lib/scrollStore";
import { subjectScreen } from "@/lib/subject";
import { asset } from "@/lib/asset";
import { buildPoseRig, applyPose, type PoseRig } from "@/lib/pose";

const MODEL = asset("/models/astronaut.glb");
const DRACO = asset("/draco/");

/**
 * How fast the body drifts through space, independent of how fast it tumbles.
 * Scales only the positional terms below, never the rotation ones.
 */
const DRIFT_RATE = 1.85;

/** Target height in world units - the rig's camera distances assume roughly this. */
const TARGET_HEIGHT = 1.95;

type MaybeSkinned = Mesh & {
  isSkinnedMesh?: boolean;
  computeBoundingBox?: () => void;
  boundingBox?: Box3 | null;
};

/**
 * Bounds of a posed model, measured in `reference`'s local space.
 *
 * `Box3.setFromObject` reads each geometry's own bounding box, which for a
 * SkinnedMesh describes the *bind* pose, not where the skinned vertices
 * actually land. Trusting it put the astronaut a full body-length above the
 * camera. `SkinnedMesh.computeBoundingBox()` accounts for the skeleton, so use
 * that wherever it exists.
 */
function measurePosed(root: Object3D, reference: Object3D): Box3 {
  const box = new Box3();
  const part = new Box3();
  const relative = new Matrix4();
  const inverse = reference.matrixWorld.clone().invert();

  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as MaybeSkinned;
    let local: Box3 | null | undefined;

    if (mesh.isSkinnedMesh && mesh.computeBoundingBox) {
      mesh.computeBoundingBox();
      local = mesh.boundingBox;
    } else if (mesh.isMesh && mesh.geometry) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      local = mesh.geometry.boundingBox;
    }
    if (!local) return;

    relative.multiplyMatrices(inverse, mesh.matrixWorld);
    part.copy(local).applyMatrix4(relative);
    box.union(part);
  });

  return box;
}

/**
 * The astronaut. Scroll drives rotation and drift exactly as it did for the
 * primitive version, so the surrounding rig is untouched; the model's own
 * "floating" clip runs underneath for limb motion the scroll mapping can't
 * express.
 */
export default function AstronautModel({ reduce = false }: { reduce?: boolean }) {
  const root = useRef<Group>(null);
  const inner = useRef<Group>(null);

  const { scene, animations } = useGLTF(MODEL, DRACO);

  // Clone so the cached GLTF is never mutated (and skinning stays intact).
  const model = useMemo(() => cloneSkinned(scene) as Group, [scene]);
  const { actions } = useAnimations(animations, inner);

  // `frames` lets the animation clip settle before the first measurement, and
  // drives a slow re-check afterwards. Measuring the bind pose alone left the
  // astronaut's head clipped off the top of frame once the clip re-posed it.
  const fit = useRef({ scale: 1, ready: false, frames: 0 });
  const rig = useRef<PoseRig>([]);

  /**
   * Two bones - the root joint at the feet and the head - whose midpoint tracks
   * the body's centre for the cost of two matrix reads. The clip animates the
   * model's root transform, so a one-off bounds measurement drifts out of frame;
   * re-measuring per-vertex every frame would cost far more than this.
   */
  const anchors = useRef<{ low: Object3D | null; high: Object3D | null }>({
    low: null,
    high: null,
  });
  const scratch = useMemo(
    () => ({
      a: new Vector3(),
      b: new Vector3(),
      m: new Matrix4(),
      top: new Vector3(),
      bottom: new Vector3(),
    }),
    [],
  );

  useEffect(() => {
    // Slightly warmer and less plasticky than the source export.
    model.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      const mat = mesh.material as MeshStandardMaterial;
      if (mat && "roughness" in mat) {
        mat.roughness = Math.min(1, (mat.roughness ?? 0.6) * 0.85 + 0.12);
        mat.envMapIntensity = 1.15;
      }
    });
    fit.current.ready = false;
    fit.current.frames = 0;

    let low: Object3D | null = null;
    let high: Object3D | null = null;
    model.traverse((o) => {
      if (!(o as Object3D & { isBone?: boolean }).isBone) return;
      const name = o.name.toLowerCase();
      if (!high && /head/.test(name)) high = o;
      if (!low && /rootjoint|^root/.test(name)) low = o;
    });
    anchors.current = { low, high };
    rig.current = buildPoseRig(model);
  }, [model]);

  useEffect(() => {
    const floating = actions?.floating;
    const idle = actions?.idle;
    const playing = [floating, idle].filter(Boolean);
    if (playing.length === 0) return;

    // Both clips run together at different rates, so the two never line up and
    // the body never settles into a visible loop. Under reduced motion the pose
    // still reads as alive, it just holds still.
    floating?.reset().setLoop(LoopRepeat, Infinity).fadeIn(0.5).play();
    floating?.setEffectiveWeight(1);
    floating?.setEffectiveTimeScale(reduce ? 0 : 0.95);

    idle?.reset().setLoop(LoopRepeat, Infinity).fadeIn(0.5).play();
    idle?.setEffectiveWeight(0.35);
    idle?.setEffectiveTimeScale(reduce ? 0 : 0.62);

    return () => {
      for (const clip of playing) clip?.fadeOut(0.25);
    };
  }, [actions, reduce]);

  useFrame((state) => {
    const g = root.current;
    const box = inner.current;
    if (!g || !box) return;

    // Scale is measured from the posed bounds over the first frames only -
    // per-vertex skinned bounds are far too expensive to run every frame.
    fit.current.frames++;
    if (fit.current.frames <= 24) {
      box.scale.setScalar(1);
      box.position.set(0, 0, 0);
      box.updateMatrixWorld(true);

      const bounds = measurePosed(model, box);
      const size = new Vector3();
      bounds.getSize(size);
      if (size.y > 0.001) {
        fit.current.scale = TARGET_HEIGHT / size.y;
        fit.current.ready = true;
      }
      box.scale.setScalar(fit.current.scale);
    }

    // Recentre every frame from the anchor bones, so the clip's root motion can
    // never walk the figure out of frame.
    const { low, high } = anchors.current;
    if (fit.current.ready && (low || high)) {
      g.updateMatrixWorld(true);
      scratch.m.copy(g.matrixWorld).invert();

      const centre = scratch.a.set(0, 0, 0);
      let n = 0;
      for (const bone of [low, high]) {
        if (!bone) continue;
        scratch.b.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(scratch.m);
        centre.add(scratch.b);
        n++;
      }
      if (n > 0) {
        centre.divideScalar(n);
        // Ease toward centre instead of snapping to it. A hard per-frame lock
        // subtracts the clip's own translation, which is what made the figure
        // look pinned in place: correct slow drift, keep the animation.
        const rate = fit.current.frames < 40 ? 1 : 0.035;
        box.position.addScaledVector(centre, -rate);
      }
    }

    const t = state.clock.elapsedTime;
    const p = scrollState.progress;
    const act = scrollState.act;
    const ap = scrollState.actProgress;

    // Pose the skeleton on top of the clip. Faded in over the first second so
    // the figure settles into the attitude rather than snapping into it.
    applyPose(rig.current, reduce ? 0 : t, reduce ? 1 : Math.min(1, fit.current.frames / 60));

    if (reduce) {
      g.rotation.set(0.05, 0.45, 0);
      g.position.set(0, 0, 0);
      return;
    }

    // Zero-G (act 2) is the hero moment: scroll maps straight to a full tumble.
    //
    // Rotation used to be scroll-only, so the figure froze the moment the
    // reader stopped scrolling. Every axis now carries a continuous term as
    // well: in free fall nothing holds an attitude, so he is always turning.
    const tumble = act === 2 ? ap : act > 2 ? 1 : 0;
    g.rotation.y = p * Math.PI * 2.6 + tumble * Math.PI * 1.8 + t * 0.13;
    g.rotation.x =
      Math.sin(p * Math.PI * 2) * 0.5 + tumble * Math.PI * 0.55 + Math.sin(t * 0.29) * 0.2;
    g.rotation.z = Math.sin(p * Math.PI * 3.1) * 0.22 + Math.cos(t * 0.22) * 0.16;

    // Free drift on top of the clip, wide enough to read at this camera
    // distance. Amplitudes are unchanged: only the rates scale, so he covers
    // the same space but gets there sooner.
    const d = t * DRIFT_RATE;
    g.position.y = Math.sin(d * 0.53) * 0.17 + Math.sin(p * Math.PI) * 0.25;
    g.position.x =
      Math.cos(d * 0.37) * 0.14 + Math.sin(d * 0.19) * 0.07 + Math.sin(p * Math.PI * 1.7) * 0.35;
    g.position.z = Math.sin(d * 0.31) * 0.1;

    // Draw the figure in a touch as it tucks for re-entry.
    if (fit.current.ready) {
      const tuck = act === 5 ? ap : 0;
      box.scale.setScalar(fit.current.scale * lerp(1, 0.94, tuck));
    }

    // Publish where the figure landed on screen so the interface chrome can
    // track it. Three projections per frame, not a bounds recompute.
    g.updateMatrixWorld(true);
    const half = TARGET_HEIGHT * 0.5;
    scratch.top.set(0, half, 0).applyMatrix4(g.matrixWorld).project(state.camera);
    scratch.bottom.set(0, -half, 0).applyMatrix4(g.matrixWorld).project(state.camera);

    const { width, height } = state.size;
    const topY = (-scratch.top.y * 0.5 + 0.5) * height;
    const bottomY = (-scratch.bottom.y * 0.5 + 0.5) * height;
    const centreX = ((scratch.top.x + scratch.bottom.x) * 0.5 * 0.5 + 0.5) * width;

    subjectScreen.x = centreX;
    subjectScreen.y = (topY + bottomY) * 0.5;
    subjectScreen.h = Math.abs(bottomY - topY);
    subjectScreen.visible =
      scratch.top.z < 1 &&
      centreX > -200 &&
      centreX < width + 200 &&
      subjectScreen.h > 24;
  });

  return (
    <group ref={root} dispose={null}>
      <group ref={inner}>
        <primitive object={model} />
      </group>
    </group>
  );
}

useGLTF.preload(MODEL, DRACO);
