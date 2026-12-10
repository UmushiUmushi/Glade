// The selection bar (docs/planner/screen.md, Selection bar and actions menu): a small pill of round
// icon buttons floating above the selection, in the Plan and in 3D, on a desktop and on a phone,
// as the Studio canvas draws it: Rotate left, Rotate right (cream, like every button on the map)
// and Delete (the dark round button, its bin in the danger colour). It sits 12 px above the top
// of the selection on screen, centred on it; when that top is outside the view, the bar stays
// inside, at the top edge (on a desktop, under the top bar), and it never leaves the view's sides.
// Its keys are the planner's (R, Shift + R, Delete, Backspace). More and the actions menu come
// later.

import { IconButton } from "@glade/ui";
import { useLayoutEffect, useRef } from "react";
import { Toolbar } from "react-aria-components";
import type { SelectionCommand } from "./pipeline/steps";
import "./selection-bar.css";

/** The selection on screen: the box round its outlines, in CSS px from the map's top left. */
export interface BarAnchor {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A box in CSS px: where the bar may go, or the bar's own size (left and top 0). */
export interface BarArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Between the bar's bottom and the selection's top, in interface px. */
export const BAR_GAP = 12;

/** `v` kept between `lo` and `hi`; `lo` wins when the room is too small. */
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Where the bar's top left goes, in CSS px from the map's top left: centred over the selection,
 * `gap` px above its top, kept inside `area` (the view less its edges).
 */
export function barPlace(
  anchor: BarAnchor,
  bar: { width: number; height: number },
  area: BarArea,
  gap: number,
): { x: number; y: number } {
  const middle = (anchor.x0 + anchor.x1) / 2;
  const x = clamp(middle - bar.width / 2, area.left, area.left + area.width - bar.width);
  const y = clamp(anchor.y0 - gap - bar.height, area.top, area.top + area.height - bar.height);
  return { x, y };
}

export interface SelectionBarProps {
  /** Where the selection shows. */
  anchor: BarAnchor;
  /** What is selected, for the bar's name: "Park Bench", "3 items". */
  title: string;
  onCommand: (command: SelectionCommand) => void;
}

export function SelectionBar({ anchor, title, onCommand }: SelectionBarProps) {
  const area = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  // Placed once the bar and the room for it have their sizes: before the browser paints.
  useLayoutEffect(() => {
    const room = area.current;
    const el = bar.current;
    if (!room || !el) return;
    const unit = parseFloat(getComputedStyle(room).getPropertyValue("--u")) || 1;
    const at = barPlace(
      anchor,
      { width: el.offsetWidth, height: el.offsetHeight },
      {
        left: room.offsetLeft,
        top: room.offsetTop,
        width: room.clientWidth,
        height: room.clientHeight,
      },
      BAR_GAP * unit,
    );
    // The bar is placed inside its room, whose own corner is not the map's.
    el.style.left = `${at.x - room.offsetLeft}px`;
    el.style.top = `${at.y - room.offsetTop}px`;
  });
  return (
    <div ref={area} className="glade-selection-bar-room">
      <Toolbar ref={bar} aria-label={`${title} options`} className="glade-selection-bar">
        <IconButton
          label="Rotate left"
          icon="rotate-left"
          shortcut="Shift+R"
          size={36}
          onPress={() => onCommand("rotate-left")}
        />
        <IconButton
          label="Rotate right"
          icon="rotate-right"
          shortcut="R"
          size={36}
          onPress={() => onCommand("rotate-right")}
        />
        <IconButton
          label="Delete"
          icon="trash"
          shortcut="Del"
          size={36}
          variant="strong-danger"
          onPress={() => onCommand("delete")}
        />
      </Toolbar>
    </div>
  );
}
