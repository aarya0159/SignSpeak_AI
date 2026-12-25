import { BASE_LANDMARKS, FINGER_JOINTS, FINGER_NAMES, Point } from "./handPose";
import type { VocabItem } from "./types";

/**
 * Structured ASL pose system: every sign is described by explicit handshape
 * (per-finger curl), body location, and motion pattern — far more accurate
 * than inferring poses from free-text descriptions.
 */

/** Per-finger curl, 0 = fully extended, 1 = fully curled: [thumb, index, middle, ring, pinky] */
export type Curls = [number, number, number, number, number];

export const HAND_SHAPES = {
  open: [0, 0, 0, 0, 0] as Curls, // "5" hand, all fingers spread
  flat: [0.85, 0, 0, 0, 0] as Curls, // "B" hand, fingers together, thumb across
  fist: [0.6, 1, 1, 1, 1] as Curls, // "S" hand
  thumbFist: [0.3, 0.95, 0.95, 0.95, 0.95] as Curls, // "A" hand, thumb at side
  thumbUp: [0, 0.95, 0.95, 0.95, 0.95] as Curls, // thumbs-up / "10"
  flatO: [0.45, 0.5, 0.5, 0.5, 0.5] as Curls, // fingertips meet thumb
  O: [0.5, 0.6, 0.6, 0.6, 0.6] as Curls,
  C: [0.3, 0.4, 0.4, 0.4, 0.4] as Curls,
  one: [0.7, 0, 0.9, 0.9, 0.9] as Curls, // index point / "D"
  two: [0.8, 0, 0, 0.9, 0.9] as Curls, // "V" / "U" / "H"
  three: [0, 0, 0, 0.9, 0.9] as Curls, // thumb + index + middle
  four: [0.9, 0, 0, 0, 0] as Curls,
  claw: [0.2, 0.45, 0.45, 0.45, 0.45] as Curls, // bent "5"
  bentV: [0.8, 0.45, 0.45, 0.95, 0.95] as Curls,
  hook: [0.6, 0.5, 1, 1, 1] as Curls, // "X" hand
  L: [0, 0, 0.9, 0.9, 0.9] as Curls,
  Y: [0, 0.95, 0.95, 0.95, 0] as Curls,
  ILY: [0, 0, 0.95, 0.95, 0] as Curls,
  pinky: [0.75, 0.95, 0.95, 0.95, 0] as Curls, // "I" hand
  F: [0.5, 0.55, 0, 0, 0] as Curls, // thumb-index circle, rest up
  W: [0.75, 0, 0, 0, 0.95] as Curls,
} as const;

export type HandShapeKey = keyof typeof HAND_SHAPES;

/** Explicit fingerspelling handshapes A-Z (approximated on a 5-curl skeleton). */
export const LETTER_CURLS: Record<string, Curls> = {
  A: [0.35, 1, 1, 1, 1],
  B: [0.85, 0, 0, 0, 0],
  C: [0.3, 0.4, 0.4, 0.4, 0.4],
  D: [0.55, 0, 0.8, 0.8, 0.8],
  E: [0.7, 0.65, 0.65, 0.65, 0.65],
  F: [0.5, 0.55, 0, 0, 0],
  G: [0.3, 0, 1, 1, 1],
  H: [0.7, 0, 0, 1, 1],
  I: [0.8, 1, 1, 1, 0],
  J: [0.8, 1, 1, 1, 0],
  K: [0.4, 0, 0, 1, 1],
  L: [0, 0, 1, 1, 1],
  M: [0.9, 0.8, 0.8, 0.8, 1],
  N: [0.9, 0.8, 0.8, 1, 1],
  O: [0.45, 0.55, 0.55, 0.55, 0.55],
  P: [0.4, 0, 0.35, 1, 1],
  Q: [0.3, 0.3, 1, 1, 1],
  R: [0.8, 0, 0.08, 1, 1],
  S: [0.6, 1, 1, 1, 1],
  T: [0.7, 0.9, 1, 1, 1],
  U: [0.8, 0, 0, 1, 1],
  V: [0.8, 0, 0, 1, 1],
  W: [0.8, 0, 0, 0, 1],
  X: [0.6, 0.5, 1, 1, 1],
  Y: [0, 1, 1, 1, 0],
  Z: [0.7, 0, 0.9, 0.9, 0.9],
};

