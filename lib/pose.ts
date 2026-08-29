import { Object3D, Quaternion, Vector3 } from "three";

/**
 * Procedural free-fall posing.
 *
 * The supplied GLB ships a "floating" clip that barely leaves the bind pose:
 * measured, its busiest arm bone turns about one degree over two seconds, so
 * the figure reads as a static A-pose no matter how long you watch. Everything
 * the body does is driven from here instead.
 *
 * Two ideas do the work:
 *
 * 1. Each joint derives its own axes from the direction of its first child
 *    bone, so a pose is written anatomically rather than as Euler angles that
 *    depend on how this particular rig happened to be authored.
 *
 *      limb  = direction from this joint to the next one down the chain
 *      bend  = perpendicular to the limb, the way a knee or elbow folds
 *      swing = perpendicular to both, moving the limb across the body
 *      twist = about the limb itself
 *
 * 2. The body drifts between whole poses continuously, and each limb group
 *    starts its move on its own delay. Nothing changes all at once, so the
 *    figure keeps rearranging itself the way a person does with nothing to
 *    brace against.
 */

/** Joint ids, ordered so the stagger reads as a wave through the body. */
type JointId =
  | "spine2"
  | "spine3"
  | "neck"
  | "head"
  | "lArm"
  | "lElbow"
  | "lWrist"
  | "rArm"
  | "rElbow"
  | "rWrist"
  | "lThigh"
  | "lKnee"
  | "lAnkle"
  | "rThigh"
  | "rKnee"
  | "rAnkle";

/** bend, swing, twist in radians. */
type Values = readonly [number, number, number];

type JointDef = {
  id: JointId;
  match: RegExp;
  /** limb group: groups retarget one after another, not together */
  group: number;
  /** position within the group, so a limb unfurls shoulder to wrist */
  order: number;
  /** drift amplitude per axis, layered on top of the pose */
  sway: Values;
  rate: number;
  phase: number;
};

const JOINTS: JointDef[] = [
  { id: "spine2", match: /^Spine_2/, group: 0, order: 0, sway: [0.05, 0.06, 0.04], rate: 0.27, phase: 0.7 },
  { id: "spine3", match: /^Spine_3/, group: 0, order: 1, sway: [0.05, 0.06, 0.04], rate: 0.23, phase: 2.6 },
  { id: "neck", match: /^neck/, group: 1, order: 0, sway: [0.06, 0.1, 0.05], rate: 0.35, phase: 1.1 },
  { id: "head", match: /^head/, group: 1, order: 1, sway: [0.06, 0.12, 0.06], rate: 0.29, phase: 3.3 },

  { id: "lArm", match: /^L_Arm/, group: 2, order: 0, sway: [0.1, 0.12, 0.06], rate: 0.41, phase: 0 },
  { id: "lElbow", match: /^L_Elbow\d/, group: 2, order: 1, sway: [0.16, 0.05, 0.04], rate: 0.53, phase: 0.9 },
  { id: "lWrist", match: /^L_Wrist/, group: 2, order: 2, sway: [0.12, 0.1, 0.04], rate: 0.61, phase: 1.2 },

  { id: "rArm", match: /^R_Arm/, group: 3, order: 0, sway: [0.1, 0.12, 0.06], rate: 0.37, phase: 1.7 },
  { id: "rElbow", match: /^R_Elbow\d/, group: 3, order: 1, sway: [0.16, 0.05, 0.04], rate: 0.47, phase: 2.4 },
  { id: "rWrist", match: /^R_Wrist/, group: 3, order: 2, sway: [0.12, 0.1, 0.04], rate: 0.57, phase: 3.0 },

  { id: "lThigh", match: /^L_Thigh/, group: 4, order: 0, sway: [0.13, 0.07, 0.04], rate: 0.33, phase: 0.5 },
  { id: "lKnee", match: /^L_Knee\d/, group: 4, order: 1, sway: [0.18, 0.03, 0.03], rate: 0.43, phase: 1.5 },
  { id: "lAnkle", match: /^L_Ankle/, group: 4, order: 2, sway: [0.1, 0.04, 0.02], rate: 0.49, phase: 0.3 },

  { id: "rThigh", match: /^R_Thigh/, group: 5, order: 0, sway: [0.13, 0.07, 0.04], rate: 0.31, phase: 2.1 },
  { id: "rKnee", match: /^R_Knee\d/, group: 5, order: 1, sway: [0.18, 0.03, 0.03], rate: 0.39, phase: 2.8 },
  { id: "rAnkle", match: /^R_Ankle/, group: 5, order: 2, sway: [0.1, 0.04, 0.02], rate: 0.45, phase: 1.9 },
];

