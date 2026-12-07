// The rail (docs/planner/screen.md, The rail): the side panel minimized to a 76 px column of round
// buttons. Everything in the panel still works from it: one Tools button (the Camera or the
// Pointer; a click swaps them), the last select tool (its flyout holds all four and the modes),
// Clear and the ruler, the time (its flyout holds the slider) and snow, one button per layer row,
// the "Always on" ticks, and Expand.
//
// The phone's top bar (Phone top bar) is the rail laid on its side: the same items in a row,
// without Expand. The Menu and the game picker stay pinned on the left; the rest scrolls sideways,
// the tools first, with a soft fade on the right edge while there is more. Its flyouts drop down
// under the bar; a tap on the select button takes the tool and opens its flyout, and a tap on a
// tool in the flyout takes it and closes the flyout.

import { Icon, IconButton, Tooltip, type IconId } from "@glade/ui";
import { useEffect, useState, type ReactNode } from "react";
import { ToggleButton } from "react-aria-components";
import { TimeSlider } from "./environment";
import { Flyout } from "./flyout";
import { MODE_DEFS, SELECT_TOOL_DEFS, TOOL_DEFS, ToolGroup } from "./side-panel";
import {
  activeTool,
  isHandHeld,
  isLocked,
  isVisible,
  railSwap,
  railViewTool,
  type HostLayer,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
  type SelectMode,
  type ToolId,
} from "./state";
import { nearestStop, type TimeStop } from "./time";
import "./rail.css";

export interface RailProps {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  /** The Menu button (and its menu). */
  menu: ReactNode;
  /** The game picker, compact: a round button with the game's logo. */
  picker: ReactNode;
  layers: readonly LayerRow[];
  /** The time of day and snow, if the map's look changes with them. */
  time?: { stops: readonly TimeStop[]; hasSnow: boolean };
  onClearSelection: () => void;
}

/** The rail's items, beside the rail (`bar` false) or along the phone's top bar. */
type ItemProps = RailProps & { bar: boolean };

/** Where a name shows: beside the rail, under the top bar. */
const tipSide = (bar: boolean) => (bar ? "bottom" : "end");

/** The badge on the Select button: how a new selection combines with the old. */
const MODE_BADGE: Record<SelectMode, string> = { set: "=", add: "+", subtract: "−" };

/** A rail toggle: filled when on, an outlined disc when off (layers and "Always on"). */
function RailToggle(props: {
  label: string;
  icon: IconId;
  on: boolean;
  disabled?: boolean;
  bar: boolean;
  onChange: () => void;
}) {
  return (
    <Tooltip text={props.label} placement={tipSide(props.bar)}>
      <ToggleButton
        className="glade-rail-toggle"
        aria-label={props.label}
        isSelected={props.on}
        isDisabled={props.disabled}
        onChange={props.onChange}
      >
        <Icon id={props.icon} size={20} />
      </ToggleButton>
    </Tooltip>
  );
}

/**
 * The Tools button: the Camera or the Pointer, whichever is in hand or was last; the Camera while
 * Space is held, with its dot. A click (a tap) swaps them; with another tool in hand it takes the
 * one it shows. Filled while either is in hand.
 */
function RailTools({ state, dispatch, bar }: ItemProps) {
  const shown = TOOL_DEFS.find((t) => t.id === railViewTool(state)) ?? TOOL_DEFS[0];
  const now = activeTool(state);
  const label = bar
    ? `${shown.label}: tap to swap`
    : `${shown.label}: click to swap, or hold Space`;
  return (
    <div className="glade-rail-section">
      <Tooltip text={label} placement={tipSide(bar)}>
        <ToggleButton
          className="glade-tool"
          aria-label={label}
          isSelected={now === "hand" || now === "pointer"}
          data-held={isHandHeld(state) ? "" : undefined}
          onChange={() => dispatch({ type: "tool", tool: railSwap(state) })}
        >
          <Icon id={shown.icon} size={24} strokeWidth={2.6} />
        </ToggleButton>
      </Tooltip>
    </div>
  );
}

/**
 * The Select button: the last select tool, a click takes it. Its flyout holds the four tools and
 * the ways to combine. On the top bar a tap also opens the flyout, and a tool tapped there closes
 * it again.
 */
function RailSelect({ state, dispatch, onClearSelection, bar }: ItemProps) {
  const last = SELECT_TOOL_DEFS.find((t) => t.id === state.lastSelectTool) ?? SELECT_TOOL_DEFS[0];
  const mode = MODE_DEFS.find((m) => m.id === state.selectMode);
  const active = SELECT_TOOL_DEFS.some((t) => t.id === state.tool);
  return (
    <div className="glade-rail-section">
      <Flyout
        label="Selection options"
        placement={bar ? "bottom start" : "end top"}
        trigger={(flyout) => (
          <Tooltip text={`Select: ${last.label}, ${state.selectMode}`} placement={tipSide(bar)}>
            <ToggleButton
              className="glade-tool"
              aria-label={`Select: ${last.label}, ${mode?.label.split(":")[0].toLowerCase()}`}
              isSelected={active}
              onChange={() => {
                dispatch({ type: "tool", tool: last.id as ToolId });
                if (bar) flyout.show();
              }}
            >
              <Icon id={last.icon} size={22} strokeWidth={2.6} />
              <span className="glade-rail-badge" aria-hidden="true">
                {MODE_BADGE[state.selectMode]}
              </span>
            </ToggleButton>
          </Tooltip>
        )}
      >
        {(flyout) => (
          <>
            <span className="glade-flyout-heading">Select</span>
            <ToolGroup
              label="Selection tool"
              tools={SELECT_TOOL_DEFS}
              chosen={state.tool}
              onChoose={(id) => {
                dispatch({ type: "tool", tool: id as ToolId });
                if (bar) flyout.close();
              }}
            />
            <ToolGroup
              label="Selection mode"
              variant="segment"
              tools={MODE_DEFS}
              chosen={state.selectMode}
              onChoose={(id) => dispatch({ type: "select-mode", mode: id as SelectMode })}
            />
          </>
        )}
      </Flyout>
      <RailClearAndRuler state={state} dispatch={dispatch} onClear={onClearSelection} bar={bar} />
    </div>
  );
}

