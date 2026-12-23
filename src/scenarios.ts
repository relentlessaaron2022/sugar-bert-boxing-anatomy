import type { Angles } from "./engine/rig";

export type Role = "drive" | "assist" | "hold";

export interface MuscleCue {
  drive: string[];
  assist: string[];
  hold: string[];
}

export interface ScenarioKey {
  /** Seconds from the start of the loop. */
  t: number;
  phase: string;
  note: string;
  angles: Angles;
  /** Extra root shift in metres, added after the pose is solved. x left, y up, z front. */
  root?: [number, number, number];
  muscles: MuscleCue;
  /** Which arm the close-up camera follows. */
  focus?: "l" | "r";
}

export interface Scenario {
  id: string;
  name: string;
  short: string;
  description: string;
  when: string;
  duration: number;
  keys: ScenarioKey[];
  /** MoveKit slug whose muscle groups and MET estimate are shown beside the scenario. */
  movekit?: string;
}

const FINGERS = ["index", "middle", "ring", "little"] as const;

function fist(side: "l" | "r"): Angles {
  const a: Angles = {};
  for (const finger of FINGERS) {
    a[`${finger}_01_${side}`] = { flexion: 72 };
    a[`${finger}_02_${side}`] = { flexion: 86 };
    a[`${finger}_03_${side}`] = { flexion: 64 };
  }
  a[`thumb_01_${side}`] = { flexion: 28, abduction: 12, rotation: 8 };
  a[`thumb_02_${side}`] = { flexion: 36 };
  a[`thumb_03_${side}`] = { flexion: 28 };
  return a;
}

function bothFists(): Angles {
  return { ...fist("l"), ...fist("r") };
}

/** Orthopaedic stance, gloves up. Angles are degrees on the Human Muscle Rig. */
export function guardPose(): Angles {
  return {
    ...bothFists(),
    pelvis: { flexion: 4, rotation: -14, side_bend: 1 },
    spine_01: { flexion: 3, rotation: -3 },
    spine_02: { flexion: 3, rotation: -3 },
    spine_03: { flexion: 2, rotation: -4 },
    spine_04: { flexion: 2, rotation: -3 },
    spine_05: { flexion: 1, rotation: -2 },
    neck_01: { flexion: 6 },
    head: { flexion: 6, rotation: 10 },
    thigh_l: { flexion: 14, abduction: 12, rotation: 12 },
    thigh_r: { flexion: 2, abduction: 12, rotation: -16 },
    shin_l: { flexion: 18, rotation: 6 },
    shin_r: { flexion: 16, rotation: -6 },
    foot_l: { dorsiflexion: -4, inversion: 2 },
    foot_r: { dorsiflexion: 4, inversion: -4 },
    scapula_l: { protraction: 8, elevation: 6 },
    scapula_r: { protraction: 6, elevation: 8 },
    upper_arm_l: { flexion: 58, abduction: 10, rotation: 42, horizontal: 4 },
    upper_arm_r: { flexion: 50, abduction: 12, rotation: 38, horizontal: -2 },
    forearm_l: { flexion: 124 },
    forearm_r: { flexion: 128 },
    radius_l: { supination: -125 },
    radius_r: { supination: -128 },
    hand_l: { flexion: 4, deviation: 2 },
    hand_r: { flexion: 2, deviation: 2 },
  };
}

function withGuard(extra: Angles): Angles {
  const base = guardPose();
  for (const [joint, rots] of Object.entries(extra)) {
    base[joint] = { ...(base[joint] ?? {}), ...rots };
  }
  return base;
}

const guardMuscles: MuscleCue = {
  drive: [],
  assist: ["deltoid_anterior_l", "deltoid_anterior_r", "deltoid_lateral_l", "deltoid_lateral_r"],
  hold: [
    "biceps_brachii_long_l",
    "biceps_brachii_short_l",
    "biceps_brachii_long_r",
    "biceps_brachii_short_r",
    "trapezius_upper_l",
    "trapezius_upper_r",
    "rectus_abdominis_l",
    "rectus_abdominis_r",
    "external_oblique_l",
    "external_oblique_r",
  ],
};

function cue(drive: string[], assist: string[], hold: string[] = guardMuscles.hold): MuscleCue {
  return { drive, assist, hold };
}

