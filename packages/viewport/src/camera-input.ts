// What the mouse, the trackpad and the keys ask of the camera, as plain functions from an event's
// numbers to a move, so the rules in docs/planner/behaviour.md (Moving the view) are tested without
// a screen. Which button drags what, when a press is a drag and when a click, what a wheel event
// means (a mouse wheel and a pinch zoom, a two-finger move slides), and which keys slide, turn and
// zoom.

/** How far one notch of a mouse wheel zooms. */
export const WHEEL_ZOOM_PER_NOTCH = 1.2;
/** A wheel event never zooms by more notches than this, however fast the wheel spins. */
export const WHEEL_MAX_NOTCHES = 4;
/** What browsers report for one notch: in the old wheelDelta, in lines, and in pixels. */
const NOTCH = { wheelDelta: 120, lines: 3, px: 100 };
/** A pinch: the zoom per pixel of the wheel event a browser makes of it, and the most per event. */
export const PINCH_ZOOM_PER_PX = 0.01;
export const PINCH_MAX_PX = 50;
/** Wheel events this close together (ms) are one gesture, from one device. */
export const WHEEL_GESTURE_MS = 150;
/** A right drag turns and tilts the view by this many degrees for each pixel. */
export const TURN_DEG_PER_PX = 0.4;
/** A press that moves this far (CSS px) is a drag; one that moves less is a click. */
export const DRAG_START_PX = 4;
/** Held keys: slide by this many pixels, turn by this many degrees, zoom by this factor, a second. */
export const KEY_PAN_PX_PER_S = 700;
export const KEY_TURN_DEG_PER_S = 90;
export const KEY_ZOOM_PER_S = 2.5;
/** A zoom button (and its key, one press): one step, 25 % closer or farther. */
export const ZOOM_STEP = 1.25;
/** A compass arrow: one step of a turn, in degrees. */
export const TURN_STEP_DEG = 45;

/**
 * A view drag: "pan" slides the ground with the pointer (the Hand's left drag, a middle drag);
 * "turn" turns and tilts the view round its middle (a right drag, in Iso and Walk).
 */
export type DragKind = "pan" | "turn";

const LEFT_BUTTON = 0;
const MIDDLE_BUTTON = 1;
const RIGHT_BUTTON = 2;

/**
 * The view drag a pressed mouse button starts, if any. The middle button slides the map and the
 * right button turns it, with any tool. The left button slides the map only with the Hand in hand
 * (`hand`); otherwise it is the tool's, and the view stays where it is.
 */
export function dragFor(button: number, hand: boolean): DragKind | null {
  if (button === MIDDLE_BUTTON) return "pan";
  if (button === RIGHT_BUTTON) return "turn";
  if (button === LEFT_BUTTON && hand) return "pan";
  return null;
}

/**
 * Whether a press has moved far enough from where it went down to be a drag. Less than
 * DRAG_START_PX is still a click: a right press that moves 3 px opens the actions menu, it does not
 * turn the view.
 */
export function isDrag(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_START_PX;
}

/** The numbers of a wheel event that say what it is. */
export interface WheelInput {
  deltaX: number;
  deltaY: number;
  /** 0 pixels, 1 lines, 2 pages. */
  deltaMode: number;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  /** The older wheelDelta, where the browser has it: 120 for each notch of a mouse wheel. */
  wheelDeltaX?: number;
  wheelDeltaY?: number;
}

export type WheelIntent =
  /** Zoom by `factor` (above 1 zooms in) towards the pointer. */
  | { kind: "zoom"; factor: number; device: "wheel" | "pinch" }
  /** Move the map by a screen distance in CSS px. */
  | { kind: "pan"; dx: number; dy: number; device: "trackpad" };

/** With Shift held, some systems turn a mouse wheel sideways: turn it back. */
function upright(e: WheelInput): WheelInput {
  if (!e.shiftKey || e.deltaY !== 0) return e;
  return { ...e, deltaX: 0, deltaY: e.deltaX, wheelDeltaX: 0, wheelDeltaY: e.wheelDeltaX };
}

/**
 * Whether a wheel event came from a mouse wheel (in notches) or a trackpad (a smooth two-finger
 * move). Browsers do not say, so this reads the signs: a wheel moves in lines, or in whole
 * notches of 120 in the older wheelDelta, and only up and down; a trackpad moves by any amount,
 * often sideways too. `afterTrackpad` is whether a trackpad event came just before
 * (WHEEL_GESTURE_MS): one gesture is one device, even when one of its events looks like a notch.
 */
function wheelDevice(e: WheelInput, afterTrackpad: boolean): "wheel" | "trackpad" {
  if (e.deltaMode !== 0) return "wheel";
  if (e.deltaX !== 0 || afterTrackpad) return "trackpad";
  if (e.wheelDeltaY) return wholeNotches(e.wheelDeltaY) ? "wheel" : "trackpad";
  return Math.abs(e.deltaY) >= NOTCH.px / 2 ? "wheel" : "trackpad";
}

