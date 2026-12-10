// Tooltip: a control's name (and its key) on hover and on keyboard focus, so everything has a
// name (docs/ui, principle 5). On touch, a long press shows it, and letting go then does not use
// the control (docs/planner/behaviour.md, Touch). Styled like the design's dark info pills.

import { useContext, useEffect, useRef, type ReactElement } from "react";
import {
  Tooltip as AriaTooltip,
  TooltipContext,
  TooltipTrigger,
  TooltipTriggerStateContext,
} from "react-aria-components";
import "./tooltip.css";

/** How long the pointer rests before a tooltip shows. Settings may change it later (Q-30). */
export const TOOLTIP_DELAY_MS = 600;

/** How long a finger rests on a control before its name shows. */
export const LONG_PRESS_MS = 500;

/** How long the name stays after the finger lifts. */
export const LONG_PRESS_NAME_MS = 1500;

/** How far a finger may slide (CSS pixels) and still be a long press, not a scroll. */
const LONG_PRESS_SLOP = 10;

export interface TooltipProps {
  /** What the control does: "Rotate left". */
  text: string;
  /** Its key, shown after the text: "[". */
  shortcut?: string;
  /** The control it names. Must be focusable (a React Aria button). */
  children: ReactElement;
  placement?: "top" | "bottom" | "start" | "end";
  delay?: number;
  /** Shown or not, when the control decides (a tap shows the save status's detail line). */
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Ends the press `down` began without a press: React Aria hears it cancelled, the control unused. */
function cancelPress(el: Element, down: PointerEvent) {
  const { pointerId, pointerType } = down;
  el.dispatchEvent(
    new PointerEvent("pointercancel", { bubbles: true, pointerId, pointerType, isPrimary: true }),
  );
}

/**
 * Watches `el` for a long press by a finger or a pen (never the mouse): after LONG_PRESS_MS
 * without sliding away, `show` is called and the press is cancelled, so letting go does not use
 * the control, and the click a browser may still send is swallowed. `hide` follows a moment after
 * the finger lifts. Returns a function that stops watching.
 */
export function watchLongPress(el: Element, show: () => void, hide: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let later: ReturnType<typeof setTimeout> | undefined;
  let start: { id: number; x: number; y: number } | null = null;
  let named = false;
  const stop = () => {
    if (timer) clearTimeout(timer);
    timer = undefined;
    start = null;
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" || !e.isPrimary) return;
    stop();
    named = false;
    start = { id: e.pointerId, x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      timer = undefined;
      named = true;
      cancelPress(el, e);
      if (later) clearTimeout(later);
      show();
    }, LONG_PRESS_MS);
  };
  const onMove = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_SLOP) stop();
  };
  const onUp = (e: PointerEvent) => {
    if (start && e.pointerId !== start.id) return;
    stop();
    if (!named) return;
    if (later) clearTimeout(later);
    later = setTimeout(hide, LONG_PRESS_NAME_MS);
  };
  const onClick = (e: Event) => {
    if (!named) return;
    named = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  // A long press on a phone also asks for the browser's own menu; the name shows instead.
  const onMenu = (e: Event) => {
    if (named || timer) e.preventDefault();
  };
  const on = [
    ["pointerdown", onDown],
    ["pointermove", onMove],
    ["pointerup", onUp],
    ["pointercancel", onUp],
    ["contextmenu", onMenu],
  ] as const;
  for (const [type, fn] of on) el.addEventListener(type, fn as EventListener);
  el.addEventListener("click", onClick, true);
  return () => {
    stop();
    if (later) clearTimeout(later);
    for (const [type, fn] of on) el.removeEventListener(type, fn as EventListener);
    el.removeEventListener("click", onClick, true);
  };
}

/**
 * Inside a TooltipTrigger: watches its control for a long press and opens the tooltip. The
 * watcher outlives re-renders (a press must not restart when the screen updates), and moves only
 * when the control is another element.
 */
function LongPressName() {
  const trigger = useContext(TooltipContext) as { triggerRef?: { current: Element | null } } | null;
  const state = useContext(TooltipTriggerStateContext);
  const latest = useRef(state);
  const watched = useRef<{ el: Element; stop: () => void } | null>(null);
  useEffect(() => {
    latest.current = state;
  });
  useEffect(() => {
    const el = trigger?.triggerRef?.current ?? null;
    if (watched.current?.el === el) return;
    watched.current?.stop();
    watched.current = el
      ? {
          el,
          stop: watchLongPress(
            el,
            () => latest.current?.open(true),
            () => latest.current?.close(true),
          ),
        }
      : null;
  });
  useEffect(
    () => () => {
      watched.current?.stop();
      watched.current = null;
    },
    [],
  );
  return null;
}

export function Tooltip({ text, shortcut, children, placement = "top", ...props }: TooltipProps) {
  const { delay, isOpen, onOpenChange } = props;
  return (
    <TooltipTrigger delay={delay ?? TOOLTIP_DELAY_MS} isOpen={isOpen} onOpenChange={onOpenChange}>
      {children}
      <AriaTooltip className="glade-tooltip" placement={placement} offset={8}>
        {text}
        {shortcut && <kbd className="glade-tooltip-key">{shortcut}</kbd>}
      </AriaTooltip>
      <LongPressName />
    </TooltipTrigger>
  );
}
