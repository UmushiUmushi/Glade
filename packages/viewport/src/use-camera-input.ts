// The camera's input for <MapViewport>: the map's pointer, finger, wheel and pinch events and the
// window's keys, passed to the viewport as camera moves. What each event means is camera-input's
// and fingers'; this is only the wiring to the page.

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
  cameraKey,
  dragFor,
  isDrag,
  motionOf,
  WHEEL_GESTURE_MS,
  wheelIntent,
  type CameraMove,
  type DragKind,
} from "./camera-input";
import { createFingers, type FingerStep, type Fingers } from "./fingers";
import type { Viewport } from "./viewport";

/** Whether a key went to a field that takes typing. */
export function typingIn(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  return (
    target instanceof HTMLInputElement && !["range", "checkbox", "radio"].includes(target.type)
  );
}

/** Whether a key went to a window or a menu open over the map: then the key is theirs. */
export function inPopup(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[role="dialog"], [role="menu"]') !== null;
}

/** Whether a key went to a control that has the keyboard's focus, not to the page as a whole. */
function onControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target !== target.ownerDocument.body;
}

/** Whether an element shows its focus ring: it was focused by keyboard. */
function focusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    // A browser that can't tell: the control keeps the keyboard.
    return true;
  }
}

/**
 * Watches how each control got the focus, to tell whether a key goes to a control that has the
 * keyboard: one reached by keyboard (Tab, F6, the arrows). A button clicked with the mouse keeps
 * the focus but leaves the keyboard on the map (docs/planner/behaviour.md, Where the keyboard is).
 * The browser says so only as the focus arrives: once a key goes down, every focused control looks
 * reached by keyboard.
 */
export function watchKeyboardFocus(win: Window) {
  const byKeyboard = new WeakMap<Element, boolean>();
  const onFocus = (e: FocusEvent) => {
    if (e.target instanceof Element) byKeyboard.set(e.target, focusVisible(e.target));
  };
  win.addEventListener("focusin", onFocus, { capture: true });
  return {
    /** Whether a key went to a control that has the keyboard (a field, or one reached by keys). */
    keyboardOn(target: EventTarget | null): boolean {
      if (!onControl(target)) return false;
      return byKeyboard.get(target as HTMLElement) ?? true;
    },
    stop: () => win.removeEventListener("focusin", onFocus, { capture: true }),
  };
}

/** An event's point in CSS px from the element's top left. */
function pointIn(el: Element, e: { clientX: number; clientY: number }) {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

type Point = { x: number; y: number };

/**
 * What hears a left drag the tool takes instead of the view (the Pointer's drag on the selection,
 * a paint tool's stroke), in CSS px from the map's top left.
 */
export interface ThingDrag {
  /** The pointer moved there. */
  move(at: Point): void;
  /** Let go there. */
  drop(at: Point): void;
  /** Esc, a right click, or the pointer lost: everything goes back as it was. */
  cancel(): void;
  /** The cursor while it lasts: four arrows ("move") when left out. */
  cursor?: string;
}

/** Holds the pointer for a drag, so the drag goes on when it leaves the map. */
function hold(d: Drag) {
  try {
    d.box.setPointerCapture(d.pointer);
  } catch {
    // A pointer that is already gone can't be held: the drag still works over the map.
  }
}

/** Lets go of the pointer a drag held. */
function release(d: Drag) {
  try {
    d.box.releasePointerCapture(d.pointer);
  } catch {
    // The pointer is gone already.
  }
}

interface Drag {
  pointer: number;
  pointerType: string;
  /** The mouse button pressed: a press that never became a drag is a click of it. */
  button: number;
  /** The keys held as it went down. */
  keys: ClickKeys;
  kind: DragKind;
  /** The map's box, which holds the pointer while the drag lasts. */
  box: HTMLElement;
  /** Where the press went down, and where the pointer was last (client px). */
  from: { x: number; y: number };
  x: number;
  y: number;
  /** Whether the press has moved far enough to be a drag (a pan drag is one at once). */
  moving: boolean;
  /** What hears it, when the drag carries things instead of sliding the map. */
  things: ThingDrag | null;
}

/**
 * While `on`, Esc calls `end`: Esc steps back one thing, here a drag under way. Heard before
 * anything else, and marked as taken, so the planner's own Esc does nothing more.
 */
function useEscEnds(on: boolean, end: () => void) {
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      end();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [on, end]);
}

/** The keys held at a click: `Shift` means more, `Alt` means less. */
export interface ClickKeys {
  shift: boolean;
  alt: boolean;
}

const NO_KEYS: ClickKeys = { shift: false, alt: false };

