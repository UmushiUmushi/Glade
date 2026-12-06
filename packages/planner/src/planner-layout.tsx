// The planner's layout (docs/planner/screen.md, Layouts): three cards on the tray. The side panel
// on the left (336 px open, 76 px as the rail), the viewport filling the rest, and the toolbox
// docked under it. Each card is a named region for screen readers. The cards' look (corners,
// border, lip, gap) comes from the theme, so every game gets its own with the same layout. The
// toolbox's top edge drags it taller or shorter (140 interface pixels to half the window); the
// map takes the rest.

import { useRef, type ReactNode } from "react";
import { ToolboxResizeHandle, useToolboxMax } from "./toolbox";
import { clampToolboxHeight, TOOLBOX_START_HEIGHT } from "./toolbox-size";
import "./planner-layout.css";

export interface PlannerLayoutProps {
  /** The side panel: open (full width) or minimised to the rail. */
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
}

export function PlannerLayout(props: PlannerLayoutProps) {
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
