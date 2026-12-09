// What fingers on the map ask of the camera, as plain state with no screen, so the touch rules in
// docs/planner/behaviour.md (Moving the view, Touch) are tested with made-up fingers. One finger
// slides the map after 8 px with the Camera, or with a tool that takes taps; one that lifts before
// is a tap. Two fingers slide, pinch and twist with any tool.

/** A finger that moves this far (CSS px) is a drag; one that moves less is a tap. */
export const FINGER_DRAG_START_PX = 8;
/**
 * Two fingers turn the view once the line between them has turned this far (degrees) since the
 * second finger went down, so a slide or a pinch doesn't turn it by accident.
 */
export const TWIST_START_DEG = 10;

/** A point in CSS px from the map's top left. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** One step of the view the fingers ask for, at a point in the same px as the fingers. */
export type FingerStep =
  /** Slide the map by (dx, dy): the ground that was under `at` less the move comes under `at`. */
  | { kind: "pan"; dx: number; dy: number; at: ScreenPoint }
  /** Zoom by `factor` (above 1 zooms in), keeping the ground under `at` where it is. */
  | { kind: "zoom"; factor: number; at: ScreenPoint }
  /** Turn by `deg` (above 0 turns the view's heading left: the map turns clockwise) round `at`. */
  | { kind: "turn"; deg: number; at: ScreenPoint };

interface Finger {
  /** Where it went down, and where it was when the view last moved with it. */
  from: ScreenPoint;
  last: ScreenPoint;
}

/**
 * What the fingers on the map are doing: "press" is one finger that hasn't moved 8 px yet, or one
 * that is the tool's; "slide" is one finger sliding the map; "pair" is two fingers moving it;
 * "spent" is a finger left over from two, with a tool in hand: it does nothing until it lifts.
 */
type Gesture = "none" | "press" | "slide" | "pair" | "spent";

export interface Fingers {
  /**
   * A finger went down at `p`. `hand`: the Camera is in hand. `taps`: the tool in hand takes taps
   * (the Pointer). With either, one finger slides the map once it has moved 8 px.
   */
  down(id: number, p: ScreenPoint, hand: boolean, taps?: boolean): void;
  /** A finger moved to `p`: the view's steps, in the order to take them. */
  move(id: number, p: ScreenPoint): FingerStep[];
  /**
   * A finger went up, or the browser took it (pointercancel). When it was a tap (the only finger,
   * lifted before it moved 8 px), where it lifted; else null. A cancelled finger is no tap.
   */
  up(id: number): ScreenPoint | null;
  /** How many fingers are on the map. */
  count(): number;
  /** Whether the fingers are moving the view (sliding, or two of them). */
  moving(): boolean;
}

const middle = (a: ScreenPoint, b: ScreenPoint): ScreenPoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const spread = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(b.x - a.x, b.y - a.y);
/** The angle of the line from a to b on screen, in degrees; clockwise is above 0 (y is down). */
const angleOf = (a: ScreenPoint, b: ScreenPoint) =>
  (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
/** An angle from -180 to 180. */
const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** Whether a finger has moved far enough from where it went down to be a drag. */
export function isFingerDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= FINGER_DRAG_START_PX;
}

/**
 * The steps that two fingers moving from (a0, b0) to (a1, b1) ask for: slide with their middle,
 * zoom by how far they spread, and turn by how far the line between them turned, each at the new
 * middle. Done in that order, the ground under each finger stays under it (in the plan exactly).
 */
export function twoFingerSteps(a0: ScreenPoint, b0: ScreenPoint, a1: ScreenPoint, b1: ScreenPoint) {
  const from = middle(a0, b0);
  const at = middle(a1, b1);
  const before = spread(a0, b0);
  return {
    at,
    dx: at.x - from.x,
    dy: at.y - from.y,
    factor: before > 0 ? spread(a1, b1) / before : 1,
    deg: wrap(angleOf(a1, b1) - angleOf(a0, b0)),
  };
}