/** Clear (the selection) and the ruler, under Select. */
function RailClearAndRuler(
  props: Pick<ItemProps, "state" | "dispatch" | "bar"> & { onClear: () => void },
) {
  const tip = tipSide(props.bar);
  return (
    <>
      <IconButton
        label="Clear selection"
        icon="clear"
        shortcut="Esc"
        variant="float"
        tooltipPlacement={tip}
        onPress={props.onClear}
      />
      <IconButton
        label="Ruler"
        icon="ruler"
        shortcut="R"
        variant="float"
        tooltipPlacement={tip}
        selected={props.state.ruler}
        onSelectedChange={(on) => props.dispatch({ type: "ruler", on })}
      />
    </>
  );
}

/** The time of day (its flyout holds the slider) and snow. On the top bar a tap opens the flyout. */
function RailTime({ state, dispatch, time, bar }: ItemProps) {
  if (!time || time.stops.length < 2) return null;
  const stop = nearestStop(time.stops, state.hour);
  return (
    <div className="glade-rail-section">
      <Flyout
        label="Time of day"
        placement={bar ? "bottom start" : "end top"}
        trigger={({ toggle, show }) => (
          <IconButton
            label={`Time of day: ${stop.label}`}
            icon={stop.icon}
            variant="float"
            tooltipPlacement={tipSide(bar)}
            onPress={bar ? show : toggle}
          />
        )}
      >
        <TimeSlider state={state} dispatch={dispatch} stops={time.stops} width={176} />
      </Flyout>
      {time.hasSnow && (
        <IconButton
          label="Snow"
          icon="snow"
          variant="float"
          tooltipPlacement={tipSide(bar)}
          selected={state.snow}
          onSelectedChange={(on) => dispatch({ type: "snow", on })}
        />
      )}
    </div>
  );
}

function RailLayers({ state, dispatch, layers, bar }: ItemProps) {
  const hosts = layers.filter((r) => r.host).reverse();
  return (
    <div className="glade-rail-section glade-rail-layers">
      {layers.map((row) => {
        const locked = isLocked(state, row.id);
        return (
          <RailToggle
            key={row.id}
            label={locked ? `${row.label} (tick Always on to use)` : row.label}
            icon={row.icon}
            on={isVisible(state, row.id)}
            disabled={locked}
            bar={bar}
            onChange={() => dispatch({ type: "toggle-layer", id: row.id })}
          />
        );
      })}
      {hosts.length > 0 && <div className="glade-rail-rule" />}
      {hosts.map((row) => {
        const layer = row.host as HostLayer;
        return (
          <RailToggle
            key={row.id}
            label={`Always on: ${row.label}`}
            icon={row.icon}
            on={state.alwaysOn[layer]}
            bar={bar}
            onChange={() => dispatch({ type: "always-on", layer, on: !state.alwaysOn[layer] })}
          />
        );
      })}
    </div>
  );
}

export function Rail(props: RailProps) {
  const { dispatch } = props;
  return (
    <>
      <div className="glade-rail-header">
        {props.menu}
        {props.picker}
        <IconButton
          label="Expand panel"
          icon="chevron-right"
          variant="strong"
          tooltipPlacement="end"
          onPress={() => dispatch({ type: "panel", panel: "open" })}
        />
      </div>
      <div className="glade-rail-body">
        <RailItems {...props} bar={false} />
      </div>
    </>
  );
}

/** Everything the rail holds below its header, in its order: tools, select, time, layers. */
function RailItems(props: ItemProps) {
  return (
    <>
      <RailTools {...props} />
      <RailSelect {...props} />
      <RailTime {...props} />
      <RailLayers {...props} />
    </>
  );
}

/**
 * Whether a row that scrolls sideways has more to show past its right edge, following scrolls and
 * resizes.
 */
function useMoreOnRight() {
  const [el, ref] = useState<HTMLDivElement | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (!el) return;
    const update = () => setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    sizes?.observe(el);
    for (const child of el.children) sizes?.observe(child);
    return () => {
      el.removeEventListener("scroll", update);
      sizes?.disconnect();
    };
  }, [el]);
  return [ref, more] as const;
}

/**
 * The phone's top bar: the rail on its side. The Menu and the game picker pinned on the left, then
 * a row that scrolls sideways: tools, select, clear, ruler, time, snow, layers, "Always on".
 */
export function TopBar(props: RailProps) {
  const [stripRef, more] = useMoreOnRight();
  return (
    <>
      <div className="glade-bar-pinned">
        {props.menu}
        {props.picker}
      </div>
      <div ref={stripRef} className="glade-bar-strip" data-more={more ? "" : undefined}>
        <RailItems {...props} bar />
      </div>
    </>
  );
}