/** The keys an event says are held. */
const keysOf = (e: { shiftKey: boolean; altKey: boolean }): ClickKeys => ({
  shift: e.shiftKey,
  alt: e.altKey,
});

/** What a click on the map is for: the left button's (the tool's), or the right's (the menu's). */
export interface MapClicks {
  /** A right press that moved less than a drag: the actions menu opens there. */
  onRightClick?: (at: { x: number; y: number }) => void;
  /**
   * A left press that moved less than a drag, or a finger's tap, with a tool that takes clicks:
   * the tool's, with the keys held. With it, a left drag that moves DRAG_START_PX slides the map (a
   * carried thing's drag does), and so does one finger once it moves FINGER_DRAG_START_PX.
   */
  onClick?: (at: { x: number; y: number }, pointerType: string, keys: ClickKeys) => void;
  /**
   * A left press of a mouse or a pen that has moved DRAG_START_PX, with a tool that takes clicks:
   * asked with where the press went down, the pointer's type and the keys held then. It gives what
   * hears a drag the tool takes (the Pointer's drag on the selection, a paint tool's stroke), or
   * null: the drag slides the map.
   */
  onThingDrag?: (from: Point, pointerType: string, keys: ClickKeys) => ThingDrag | null;
}

/** What a drag under way moves: the view, or things. */
export type Dragging = "view" | "things" | null;

/** Whether a pointer event says the right button is down (a chord: pressed during a left drag). */
const rightHeld = (e: { buttons: number }) => (e.buttons & 2) !== 0;

/**
 * A press on the map's box, held for the drag it may become: the Hand's drag and a middle drag
 * slide at once; a press that may be a click waits.
 */
function pressOf(e: PointerEvent<HTMLElement>, kind: DragKind, hand: boolean): Drag {
  const at = { x: e.clientX, y: e.clientY };
  const { pointerId: pointer, pointerType, button } = e;
  const moving = kind === "pan" && (hand || button !== 0);
  const box = e.currentTarget;
  return {
    pointer,
    pointerType,
    button,
    keys: keysOf(e),
    kind,
    box,
    from: at,
    ...at,
    moving,
    things: null,
  };
}

/** A left press that has just become a drag: it carries things if the tool says so. */
function begun(d: Drag, hand: boolean, onThingDrag: MapClicks["onThingDrag"]): Dragging {
  d.moving = true;
  const from = pointIn(d.box, { clientX: d.from.x, clientY: d.from.y });
  d.things =
    d.button === 0 && !hand && onThingDrag ? onThingDrag(from, d.pointerType, d.keys) : null;
  return d.things ? "things" : "view";
}

/** Ends a drag that is over: a press that never moved is a click (of its button), else nothing. */
function ended(
  d: Drag,
  e: PointerEvent<HTMLElement>,
  hand: boolean,
  clicks: Pick<MapClicks, "onClick" | "onRightClick">,
) {
  const up = e.type === "pointerup";
  const at = pointIn(e.currentTarget, e);
  if (d.things) {
    if (up) d.things.drop(at);
    else d.things.cancel();
    return;
  }
  if (d.moving || !up) return;
  if (d.kind === "turn") clicks.onRightClick?.(at);
  else if (d.button === 0 && !hand) clicks.onClick?.(at, e.pointerType, keysOf(e));
}

/**
 * View drags on the map: the Hand's left drag (`hand`) and a middle drag slide the ground; a right
 * drag turns and tilts the view once it has moved DRAG_START_PX, and a right press that moves less
 * is a click (`onRightClick`, for the actions menu). With `onClick`, a left press is a click until
 * it moves DRAG_START_PX, and a drag after: one that carries things when `onThingDrag` gives what
 * hears it (it hears the pointer move and let go), else one that slides the ground. Esc ends a
 * drag where it is, and takes that Esc for itself; a drag that carries things is cancelled by it,
 * and by a right press while it lasts (no menu opens, and the view doesn't turn). Gives the
 * handlers for the map's box, what is being dragged (for the cursor), and whether a drag carries
 * things now.
 */
