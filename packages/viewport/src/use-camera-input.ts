// The camera's input for <MapViewport>: the map's pointer, wheel and pinch events and the window's
// keys, passed to the viewport as camera moves. What each event means is camera-input's; this is
// only the wiring to the page.

import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
  cameraKey,
  dragFor,
  motionOf,
  WHEEL_GESTURE_MS,
  wheelIntent,
  type CameraMove,
  type DragKind,
} from "./camera-input";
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

/** An event's point in CSS px from the element's top left. */
function pointIn(el: Element, e: { clientX: number; clientY: number }) {
  const r = el.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

interface Drag {
  pointer: number;
  kind: DragKind;
  x: number;
  y: number;
}

/**
 * Camera drags on the map: a middle drag pans with any tool, and a left drag moves the camera when
 * `cameraDrag` is on (the Camera tool). Gives the handlers for the map's box, and whether a drag is
 * under way (for the cursor).
 */
export function useCameraDrag(viewport: RefObject<Viewport | null>, cameraDrag: boolean) {
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);
  const start = (e: PointerEvent<HTMLElement>) => {
    const kind = dragFor(e.button, cameraDrag);
    if (!kind || drag.current) return;
    drag.current = { pointer: e.pointerId, kind, x: e.clientX, y: e.clientY };
    setDragging(true);
    try {
      // Hold the pointer, so the drag goes on when it leaves the map.
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that is already gone can't be held: the drag still works over the map.
    }
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    const at = pointIn(e.currentTarget, e);
    viewport.current?.drag(d.kind, e.clientX - d.x, e.clientY - d.y, at);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const end = (e: PointerEvent<HTMLElement>) => {
    if (drag.current?.pointer !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
  };
  return { dragging, start, move, end };
}

/** The older wheelDelta, which says a mouse wheel's notches where the browser still has it. */
type LegacyWheel = WheelEvent & { wheelDeltaX?: number; wheelDeltaY?: number };

/** Safari's own pinch event: how far the fingers have spread since the pinch began. */
type PinchEvent = Event & { scale?: number; clientX: number; clientY: number };

/**
 * The wheel and the trackpad over the map: a mouse wheel and a pinch zoom towards the pointer, a
 * two-finger move pans. Listened for directly, since the page must not scroll or zoom with them
 * and React's own wheel listener can't stop that.
 */
export function useCameraWheel(
  box: RefObject<HTMLElement | null>,
  viewport: RefObject<Viewport | null>,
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
      if (intent.kind === "zoom") viewport.current?.zoom(intent.factor, at);
      else viewport.current?.drag("pan", intent.dx, intent.dy, at);
    };
    // Safari sends a pinch as gesture events of its own, with the spread so far.
    let spread = 1;
    const onPinch = (e: PinchEvent) => {
      e.preventDefault();
      const scale = e.scale && e.scale > 0 ? e.scale : 1;
      if (e.type === "gesturechange") viewport.current?.zoom(scale / spread, pointIn(el, e));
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
  }, [box, viewport]);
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
 * All of the camera's input for the map's box: the wheel, the trackpad and the keys, the drag
 * handlers to put on the box, and its cursor (a hand with the Camera tool, closed while dragging).
 */
export function useCameraInput(
  box: RefObject<HTMLElement | null>,
  viewport: RefObject<Viewport | null>,
  options: { cameraDrag?: boolean; cameraKeys?: boolean },
) {
  const { dragging, start, move, end } = useCameraDrag(viewport, !!options.cameraDrag);
  useCameraWheel(box, viewport);
  useCameraKeys(viewport, options.cameraKeys !== false);
  const cursor = dragging ? "grabbing" : options.cameraDrag ? "grab" : undefined;
  return { cursor, start, move, end };
}