export const LOCATIONS = {
  neutral: { x: 110, y: 150, scale: 0.78 },
  temple: { x: 62, y: 64, scale: 0.58 },
  forehead: { x: 110, y: 56, scale: 0.58 },
  eye: { x: 94, y: 72, scale: 0.55 },
  nose: { x: 110, y: 82, scale: 0.55 },
  cheek: { x: 76, y: 88, scale: 0.55 },
  chin: { x: 110, y: 98, scale: 0.58 },
  mouth: { x: 110, y: 90, scale: 0.55 },
  ear: { x: 56, y: 78, scale: 0.55 },
  neck: { x: 110, y: 118, scale: 0.58 },
  chest: { x: 110, y: 168, scale: 0.7 },
  heart: { x: 92, y: 164, scale: 0.65 },
  stomach: { x: 110, y: 205, scale: 0.7 },
  side: { x: 168, y: 140, scale: 0.62 },
  low: { x: 110, y: 214, scale: 0.68 },
} as const;

export type LocationKey = keyof typeof LOCATIONS;

export type MotionKey =
  | "none"
  | "tap"
  | "circle"
  | "arcOut"
  | "arcDown"
  | "forward"
  | "down"
  | "up"
  | "nod"
  | "shake"
  | "twist"
  | "wiggle"
  | "openClose"
  | "updown";

/**
 * Non-dominant hand for two-handed signs. `mirrorX` makes it track the
 * dominant hand's motion as a horizontal mirror image (signs where both
 * hands move apart/together/around symmetrically, e.g. FAMILY, HOUSE).
 * Without `mirrorX`, the second hand plays its own `motion` independently —
 * "none" for a static support hand the dominant hand acts on (e.g. WORK,
 * STOP, TABLE), or a matching motion for hands that move the same way in
 * parallel (e.g. GO, RAIN).
 */
export interface SecondHandStep {
  shape: HandShapeKey | Curls;
  location: LocationKey;
  motion?: MotionKey;
  mirrorX?: boolean;
}

export interface SignStep {
  shape: HandShapeKey | Curls;
  location: LocationKey;
  motion: MotionKey;
  label?: string;
  secondHand?: SecondHandStep;
}

export interface AnimFrame {
  curls: Curls;
  location: { x: number; y: number; scale: number };
  motion: MotionKey;
  label: string;
  secondHand?: {
    curls: Curls;
    location: { x: number; y: number; scale: number };
    motion: MotionKey;
    mirrorX: boolean;
  };
}

/** How far apart to nudge two hands so they don't render on top of each other. */
const SECOND_HAND_OFFSET_X = 15;

const HAND_CENTROID: Point = BASE_LANDMARKS.reduce(
  (sum, point) => ({
    x: sum.x + point.x / BASE_LANDMARKS.length,
    y: sum.y + point.y / BASE_LANDMARKS.length,
  }),
  { x: 0, y: 0 },
);

function curlsOf(shape: HandShapeKey | Curls): Curls {
  return Array.isArray(shape) ? shape : HAND_SHAPES[shape];
}

export function stepToFrame(step: SignStep, fallbackLabel: string): AnimFrame {
  const label = step.label ?? fallbackLabel;
  if (!step.secondHand) {
    return { curls: curlsOf(step.shape), location: LOCATIONS[step.location], motion: step.motion, label };
  }

  const primaryLocation = LOCATIONS[step.location];
  const secondaryLocation = LOCATIONS[step.secondHand.location];
  return {
    curls: curlsOf(step.shape),
    location: { ...primaryLocation, x: primaryLocation.x - SECOND_HAND_OFFSET_X },
    motion: step.motion,
    label,
    secondHand: {
      curls: curlsOf(step.secondHand.shape),
      location: { ...secondaryLocation, x: secondaryLocation.x + SECOND_HAND_OFFSET_X },
      motion: step.secondHand.motion ?? "none",
      mirrorX: step.secondHand.mirrorX ?? false,
    },
  };
}