type Pose = Partial<Record<JointId, Values>>;

/**
 * Attitudes a body actually takes with nothing to brace against. Anything a
 * pose leaves out falls back to `DRIFT`, so each entry only states what makes
 * it different.
 */
const DRIFT: Record<JointId, Values> = {
  spine2: [0.1, 0.06, 0.05],
  spine3: [0.08, 0.05, 0.04],
  neck: [-0.1, 0.05, 0.06],
  head: [-0.06, 0.04, 0.08],
  lArm: [0.34, -0.62, 0.16],
  lElbow: [0.8, 0.1, 0],
  lWrist: [0.2, 0.12, 0],
  rArm: [0.28, -0.5, 0.16],
  rElbow: [0.95, 0.1, 0],
  rWrist: [0.24, 0.12, 0],
  lThigh: [0.62, 0.22, 0],
  lKnee: [-1.1, 0, 0],
  lAnkle: [-0.3, 0, 0],
  rThigh: [0.34, 0.16, 0],
  rKnee: [-0.72, 0, 0],
  rAnkle: [-0.22, 0, 0],
};

const POSES: Pose[] = [
  // 0: the resting drift.
  {},

  // 1: tuck. Knees pulled up, arms drawn in close.
  {
    spine2: [0.26, 0.04, 0.03],
    spine3: [0.2, 0.03, 0.02],
    neck: [0.16, 0.03, 0.02],
    head: [0.12, 0.02, 0.03],
    lArm: [0.52, -0.85, 0.2],
    lElbow: [1.5, 0.12, 0],
    rArm: [0.46, -0.78, 0.2],
    rElbow: [1.62, 0.12, 0],
    lThigh: [1.15, 0.3, 0],
    lKnee: [-1.75, 0, 0],
    rThigh: [1.02, 0.26, 0],
    rKnee: [-1.62, 0, 0],
  },

  // 2: reach. One arm extended out, the body trailing behind it.
  {
    spine2: [-0.05, 0.14, 0.1],
    spine3: [-0.04, 0.12, 0.08],
    neck: [-0.2, 0.14, 0.08],
    head: [-0.16, 0.16, 0.1],
    lArm: [-0.15, -1.15, 0.05],
    lElbow: [0.16, 0.05, 0],
    lWrist: [-0.1, 0.06, 0],
    rArm: [0.6, -0.28, 0.24],
    rElbow: [1.25, 0.14, 0],
    lThigh: [0.3, 0.12, 0],
    lKnee: [-0.55, 0, 0],
    rThigh: [0.72, 0.3, 0],
    rKnee: [-1.3, 0, 0],
  },

  // 3: open. Limbs spread wide, the way you drift when you stop resisting.
  {
    spine2: [-0.12, -0.05, -0.04],
    spine3: [-0.1, -0.04, -0.03],
    neck: [-0.22, -0.06, -0.05],
    head: [-0.18, -0.05, -0.06],
    lArm: [0.1, -0.2, 0.3],
    lElbow: [0.3, 0.06, 0],
    rArm: [0.06, -0.14, 0.3],
    rElbow: [0.36, 0.06, 0],
    lThigh: [0.16, 0.42, 0],
    lKnee: [-0.3, 0, 0],
    rThigh: [0.1, 0.38, 0],
    rKnee: [-0.24, 0, 0],
  },

  // 4: turn. Torso twisted, one shoulder leading, looking back over it.
  {
    spine2: [0.06, 0.2, 0.26],
    spine3: [0.05, 0.16, 0.22],
    neck: [-0.05, 0.24, 0.16],
    head: [-0.02, 0.3, 0.14],
    lArm: [0.7, -0.34, 0.1],
    lElbow: [1.3, 0.1, 0],
    rArm: [0.14, -0.9, 0.22],
    rElbow: [0.5, 0.08, 0],
    lThigh: [0.85, 0.1, 0],
    lKnee: [-1.45, 0, 0],
    rThigh: [0.2, 0.3, 0],
    rKnee: [-0.5, 0, 0],
  },
];

