// The planner's layout (docs/planner/screen.md, Layouts): three cards on the tray. The side panel
// on the left (336 px open, 76 px as the rail), the viewport filling the rest, and the toolbox
// docked under it. Each card is a named region for screen readers. The cards' look (corners,
// border, lip, gap) comes from the theme, so every game gets its own with the same layout. The
// toolbox's top edge drags it taller or shorter (140 interface pixels to half the window); the
// map takes the rest.
//
// On a phone (Phone): the panel is a top bar, the map fills the screen under it, and the toolbox
// is a sheet over the bottom of the map, closed to its top line or open: as tall as what it holds
// (the item drawer), at least the toolbox's height and at most half the screen.
// The map's controls ride above the sheet: the layout tells them its height in `--glade-sheet`.

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ToolboxResizeHandle, useToolboxMax } from "./toolbox";
import { clampToolboxHeight, TOOLBOX_START_HEIGHT } from "./toolbox-size";
import "./planner-layout.css";

export interface PlannerLayoutProps {
  /** The side panel: open (full width) or minimised to the rail. On a phone, the top bar. */
  panelState: "open" | "rail";
  panel: ReactNode;
  /** The map. */
  viewport: ReactNode;
  /** The toolbox under the map; left out, the map takes its place. */
  toolbox?: ReactNode;
  /** The toolbox's height in interface pixels, kept between 140 and half the window. */
  toolboxHeight?: number;
  /** Given, the toolbox's top edge is a handle that changes its height. */
  onToolboxHeight?: (height: number) => void;
  /** Preview: the panel and toolbox hidden, the map filling the tray (kept mounted, only hidden). */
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
  const wanted = props.toolboxHeight ?? TOOLBOX_START_HEIGHT;
  const height = clampToolboxHeight(wanted, max ?? wanted);
  const shown = props.toolbox !== undefined && !props.preview;
  const sheetHeight = useHeightOf(sheet, shown);
  const open = props.sheetOpen ?? true;
  return (
    <div className="glade-planner-tray" data-phone="" data-preview={props.preview ? "" : undefined}>
      <nav className="glade-planner-bar" aria-label="Planner controls">
        {props.panel}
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
  return <DesktopLayout {...props} />;
}

function DesktopLayout(props: PlannerLayoutProps) {
  const open = props.panelState === "open";
  const toolbox = useRef<HTMLElement>(null);
  const max = useToolboxMax(toolbox);
  const wanted = props.toolboxHeight ?? TOOLBOX_START_HEIGHT;
  const height = clampToolboxHeight(wanted, max ?? wanted);
  return (
    <div className="glade-planner-tray" data-preview={props.preview ? "" : undefined}>
      {open ? (
        <aside className="glade-planner-card glade-planner-panel" aria-label="Planner controls">
          {props.panel}
        </aside>
      ) : (
        <nav
          className="glade-planner-card glade-planner-panel"
          data-rail=""
          aria-label="Planner controls, minimized"
        >
          {props.panel}
        </nav>
      )}
      <div className="glade-planner-main">
        <section className="glade-planner-card glade-planner-viewport" aria-label="Map viewport">
          {props.viewport}
        </section>
        {props.toolbox !== undefined && (
          <section
            ref={toolbox}
            className="glade-planner-card glade-planner-toolbox"
            aria-label="Toolbox"
            style={{ height: `calc(${height} * var(--u))` }}
          >
            {props.onToolboxHeight && max !== null && (
              <ToolboxResizeHandle height={height} max={max} onHeight={props.onToolboxHeight} />
            )}
            {props.toolbox}
          </section>
        )}
      </div>
    </div>
  );
}
