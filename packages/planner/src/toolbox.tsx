// The toolbox card under the map (docs/planner/screen.md, Toolbox): a handle on its top edge that
// drags it taller or shorter, or does the same by keys, and a top line that names the current mode
// ("Items"). The mode buttons are over the map (mode-buttons.tsx); the Camera, the Pointer and the
// select tools in the side panel. What a mode puts in the card (the item drawer; the paint tools
// and their palette later) takes the top line, and the mode's name is then for screen readers
// only, as in the design.
//
// On a phone the toolbox is a sheet over the bottom of the map. Its top line is the handle: the
// mode's name, the tool in hand, and an arrow; a tap or a drag on it (up opens, down closes) opens
// or closes the sheet. Closed, only that line shows. For screen readers it is a heading with a
// button that says whether the sheet is open (the accordion pattern).

import { Icon } from "@glade/ui";
import {
  useCallback,
  useId,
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

/** How far (CSS pixels) a finger drags the sheet's top line before it is a drag, not a tap. */
export const SHEET_DRAG_SLOP = 8;

/** How far (in interface pixels) a drag on the sheet's top line must go to open or close it. */
export const SHEET_DRAG_MIN = 24;

/**
 * What a drag on the sheet's top line does: `dy` CSS pixels down the screen, with `unit` CSS
 * pixels to an interface pixel. Up far enough opens it, down far enough closes it; null for a
 * drag too short to say.
 */
export function sheetDrag(dy: number, unit: number): boolean | null {
  const u = unit > 0 ? unit : 1;
  if (dy <= -SHEET_DRAG_MIN * u) return true;
  if (dy >= SHEET_DRAG_MIN * u) return false;
  return null;
}

/** The phone's toolbox sheet: open or closed to its top line. */
export interface ToolboxSheet {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface ToolboxProps {
  /** The viewport's mode now; none for a map without modes. */
  mode?: ModeDef;
  /** On a phone: the sheet, open or closed, and what its top line says after the mode's name. */
  sheet?: ToolboxSheet & { detail?: string };
  /** What the mode puts in the card: the item drawer (later the paint tools, the palette). */
  children?: ReactNode;
}

/**
 * A tap or a drag on the sheet's top line: a tap opens or closes the sheet, and so does a drag
 * (up opens, down closes). A drag that moved is not also a tap.
 */
function useSheetLinePress(sheet: ToolboxSheet) {
  const drag = useRef<{ id: number; y: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      drag.current = { id: e.pointerId, y: e.clientY, moved: false };
      dragged.current = false;
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId || d.moved) return;
      if (Math.abs(e.clientY - d.y) <= SHEET_DRAG_SLOP) return;
      d.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // A pointer the browser doesn't know (a test's): moves still reach the line.
      }
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      const d = drag.current;
      if (!d || d.id !== e.pointerId) return;
      drag.current = null;
      if (!d.moved) return;
      dragged.current = true;
      const open = sheetDrag(e.clientY - d.y, unitAt(e.currentTarget));
      if (open !== null && open !== sheet.open) sheet.onOpenChange(open);
    },
    onPointerCancel: () => {
      drag.current = null;
    },
    onClick: () => {
      // The click that ends a drag is not a tap.
      if (dragged.current) {
        dragged.current = false;
        return;
      }
      sheet.onOpenChange(!sheet.open);
    },
  };
}

/** The sheet's top line: the mode's name, the tool in hand, and an arrow. */
function SheetLine(props: {
  title: string;
  detail?: string;
  sheet: ToolboxSheet;
  controls: string;
}) {
  const { sheet } = props;
  return (
    <button
      type="button"
      className="glade-sheet-line"
      aria-expanded={sheet.open}
      aria-controls={props.controls}
      {...useSheetLinePress(sheet)}
    >
      <span className="glade-sheet-grip" aria-hidden="true" />
      <span className="glade-sheet-words">
        <span className="glade-sheet-title">{props.title}</span>{" "}
        {props.detail && <span className="glade-sheet-detail">{props.detail}</span>}
      </span>
      <Icon id={sheet.open ? "chevron-down" : "chevron-up"} size={20} strokeWidth={3} />
    </button>
  );
}

/** The toolbox's contents: the current mode's icon and name, then what the mode puts there. */
export function Toolbox({ mode, sheet, children }: ToolboxProps) {
  const body = useId();
  if (sheet) {
    return (
      <div className="glade-toolbox" data-sheet="">
        <h2 className="glade-sheet-head">
          <SheetLine
            title={mode ? mode.label : "Toolbox"}
            detail={sheet.detail}
            sheet={sheet}
            controls={body}
          />
        </h2>
        <div id={body} className="glade-sheet-body" hidden={!sheet.open}>
          {children}
        </div>
      </div>
    );
  }
  const title = mode ? mode.label : "Toolbox";
  if (children) {
    return (
      <div className="glade-toolbox">
        <h2 className="glade-toolbox-title" data-hidden="">
          {title}
        </h2>
        {children}
      </div>
    );
  }
  return (
    <div className="glade-toolbox">
      <div className="glade-toolbox-head">
        {mode && (
          <span className="glade-toolbox-mode-icon" aria-hidden="true">
            <Icon id={mode.icon} size={22} />
          </span>
        )}
        <h2 className="glade-toolbox-title">{title}</h2>
      </div>
    </div>
  );
}
