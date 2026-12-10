// The selection bar (docs/planner/screen.md, Selection bar and actions menu): a small pill of round
// icon buttons floating above the selection, in the Plan and in 3D, on a desktop and on a phone,
// as the Studio canvas draws it: Rotate left, Rotate right (cream, like every button on the map)
// and Delete (the dark round button, its bin in the danger colour). It sits 12 px above the top
// of the selection on screen, centred on it; when that top is outside the view, the bar stays
// inside, at the top edge (on a desktop, under the top bar), and it never leaves the view's sides.
// On a desktop it keeps clear of the cards floating over the map (the tool rail, the options bar,
// the panels): where one would cover it, it goes to the nearest spot beside or under them, so every
// button can be clicked. Its keys are the planner's (R, Shift + R, Delete, Backspace). More and the
// actions menu come later.

import { IconButton } from "@glade/ui";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Toolbar } from "react-aria-components";
import { mapCovers } from "./planner-layout";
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

/** Whether a bar of `size` at `at` (its top left) overlaps `card`. */
function overlaps(
  at: { x: number; y: number },
  size: { width: number; height: number },
  card: BarArea,
) {
  return (
    at.x < card.left + card.width &&
    card.left < at.x + size.width &&
    at.y < card.top + card.height &&
    card.top < at.y + size.height
  );
}

/**
 * Where the bar's top left goes, in CSS px from the map's top left: centred over the selection,
 * `gap` px above its top, kept inside `area` (the view less its edges). Where that spot is under
 * one of the `covers` (the cards floating over the map, in the same px), the bar goes to the
 * nearest spot inside `area` that none covers: `gap` px beside, under or above a card (under the
 * options bar when the selection's top is above the view). With no such spot it stays put.
 */
export function barPlace(
  anchor: BarAnchor,
  bar: { width: number; height: number },
  area: BarArea,
  gap: number,
  covers: readonly BarArea[] = [],
): { x: number; y: number } {
  const inside = (x: number, y: number) => ({
    x: clamp(x, area.left, area.left + area.width - bar.width),
    y: clamp(y, area.top, area.top + area.height - bar.height),
  });
  const middle = (anchor.x0 + anchor.x1) / 2;
  const want = inside(middle - bar.width / 2, anchor.y0 - gap - bar.height);
  const cards = covers.filter((c) => c.width > 0 && c.height > 0);
  const clear = (at: { x: number; y: number }) => !cards.some((c) => overlaps(at, bar, c));
  if (clear(want)) return want;
  const xs = [want.x, ...cards.flatMap((c) => [c.left - gap - bar.width, c.left + c.width + gap])];
  const ys = [want.y, ...cards.flatMap((c) => [c.top + c.height + gap, c.top - gap - bar.height])];
  let best = want;
  let far = Infinity;
  for (const y of ys) {
    for (const x of xs) {
      const at = inside(x, y);
      const d = (at.x - want.x) ** 2 + (at.y - want.y) ** 2;
      if (d < far && clear(at)) {
        best = at;
        far = d;
      }
    }
  }
  return best;
}

/** A box on the page, as px from `origin` (the map's top left on the page). */
function boxFrom(el: Element, origin: { x: number; y: number }): BarArea {
  const r = el.getBoundingClientRect();
  return { left: r.left - origin.x, top: r.top - origin.y, width: r.width, height: r.height };
}

/** Puts the bar (`el`, inside its `room`) where `barPlace` says, over the selection at `anchor`. */
function putBar(room: HTMLElement, el: HTMLElement, anchor: BarAnchor) {
  const unit = parseFloat(getComputedStyle(room).getPropertyValue("--u")) || 1;
  // The map's top left on the page: the room sits in the map at its offset.
  const box = room.getBoundingClientRect();
  const origin = { x: box.left - room.offsetLeft, y: box.top - room.offsetTop };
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
    mapCovers(room).map((card) => boxFrom(card, origin)),
  );
  // The bar is placed inside its room, whose own corner is not the map's.
  el.style.left = `${at.x - room.offsetLeft}px`;
  el.style.top = `${at.y - room.offsetTop}px`;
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
  const over = useRef(anchor);
  // Placed once the bar and the room for it have their sizes: before the browser paints.
  useLayoutEffect(() => {
    over.current = anchor;
    if (area.current && bar.current) putBar(area.current, bar.current, anchor);
  });
  // Placed again when a card over the map changes its size: a panel folded or opened, the options
  // of another tool.
  useEffect(() => {
    const room = area.current;
    if (!room || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(() => {
      if (bar.current) putBar(room, bar.current, over.current);
    });
    for (const card of mapCovers(room)) sizes.observe(card);
    return () => sizes.disconnect();
  }, []);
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