/** One finger sliding the map from where it last was to `p`. */
function slideStep(f: Finger, p: ScreenPoint): FingerStep[] {
  const step: FingerStep = { kind: "pan", dx: p.x - f.last.x, dy: p.y - f.last.y, at: p };
  f.last = p;
  return step.dx || step.dy ? [step] : [];
}

/** A twist that turns the view only once it has turned TWIST_START_DEG since it began. */
function createTwist() {
  let twisted = 0;
  let turning = false;
  return {
    begin() {
      twisted = 0;
      turning = false;
    },
    /** How far to turn the view for a twist of `deg` more. */
    turn(deg: number): number {
      if (turning) return deg;
      twisted += deg;
      if (Math.abs(twisted) < TWIST_START_DEG) return 0;
      turning = true;
      // The view starts turning from here, a little behind the fingers: it does not jump.
      return twisted - Math.sign(twisted) * TWIST_START_DEG;
    },
  };
}

/**
 * Two fingers, `a` and `b`, one of which (`moved`) went to `p`: the slide, pinch and twist from
 * where they last were to where they are.
 */
function pairStep(
  [a, b]: Finger[],
  moved: Finger,
  p: ScreenPoint,
  twist: ReturnType<typeof createTwist>,
): FingerStep[] {
  const [a1, b1] = [a === moved ? p : a.last, b === moved ? p : b.last];
  const s = twoFingerSteps(a.last, b.last, a1, b1);
  a.last = a1;
  b.last = b1;
  const steps: FingerStep[] = [];
  if (s.dx || s.dy) steps.push({ kind: "pan", dx: s.dx, dy: s.dy, at: s.at });
  if (s.factor !== 1) steps.push({ kind: "zoom", factor: s.factor, at: s.at });
  const deg = twist.turn(s.deg);
  if (deg) steps.push({ kind: "turn", deg, at: s.at });
  return steps;
}

/** The fingers on the map, from none. */
export function createFingers(): Fingers {
  const on = new Map<number, Finger>();
  let gesture: Gesture = "none";
  let hand = false;
  let slides = false;
  const twist = createTwist();
  /** The first two fingers down: the pair that moves the view. */
  const pair = () => [...on.values()].slice(0, 2);
  const startPair = () => {
    gesture = "pair";
    twist.begin();
  };

  return {
    down(id, p, camera, taps = false) {
      if (on.size === 0) {
        hand = camera;
        slides = camera || taps;
      }
      on.set(id, { from: p, last: p });
      if (on.size === 1) gesture = "press";
      else if (on.size === 2) startPair();
    },
    move(id, p) {
      const f = on.get(id);
      if (!f) return [];
      if (gesture === "pair" && pair().includes(f)) return pairStep(pair(), f, p, twist);
      if (gesture === "slide") return slideStep(f, p);
      if (gesture === "press" && slides && isFingerDrag(p.x - f.from.x, p.y - f.from.y)) {
        gesture = "slide";
        // The ground that was under the finger when it went down comes under it.
        f.last = f.from;
        return slideStep(f, p);
      }
      // Not the view's (yet): kept, so a second finger starts the pair from here.
      f.last = p;
      return [];
    },
    up(id) {
      const f = on.get(id);
      if (!f) return null;
      const tap =
        gesture === "press" &&
        on.size === 1 &&
        !isFingerDrag(f.last.x - f.from.x, f.last.y - f.from.y);
      const paired = gesture === "pair" && pair().includes(f);
      on.delete(id);
      if (on.size === 0) gesture = "none";
      else if (!paired) return null;
      else if (on.size >= 2) startPair();
      // A finger left over from two slides on at once with the Camera, from where it is now.
      else gesture = hand ? "slide" : "spent";
      return tap ? f.last : null;
    },
    count: () => on.size,
    moving: () => gesture === "slide" || gesture === "pair",
  };
}
