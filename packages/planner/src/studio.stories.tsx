// The Studio layout with made-up modes, layer rows, time stops and items, driven by the planner's
// reducer and its keys as the planner page hears them (docs/planner/screen.md, Layouts). Play steps
// check what the top bar holds (the modes, Undo, Redo, the problems chip, Preview), the tool rail
// (Pointer and Select, no Camera), the options bar (the tool in hand's name; with Select the four
// shapes and Set, Add, Subtract), the panels folding to their heading line and staying so through a
// change of mode, a tablet's start (every panel folded, only the chosen mode named), and the keys:
// 1 to 4, V, H, Z and Space.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@glade/ui";
import { useEffect, useReducer } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import type { DrawerItem } from "./drawer-items";
import { drawerCount, ItemDrawer } from "./item-drawer";
import { keyAction } from "./keys";
import type { ModeDef } from "./mode-buttons";
import { OptionsBar, toolHint } from "./options-bar";
import { PlannerLayout } from "./planner-layout";
import { ProblemsChip } from "./problems-chip";
import type { Problems } from "./problems";
import {
  activeTool,
  drawerView,
  initialPlanner,
  plannerReducer,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
} from "./state";
import { StudioPanels } from "./studio-panels";
import { StudioTopBar } from "./studio-top-bar";
import type { TimeStop } from "./time";
import { ToolRail } from "./tool-rail";
import { SaveStatus, ViewportHud } from "./viewport-hud";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things", drawer: true },
  {
    id: "draw",
    label: "Draw",
    icon: "pencil",
    tip: "Draw mode: draw lines",
    panels: ["layers"],
  },
  {
    id: "dig",
    label: "Dig",
    icon: "layers",
    tip: "Dig mode: shape the ground",
    panels: ["layers", "environment"],
  },
  {
    id: "flood",
    label: "Flood",
    icon: "grid",
    tip: "Flood mode: fill a hollow",
    panels: ["layers", "environment"],
  },
];

const ROWS: LayerRow[] = [
  { id: "houses", label: "Houses", icon: "home", layers: ["things"] },
  { id: "notes", label: "Notes", icon: "pencil", layers: ["notes"] },
  { id: "grid", label: "Grid", icon: "grid", layers: [], host: "grid" },
  { id: "area", label: "Area", icon: "layers", layers: [], host: "area" },
];

const STOPS: TimeStop[] = [
  { label: "Early", hour: 7, sky: "#e39aac", icon: "sun" },
  { label: "Noon", hour: 12, sky: "#69d2ff", icon: "sun" },
  { label: "Late", hour: 16.5, sky: "#efc05a", icon: "sun" },
  { label: "Dark", hour: 21, sky: "#10283b", icon: "moon" },
];

const item = (id: string, name: string, added: number): DrawerItem => ({
  id,
  name,
  kind: "Seat",
  category: "seats",
  tags: [],
  added,
  area: 1,
  footprint: "1 × 1 tiles",
});
const ITEMS = [item("stool", "Stool", 1), item("bench", "Bench", 2), item("chair", "Chair", 3)];

const PROBLEMS: Problems = {
  messages: [
    { ruleId: "overlap", title: "Things overlap", explanation: "No.", fix: "Move one.", count: 1 },
  ],
  arrivals: 1,
  heard: "",
};

/** The planner's keys, as the page hears them, and Space held for the Camera. */
function useKeys(
  state: PlannerState,
  dispatch: (action: PlannerAction) => void,
  onAction: (type: string) => void,
) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && !e.repeat) {
        if (e.type === "keyup" || e.target === document.body) {
          dispatch({ type: "hold-hand", on: e.type === "keydown" });
        }
        return;
      }
      if (e.type !== "keydown" || e.target !== document.body) return;
      const action = keyAction({ key: e.key }, state, {
        modes: MODES.map((m) => m.id),
        views: ["2d", "3d"],
        drawers: ["build"],
      });
      if (!action) return;
      onAction(action.type);
      if (!COMMANDS.includes(action.type)) dispatch(action as PlannerAction);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
    };
  }, [state, dispatch, onAction]);
}