const jabDrive = [
  "triceps_lateral_l",
  "triceps_long_l",
  "triceps_medial_l",
  "deltoid_anterior_l",
  "pectoralis_major_clavicular_l",
  "serratus_anterior_l",
];
const jabAssist = ["external_oblique_r", "internal_oblique_l", "gluteus_maximus_r", "gastrocnemius_medial_r", "gastrocnemius_lateral_r"];

const crossDrive = [
  "triceps_lateral_r",
  "triceps_long_r",
  "triceps_medial_r",
  "pectoralis_major_sternocostal_r",
  "deltoid_anterior_r",
  "serratus_anterior_r",
  "external_oblique_l",
  "internal_oblique_r",
];
const crossAssist = ["gluteus_maximus_r", "gluteus_medius_r", "gastrocnemius_lateral_r", "vastus_lateralis_r", "latissimus_dorsi_l"];

const hookDrive = [
  "deltoid_lateral_l",
  "deltoid_anterior_l",
  "pectoralis_major_sternocostal_l",
  "external_oblique_r",
  "internal_oblique_l",
  "serratus_anterior_l",
];
const hookAssist = ["triceps_lateral_l", "biceps_brachii_short_l", "gluteus_maximus_l", "gastrocnemius_medial_l"];

const upperDrive = [
  "deltoid_anterior_r",
  "pectoralis_major_clavicular_r",
  "triceps_long_r",
  "triceps_lateral_r",
  "rectus_femoris_r",
  "gluteus_maximus_r",
  "gastrocnemius_medial_r",
];
const upperAssist = ["external_oblique_l", "rectus_abdominis_r", "vastus_lateralis_r", "soleus_r"];

function key(
  t: number,
  phase: string,
  note: string,
  extra: Angles,
  muscles: MuscleCue,
  root: [number, number, number] = [0, 0, 0],
  focus: "l" | "r" = "l",
): ScenarioKey {
  return { t, phase, note, angles: withGuard(extra), root, muscles, focus };
}

const jabExtend: Angles = {
  pelvis: { rotation: -8, flexion: 4 },
  spine_03: { rotation: 2 },
  spine_04: { rotation: 2 },
  scapula_l: { protraction: 18, elevation: 4 },
  upper_arm_l: { flexion: 86, abduction: 4, rotation: 6, horizontal: 0 },
  forearm_l: { flexion: 10 },
  radius_l: { supination: -145 },
  hand_l: { flexion: 0 },
  upper_arm_r: { flexion: 48, abduction: 12, rotation: 36 },
  forearm_r: { flexion: 128 },
  thigh_l: { flexion: 28 },
  shin_l: { flexion: 26 },
};

const crossExtend: Angles = {
  pelvis: { rotation: 18, flexion: 5, side_bend: -3 },
  spine_02: { rotation: 8 },
  spine_03: { rotation: 8 },
  spine_04: { rotation: 7 },
  spine_05: { rotation: 6 },
  head: { rotation: 4 },
  scapula_r: { protraction: 18, elevation: 3 },
  upper_arm_r: { flexion: 88, abduction: 4, rotation: 2, horizontal: 0 },
  forearm_r: { flexion: 8 },
  radius_r: { supination: -148 },
  hand_r: { flexion: 0 },
  upper_arm_l: { flexion: 54, abduction: 10, rotation: 40 },
  forearm_l: { flexion: 126 },
  thigh_r: { flexion: -2, rotation: -8, abduction: 12 },
  shin_r: { flexion: 14, rotation: 4 },
  foot_r: { dorsiflexion: -2, inversion: 6 },
  thigh_l: { flexion: 20 },
};

const hookExtend: Angles = {
  pelvis: { rotation: 8, side_bend: -4 },
  spine_03: { rotation: 10, side_bend: -3 },
  spine_04: { rotation: 8 },
  scapula_l: { protraction: 12, elevation: 6 },
  upper_arm_l: { flexion: 46, abduction: 68, rotation: -6, horizontal: 22 },
  forearm_l: { flexion: 88 },
  radius_l: { supination: -108 },
  hand_l: { flexion: 2 },
  upper_arm_r: { flexion: 48, abduction: 12, rotation: 36 },
  forearm_r: { flexion: 128 },
  thigh_l: { flexion: 18, rotation: 22 },
  foot_l: { inversion: 8 },
};