/** Whether the older wheelDelta counts whole notches of a mouse wheel. */
function wholeNotches(wheelDelta: number | undefined): wheelDelta is number {
  return !!wheelDelta && Math.abs(wheelDelta) % NOTCH.wheelDelta === 0;
}

/**
 * How many notches a mouse wheel turned: above 0 is away from the user (zoom in). In pixels the
 * older wheelDelta counts them best (a Mac's pixels grow as the wheel speeds up).
 */
function notches(e: WheelInput): number {
  const n =
    e.deltaMode === 1
      ? -e.deltaY / NOTCH.lines
      : e.deltaMode === 2
        ? -e.deltaY
        : wholeNotches(e.wheelDeltaY)
          ? e.wheelDeltaY / NOTCH.wheelDelta
          : -e.deltaY / NOTCH.px;
  return Math.min(WHEEL_MAX_NOTCHES, Math.max(-WHEEL_MAX_NOTCHES, n));
}

/**
 * What a wheel event asks for. A trackpad pinch (which browsers send as a wheel event with Ctrl)
 * and a mouse wheel zoom; a two-finger trackpad move pans the map with the fingers.
 */
export function wheelIntent(input: WheelInput, afterTrackpad = false): WheelIntent {
  if (input.ctrlKey) {
    const px = Math.min(PINCH_MAX_PX, Math.max(-PINCH_MAX_PX, input.deltaY));
    return { kind: "zoom", factor: Math.exp(-px * PINCH_ZOOM_PER_PX), device: "pinch" };
  }
  const e = upright(input);
  if (wheelDevice(e, afterTrackpad) === "wheel")
    return { kind: "zoom", factor: WHEEL_ZOOM_PER_NOTCH ** notches(e), device: "wheel" };
  // A scroll down moves what is on screen up: the map goes the other way from the deltas.
  return { kind: "pan", dx: -input.deltaX || 0, dy: -input.deltaY || 0, device: "trackpad" };
}

/** One way a held key moves the camera. */
export type CameraMove =
  "forward" | "back" | "left" | "right" | "turn-left" | "turn-right" | "zoom-in" | "zoom-out";

export interface CameraKeyPress {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  /** Whether the key went to a field that takes typing (an input, a text area). */
  typing?: boolean;
  /** Whether the key went to a control with the keyboard's focus (a button, a slider). */
  onControl?: boolean;
}

const MOVE_KEYS: Record<string, CameraMove> = {
  w: "forward",
  a: "left",
  s: "back",
  d: "right",
  q: "turn-left",
  e: "turn-right",
  "+": "zoom-in",
  // The same key without Shift, on most keyboards.
  "=": "zoom-in",
  "-": "zoom-out",
  _: "zoom-out",
};

const ARROW_KEYS: Record<string, CameraMove> = {
  ArrowUp: "forward",
  ArrowLeft: "left",
  ArrowDown: "back",
  ArrowRight: "right",
};

/**
 * How a key moves the camera while it is held, if it does. Nothing while typing in a field, or
 * with Ctrl, Cmd or Alt (the browser's keys). The arrows are left to a focused control, which
 * uses them itself (a slider, a toolbar).
 */
export function cameraKey(press: CameraKeyPress): CameraMove | null {
  if (press.typing || press.ctrlKey || press.metaKey || press.altKey) return null;
  const arrow = ARROW_KEYS[press.key];
  if (arrow) return press.onControl ? null : arrow;
  return MOVE_KEYS[press.key.length === 1 ? press.key.toLowerCase() : press.key] ?? null;
}

/** How the camera moves each second, from -1 to 1 each way. */
export interface Motion {
  /** Slide forward (1) or back (-1). */
  forward: number;
  /** Slide right (1) or left (-1). */
  right: number;
  /** Turn left (1) or right (-1). */
  turn: number;
  /** Zoom in (1) or out (-1). */
  zoom: number;
}

export const STILL: Motion = { forward: 0, right: 0, turn: 0, zoom: 0 };

/** The motion the held keys add up to: opposite keys cancel. */
export function motionOf(moves: Iterable<CameraMove>): Motion {
  const held = new Set(moves);
  const axis = (plus: CameraMove, minus: CameraMove) =>
    (held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0);
  return {
    forward: axis("forward", "back"),
    right: axis("right", "left"),
    turn: axis("turn-left", "turn-right"),
    zoom: axis("zoom-in", "zoom-out"),
  };
}

export function isStill(m: Motion): boolean {
  return !m.forward && !m.right && !m.turn && !m.zoom;
}
