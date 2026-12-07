// The toolbox card under the map (docs/planner/screen.md, Toolbox): a handle on its top edge that
// drags it taller or shorter, or does the same by keys, and a top line that names the current mode
// ("Items"). The mode buttons are over the map (mode-buttons.tsx); the Camera, the Pointer and the
// select tools in the side panel. What each mode puts in the card (the item drawer, the paint
// tools and their palette) arrives later.

import { Icon } from "@glade/ui";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  TOOLBOX_MIN_HEIGHT,
  toolboxDragHeight,
  toolboxMaxHeight,
  toolboxResizeKey,
} from "./toolbox-size";
import type { ModeDef } from "./mode-buttons";
import "./toolbox.css";

/** One interface pixel at `el` (the theme root's --u), in CSS pixels. */
function unitAt(el: Element | null): number {
  if (!el || typeof getComputedStyle === "undefined") return 1;
  return parseFloat(getComputedStyle(el).getPropertyValue("--u")) || 1;
}

/**
 * The toolbox's highest height for the window it is in, in interface pixels: measured where `ref`
 * is, after each render and whenever the window resizes.
 */
export function useToolboxMax(ref: RefObject<Element | null>): number | null {
  const [max, setMax] = useState<number | null>(null);
  const measure = useCallback(() => {
    if (typeof window === "undefined" || !ref.current) return;
    const next = toolboxMaxHeight(window.innerHeight, unitAt(ref.current));
    setMax((now) => (now === next ? now : next));
  }, [ref]);
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);
  return max;
}

export interface ToolboxResizeHandleProps {
  /** The card's height now, in interface pixels. */
  height: number;
  /** The highest it may go, in interface pixels. */
  max: number;
  onHeight: (height: number) => void;
}

/**
 * The toolbox's top edge: drag it up or down, or focus it and use the arrows, Page Up, Page Down,
 * Home and End. A screen reader hears "Toolbox height" and the height in pixels.
 */
export function ToolboxResizeHandle({ height, max, onHeight }: ToolboxResizeHandleProps) {
  const drag = useRef<{ id: number; start: number; startY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, start: height, startY: e.clientY };
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer the browser doesn't know (a test's): moves still reach the handle.
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    onHeight(toolboxDragHeight(d.start, d.startY, e.clientY, unitAt(e.currentTarget), max));
  };
  const stop = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const next = toolboxResizeKey(e.key, height, max);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    if (next !== height) onHeight(next);
  };

  return (
    <div
      className="glade-toolbox-handle"
      role="separator"
      aria-orientation="horizontal"
      aria-label="Toolbox height"
      aria-valuemin={TOOLBOX_MIN_HEIGHT}
      aria-valuemax={max}
      aria-valuenow={height}
      aria-valuetext={`${height} pixels`}
      tabIndex={0}
      data-dragging={dragging ? "" : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
    >
      <span className="glade-toolbox-grip" aria-hidden="true" />
    </div>
  );
}

export interface ToolboxProps {
  /** The viewport's mode now; none for a map without modes. */
  mode?: ModeDef;
  /** What the mode puts in the card (later: the item drawer, the paint tools, the palette). */
  children?: ReactNode;
}

/** The toolbox's contents: the current mode's icon and name, then what the mode puts there. */
export function Toolbox({ mode, children }: ToolboxProps) {
  return (
    <div className="glade-toolbox">
      <div className="glade-toolbox-head">
        {mode && (
          <span className="glade-toolbox-mode-icon" aria-hidden="true">
            <Icon id={mode.icon} size={22} />
          </span>
        )}
        <h2 className="glade-toolbox-title">{mode ? mode.label : "Toolbox"}</h2>
      </div>
      {children}
    </div>
  );
}