const upperDip: Angles = {
  pelvis: { flexion: 12 },
  thigh_l: { flexion: 32 },
  thigh_r: { flexion: 18 },
  shin_l: { flexion: 42 },
  shin_r: { flexion: 40 },
  upper_arm_r: { flexion: 28, abduction: 22, rotation: 30 },
  forearm_r: { flexion: 78 },
  upper_arm_l: { flexion: 40, abduction: 24 },
  forearm_l: { flexion: 114 },
};

const upperExtend: Angles = {
  pelvis: { flexion: 2, rotation: 10 },
  spine_03: { rotation: 6 },
  spine_04: { rotation: 5 },
  thigh_l: { flexion: 14 },
  thigh_r: { flexion: -4 },
  shin_l: { flexion: 16 },
  shin_r: { flexion: 12 },
  scapula_r: { protraction: 10, elevation: 12 },
  upper_arm_r: { flexion: 52, abduction: 10, rotation: 24, horizontal: 2 },
  forearm_r: { flexion: 74 },
  radius_r: { supination: -132 },
  upper_arm_l: { flexion: 52, abduction: 12, rotation: 38 },
  forearm_l: { flexion: 126 },
};

export const SCENARIOS: Scenario[] = [
  {
    id: "jab",
    name: "Jab",
    short: "Lead straight",
    description: "The lead hand snaps straight out from the guard and comes back to the chin. It is the punch that measures distance and sets up everything after it.",
    when: "A boxer uses the jab to find range, occupy the opponent, and open a line for the rear hand.",
    duration: 2.4,
    keys: [
      key(0, "Guard", "Both gloves stay at the cheeks. The lead shoulder is quiet, ready to fire.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.28, "Extension", "The lead elbow straightens and the shoulder reaches. The rear glove stays home.", {
        scapula_l: { protraction: 12 },
        upper_arm_l: { flexion: 64, abduction: 16, rotation: 16 },
        forearm_l: { flexion: 62 },
      }, cue(jabDrive, jabAssist), [0.01, 0, 0.02], "l"),
      key(0.48, "Impact", "The arm is long, the fist turned over, and the chin stays behind the rear glove.", jabExtend, cue(jabDrive, jabAssist), [0.02, 0, 0.045], "l"),
      key(0.78, "Retraction", "The elbow folds and the glove returns on the same line it left.", {
        upper_arm_l: { flexion: 52, abduction: 20, rotation: 22 },
        forearm_l: { flexion: 88 },
        scapula_l: { protraction: 8 },
      }, cue(["biceps_brachii_long_l", "biceps_brachii_short_l", "brachialis_l"], ["deltoid_posterior_l", "latissimus_dorsi_l"]), [0, 0, 0.01], "l"),
      key(1.15, "Guard", "Back in stance. The jab is finished only when the hand is home.", {}, guardMuscles, [0, 0, 0], "l"),
      key(2.4, "Guard", "The loop returns to the guard so the punch can be studied again.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "cross",
    name: "Cross",
    short: "Rear straight",
    description: "The rear hand drives straight while the rear hip and shoulder rotate through the punch. Power comes from the floor, through the hip, and out the fist.",
    when: "The cross is the power hand in orthodox stance, often thrown after a jab has occupied the guard.",
    duration: 2.6,
    keys: [
      key(0, "Guard", "Weight sits between the feet. The rear heel is light, ready to turn.", {}, guardMuscles, [0, 0, 0], "r"),
      key(0.32, "Extension", "The rear hip turns first. The shoulder follows and the elbow starts to open.", {
        pelvis: { rotation: 4 },
        spine_03: { rotation: 3 },
        upper_arm_r: { flexion: 62, abduction: 16, rotation: 10 },
        forearm_r: { flexion: 64 },
        thigh_r: { rotation: -12 },
      }, cue(crossDrive, crossAssist), [-0.01, 0, 0.02], "r"),
      key(0.55, "Impact", "Hips and shoulders have turned over. The rear arm is long and the lead glove still covers the chin.", crossExtend, cue(crossDrive, crossAssist), [-0.02, 0, 0.05], "r"),
      key(0.9, "Retraction", "The rear hand comes back as the hips unwind. The chin does not chase the punch.", {
        pelvis: { rotation: -4 },
        upper_arm_r: { flexion: 50, abduction: 22, rotation: 16 },
        forearm_r: { flexion: 90 },
      }, cue(["biceps_brachii_long_r", "biceps_brachii_short_r"], ["deltoid_posterior_r", "external_oblique_r"]), [0, 0, 0.015], "r"),
      key(1.25, "Guard", "Stance is restored. The rear shoulder is back where it started.", {}, guardMuscles, [0, 0, 0], "r"),
      key(2.6, "Guard", "The loop closes on the same guard.", {}, guardMuscles, [0, 0, 0], "r"),
    ],
  },
  {
    id: "lead-hook",
    name: "Lead Hook",
    short: "Lead hook",
    description: "The lead arm swings on a bent elbow while the lead hip and foot turn. The punch travels around the guard rather than through it.",
    when: "A hook is used when the opponent’s guard is high and a straight punch would run into the gloves.",
    duration: 2.6,
    keys: [
      key(0, "Guard", "Elbows stay in. The lead foot is ready to pivot.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.3, "Load", "The lead hip turns and the elbow lifts to about shoulder height. The fist stays close until the turn starts.", {
        pelvis: { rotation: -22 },
        upper_arm_l: { flexion: 48, abduction: 48, rotation: 8, horizontal: 12 },
        forearm_l: { flexion: 100 },
        thigh_l: { rotation: 20 },
      }, cue(hookAssist, hookDrive), [0.01, 0, 0], "l"),
      key(0.55, "Impact", "The torso turns through the hook. The elbow stays bent and the rear glove stays on the cheek.", hookExtend, cue(hookDrive, hookAssist), [0.015, 0, 0.02], "l"),
      key(0.9, "Retraction", "The arm folds back to the guard as the hips return to stance.", {
        pelvis: { rotation: -18 },
        upper_arm_l: { flexion: 46, abduction: 34, rotation: 20 },
        forearm_l: { flexion: 108 },
      }, cue(["external_oblique_l", "deltoid_posterior_l"], ["biceps_brachii_short_l"]), [0, 0, 0], "l"),
      key(1.25, "Guard", "Lead hand is home. The hook is a turn, not a reach.", {}, guardMuscles, [0, 0, 0], "l"),
      key(2.6, "Guard", "The loop returns to stance.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "rear-uppercut",
    name: "Rear Uppercut",
    short: "Rear uppercut",
    description: "The knees dip, then the legs drive up as the rear fist rises inside the guard. The punch is short and vertical.",
    when: "An uppercut is used at close range, under a high guard or as the opponent steps in.",
    duration: 2.8,
    keys: [
      key(0, "Guard", "Stance is tall enough to drop the knees without losing balance.", {}, guardMuscles, [0, 0, 0], "r"),
      key(0.35, "Load", "The knees bend and the rear hip sits. The rear glove drops a few centimetres, still inside.", upperDip, cue(["gluteus_maximus_r", "vastus_lateralis_r", "rectus_femoris_r"], ["rectus_abdominis_l", "rectus_abdominis_r"]), [0, -0.01, 0], "r"),
      key(0.62, "Impact", "The legs extend and the rear fist rises. The elbow stays bent and the lead glove covers.", upperExtend, cue(upperDrive, upperAssist), [0, 0.01, 0.02], "r"),
      key(0.98, "Retraction", "The rear hand returns to the chin as the knees soften back into stance.", {
        upper_arm_r: { flexion: 40, abduction: 28 },
        forearm_r: { flexion: 110 },
        thigh_l: { flexion: 18 },
        shin_l: { flexion: 26 },
      }, cue(["biceps_brachii_short_r", "brachialis_r"], ["deltoid_anterior_r"]), [0, 0, 0], "r"),
      key(1.35, "Guard", "Back in the orthodox guard, ready for the next shot.", {}, guardMuscles, [0, 0, 0], "r"),
      key(2.8, "Guard", "The loop closes.", {}, guardMuscles, [0, 0, 0], "r"),
    ],
  },
  {
    id: "jab-cross",
    name: "Jab–Cross",
    short: "1–2",
    description: "The jab goes first and returns as the cross leaves. The two punches share one stance and one rhythm.",
    when: "The 1–2 is the basic combination: the jab draws the guard, the cross follows down the opened line.",
    duration: 3.6,
    keys: [
      key(0, "Guard", "Start square in the orthodox guard.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.4, "Jab", "Lead hand extends. Rear hand stays at the chin.", jabExtend, cue(jabDrive, jabAssist), [0.015, 0, 0.04], "l"),
      key(0.75, "Guard", "Jab returns. The rear side is already loading.", {
        pelvis: { rotation: -10 },
        upper_arm_l: { flexion: 44, abduction: 26 },
        forearm_l: { flexion: 110 },
      }, guardMuscles, [0, 0, 0.01], "r"),
      key(1.15, "Cross", "Rear hip turns and the rear hand goes straight down the middle.", crossExtend, cue(crossDrive, crossAssist), [-0.02, 0, 0.05], "r"),
      key(1.55, "Retraction", "Cross comes home. Both gloves recover the cheeks.", {
        pelvis: { rotation: -8 },
        upper_arm_r: { flexion: 42, abduction: 28 },
        forearm_r: { flexion: 112 },
      }, cue(["biceps_brachii_long_r", "biceps_brachii_short_r"], ["external_oblique_r"]), [0, 0, 0.01], "r"),
      key(1.95, "Guard", "Combination finished in stance.", {}, guardMuscles, [0, 0, 0], "l"),
      key(3.6, "Guard", "The loop holds the guard, then throws the combination again.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "jab-cross-hook",
    name: "Jab–Cross–Hook",
    short: "1–2–3",
    description: "Jab, cross, then the lead hook. Each punch recovers enough for the next one to start from a covered chin.",
    when: "The 1–2–3 is used when the first two punches have fixed the opponent’s guard and the hook can come around it.",
    duration: 4.6,
    keys: [
      key(0, "Guard", "Orthodox guard, weight centred.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.38, "Jab", "Lead hand snaps out.", jabExtend, cue(jabDrive, jabAssist), [0.01, 0, 0.035], "l"),
      key(0.7, "Recover", "Jab returns as the rear hip begins to turn.", {
        upper_arm_l: { flexion: 44, abduction: 26 },
        forearm_l: { flexion: 112 },
        pelvis: { rotation: -6 },
      }, guardMuscles, [0, 0, 0.01], "r"),
      key(1.08, "Cross", "Rear hand drives through.", crossExtend, cue(crossDrive, crossAssist), [-0.015, 0, 0.045], "r"),
      key(1.45, "Recover", "Cross returns. The lead hip is ready to turn into the hook.", {
        pelvis: { rotation: -18 },
        upper_arm_r: { flexion: 38, abduction: 28 },
        forearm_r: { flexion: 116 },
      }, guardMuscles, [0, 0, 0.01], "l"),
      key(1.85, "Hook", "Lead hook turns around the guard. Rear glove stays high.", hookExtend, cue(hookDrive, hookAssist), [0.01, 0, 0.02], "l"),
      key(2.25, "Retraction", "Hook folds back to the cheek.", {
        pelvis: { rotation: -16 },
        upper_arm_l: { flexion: 44, abduction: 28 },
        forearm_l: { flexion: 110 },
      }, cue(["biceps_brachii_short_l"], ["deltoid_posterior_l"]), [0, 0, 0], "l"),
      key(2.6, "Guard", "All three punches are home.", {}, guardMuscles, [0, 0, 0], "l"),
      key(4.6, "Guard", "The loop returns to the opening guard.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "slip-counter",
    name: "Slip and Counter",
    short: "Slip, then cross",
    description: "The head and torso slip off the centre line, then the rear hand counters while the opponent is still extended.",
    when: "A slip takes the head off a straight punch. The counter leaves as the slip finishes, before the opponent resets.",
    duration: 3.8,
    keys: [
      key(0, "Guard", "Eyes stay forward. The slip starts from a quiet stance.", {}, guardMuscles, [0, 0, 0], "r"),
      key(0.4, "Slip", "The knees soften and the torso bends off the line. Gloves stay on the cheeks.", {
        pelvis: { side_bend: 2, flexion: 5, rotation: -12 },
        spine_02: { side_bend: 6, flexion: 3 },
        spine_03: { side_bend: 7 },
        spine_04: { side_bend: 5 },
        head: { side_bend: 10, flexion: 6, rotation: 8 },
        thigh_l: { flexion: 18 },
        thigh_r: { flexion: 6 },
        shin_l: { flexion: 22 },
        shin_r: { flexion: 18 },
      }, cue(["external_oblique_l", "internal_oblique_l", "quadratus_lumborum_l"], ["rectus_abdominis_l", "rectus_abdominis_r", "gluteus_medius_l"]), [0.01, 0, 0], "r"),
      key(0.85, "Counter", "As the head comes back to centre, the rear hip turns and the cross leaves.", crossExtend, cue(crossDrive, crossAssist), [0.01, 0, 0.04], "r"),
      key(1.25, "Retraction", "The cross returns and the stance squares up.", {
        pelvis: { rotation: -10, side_bend: 2 },
        upper_arm_r: { flexion: 40, abduction: 28 },
        forearm_r: { flexion: 114 },
      }, cue(["biceps_brachii_long_r"], ["external_oblique_r"]), [0, 0, 0.01], "r"),
      key(1.65, "Guard", "Head is back on the centre line, gloves home.", {}, guardMuscles, [0, 0, 0], "r"),
      key(3.8, "Guard", "The loop returns to the guard.", {}, guardMuscles, [0, 0, 0], "r"),
    ],
  },
  {
    id: "bob-weave",
    name: "Bob and Weave",
    short: "Weave into uppercut",
    description: "The boxer drops under an imaginary hook, weaves to the other side, and comes up with a rear uppercut.",
    when: "Bob and weave is used against hooks and wide punches. The uppercut arrives as the head comes back up inside.",
    duration: 4.4,
    keys: [
      key(0, "Guard", "Stance is balanced so the knees can drop.", {}, guardMuscles, [0, 0, 0], "r"),
      key(0.4, "Bob", "Knees bend and the torso drops straight down. Chin stays tucked, gloves stay high.", {
        pelvis: { flexion: 12 },
        thigh_l: { flexion: 30 },
        thigh_r: { flexion: 22 },
        shin_l: { flexion: 38 },
        shin_r: { flexion: 34 },
        head: { flexion: 8 },
      }, cue(["gluteus_maximus_l", "gluteus_maximus_r", "vastus_lateralis_l", "vastus_lateralis_r"], ["rectus_abdominis_l", "rectus_abdominis_r"]), [0, -0.01, 0], "r"),
      key(0.85, "Weave", "The body shifts across, still low, slipping under the other side.", {
        pelvis: { flexion: 10, side_bend: -6, rotation: -8 },
        spine_02: { side_bend: -4 },
        spine_03: { side_bend: -4 },
        thigh_l: { flexion: 26, abduction: 14 },
        thigh_r: { flexion: 20 },
        shin_l: { flexion: 34 },
        shin_r: { flexion: 30 },
        head: { side_bend: -4 },
      }, cue(["external_oblique_r", "gluteus_medius_r"], ["quadratus_lumborum_r", "adductor_longus_l"]), [-0.02, -0.008, 0], "r"),
      key(1.3, "Uppercut", "The legs drive up and the rear fist rises as the head returns to centre.", upperExtend, cue(upperDrive, upperAssist), [0, 0.01, 0.02], "r"),
      key(1.7, "Retraction", "The rear hand comes back to the chin and the stance rebuilds.", {
        upper_arm_r: { flexion: 38, abduction: 28 },
        forearm_r: { flexion: 114 },
        thigh_l: { flexion: 18 },
        shin_l: { flexion: 26 },
        shin_r: { flexion: 20 },
      }, cue(["biceps_brachii_short_r"], ["deltoid_anterior_r"]), [0, 0, 0], "r"),
      key(2.1, "Guard", "Upright again, guard restored.", {}, guardMuscles, [0, 0, 0], "r"),
      key(4.4, "Guard", "The loop returns to the opening guard.", {}, guardMuscles, [0, 0, 0], "r"),
    ],
  },
  {
    id: "high-block",
    name: "High Block",
    short: "Cover and absorb",
    description: "Both gloves tighten to the head, the elbows come in, and the body braces to take a shot on the guard.",
    when: "A high block is used when a punch is already coming and there is no time to slip. The guard takes the shot so the chin does not.",
    duration: 3.2,
    keys: [
      key(0, "Guard", "The ordinary guard is already a cover. The block tightens it.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.35, "Brace", "Gloves press to the temples, elbows drop in front of the ribs, knees soften.", {
        pelvis: { flexion: 8 },
        thigh_l: { flexion: 22 },
        thigh_r: { flexion: 14 },
        shin_l: { flexion: 28 },
        shin_r: { flexion: 24 },
        upper_arm_l: { flexion: 62, abduction: 8, rotation: 46 },
        upper_arm_r: { flexion: 56, abduction: 8, rotation: 42 },
        forearm_l: { flexion: 132 },
        forearm_r: { flexion: 136 },
        scapula_l: { elevation: 10 },
        scapula_r: { elevation: 10 },
        head: { flexion: 8 },
      }, cue(["trapezius_upper_l", "trapezius_upper_r", "deltoid_lateral_l", "deltoid_lateral_r"], ["rectus_abdominis_l", "rectus_abdominis_r", "external_oblique_l", "external_oblique_r"], [
        "biceps_brachii_long_l",
        "biceps_brachii_short_l",
        "biceps_brachii_long_r",
        "biceps_brachii_short_r",
        "flexor_carpi_radialis_l",
        "flexor_carpi_radialis_r",
      ]), [0, -0.01, -0.02], "l"),
      key(0.7, "Absorb", "The block holds. The rear foot stays under the hip so the stance does not collapse.", {
        pelvis: { flexion: 8 },
        thigh_l: { flexion: 24 },
        thigh_r: { flexion: 16 },
        shin_l: { flexion: 30 },
        shin_r: { flexion: 26 },
        upper_arm_l: { flexion: 64, abduction: 6, rotation: 48 },
        upper_arm_r: { flexion: 58, abduction: 6, rotation: 44 },
        forearm_l: { flexion: 134 },
        forearm_r: { flexion: 138 },
        head: { flexion: 10 },
      }, cue(["trapezius_upper_l", "trapezius_upper_r", "serratus_anterior_l", "serratus_anterior_r"], ["rectus_abdominis_l", "rectus_abdominis_r", "gluteus_maximus_l", "gluteus_maximus_r"]), [0, -0.006, -0.02], "r"),
      key(1.15, "Recover", "The guard opens back to the cheeks. The chin stays down.", {
        upper_arm_l: { flexion: 40, abduction: 24 },
        forearm_l: { flexion: 114 },
        forearm_r: { flexion: 118 },
      }, guardMuscles, [0, 0, -0.005], "l"),
      key(1.55, "Guard", "Stance is restored after the shot.", {}, guardMuscles, [0, 0, 0], "l"),
      key(3.2, "Guard", "The loop returns to the open guard.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "pivot",
    name: "Footwork Pivot",
    short: "Lead-foot pivot",
    description: "The lead foot turns and the rear foot steps around, changing the angle without dropping the guard.",
    when: "A pivot takes the boxer off the opponent’s line after a punch or when backed toward the ropes.",
    duration: 3.4,
    keys: [
      key(0, "Guard", "Weight is light on the lead foot so it can turn.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.4, "Pivot", "The lead foot turns out and the hips begin to rotate. Gloves stay up.", {
        pelvis: { rotation: -28 },
        spine_03: { rotation: -4 },
        thigh_l: { rotation: 28, flexion: 16 },
        foot_l: { inversion: 8 },
        thigh_r: { flexion: 8, abduction: 14, rotation: -12 },
        shin_r: { flexion: 18 },
      }, cue(["gluteus_medius_l", "gastrocnemius_lateral_l", "tibialis_anterior_l"], ["external_oblique_r", "adductor_longus_r"]), [0.01, 0, 0], "l"),
      key(0.85, "Step", "The rear foot steps around to a new angle. The upper body stays covered.", {
        pelvis: { rotation: -40 },
        spine_02: { rotation: -4 },
        spine_03: { rotation: -5 },
        thigh_l: { rotation: 30, flexion: 14, abduction: 8 },
        thigh_r: { flexion: 8, abduction: 14, rotation: -10 },
        shin_r: { flexion: 16 },
        foot_r: { dorsiflexion: 2 },
        head: { rotation: 14 },
      }, cue(["gluteus_maximus_r", "gastrocnemius_medial_r", "soleus_r"], ["gluteus_medius_l", "vastus_lateralis_r"]), [0.02, 0, -0.01], "l"),
      key(1.3, "Set", "Feet settle into the new stance. Guard never left the chin.", {
        pelvis: { rotation: -36 },
        thigh_l: { rotation: 24, flexion: 16 },
        thigh_r: { flexion: -2, abduction: 16, rotation: -16 },
        head: { rotation: 10 },
      }, guardMuscles, [0.02, 0, -0.01], "l"),
      key(1.8, "Guard", "The pivot is complete. The boxer is on a new line.", {
        pelvis: { rotation: -36 },
        head: { rotation: 10 },
      }, guardMuscles, [0.02, 0, -0.01], "l"),
      key(3.4, "Guard", "The loop returns toward the opening stance.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
  {
    id: "shadow-round",
    name: "Shadow Boxing",
    short: "Short round",
    description: "A short shadow-boxing phrase: bounce, jab, slip, cross, and lead hook, with the guard returning between shots.",
    when: "Shadow boxing is how a boxer rehearses punches, defence, and footwork without a partner.",
    duration: 8,
    movekit: "shadow-boxing",
    keys: [
      key(0, "Guard", "Light bounce in the stance. MoveKit lists shadow boxing with shoulders and triceps as the primary groups.", {}, guardMuscles, [0, 0, 0], "l"),
      key(0.45, "Bounce", "The knees pulse. Calves and feet keep the stance alive.", {
        thigh_l: { flexion: 22 },
        thigh_r: { flexion: 2 },
        shin_l: { flexion: 30 },
        shin_r: { flexion: 26 },
      }, cue(["gastrocnemius_medial_l", "gastrocnemius_medial_r", "soleus_l", "soleus_r"], ["vastus_medialis_l", "vastus_medialis_r"]), [0, -0.008, 0], "l"),
      key(0.9, "Guard", "Bounce settles.", {}, guardMuscles, [0, 0, 0], "l"),
      key(1.3, "Jab", "Lead hand goes out and the rear glove stays.", jabExtend, cue(jabDrive, jabAssist), [0.01, 0, 0.035], "l"),
      key(1.7, "Guard", "Jab is home.", {}, guardMuscles, [0, 0, 0], "l"),
      key(2.15, "Slip", "Head slips off the line, gloves still high.", {
        pelvis: { side_bend: 2, flexion: 5 },
        spine_03: { side_bend: 7 },
        spine_04: { side_bend: 5 },
        head: { side_bend: 10, rotation: 8 },
        shin_l: { flexion: 22 },
        shin_r: { flexion: 18 },
        thigh_l: { flexion: 18 },
        thigh_r: { flexion: 6 },
      }, cue(["external_oblique_l", "internal_oblique_l"], ["rectus_abdominis_l", "rectus_abdominis_r"]), [0.01, 0, 0], "r"),
      key(2.65, "Cross", "Rear hand counters as the head returns.", crossExtend, cue(crossDrive, crossAssist), [-0.015, 0, 0.04], "r"),
      key(3.1, "Guard", "Cross returns.", {}, guardMuscles, [0, 0, 0], "r"),
      key(3.55, "Hook", "Lead hook turns through.", hookExtend, cue(hookDrive, hookAssist), [0.01, 0, 0.015], "l"),
      key(4.0, "Guard", "Hook is home. The phrase can repeat.", {}, guardMuscles, [0, 0, 0], "l"),
      key(4.5, "Bounce", "Another light bounce before the phrase repeats.", {
        shin_l: { flexion: 28 },
        shin_r: { flexion: 24 },
        thigh_l: { flexion: 20 },
      }, cue(["gastrocnemius_lateral_l", "gastrocnemius_lateral_r"], ["soleus_l", "soleus_r"]), [0, -0.006, 0], "l"),
      key(8, "Guard", "The round loops.", {}, guardMuscles, [0, 0, 0], "l"),
    ],
  },
];

export function scenarioById(id: string): Scenario {
  return SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];
}