/** The keys that are commands for the page, not changes to the planner's state. */
const COMMANDS = ["fit", "north", "clear-selection", "search", "problems", "undo", "redo"];

/** The panels: Build's item drawer, Layers, Environment. */
function Panels(props: {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  narrow: boolean;
}) {
  const { state, dispatch } = props;
  const mode = MODES.find((m) => m.id === state.mode);
  const view = drawerView(state, state.mode);
  const drawer = (
    <ItemDrawer
      items={ITEMS}
      categories={[]}
      view={view}
      onView={(change) => dispatch({ type: "drawer", mode: state.mode, change })}
      panel
    />
  );
  return (
    <StudioPanels
      state={state}
      dispatch={dispatch}
      mode={mode}
      folded={props.narrow}
      first={
        mode?.drawer
          ? { title: mode.label, detail: drawerCount(ITEMS, [], view), content: drawer, grow: true }
          : undefined
      }
      layers={ROWS}
      time={{ stops: STOPS, hasSnow: true }}
    />
  );
}

/** The map: a plain backdrop that shows the Camera's cursor, and the view controls over it. */
function Backdrop(props: { state: PlannerState; dispatch: (action: PlannerAction) => void }) {
  const { state, dispatch } = props;
  return (
    <>
      <div
        data-testid="map"
        data-view={state.view}
        style={{
          position: "absolute",
          inset: 0,
          cursor: activeTool(state) === "hand" ? "grab" : "default",
        }}
      />
      <ViewportHud
        state={state}
        dispatch={dispatch}
        modes={MODES}
        views={["2d", "3d"]}
        onFit={() => {}}
        onZoom={() => {}}
        onTurn={() => {}}
        onNorthUp={() => {}}
        heading={0}
        fps={60}
        coords={null}
        hint={toolHint(state)}
      />
    </>
  );
}

function Studio(props: { narrow: boolean; onClear: () => void; onAction: (a: string) => void }) {
  const [state, dispatch] = useReducer(
    plannerReducer,
    { mode: MODES[0].id, view: "2d" },
    initialPlanner,
  );
  useKeys(state, dispatch, props.onAction);
  return (
    <PlannerLayout
      preview={state.preview}
      bar={
        <StudioTopBar
          state={state}
          dispatch={dispatch}
          menu={<Button variant="strong">Menu</Button>}
          picker={<Button variant="strong">Game</Button>}
          mapName="A made-up map"
          save={<SaveStatus state="saved" where="on this device" onRetry={() => {}} />}
          modes={MODES}
          narrow={props.narrow}
          problems={
            <ProblemsChip problems={PROBLEMS} onDismiss={() => {}} onDismissAll={() => {}} />
          }
        />
      }
      rail={<ToolRail state={state} dispatch={dispatch} />}
      options={<OptionsBar state={state} dispatch={dispatch} onClearSelection={props.onClear} />}
      viewport={<Backdrop state={state} dispatch={dispatch} />}
      panels={<Panels state={state} dispatch={dispatch} narrow={props.narrow} />}
    />
  );
}

