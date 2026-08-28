import { Object3D, Quaternion, Vector3 } from "three";

/**
 * Procedural free-fall pose.
 *
 * The supplied GLB ships a "floating" clip that barely leaves the bind pose:
 * measured, its busiest arm bone turns about one degree over two seconds, so
 * the figure reads as a static A-pose no matter how long you watch.
 *
 * Rather than hard-code Euler angles per bone (every rig orients its joints
 * differently, and guessing produced fused, straight legs), each joint derives
 * its own axes from the direction of its child bone:
 *
 *   limb   = direction from this joint to the next one down the chain
 *   bend   = rotation perpendicular to the limb, the way a knee or elbow folds
 *   swing  = rotation perpendicular to both, moving the limb across the body
 *   twist  = rotation about the limb itself
 *
 * That makes the pose readable in anatomical terms and portable to any rig.
 */

type Joint = {
  match: RegExp;
  /** constant fold at this joint, radians. Positive folds one way; flip to taste. */
  bend: number;
  swing: number;
  twist: number;
  /** per-axis drift amplitude */
  sway: [number, number, number];
  rate: number;
  phase: number;
};

const JOINTS: Joint[] = [
  // Arms out of the A-pose: swing down and slightly across, elbows folded.
  { match: /^L_Arm/, bend: 0.34, swing: -0.62, twist: 0.16, sway: [0.1, 0.12, 0.06], rate: 0.41, phase: 0 },
  { match: /^R_Arm/, bend: 0.28, swing: -0.5, twist: 0.16, sway: [0.1, 0.12, 0.06], rate: 0.37, phase: 1.7 },
  { match: /^L_Elbow\d/, bend: 0.8, swing: 0.1, twist: 0, sway: [0.16, 0.05, 0.04], rate: 0.53, phase: 0.9 },
  { match: /^R_Elbow\d/, bend: 0.95, swing: 0.1, twist: 0, sway: [0.16, 0.05, 0.04], rate: 0.47, phase: 2.4 },
  { match: /^L_Wrist/, bend: 0.2, swing: 0.12, twist: 0, sway: [0.12, 0.1, 0.04], rate: 0.61, phase: 1.2 },
  { match: /^R_Wrist/, bend: 0.24, swing: 0.12, twist: 0, sway: [0.12, 0.1, 0.04], rate: 0.57, phase: 3.0 },

  // Legs hang in a loose asymmetric tuck: nothing to stand on.
  { match: /^L_Thigh/, bend: 0.62, swing: 0.22, twist: 0, sway: [0.13, 0.07, 0.04], rate: 0.33, phase: 0.5 },
  { match: /^R_Thigh/, bend: 0.34, swing: 0.16, twist: 0, sway: [0.13, 0.07, 0.04], rate: 0.31, phase: 2.1 },
  { match: /^L_Knee\d/, bend: -1.1, swing: 0, twist: 0, sway: [0.18, 0.03, 0.03], rate: 0.43, phase: 1.5 },
  { match: /^R_Knee\d/, bend: -0.72, swing: 0, twist: 0, sway: [0.18, 0.03, 0.03], rate: 0.39, phase: 2.8 },
  { match: /^L_Ankle/, bend: -0.3, swing: 0, twist: 0, sway: [0.1, 0.04, 0.02], rate: 0.49, phase: 0.3 },
  { match: /^R_Ankle/, bend: -0.22, swing: 0, twist: 0, sway: [0.1, 0.04, 0.02], rate: 0.45, phase: 1.9 },

  // A little curl through the spine, and a head that looks around.
  { match: /^Spine_2/, bend: 0.1, swing: 0.06, twist: 0.05, sway: [0.05, 0.06, 0.04], rate: 0.27, phase: 0.7 },
  { match: /^Spine_3/, bend: 0.08, swing: 0.05, twist: 0.04, sway: [0.05, 0.06, 0.04], rate: 0.23, phase: 2.6 },
  { match: /^neck/, bend: -0.1, swing: 0.05, twist: 0.06, sway: [0.06, 0.1, 0.05], rate: 0.35, phase: 1.1 },
  { match: /^head/, bend: -0.06, swing: 0.04, twist: 0.08, sway: [0.06, 0.12, 0.06], rate: 0.29, phase: 3.3 },
];

export type PoseRig = Array<{
  bone: Object3D;
  bind: Quaternion;
  bendAxis: Vector3;
  swingAxis: Vector3;
  twistAxis: Vector3;
  joint: Joint;
}>;

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

/** Bind the pose to a cloned skeleton once, deriving each joint's own axes. */
export function buildPoseRig(root: Object3D): PoseRig {
  const rig: PoseRig = [];
  const taken = new Set<Joint>();

  root.traverse((o) => {
    const isBone = (o as Object3D & { isBone?: boolean }).isBone;
    if (!isBone) return;

    for (const joint of JOINTS) {
      if (taken.has(joint) || !joint.match.test(o.name)) continue;

      // The limb runs toward the first child bone, in this joint's local space.
      const child = o.children.find((c) => (c as Object3D & { isBone?: boolean }).isBone);
      const limb = child
        ? child.position.clone().normalize()
        : new Vector3(0, 1, 0);
      if (limb.lengthSq() < 1e-6) limb.set(0, 1, 0);

      // Any axis not parallel to the limb gives a valid perpendicular.
      const reference = Math.abs(limb.dot(UP)) > 0.92 ? SIDE : UP;
      const bendAxis = new Vector3().crossVectors(limb, reference).normalize();
      const swingAxis = new Vector3().crossVectors(limb, bendAxis).normalize();

      taken.add(joint);
      rig.push({
        bone: o,
        bind: o.quaternion.clone(),
        bendAxis,
        swingAxis,
        twistAxis: limb,
        joint,
      });
      break;
    }
  });

  return rig;
}

const spin = new Quaternion();
const acc = new Quaternion();

/**
 * @param amount 0 leaves the clip untouched, 1 is the full pose. Used to fade
 *   the pose in on load and to flatten it under reduced motion.
 */
export function applyPose(rig: PoseRig, time: number, amount = 1) {
  if (amount <= 0) return;

  for (const entry of rig) {
    const { bone, bind, bendAxis, swingAxis, twistAxis, joint } = entry;
    const bend = (joint.bend + Math.sin(time * joint.rate + joint.phase) * joint.sway[0]) * amount;
    const swing =
      (joint.swing + Math.sin(time * joint.rate * 1.31 + joint.phase * 1.7) * joint.sway[1]) *
      amount;
    const twist =
      (joint.twist + Math.cos(time * joint.rate * 0.87 + joint.phase) * joint.sway[2]) *
      amount;

    acc.setFromAxisAngle(bendAxis, bend);
    spin.setFromAxisAngle(swingAxis, swing);
    acc.multiply(spin);
    spin.setFromAxisAngle(twistAxis, twist);
    acc.multiply(spin);

    bone.quaternion.copy(bind).multiply(acc);
  }
}