/**
 * Overall tempo of limb motion. Higher is faster.
 *
 * Every timing below scales together, so raising this speeds the body up
 * without flattening the stagger: limbs still arrive one after another, they
 * just do it sooner. It also scales the per-joint drift, so the small constant
 * motion keeps pace with the pose changes instead of lagging behind them.
 */
const TEMPO = 1.7;

/** How long one joint takes to reach its new target. */
const TRAVEL = 3.4 / TEMPO;
/** Gap between limb groups starting their move. */
const GROUP_DELAY = 0.85 / TEMPO;
/** Extra gap down a limb, so it unfurls shoulder to wrist. */
const LINK_DELAY = 0.3 / TEMPO;
/** Time from the last limb settling to the next pose starting. */
const DWELL = 5.5 / TEMPO;

const GROUP_COUNT = 6;
const CYCLE = (GROUP_COUNT - 1) * GROUP_DELAY + 2 * LINK_DELAY + TRAVEL + DWELL;

function poseValue(pose: Pose, id: JointId): Values {
  return pose[id] ?? DRIFT[id];
}

/** Smooth in and out, so a limb never starts or stops abruptly. */
function ease(t: number) {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

export type PoseRig = Array<{
  bone: Object3D;
  bind: Quaternion;
  bendAxis: Vector3;
  swingAxis: Vector3;
  twistAxis: Vector3;
  def: JointDef;
  delay: number;
}>;

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);

/** Bind the poses to a cloned skeleton once, deriving each joint's own axes. */
export function buildPoseRig(root: Object3D): PoseRig {
  const rig: PoseRig = [];
  const taken = new Set<JointId>();

  root.traverse((o) => {
    if (!(o as Object3D & { isBone?: boolean }).isBone) return;

    for (const def of JOINTS) {
      if (taken.has(def.id) || !def.match.test(o.name)) continue;

      // The limb runs toward the first child bone, in this joint's local space.
      const child = o.children.find((c) => (c as Object3D & { isBone?: boolean }).isBone);
      const limb = child ? child.position.clone().normalize() : new Vector3(0, 1, 0);
      if (limb.lengthSq() < 1e-6) limb.set(0, 1, 0);

      // Any axis not parallel to the limb gives a valid perpendicular.
      const reference = Math.abs(limb.dot(UP)) > 0.92 ? SIDE : UP;
      const bendAxis = new Vector3().crossVectors(limb, reference).normalize();
      const swingAxis = new Vector3().crossVectors(limb, bendAxis).normalize();

      taken.add(def.id);
      rig.push({
        bone: o,
        bind: o.quaternion.clone(),
        bendAxis,
        swingAxis,
        twistAxis: limb,
        def,
        delay: def.group * GROUP_DELAY + def.order * LINK_DELAY,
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
 *   the pose in on load and to flatten it under reduced motion. With `time`
 *   held at 0 the body simply holds the first pose and never transitions.
 */
export function applyPose(rig: PoseRig, time: number, amount = 1) {
  if (amount <= 0) return;

  const step = Math.floor(time / CYCLE);
  const local = time - step * CYCLE;
  const from = POSES[step % POSES.length];
  const to = POSES[(step + 1) % POSES.length];

  for (const entry of rig) {
    const { bone, bind, bendAxis, swingAxis, twistAxis, def, delay } = entry;

    // Each limb group starts later than the last, so the body rearranges
    // itself piece by piece instead of snapping as a whole.
    const t = ease((local - delay) / TRAVEL);
    const a = poseValue(from, def.id);
    const b = poseValue(to, def.id);

    // Drift keeps pace with the pose changes.
    const w = time * TEMPO;
    const bend =
      (a[0] + (b[0] - a[0]) * t + Math.sin(w * def.rate + def.phase) * def.sway[0]) * amount;
    const swing =
      (a[1] + (b[1] - a[1]) * t + Math.sin(w * def.rate * 1.31 + def.phase * 1.7) * def.sway[1]) *
      amount;
    const twist =
      (a[2] + (b[2] - a[2]) * t + Math.cos(w * def.rate * 0.87 + def.phase) * def.sway[2]) *
      amount;

    acc.setFromAxisAngle(bendAxis, bend);
    spin.setFromAxisAngle(swingAxis, swing);
    acc.multiply(spin);
    spin.setFromAxisAngle(twistAxis, twist);
    acc.multiply(spin);

    bone.quaternion.copy(bind).multiply(acc);
  }
}