const meta = {
  title: "Glade/Planner/Studio",
  component: Studio,
  args: { narrow: false, onClear: fn(), onAction: fn() },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Studio>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The names of the radios in a group, in order. */
const radios = (group: HTMLElement) =>
  within(group)
    .getAllByRole("radio")
    .map((r) => r.getAttribute("aria-label"));

/** Gives the keyboard back to the page, as a click on the map would. */
const toPage = (canvasElement: HTMLElement) =>
  (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();

/** The panel with this heading: its heading's button, and whether it is open. */
function panel(canvasElement: HTMLElement, title: string) {
  const region = within(canvasElement).getByRole("region", { name: title });
  const head = within(within(region).getByRole("heading", { level: 2 })).getByRole("button");
  return { region, head, open: () => head.getAttribute("aria-expanded") === "true" };
}

/**
 * The top bar holds the Menu, the game, the map's name and its save status, the modes, Undo, Redo,
 * the problems chip and Preview, in that order; the rail holds Pointer and Select, and no Camera.
 */
export const TopBarAndRail: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bar = within(canvas.getByRole("navigation", { name: "Planner controls" }));
    await expect(bar.getByText("A made-up map")).toBeVisible();
    const modes = bar.getByRole("toolbar", { name: "Viewport mode" });
    const names = within(modes)
      .getAllByRole("button")
      .map((b) => b.textContent);
    // On a desktop every mode is named.
    await expect(names).toEqual(["Build", "Draw", "Dig", "Flood"]);
    const left = (el: HTMLElement) => el.getBoundingClientRect().left;
    const order = [
      bar.getByRole("button", { name: "Menu" }),
      bar.getByRole("button", { name: "Game" }),
      bar.getByText("A made-up map"),
      bar.getByRole("button", { name: "Saved" }),
      modes,
      bar.getByRole("button", { name: "Nothing to undo" }),
      bar.getByRole("button", { name: "Nothing to redo" }),
      bar.getByRole("button", { name: /1 message/ }),
      bar.getByRole("button", { name: "Preview: hide the controls" }),
    ];
    for (let i = 1; i < order.length; i++) {
      await expect(left(order[i])).toBeGreaterThan(left(order[i - 1]));
    }

    const rail = within(canvas.getByRole("region", { name: "Tool rail" }));
    await expect(radios(rail.getByRole("radiogroup", { name: "Tools" }))).toEqual([
      "Pointer",
      "Select",
    ]);
    await expect(canvas.queryByRole("radio", { name: "Camera" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /^Camera/ })).toBeNull();

    // Preview hides every part but the map; its own button brings them back.
    await userEvent.click(bar.getByRole("button", { name: "Preview: hide the controls" }));
    await expect(canvas.queryByRole("navigation", { name: "Planner controls" })).toBeNull();
    await expect(canvas.queryByRole("region", { name: "Tool rail" })).toBeNull();
    await expect(canvas.queryByRole("complementary", { name: "Panels" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Exit preview" }));
    await expect(canvas.getByRole("navigation", { name: "Planner controls" })).toBeVisible();
  },
};

/**
 * The options bar names the tool in hand. With the Pointer: Clear Selection and the Ruler. With
 * Select: the four shapes, then Set, Add and Subtract, then the same two.
 */
export const OptionsBarFollowsTheTool: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const options = within(canvas.getByRole("region", { name: "Tool options" }));
    const rail = within(canvas.getByRole("region", { name: "Tool rail" }));
    const title = () => canvasElement.querySelector(".glade-options-title")?.textContent;

    await expect(title()).toBe("Pointer");
    await expect(rail.getByRole("radio", { name: "Pointer" })).toBeChecked();
    await expect(options.queryByRole("radiogroup", { name: "Shape" })).toBeNull();
    await userEvent.click(options.getByRole("button", { name: "Clear Selection" }));
    await expect(args.onClear).toHaveBeenCalledOnce();
    await userEvent.click(options.getByRole("checkbox", { name: "Ruler" }));
    await expect(options.getByRole("checkbox", { name: "Ruler" })).toBeChecked();
    await expect(
      canvas.getByText("Click to select. Drag a selected thing to move it"),
    ).toBeVisible();

    await userEvent.click(rail.getByRole("radio", { name: "Select" }));
    await expect(title()).toBe("Select");
    const shapes = options.getByRole("radiogroup", { name: "Shape" });
    await expect(radios(shapes)).toEqual(["Freehand", "Rectangle", "Circle", "Magic"]);
    // A new planner's Select starts with the Rectangle.
    await expect(within(shapes).getByRole("radio", { name: "Rectangle" })).toBeChecked();
    await expect(radios(options.getByRole("radiogroup", { name: "Selection mode" }))).toEqual([
      "Set: replace the selection",
      "Add to the selection",
      "Subtract from the selection",
    ]);
    await expect(options.getByRole("button", { name: "Clear Selection" })).toBeVisible();
    await expect(options.getByRole("checkbox", { name: "Ruler" })).toBeChecked();
    await expect(canvas.getByText("Drag a box to select what is inside")).toBeVisible();

    await userEvent.click(within(shapes).getByRole("radio", { name: "Circle" }));
    await expect(canvas.getByText("Drag a circle to select what is inside")).toBeVisible();
    await userEvent.click(options.getByRole("radio", { name: "Add to the selection" }));
    await expect(options.getByRole("radio", { name: "Add to the selection" })).toBeChecked();
    // Pointer, then Select again: the last shape comes back.
    await userEvent.click(rail.getByRole("radio", { name: "Pointer" }));
    await expect(title()).toBe("Pointer");
    await userEvent.click(rail.getByRole("radio", { name: "Select" }));
    await expect(options.getByRole("radio", { name: "Circle" })).toBeChecked();
  },
};

/**
 * The panels fold to their heading line, which still says the most important thing, and open
 * again. Until a person folds or opens one, the mode says: Build opens its own panel, Dig opens
 * Layers and Environment too. Once folded or opened, a panel stays so in every mode.
 */
export const PanelsFold: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panels = within(canvas.getByRole("complementary", { name: "Panels" }));
    const headings = panels.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    await expect(headings).toEqual(["Build 3 items", "Layers 3 of 4 visible", "Environment Noon"]);

    const build = panel(canvasElement, "Build");
    const layers = panel(canvasElement, "Layers");
    const environment = panel(canvasElement, "Environment");
    await expect([build.open(), layers.open(), environment.open()]).toEqual([true, false, false]);
    await expect(within(build.region).getByRole("toolbar", { name: "Items" })).toBeVisible();
    await expect(canvas.queryByRole("toolbar", { name: "Layers" })).toBeNull();

    // Build folds to its line, which still counts the items.
    await userEvent.click(build.head);
    await expect(build.open()).toBe(false);
    await expect(build.head).toHaveTextContent("Build 3 items");
    await expect(within(build.region).queryByRole("toolbar", { name: "Items" })).toBeNull();
    await userEvent.click(build.head);
    await expect(build.open()).toBe(true);

    // Layers opens; hiding a row changes its line.
    await userEvent.click(layers.head);
    await expect(layers.open()).toBe(true);
    await userEvent.click(within(layers.region).getByRole("button", { name: "Notes" }));
    await expect(layers.head).toHaveTextContent("2 of 4 visible");
    await expect(
      within(layers.region).getByRole("checkbox", { name: "Always on: Area" }),
    ).toBeVisible();

    // Environment opens; its line says the time, and snow.
    await userEvent.click(environment.head);
    await userEvent.click(within(environment.region).getByRole("checkbox", { name: "Snow" }));
    await expect(environment.head).toHaveTextContent("Noon · Snow");
    await userEvent.click(environment.head);
    await expect(environment.head).toHaveTextContent("Noon · Snow");

    // Layers folded in Build stays folded in Dig, which would open it; Environment, folded, too.
    await userEvent.click(layers.head);
    toPage(canvasElement);
    await userEvent.keyboard("3");
    await expect(canvas.queryByRole("region", { name: "Build" })).toBeNull();
    await expect(panel(canvasElement, "Layers").open()).toBe(false);
    await expect(panel(canvasElement, "Environment").open()).toBe(false);
    // Opened in Dig, it stays open back in Build.
    await userEvent.click(panel(canvasElement, "Layers").head);
    toPage(canvasElement);
    await userEvent.keyboard("1");
    await expect(panel(canvasElement, "Layers").open()).toBe(true);
    await expect(panel(canvasElement, "Build").open()).toBe(true);
  },
};