export function letterFrame(letter: string): AnimFrame {
  const upper = letter.toUpperCase();
  const curls = LETTER_CURLS[upper] ?? HAND_SHAPES.open;
  const motion: MotionKey = upper === "J" ? "arcDown" : upper === "Z" ? "shake" : "none";
  return { curls, location: LOCATIONS.neutral, motion, label: upper };
}

/** Frames for any curriculum item: structured steps if present, letter shapes for single letters. */
export function framesForItem(item: VocabItem): AnimFrame[] {
  if (item.steps && item.steps.length > 0) {
    return item.steps.map((step) => stepToFrame(step, item.word));
  }
  if (item.word.length === 1 && LETTER_CURLS[item.word.toUpperCase()]) {
    return [letterFrame(item.word)];
  }
  return [{ curls: HAND_SHAPES.open, location: LOCATIONS.neutral, motion: "none", label: item.word }];
}

const DEG = Math.PI / 180;
/** Max joint flexion (degrees) at full curl: [MCP, PIP, DIP] for fingers, [CMC, MCP, IP] for the thumb. */
const FINGER_FLEX = [80, 100, 70].map((d) => d * DEG);
const THUMB_FLEX = [35, 55, 45].map((d) => d * DEG);

function dist2(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Real 3D finger flexion: each phalanx keeps its length and the chain bends
 * (cumulatively at every joint) around the finger's base axis toward the palm,
 * instead of just shortening the finger in 2D.
 */
function flexChain(base: Point[], mcpIdx: number, joints: [number, number, number], curl: number, isThumb: boolean): Point[] {
  const [pipIdx, dipIdx, tipIdx] = joints;
  const mcp = base[mcpIdx];
  const lengths = [dist2(base[pipIdx], mcp), dist2(base[dipIdx], base[pipIdx]), dist2(base[tipIdx], base[dipIdx])];

  const dx = base[tipIdx].x - mcp.x;
  const dy = base[tipIdx].y - mcp.y;
  const dl = Math.hypot(dx, dy) || 1;
  const d = { x: dx / dl, y: dy / dl, z: 0 };

  // Bend direction: out of the page (toward the viewer/palm); the thumb also folds across the palm (+x).
  let b = isThumb ? { x: 0.6, y: 0, z: 0.8 } : { x: 0, y: 0, z: 1 };
  const proj = b.x * d.x + b.y * d.y;
  b = { x: b.x - d.x * proj, y: b.y - d.y * proj, z: b.z };
  const bl = Math.hypot(b.x, b.y, b.z) || 1;
  b = { x: b.x / bl, y: b.y / bl, z: b.z / bl };

  const flex = isThumb ? THUMB_FLEX : FINGER_FLEX;
  const out: Point[] = [];
  let pos = { x: mcp.x, y: mcp.y, z: 0 };
  let angle = 0;
  for (let i = 0; i < 3; i += 1) {
    angle += flex[i] * curl;
    const c = Math.cos(angle);
    const sn = Math.sin(angle);
    pos = {
      x: pos.x + (d.x * c + b.x * sn) * lengths[i],
      y: pos.y + (d.y * c + b.y * sn) * lengths[i],
      z: pos.z + (d.z * c + b.z * sn) * lengths[i],
    };
    out.push(pos);
  }
  return out;
}

/** Builds the un-placed 21-point 3D skeleton for a curl profile. `t` drives per-finger motion like wiggle. */
function shapedLandmarks(curls: Curls, motion: MotionKey, t: number): Point[] {
  let adjusted: number[] = [...curls];

  if (motion === "wiggle") {
    adjusted = adjusted.map((curl, i) => clamp01(curl + 0.14 * Math.sin(2 * Math.PI * (t * 3 + i * 0.22))));
  } else if (motion === "openClose") {
    const blend = 0.5 + 0.5 * Math.sin(2 * Math.PI * t * 2);
    adjusted = adjusted.map((curl, i) => curl + (HAND_SHAPES.flatO[i] - curl) * blend * 0.8);
  }

  const landmarks: Point[] = BASE_LANDMARKS.map((point) => ({ x: point.x, y: point.y, z: 0 }));
  FINGER_NAMES.forEach((name, fingerIndex) => {
    const { mcp, joints } = FINGER_JOINTS[name];
    const [pip, dip, tip] = flexChain(BASE_LANDMARKS, mcp, joints, clamp01(adjusted[fingerIndex]), name === "thumb");
    landmarks[joints[0]] = pip;
    landmarks[joints[1]] = dip;
    landmarks[joints[2]] = tip;
  });

  return landmarks;
}

/** Mirrors a skeleton left↔right around the hand's centre line (turns a right hand into a left hand). */
function mirrorHand(points: Point[]): Point[] {
  return points.map((p) => ({ ...p, x: 2 * HAND_CENTROID.x - p.x }));
}

function placeAtLocation(landmarks: Point[], location: { x: number; y: number; scale: number }): Point[] {
  return landmarks.map((point) => ({
    x: location.x + (point.x - HAND_CENTROID.x) * location.scale,
    y: location.y + (point.y - HAND_CENTROID.y) * location.scale,
    z: (point.z ?? 0) * location.scale,
  }));
}

function handPose(
  curls: Curls,
  location: { x: number; y: number; scale: number },
  motion: MotionKey,
  t: number,
  flip = false,
): Point[] {
  const shaped = shapedLandmarks(curls, motion, t);
  const placed = placeAtLocation(flip ? mirrorHand(shaped) : shaped, location);
  return applyMotion(placed, motion, t);
}

/** Builds the 21-point skeleton for the dominant hand, placed at its location and animated at time `t`. */
export function poseForFrame(frame: AnimFrame, t: number): Point[] {
  return handPose(frame.curls, frame.location, frame.motion, t);
}

/**
 * Builds the 21-point skeleton for the non-dominant hand, if this frame uses one.
 * `mirrorX` signs mirror the dominant hand's on-screen motion (not its curl/finger
 * animation) horizontally, so symmetric two-handed signs move believably without
 * needing bespoke motion math per sign.
 */
export function secondHandPoseForFrame(frame: AnimFrame, t: number): Point[] | undefined {
  if (!frame.secondHand) return undefined;
  const { curls, location, motion, mirrorX } = frame.secondHand;

  // The second hand is the opposite hand, so its geometry is mirrored.
  if (!mirrorX) return handPose(curls, location, motion, t, true);

  const basePose = placeAtLocation(mirrorHand(shapedLandmarks(curls, motion, t)), location);
  const primaryBase = placeAtLocation(shapedLandmarks(frame.curls, frame.motion, t), frame.location);
  const primaryMoved = applyMotion(primaryBase, frame.motion, t);

  return basePose.map((point, i) => ({
    x: point.x - (primaryMoved[i].x - primaryBase[i].x),
    y: point.y + (primaryMoved[i].y - primaryBase[i].y),
    z: (point.z ?? 0) + ((primaryMoved[i].z ?? 0) - (primaryBase[i].z ?? 0)),
  }));
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeLoop(t: number): number {
  // 0 → 1 over the cycle with a soft restart
  const p = t % 1;
  return p < 0.85 ? p / 0.85 : 1 - (p - 0.85) / 0.15;
}

/** Applies a rigid, time-parametric movement to the whole hand (x/y/z preserved). */
export function applyMotion(points: Point[], motion: MotionKey, t: number): Point[] {
  const wrist = points[0];
  const shift = (dx: number, dy: number, dz = 0): Point[] =>
    points.map((p) => ({ x: p.x + dx, y: p.y + dy, z: (p.z ?? 0) + dz }));

  switch (motion) {
    case "none":
      return points;
    case "tap":
      return shift(0, 7 * Math.abs(Math.sin(2 * Math.PI * t * 2)));
    case "circle":
      return shift(11 * Math.cos(2 * Math.PI * t), 11 * Math.sin(2 * Math.PI * t));
    case "arcOut": {
      const p = easeLoop(t);
      return shift(30 * p, -8 * p + 26 * p * p, 10 * p);
    }
    case "arcDown": {
      const p = easeLoop(t);
      return shift(14 * Math.sin(Math.PI * p), 26 * p);
    }
    case "forward": {
      // Pushes toward the viewer (real depth), with a touch of perspective growth.
      const p = easeLoop(t);
      return points.map((pt) => ({ x: pt.x, y: pt.y + 8 * p, z: (pt.z ?? 0) + 40 * p }));
    }
    case "down":
      return shift(0, 24 * easeLoop(t));
    case "up":
      return shift(0, -24 * easeLoop(t));
    case "nod":
      return rotateAround(points, wrist, 0.32 * Math.sin(2 * Math.PI * t * 2));
    case "shake":
      return shift(10 * Math.sin(2 * Math.PI * t * 2), 0);
    case "twist": {
      // Real rotation of the whole hand about its vertical (wrist) axis — a forearm twist.
      const theta = 0.9 * Math.sin(2 * Math.PI * t * 2);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      const wz = wrist.z ?? 0;
      return points.map((p) => {
        const rx = p.x - wrist.x;
        const rz = (p.z ?? 0) - wz;
        return { x: wrist.x + rx * cos + rz * sin, y: p.y, z: wz - rx * sin + rz * cos };
      });
    }
    case "updown":
      return shift(0, 9 * Math.sin(2 * Math.PI * t * 2));
    case "wiggle":
    case "openClose":
      return points; // handled at the curl level in shapedLandmarks
    default:
      return points;
  }
}

function rotateAround(points: Point[], origin: Point, theta: number): Point[] {
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return points.map((p) => {
    const dx = p.x - origin.x;
    const dy = p.y - origin.y;
    return { x: origin.x + dx * cos - dy * sin, y: origin.y + dx * sin + dy * cos, z: p.z ?? 0 };
  });
}

// ---------- Continuous pose stream (gloss-free text-to-pose pipeline) ----------

export const FRAME_DURATION_MS = 1700;
const TRANSITION_MS = 380;

const IDLE_FRAME: AnimFrame = {
  curls: HAND_SHAPES.open,
  location: LOCATIONS.neutral,
  motion: "none",
  label: "",
};

function blendPoses(a: Point[], b: Point[], t: number): Point[] {
  const eased = t * t * (3 - 2 * t);
  return a.map((p, i) => ({
    x: p.x + (b[i].x - p.x) * eased,
    y: p.y + (b[i].y - p.y) * eased,
    z: (p.z ?? 0) + ((b[i].z ?? 0) - (p.z ?? 0)) * eased,
  }));
}

export interface PoseStreamSample {
  points: Point[];
  /** Non-dominant hand's skeleton, present only while a two-handed sign is playing. */
  secondaryPoints?: Point[];
  label: string;
  frameIndex: number;
  frameCount: number;
}

/**
 * Samples the continuous pose stream for a sign sequence at an arbitrary
 * timestamp. Rather than playing discrete clips back-to-back, every requested
 * timestamp yields interpolated joint coordinates — motions loop within each
 * sign, and sign boundaries are smoothly eased into each other, so a caller
 * sampling at 60 fps gets one fluid, non-choppy movement stream.
 */
export function poseStreamAt(frames: AnimFrame[] | undefined, elapsedMs: number): PoseStreamSample {
  const elapsed = Math.max(0, elapsedMs);

  if (!frames || frames.length === 0) {
    return {
      points: poseForFrame(IDLE_FRAME, (elapsed / 3000) % 1),
      label: "",
      frameIndex: 0,
      frameCount: 0,
    };
  }

  const totalDuration = frames.length * FRAME_DURATION_MS;
  const cycleTime = elapsed % totalDuration;
  const frameIndex = Math.min(frames.length - 1, Math.floor(cycleTime / FRAME_DURATION_MS));
  const frameTime = cycleTime - frameIndex * FRAME_DURATION_MS;
  const frame = frames[frameIndex];

  let points = poseForFrame(frame, frameTime / FRAME_DURATION_MS);
  let secondaryPoints = secondHandPoseForFrame(frame, frameTime / FRAME_DURATION_MS);

  if (frameTime < TRANSITION_MS && frames.length > 1) {
    const prevFrame = frames[(frameIndex - 1 + frames.length) % frames.length];
    const prevPose = poseForFrame(prevFrame, 1);
    points = blendPoses(prevPose, points, frameTime / TRANSITION_MS);

    const prevSecondary = secondHandPoseForFrame(prevFrame, 1);
    if (secondaryPoints && prevSecondary) {
      secondaryPoints = blendPoses(prevSecondary, secondaryPoints, frameTime / TRANSITION_MS);
    }
  }

  return { points, secondaryPoints, label: frame.label, frameIndex, frameCount: frames.length };
}