export function useCameraDrag(
  viewport: RefObject<Viewport | null>,
  hand: boolean,
  clicks: MapClicks = {},
) {
  const { onClick, onThingDrag } = clicks;
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState<Dragging>(null);
  /** The cursor the tool's drag asks for while it lasts. */
  const [dragCursor, setDragCursor] = useState<string | undefined>(undefined);
  /** Ends the drag under way, if any, and gives it back. */
  const finish = useCallback((): Drag | null => {
    const d = drag.current;
    if (!d) return null;
    drag.current = null;
    setDragging(null);
    setDragCursor(undefined);
    release(d);
    return d;
  }, []);
  /** Ends the drag where it is; one that carries things puts them back. */
  const cancel = useCallback(() => finish()?.things?.cancel(), [finish]);
  useEscEnds(dragging !== null, cancel);
  const start = (e: PointerEvent<HTMLElement>) => {
    // A right press while things are dragged cancels the drag (a chord: Chrome sends it as a move).
    if (drag.current?.things && e.button !== 0) {
      cancel();
      return;
    }
    const kind = dragFor(e.button, hand || !!onClick);
    if (!kind || drag.current) return;
    const d = pressOf(e, kind, hand);
    drag.current = d;
    if (d.moving) setDragging("view");
    hold(d);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    if (d.things && rightHeld(e)) {
      cancel();
      return;
    }
    if (!d.moving) {
      if (!isDrag(e.clientX - d.from.x, e.clientY - d.from.y)) return;
      setDragging(begun(d, hand, onThingDrag));
      setDragCursor(d.things?.cursor);
    }
    const at = pointIn(e.currentTarget, e);
    if (d.things) d.things.move(at);
    else viewport.current?.drag(d.kind, e.clientX - d.x, e.clientY - d.y, at);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (d?.pointer !== e.pointerId) return;
    finish();
    ended(d, e, hand, clicks);
  };
  /** Whether a drag carries things now: the map then outlines and names nothing under it. */
  const carrying = () => !!drag.current?.things;
  return { dragging, dragCursor, start, move, end, carrying };
}

/** Whether a pointer event is a finger on a touch screen (a pen and a mouse are not). */
function isFinger(e: PointerEvent<HTMLElement>): boolean {
  return e.pointerType === "touch";
}

/** Moves the view as the fingers ask. */
function stepView(vp: Viewport | null, steps: FingerStep[]): void {
  for (const step of steps) {
    if (step.kind === "pan") vp?.drag("pan", step.dx, step.dy, step.at);
    else if (step.kind === "zoom") vp?.zoom(step.factor, step.at);
    else vp?.turn(step.deg, step.at);
  }
}

/**
 * Fingers on the map: one finger slides the ground with the Camera (`hand`), or with a tool that
 * takes taps (`onTap`), once it has moved FINGER_DRAG_START_PX, and one that lifts before is a tap
 * (the tool's, not the Camera's); two fingers slide, pinch and twist, with any tool (fingers.ts).
 * The browser holds each finger for the map while it is down, so the map hears it go up, wherever
 * that is. Gives the handlers for finger events on the map's box, and how many fingers are on it.
 */
export function useFingers(
  viewport: RefObject<Viewport | null>,
  hand: boolean,
  onTap?: (at: { x: number; y: number }, pointerType: string, keys: ClickKeys) => void,
) {
  const fingers = useRef<Fingers | null>(null);
  const on = () => (fingers.current ??= createFingers());
  return {
    count: useCallback(() => fingers.current?.count() ?? 0, []),
    down(e: PointerEvent<HTMLElement>) {
      // The first finger of a touch: none is down, whatever went missing before.
      if (e.isPrimary) fingers.current = createFingers();
      on().down(e.pointerId, pointIn(e.currentTarget, e), hand, !!onTap);
    },
    move(e: PointerEvent<HTMLElement>) {
      stepView(viewport.current, on().move(e.pointerId, pointIn(e.currentTarget, e)));
    },
    up(e: PointerEvent<HTMLElement>) {
      // A finger always ends with pointerup or pointercancel; the capture it loses after is no news.
      if (e.type === "lostpointercapture") return;
      const tap = on().up(e.pointerId);
      if (tap && e.type === "pointerup" && !hand) onTap?.(tap, "touch", NO_KEYS);
    },
  };
}

/** The older wheelDelta, which says a mouse wheel's notches where the browser still has it. */
type LegacyWheel = WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };

/** Safari's own pinch event: how far the fingers have spread since the pinch began. */
type PinchEvent = Event & { scale?: number; clientX: number; clientY: number };

/**
 * The wheel and the trackpad over the map: a mouse wheel and a pinch zoom towards the pointer (a
 * wheel's notches glide, a pinch follows the fingers), a two-finger move pans. Listened for
 * directly, since the page must not scroll or zoom with them and React's own wheel listener can't
 * stop that. `fingersOn` says how many fingers are on the map: Safari sends their pinch as its own
 * pinch events too, and the fingers zoom the map already.
 */