/** Untouched, a mode opens the panels it lists: Dig opens Layers and Environment, Draw Layers. */
export const ModesOpenTheirPanels: Story = {
  play: async ({ canvasElement }) => {
    toPage(canvasElement);
    await userEvent.keyboard("2");
    await expect(panel(canvasElement, "Layers").open()).toBe(true);
    await expect(panel(canvasElement, "Environment").open()).toBe(false);
    await userEvent.keyboard("3");
    await expect(panel(canvasElement, "Layers").open()).toBe(true);
    await expect(panel(canvasElement, "Environment").open()).toBe(true);
    await expect(within(canvasElement).getByRole("slider", { name: "Time of day" })).toBeVisible();
  },
};

/** A tablet or a small laptop: every panel starts folded, and only the chosen mode is named. */
export const Tablet: Story = {
  args: { narrow: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = () =>
      within(canvas.getByRole("toolbar", { name: "Viewport mode" }))
        .getAllByRole("button")
        .map((b) => b.textContent);
    await expect(names()).toEqual(["Build", "", "", ""]);
    for (const title of ["Build", "Layers", "Environment"]) {
      await expect(panel(canvasElement, title).open()).toBe(false);
    }
    toPage(canvasElement);
    await userEvent.keyboard("3");
    await expect(names()).toEqual(["", "", "Dig", ""]);
    // Dig opens Layers and Environment on a desktop; here they stay folded.
    await expect(panel(canvasElement, "Layers").open()).toBe(false);
    await expect(panel(canvasElement, "Environment").open()).toBe(false);
    // Every mode still has its full name for screen readers.
    await expect(canvas.getByRole("button", { name: "Build mode" })).toBeVisible();
    await userEvent.click(panel(canvasElement, "Layers").head);
    await expect(panel(canvasElement, "Layers").open()).toBe(true);
  },
};

