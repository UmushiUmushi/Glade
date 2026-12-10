// The planner's layout (docs/planner/screen.md, Layouts). On a desktop, a tablet or a small laptop
// it is the Studio layout: the map fills the window, edge to edge, and the controls float on it as
// rounded cards. The top bar along the top (the Menu, the game, the map's name, the modes, Undo,
// Redo, the problems chip, Preview); the tool rail at the left under it; the options bar right of
// the rail (what the tool in hand does); the panels in a column at the right (the item drawer,
// Layers, Environment); the view controls at the bottom, over the map. Each part is a named region
// for screen readers, in that order for the Tab key: the top bar, the rail, the options bar, the
// map and its controls, the panels. The cards' look (paper, shadow) comes from the theme, so every
// game gets its own with the same layout. Preview hides every part but the map (they stay mounted).
//
// On a phone (Phone): the top bar, the map filling the screen under it, and the toolbox as a
// sheet over the bottom of the map, closed to its top line or open: as tall as what it holds (the
// item drawer), at least the toolbox's height and at most half the screen. The map's controls ride
// above the sheet: the layout tells them its height in `--glade-sheet`.
//
// What the map shows of its own over the map (the selection bar) keeps clear of the Studio's cards:
// each card says so in `data-covers-map`, and `mapCovers` finds them.

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useToolboxMax } from "./toolbox";
import { clampToolboxHeight, TOOLBOX_START_HEIGHT } from "./toolbox-size";
import "./planner-layout.css";
import "./studio.css";

export interface PlannerLayoutProps {
  /** The top bar: the Studio's (studio-top-bar.tsx), or on a phone the phone's (rail.tsx). */
  bar: ReactNode;
  /** The map. */
  viewport: ReactNode;
  /** The tool rail at the left (tool-rail.tsx); not on a phone. */
  rail?: ReactNode;
  /** The options bar right of the rail (options-bar.tsx); not on a phone. */
  options?: ReactNode;
  /** The panels at the right (studio-panels.tsx); not on a phone. */
  panels?: ReactNode;
  /** On a phone: the toolbox sheet over the map; left out, the map takes its place. */
  toolbox?: ReactNode;
  /** Preview: every part hidden but the map (kept mounted, only hidden). */
  preview?: boolean;
  /** The phone's layout: the top bar and the toolbox as a sheet over the map. */
  phone?: boolean;
  /** On a phone: the sheet open at the toolbox's height, or closed to its top line. */
  sheetOpen?: boolean;
}

/**
 * The height of `el` in CSS pixels, following its changes (a ResizeObserver tells it before the
 * screen is drawn); 0 while it is not `on`.
 */
function useHeightOf(el: { current: HTMLElement | null }, on: boolean): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const node = el.current;
    if (!on || !node || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(() => setHeight(node.getBoundingClientRect().height));
    sizes.observe(node);
    return () => sizes.disconnect();
  }, [el, on]);
  return on ? height : 0;
}

/** The phone's layout: the top bar, the map under it, and the toolbox sheet over the map. */
function PhoneLayout(props: PlannerLayoutProps) {
  const sheet = useRef<HTMLElement>(null);
  const max = useToolboxMax(sheet);
  const height = clampToolboxHeight(TOOLBOX_START_HEIGHT, max ?? TOOLBOX_START_HEIGHT);
  const shown = props.toolbox !== undefined && !props.preview;
  const sheetHeight = useHeightOf(sheet, shown);
  const open = props.sheetOpen ?? true;
  return (
    <div className="glade-planner-tray" data-phone="" data-preview={props.preview ? "" : undefined}>
      <nav className="glade-planner-bar" aria-label="Planner controls">
        {props.bar}
      </nav>
      <div
        className="glade-planner-main"
        style={{ "--glade-sheet": `${sheetHeight}px` } as CSSProperties}
      >
        <section className="glade-planner-viewport" aria-label="Map viewport">
          {props.viewport}
        </section>
        {props.toolbox !== undefined && (
          <section
            ref={sheet}
            className="glade-planner-sheet"
            aria-label="Toolbox"
            data-open={open ? "" : undefined}
            style={
              open
                ? {
                    minHeight: `calc(${height} * var(--u))`,
                    maxHeight: `calc(${max ?? height} * var(--u))`,
                  }
                : undefined
            }
          >
            {props.toolbox}
          </section>
        )}
      </div>
    </div>
  );
}

export function PlannerLayout(props: PlannerLayoutProps) {
  if (props.phone) return <PhoneLayout {...props} />;
  return <StudioLayout {...props} />;
}

/**
 * The cards floating over the map that `inside` (something the map shows) must keep clear of: on a
 * desktop the top bar, the tool rail, the options bar and each panel (`data-covers-map`). None on
 * a phone, where nothing floats over the map but the sheet, which the map's controls ride above.
 */
export function mapCovers(inside: Element): Element[] {
  const tray = inside.closest(".glade-planner-tray[data-studio]");
  return tray ? Array.from(tray.querySelectorAll("[data-covers-map]")) : [];
}

/** The Studio layout: the map filling the window, the parts floating on it. */
function StudioLayout(props: PlannerLayoutProps) {
  return (
    <div
      className="glade-planner-tray"
      data-studio=""
      data-preview={props.preview ? "" : undefined}
    >
      <nav
        className="glade-studio-card glade-studio-bar"
        aria-label="Planner controls"
        data-covers-map=""
      >
        {props.bar}
      </nav>
      {props.rail !== undefined && (
        <section
          className="glade-studio-card glade-studio-rail"
          aria-label="Tool rail"
          data-covers-map=""
        >
          {props.rail}
        </section>
      )}
      {props.options !== undefined && (
        <section
          className="glade-studio-card glade-studio-options"
          aria-label="Tool options"
          data-covers-map=""
        >
          {props.options}
        </section>
      )}
      <section className="glade-planner-viewport" aria-label="Map viewport">
        {props.viewport}
      </section>
      {props.panels !== undefined && (
        <aside className="glade-studio-panels" aria-label="Panels">
          {props.panels}
        </aside>
      )}
    </div>
  );
}