export function useCameraWheel(
  box: RefObject<HTMLElement | null>,
  viewport: RefObject<Viewport | null>,
  fingersOn: () => number = () => 0,
) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let trackpadAt = -Infinity;
    const onWheel = (e: LegacyWheel) => {
      e.preventDefault();
      // The mode is read first: Firefox gives lines only when it is asked for before the deltas.
      const deltaMode = e.deltaMode;
      const { deltaX, deltaY, ctrlKey, shiftKey, wheelDeltaX, wheelDeltaY } = e;
      const intent = wheelIntent(
        { deltaMode, deltaX, deltaY, ctrlKey, shiftKey, wheelDeltaX, wheelDeltaY },
        e.timeStamp - trackpadAt < WHEEL_GESTURE_MS,
      );
      if (intent.device === "trackpad") trackpadAt = e.timeStamp;
      const at = pointIn(el, e);
      // A mouse wheel's notch glides; a pinch follows the fingers.
      if (intent.kind === "zoom")
        viewport.current?.zoom(intent.factor, at, intent.device === "wheel");
      else viewport.current?.drag("pan", intent.dx, intent.dy, at);
    };
    // Safari sends a pinch as gesture events of its own, with the spread so far.
    let spread = 1;
    const onPinch = (e: PinchEvent) => {
      e.preventDefault();
      const scale = e.scale && e.scale > 0 ? e.scale : 1;
      if (e.type === "gesturechange" && fingersOn() === 0)
        viewport.current?.zoom(scale / spread, pointIn(el, e));
      spread = e.type === "gesturestart" ? 1 : scale;
    };
    const pinch = onPinch as EventListener;
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", pinch);
    el.addEventListener("gesturechange", pinch);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", pinch);
      el.removeEventListener("gesturechange", pinch);
    };
  }, [box, viewport, fingersOn]);
}

/**
 * The camera's keys, on the whole window while `on`: each key moves the camera for as long as it
 * is held. Letting go, or the window losing the keyboard, stops it.
 */
export function useCameraKeys(viewport: RefObject<Viewport | null>, on: boolean) {
  useEffect(() => {
    if (!on) return;
    /** The keys held now, by where they are on the keyboard: Shift changes what a key types. */
    const held = new Map<string, CameraMove>();
    const apply = () => viewport.current?.setMotion(motionOf(held.values()));
    const stop = () => {
      if (held.size === 0) return;
      held.clear();
      apply();
    };
    const onDown = (e: KeyboardEvent) => {
      // While Cmd is held a Mac sends no key-ups, so a held key would stick: let them all go.
      if (e.metaKey) stop();
      if (inPopup(e.target)) return;
      const { key, ctrlKey, metaKey, altKey, target } = e;
      const typing = typingIn(target);
      const move = cameraKey({
        key,
        ctrlKey,
        metaKey,
        altKey,
        typing,
        onControl: onControl(target),
      });
      if (!move) return;
      e.preventDefault();
      held.set(e.code || key, move);
      apply();
    };
    const onUp = (e: KeyboardEvent) => {
      if (held.delete(e.code || e.key)) apply();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", stop);
      stop();
    };
  }, [viewport, on]);
}

/**
 * All of the camera's input for the map's box: the wheel, the trackpad, fingers and the keys, the
 * pointer handlers to put on the box (a finger goes to the fingers, a mouse or a pen to the drag),
 * and its cursor (an open hand with the Hand in hand, a closed one while the view is dragged, four
 * arrows while a drag carries things, or the one the tool's drag asks for).
 */
export function useCameraInput(
  box: RefObject<HTMLElement | null>,
  viewport: RefObject<Viewport | null>,
  options: MapClicks & { handDrag?: boolean; cameraKeys?: boolean },
) {
  const { dragging, dragCursor, start, move, end, carrying } = useCameraDrag(
    viewport,
    !!options.handDrag,
    options,
  );
  const fingers = useFingers(viewport, !!options.handDrag, options.onClick);
  useCameraWheel(box, viewport, fingers.count);
  useCameraKeys(viewport, options.cameraKeys !== false);
  const cursor =
    dragging === "things"
      ? (dragCursor ?? "move")
      : dragging === "view"
        ? "grabbing"
        : options.handDrag
          ? "grab"
          : undefined;
  return {
    cursor,
    carrying,
    start: (e: PointerEvent<HTMLElement>) => (isFinger(e) ? fingers.down(e) : start(e)),
    move: (e: PointerEvent<HTMLElement>) => (isFinger(e) ? fingers.move(e) : move(e)),
    end: (e: PointerEvent<HTMLElement>) => (isFinger(e) ? fingers.up(e) : end(e)),
  };
}