/** The keys do what they did: 1 to 4 pick a mode, V the Pointer, H the Camera, Z the view, Space. */
export const Keys: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = () => canvasElement.querySelector(".glade-options-title")?.textContent;
    const pressed = (name: string) =>
      expect(canvas.getByRole("button", { name: `${name} mode` })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    const map = canvas.getByTestId("map");
    const pointer = canvas.getByRole("radio", { name: "Pointer" });
    const select = canvas.getByRole("radio", { name: "Select" });
    toPage(canvasElement);
    const user = userEvent.setup();

    for (const [key, name] of [
      ["2", "Draw"],
      ["3", "Dig"],
      ["4", "Flood"],
      ["1", "Build"],
    ]) {
      await user.keyboard(key);
      await pressed(name);
    }

    // H: the Camera, named in the options bar; nothing on the rail is filled.
    await user.keyboard("h");
    await expect(title()).toBe("Camera");
    await expect(pointer).not.toBeChecked();
    await expect(select).not.toBeChecked();
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("v");
    await expect(title()).toBe("Pointer");
    await expect(pointer).toBeChecked();

    // The select keys take Select, with their shape.
    await user.keyboard("m");
    await expect(select).toBeChecked();
    await expect(canvas.getByRole("radio", { name: "Rectangle" })).toBeChecked();

    // Space held: the Camera; let go: the tool back.
    await user.keyboard("[Space>]");
    await expect(title()).toBe("Camera");
    await expect(getComputedStyle(map).cursor).toBe("grab");
    await user.keyboard("[/Space]");
    await expect(title()).toBe("Select");
    await expect(select).toBeChecked();
    await user.keyboard("v");

    // Z: from the Plan to 3D and back; the View tabs follow.
    await expect(canvas.getByRole("radio", { name: "Plan" })).toBeChecked();
    await user.keyboard("z");
    await expect(map).toHaveAttribute("data-view", "3d");
    await expect(canvas.getByRole("radio", { name: "Plan" })).not.toBeChecked();
    await user.keyboard("z");
    await expect(map).toHaveAttribute("data-view", "2d");
    await expect(canvas.getByRole("radio", { name: "Plan" })).toBeChecked();
  },
};
