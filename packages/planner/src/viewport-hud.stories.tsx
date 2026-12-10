// The desktop's controls over the map and in the top bar, with made-up modes, on a plain backdrop,
// driven by the planner's reducer and its mode keys, with a made-up heading for the compass. Play
// steps pick each mode by click and by key (the chosen tab filled, every tab named, left of Undo),
// go along the modes by keyboard (Tab in, the arrows, Home and End inside, Tab out), check that undo
// and redo wait for history, then with made-up steps that each is named after its step, with its key
// in the tooltip (Ctrl, or ⌘ on a Mac), and greyed once its list is empty; pick Walk, Plan and Iso
// from the View tabs, fit, go into Preview and out; go along the view bar by keyboard, each control
// naming itself and its key; zoom, turn and turn north up; a map with one view has no View tabs and
// greyed turn arrows; a map without modes has no mode tabs; the hint, just over the FPS pill and
// clear of the view bar at every width; and the save pill in its three states, on a desktop and on
// a phone. The phone's places are in phone.stories.tsx.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button, contrastRatio } from "@glade/ui";
import { useEffect, useMemo, useReducer, useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { keyAction } from "./keys";
import type { ModeDef } from "./mode-buttons";
import { toolHint } from "./options-bar";
import { initialPlanner, plannerReducer } from "./state";
import { StudioTopBar, type StudioTopBarProps } from "./studio-top-bar";
import { SaveStatus, ViewportHud, type UndoRedo } from "./viewport-hud";
import "./studio.css";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things" },
  { id: "draw", label: "Draw", icon: "pencil", tip: "Draw mode: draw lines" },
  { id: "dig", label: "Dig", icon: "layers", tip: "Dig mode: shape the ground" },
];

/** Where north is after a turn of `deg` (above 0: the view turns left, north swings right). */
const turned = (heading: number, deg: number) =>
  ((((heading + deg + 180) % 360) + 360) % 360) - 180;

/** A made-up undo list: the labels of the steps, the newest last. */
function useSteps(start: readonly string[] | undefined, mac?: boolean): UndoRedo | undefined {
  const [lists, setLists] = useState({ undo: start ?? [], redo: [] as readonly string[] });
  const [said, setSaid] = useState("");
  if (!start) return undefined;
  const move = (from: "undo" | "redo") => {
    const step = lists[from].at(-1);
    if (!step) return;
    const to = from === "undo" ? "redo" : "undo";
    setLists({ ...lists, [from]: lists[from].slice(0, -1), [to]: [...lists[to], step] });
    setSaid(`${from === "undo" ? "Undid" : "Redid"}: ${step}`);
  };
  return {
    undo: lists.undo.at(-1) ?? null,
    redo: lists.redo.at(-1) ?? null,
    onUndo: () => move("undo"),
    onRedo: () => move("redo"),
    said,
    mac,
  };
}

/** The top bar, as the Studio layout floats it: the modes, Undo, Redo and Preview. */
function TopBar(props: Omit<StudioTopBarProps, "menu" | "picker" | "mapName">) {
  return (
    <nav className="glade-studio-card glade-studio-bar" aria-label="Planner controls">
      <StudioTopBar
        {...props}
        menu={<Button variant="strong">M</Button>}
        picker={<Button variant="strong">G</Button>}
        mapName="Map"
      />
    </nav>
  );
}

/** The map's place: a box of blue, as wide as a small window. */
const HUD_BOX = {
  position: "relative",
  width: 900,
  height: 520,
  background: "#0c6d8f",
  borderRadius: "var(--radius-card)",
  overflow: "hidden",
} as const;

function Hud(props: {
  onFit: () => void;
  onZoom: (direction: 1 | -1) => void;
  views: ("2d" | "3d")[];
  withModes: boolean;
  /** Made-up undo steps, the newest last; left out, there is no history at all. */
  steps?: readonly string[];
  mac?: boolean;
  /** The map's width, as a window's; left out, 900 px. */
  width?: number;
  /** A made-up hint in place of the tool's own. */
  hint?: string;
  /** Made-up coordinates; left out, a short tile's. */
  coords?: string;
}) {
  const modes = useMemo(() => (props.withModes ? MODES : []), [props.withModes]);
  const [state, dispatch] = useReducer(
    plannerReducer,
    { mode: modes[0]?.id, view: props.views.includes("3d") ? "3d" : "2d" },
    initialPlanner,
  );
  // The mode keys, 1 to 3, as the planner page hears them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = keyAction({ key: e.key }, state, {
        modes: modes.map((m) => m.id),
        views: props.views,
      });
      if (action?.type === "mode") dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, modes, props.views]);
  // Iso opens north up, square to the screen.
  const [heading, setHeading] = useState(0);
  const history = useSteps(props.steps, props.mac);
  return (
    <div style={{ ...HUD_BOX, width: props.width ?? HUD_BOX.width }}>
      {!state.preview && (
        <TopBar state={state} dispatch={dispatch} modes={modes} history={history} />
      )}
      <ViewportHud
        state={state}
        dispatch={dispatch}
        modes={modes}
        views={props.views}
        onFit={props.onFit}
        onZoom={props.onZoom}
        onTurn={(direction) => setHeading((h) => turned(h, direction * 45))}
        onNorthUp={() => setHeading(0)}
        heading={heading}
        fps={60}
        coords={props.coords ?? "Tile 3.5, 4"}
        history={history}
        hint={props.hint ?? toolHint(state)}
      />
      <p style={{ position: "absolute", right: 16, bottom: 56, color: "white" }}>
        {`${state.view} ${state.camera}${state.preview ? " preview" : ""}`}
      </p>
    </div>
  );
}

const meta = {
  title: "Glade/Planner/Viewport controls",
  component: Hud,
  args: { onFit: fn(), onZoom: fn(), views: ["2d", "3d"], withModes: true },
} satisfies Meta<typeof Hud>;

export default meta;
type Story = StoryObj<typeof meta>;

const pressed = (el: HTMLElement) => el.getAttribute("aria-pressed") === "true";

/** The mode tabs, and checks that `on` is the chosen one: pressed and filled; every one named. */
function modeButtons(canvasElement: HTMLElement) {
  const bar = within(canvasElement).getByRole("toolbar", { name: "Viewport mode" });
  const button = (m: ModeDef) => within(bar).getByRole("button", { name: `${m.label} mode` });
  const check = async (on: ModeDef) => {
    // The chosen one's fill: the selected colour, which no other tab has (one under the pointer
    // shows the paper colour).
    const chosen = getComputedStyle(button(on)).backgroundColor;
    await expect(chosen).not.toBe("rgba(0, 0, 0, 0)");
    for (const m of MODES) {
      await expect(pressed(button(m))).toBe(m.id === on.id);
      if (m.id !== on.id)
        await expect(getComputedStyle(button(m)).backgroundColor).not.toBe(chosen);
      await expect(within(button(m)).getByText(m.label)).toBeVisible();
    }
  };
  return { bar, button, check };
}

/**
 * The mode tabs sit in the top bar, left of Undo. Each mode, by click and by its key: its tab is
 * pressed and filled; every tab shows its icon and its name.
 */
export const Modes: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { bar, button, check } = modeButtons(canvasElement);
    const undo = canvas.getByRole("button", { name: "Nothing to undo" });
    const top = canvas.getByRole("navigation", { name: "Planner controls" });
    await expect(top).toContainElement(bar);
    await expect(bar.getBoundingClientRect().right).toBeLessThan(undo.getBoundingClientRect().left);
    await expect(
      within(bar)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Build mode", "Draw mode", "Dig mode"]);

    await check(MODES[0]);
    for (const m of [MODES[1], MODES[2], MODES[0]]) {
      await userEvent.click(button(m));
      await check(m);
    }
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    for (const i of [3, 2, 1]) {
      await userEvent.keyboard(String(i));
      await check(MODES[i - 1]);
    }
  },
};

/** The tooltip that shows for the focused button: its text and its key. */
async function tooltipOf(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body);
  const tip = await body.findByRole("tooltip");
  const key = tip.querySelector("kbd")?.textContent ?? "";
  return { text: (tip.textContent ?? "").slice(0, -key.length || undefined), key };
}

/**
 * The modes by keyboard: one Tab enters them, at the first; the arrows, Home and End move inside,
 * each button's tooltip giving what the mode is for and its key; Enter and Space pick. The next Tab
 * leaves for the viewport menu, and Shift+Tab comes back to the mode last focused.
 */
export const ModesByKeyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { bar, button, check } = modeButtons(canvasElement);
    const user = userEvent.setup();
    // The modes come after the Menu and the game picker.
    canvas.getByRole("button", { name: "G" }).focus();
    await user.tab();
    await expect(button(MODES[0])).toHaveFocus();
    const said = [
      { text: "Build mode: place things", key: "1" },
      { text: "Draw mode: draw lines", key: "2" },
      { text: "Dig mode: shape the ground", key: "3" },
    ];
    for (const [i, want] of said.entries()) {
      if (i > 0) await user.keyboard("{ArrowRight}");
      await expect(button(MODES[i])).toHaveFocus();
      await waitFor(async () => expect(await tooltipOf(canvasElement)).toEqual(want));
    }
    // The end of the row: the arrow stays on Dig; Space picks it.
    await user.keyboard("{ArrowRight}");
    await expect(button(MODES[2])).toHaveFocus();
    await user.keyboard(" ");
    await check(MODES[2]);
    await user.keyboard("{Home}");
    await expect(button(MODES[0])).toHaveFocus();
    await user.keyboard("{End}{ArrowLeft}{Enter}");
    await check(MODES[1]);
    // Tab leaves the modes: Undo and Redo wait for history, so Preview is next.
    await user.tab();
    await expect(canvas.getByRole("button", { name: /^Preview/ })).toHaveFocus();
    await user.tab({ shift: true });
    await expect(button(MODES[1])).toHaveFocus();
    await expect(bar).toContainElement(document.activeElement as HTMLElement);
  },
};

/** A map without modes: no mode tabs; Undo is still in the top bar. */
export const NoModes: Story = {
  args: { withModes: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("toolbar", { name: "Viewport mode" })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /mode$/ })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeVisible();
  },
};

/**
 * Undo and redo wait for history; FPS and the coordinates at the bottom left, the hint (what the
 * Pointer does) over them.
 */
export const History: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Nothing to redo" })).toBeDisabled();
    const fps = canvas.getByText("60 FPS");
    await expect(fps).toBeVisible();
    await expect(canvas.getByText("Tile 3.5, 4")).toBeVisible();
    const hint = canvas.getByText("Click to select. Drag a selected thing to move it");
    await expect(hint.getBoundingClientRect().bottom).toBeLessThan(fps.getBoundingClientRect().top);
    // Clear of the view bar.
    const bar = canvas.getByRole("toolbar", { name: "View controls" });
    await expect(hint.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      bar.getBoundingClientRect().top,
    );
  },
};

/** A long made-up hint, and made-up coordinates as long as the longest a game shows. */
const LONG = {
  hint: "Click to select. Drag a selected thing to move it, or hold Shift to add to the selection",
  coords: "Block 123, 45 · Level 3 · Area E5",
};

/** The bottom left's parts and the view bar, and one interface pixel. */
function bottomLeft(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const hint = canvas.getByText(LONG.hint);
  const fps = canvas.getByText("60 FPS");
  const pills = fps.parentElement as HTMLElement;
  const column = hint.parentElement as HTMLElement;
  const bar = canvas.getByRole("toolbar", { name: "View controls" });
  const u = parseFloat(getComputedStyle(bar).getPropertyValue("--u")) || 1;
  return { hint, fps, pills, column, bar, u, box: bar.parentElement as HTMLElement };
}

/** Whether two boxes share any area (touching edges is fine). */
function overlap(a: Element, b: Element) {
  const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
  const slack = 0.5;
  return (
    p.left < q.right - slack &&
    q.left < p.right - slack &&
    p.top < q.bottom - slack &&
    q.top < p.bottom - slack
  );
}

/** Two frames: the HUD has measured a change of size and placed itself. */
const frames = () =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

/**
 * A window 1440 px wide (the map as wide): the hint stands in the column at the bottom left, its
 * bottom 8 px over the FPS pill's top, clear of the view bar. A long hint wraps before the bar.
 */
export const HintOverTheFps: Story = {
  args: { width: 1440, ...LONG },
  play: async ({ canvasElement }) => {
    const { hint, fps, pills, column, bar, u } = bottomLeft(canvasElement);
    await frames();
    await expect(column.hasAttribute("data-raised")).toBe(false);
    await expect(hint.getBoundingClientRect().bottom).toBeCloseTo(
      fps.getBoundingClientRect().top - 8 * u,
      1,
    );
    await expect(hint.getBoundingClientRect().left).toBeCloseTo(
      fps.getBoundingClientRect().left,
      1,
    );
    await expect(hint.getBoundingClientRect().right).toBeLessThanOrEqual(
      bar.getBoundingClientRect().left - 8 * u + 1,
    );
    for (const [a, b] of [
      [hint, pills],
      [hint, bar],
      [pills, bar],
    ]) {
      await expect(overlap(a, b)).toBe(false);
    }
  },
};

/** The same at 1280 px, the narrowest desktop window: the hint wraps, still just over the pill. */
export const HintOverTheFpsAt1280: Story = {
  args: { width: 1280, ...LONG },
  play: HintOverTheFps.play,
};

/**
 * Every width from a tablet's 900 px to 1700 px: the hint, the pills and the view bar never
 * overlap. While the hint and the pills fit left of the bar, the hint is 8 px over the pill; at
 * the narrow end (900 px) they do not, and the column stands 8 px over the view bar.
 */
export const HintClearOfTheViewBar: Story = {
  args: { width: 900, ...LONG },
  play: async ({ canvasElement }) => {
    const { hint, fps, pills, column, bar, u, box } = bottomLeft(canvasElement);
    await frames();
    await expect(column.hasAttribute("data-raised")).toBe(true);
    await expect(column.getBoundingClientRect().bottom).toBeCloseTo(
      bar.getBoundingClientRect().top - 8 * u,
      1,
    );
    for (let width = 900; width <= 1700; width += 10) {
      box.style.width = `${width}px`;
      await frames();
      const at = `at ${width} px`;
      await expect([at, overlap(hint, pills)]).toEqual([at, false]);
      await expect([at, overlap(hint, bar)]).toEqual([at, false]);
      await expect([at, overlap(pills, bar)]).toEqual([at, false]);
      const gap = fps.getBoundingClientRect().top - hint.getBoundingClientRect().bottom;
      await expect([at, gap]).toEqual([at, expect.closeTo(8 * u, 1)]);
    }
  },
};

/**
 * The tooltip a control shows when the keyboard reaches it: its text and its key. Tab from the
 * page goes along the controls until it is there (the same tooltip shows on hover).
 */
async function tipOf(canvasElement: HTMLElement, control: HTMLElement) {
  within(canvasElement).getByRole("button", { name: "G" }).focus();
  for (let i = 0; i < 6 && canvasElement.ownerDocument.activeElement !== control; i++) {
    await userEvent.tab();
  }
  await expect(control).toHaveFocus();
  // The control's own tooltip, not the one before it on its way out.
  return waitFor(async () => {
    const tip = await tooltipOf(canvasElement);
    await expect(tip.text).toBe(control.getAttribute("aria-label"));
    return tip;
  });
}

/**
 * With two steps: Undo is named after the newest ("Undo: place 2 items", Ctrl+Z in its tooltip),
 * Redo is greyed. Each click moves one step across; a screen reader hears "Undid: …" and
 * "Redid: …". With nothing left on a side, its button is greyed again.
 */
export const UndoAndRedo: Story = {
  args: { steps: ["place 1 item", "place 2 items"] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const undo = () => canvas.getByRole("button", { name: /undo/i });
    const redo = () => canvas.getByRole("button", { name: /redo/i });
    const status = canvas.getByRole("status");
    await expect(undo()).toHaveAccessibleName("Undo: place 2 items");
    await expect(undo()).toBeEnabled();
    await expect(redo()).toHaveAccessibleName("Nothing to redo");
    await expect(redo()).toBeDisabled();
    await expect(await tipOf(canvasElement, undo())).toEqual({
      text: "Undo: place 2 items",
      key: "Ctrl+Z",
    });

    await userEvent.click(undo());
    await expect(undo()).toHaveAccessibleName("Undo: place 1 item");
    await expect(redo()).toHaveAccessibleName("Redo: place 2 items");
    await expect(status).toHaveTextContent("Undid: place 2 items");
    await expect(await tipOf(canvasElement, redo())).toEqual({
      text: "Redo: place 2 items",
      key: "Ctrl+Y",
    });

    await userEvent.click(undo());
    await expect(undo()).toHaveAccessibleName("Nothing to undo");
    await expect(undo()).toBeDisabled();
    await expect(redo()).toHaveAccessibleName("Redo: place 1 item");

    await userEvent.click(redo());
    await expect(undo()).toHaveAccessibleName("Undo: place 1 item");
    await expect(redo()).toHaveAccessibleName("Redo: place 2 items");
    await expect(status).toHaveTextContent("Redid: place 1 item");
  },
};

/** On a Mac the tooltips give ⌘ for Ctrl: ⌘Z, and ⇧⌘Z for Redo. */
export const UndoAndRedoOnAMac: Story = {
  args: { steps: ["place 1 item"], mac: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const undo = canvas.getByRole("button", { name: "Undo: place 1 item" });
    await expect(await tipOf(canvasElement, undo)).toEqual({
      text: "Undo: place 1 item",
      key: "⌘Z",
    });
    await userEvent.click(undo);
    const redo = canvas.getByRole("button", { name: "Redo: place 1 item" });
    await expect(await tipOf(canvasElement, redo)).toEqual({
      text: "Redo: place 1 item",
      key: "⇧⌘Z",
    });
  },
};

/** The View tabs: Plan, Iso and Walk, the one shown filled; Fit. */
export const ViewTabs: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const views = canvas.getByRole("radiogroup", { name: "View" });
    await expect(
      within(views)
        .getAllByRole("radio")
        .map((r) => r.textContent),
    ).toEqual(["Plan", "Iso", "Walk"]);
    const tab = (name: string) => within(views).getByRole("radio", { name });
    await expect(tab("Iso")).toBeChecked();
    await userEvent.click(tab("Walk"));
    await expect(canvas.getByText("3d walk")).toBeVisible();
    await expect(tab("Walk")).toBeChecked();
    await userEvent.click(tab("Plan"));
    await expect(canvas.getByText("2d walk")).toBeVisible();
    await expect(tab("Plan")).toBeChecked();
    await userEvent.click(tab("Iso"));
    await expect(canvas.getByText("3d iso")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^Fit/ }));
    await expect(args.onFit).toHaveBeenCalledOnce();
  },
};

/** Preview hides the top bar and the view bar; its own button brings them back. */
export const Preview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /^Preview/ }));
    await expect(canvas.queryByRole("button", { name: "Nothing to undo" })).toBeNull();
    await expect(canvas.queryByRole("toolbar", { name: "View controls" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Exit preview" }));
    await expect(canvas.getByRole("button", { name: "Nothing to undo" })).toBeVisible();
    await expect(canvas.getByRole("toolbar", { name: "View controls" })).toBeVisible();
  },
};

/** Tab from Preview along the view bar: what each control's tooltip says, name then key. */
async function tooltipsInOrder(canvasElement: HTMLElement, count: number) {
  const body = within(canvasElement.ownerDocument.body);
  const said: string[] = [];
  within(canvasElement)
    .getByRole("button", { name: /^Preview/ })
    .focus();
  for (let i = 0; i < count; i++) {
    await userEvent.tab();
    const tip = await body.findByRole("tooltip");
    const key = tip.querySelector("kbd")?.textContent;
    said.push(key ? `${tip.textContent?.slice(0, -key.length)} [${key}]` : `${tip.textContent}`);
  }
  return said;
}

/**
 * The view bar by keyboard: Tab reaches every control (one of the View tabs), whose tooltip gives
 * its name and its key; Enter and Space use them.
 */
export const ViewBarByKeyboard: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(await tooltipsInOrder(canvasElement, 7)).toEqual([
      "Change view [Z]",
      "Zoom out [-]",
      "Zoom in [+]",
      "Turn left [Q]",
      "North up [N]",
      "Turn right [E]",
      "Fit: back to the default view [F]",
    ]);
    canvas.getByRole("button", { name: "Zoom in" }).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{Enter}");
    canvas.getByRole("button", { name: "Zoom out" }).focus();
    await userEvent.keyboard(" ");
    await expect(args.onZoom.mock.calls).toEqual([[1], [1], [-1]]);
  },
};

/**
 * The compass shows where north is, and follows a turn: Iso starts north up, Turn left twice
 * swings north to 90° on the right, Turn right three times to 45° on the left; a click on the
 * needle turns north up.
 */
export const CompassAfterATurn: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const north = canvas.getByRole("button", { name: "North up" });
    const needle = () => north.querySelector("[data-heading]")?.getAttribute("data-heading");
    await expect(north).toHaveAccessibleDescription("North is up");
    await expect(needle()).toBe("0");
    await userEvent.click(canvas.getByRole("button", { name: "Turn left" }));
    await expect(north).toHaveAccessibleDescription("North is 45° to the right");
    await expect(needle()).toBe("45");
    await userEvent.click(canvas.getByRole("button", { name: "Turn left" }));
    await expect(north).toHaveAccessibleDescription("North is 90° to the right");
    await expect(needle()).toBe("90");
    for (let i = 0; i < 3; i++)
      await userEvent.click(canvas.getByRole("button", { name: "Turn right" }));
    await expect(north).toHaveAccessibleDescription("North is 45° to the left");
    await userEvent.click(north);
    await expect(north).toHaveAccessibleDescription("North is up");
    await expect(needle()).toBe("0");
  },
};

/**
 * A map seen only in the plan has no View tabs: nothing to choose. It has the zoom buttons and
 * the north needle, north up, with the turn arrows greyed: the plan stays north up.
 */
export const OneView: Story = {
  args: { views: ["2d"] },
  play: async ({ canvasElement, args }) => {
    const menu = within(within(canvasElement).getByRole("toolbar", { name: "View controls" }));
    await expect(menu.queryByRole("radiogroup", { name: "View" })).toBeNull();
    await expect(menu.getByRole("button", { name: /^Fit/ })).toBeVisible();
    await expect(menu.getByRole("button", { name: "North up" })).toHaveAccessibleDescription(
      "North is up",
    );
    await expect(menu.getByRole("button", { name: "Turn left" })).toBeDisabled();
    await expect(menu.getByRole("button", { name: "Turn right" })).toBeDisabled();
    await userEvent.click(menu.getByRole("button", { name: "Zoom out" }));
    await expect(args.onZoom).toHaveBeenCalledWith(-1);
  },
};

/** A problem's colour on a float in the theme the story wears, as the browser computes it. */
function alertOnFloat(el: HTMLElement): string {
  const probe = el.ownerDocument.createElement("span");
  probe.style.color = "var(--alert-on-float)";
  el.appendChild(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  return colour;
}

/** A colour the browser computed, `rgb(239, 233, 212)`, as `#efe9d4`. */
const hex = (rgb: string) =>
  `#${(rgb.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map((n) => Number(n).toString(16).padStart(2, "0"))
    .join("")}`;

/** How far a pill's words stand out from the pill, as the browser draws them. */
function wordsContrast(el: HTMLElement): number | null {
  const style = getComputedStyle(el);
  return contrastRatio(hex(style.color), hex(style.backgroundColor));
}

/**
 * The save pill in its three states: "Saved" (its detail line "Saved on this device just now"),
 * "Saving…" with its turning icon, and "Not saved" in the alert colour, readable on the pill
 * (4.5 : 1), which tries again on a click; a click on the others does nothing. Screen readers hear
 * the state as it changes.
 */
export const SavePill: StoryObj<typeof SaveStatus> = {
  render: (args) => (
    <div style={{ display: "flex", gap: 12 }}>
      <SaveStatus state="saved" where="on this device" onRetry={args.onRetry} />
      <SaveStatus state="saving" where="on this device" onRetry={args.onRetry} />
      <SaveStatus state="failed" where="on this device" onRetry={args.onRetry} />
    </div>
  ),
  args: { onRetry: fn() } as never,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const onRetry = (args as unknown as { onRetry: () => void }).onRetry;
    const saved = canvas.getByRole("button", { name: "Saved" });
    const saving = canvas.getByRole("button", { name: "Saving…" });
    const failed = canvas.getByRole("button", { name: "Not saved" });
    await expect(saved).toHaveAccessibleDescription("Saved on this device just now");
    await expect(saving).toHaveAccessibleDescription("Saving your changes…");
    await expect(failed).toHaveAccessibleDescription("Couldn't save. Click to try again");
    for (const [pill, words] of [
      [saved, "Saved"],
      [saving, "Saving…"],
      [failed, "Not saved"],
    ] as const) {
      await expect(pill).toHaveTextContent(words);
      await expect(within(pill).getByRole("status")).toHaveTextContent(words);
    }
    // Saving… turns its icon (stories turn motion off, so the state that turns it is checked).
    await expect(saving).toHaveAttribute("data-state", "saving");
    await expect(getComputedStyle(failed).color).toBe(alertOnFloat(failed));
    await expect(getComputedStyle(saved).color).not.toBe(alertOnFloat(saved));
    await expect(wordsContrast(failed)).toBeGreaterThanOrEqual(4.5);
    await userEvent.click(saved);
    await userEvent.click(saving);
    await expect(onRetry).not.toHaveBeenCalled();
    await userEvent.click(failed);
    await expect(onRetry).toHaveBeenCalledOnce();
    // The detail line shows on hover, under the pill.
    await userEvent.hover(saved);
    const tip = await within(canvasElement.ownerDocument.body).findByRole("tooltip");
    await expect(tip).toHaveTextContent("Saved on this device just now");
    await expect(tip.getBoundingClientRect().top).toBeGreaterThan(
      saved.getBoundingClientRect().bottom,
    );
    await userEvent.unhover(saved);
  },
};

/** The same in dark: "Not saved" stays readable on the pill. */
export const SavePillDark: StoryObj<typeof SaveStatus> = { ...SavePill, globals: { mode: "dark" } };

/**
 * On a phone: a square chip, the icon over a short word ("Saved", "Saving", "Retry"); "Retry"
 * says "Tap to try again", and a tap on the others shows their detail line.
 */
export const SavePillPhone: StoryObj<typeof SaveStatus> = {
  render: (args) => (
    <div style={{ display: "flex", gap: 12, justifyContent: "flex-end" }}>
      <SaveStatus compact state="saved" where="on this device" onRetry={args.onRetry} />
      <SaveStatus compact state="saving" where="on this device" onRetry={args.onRetry} />
      <SaveStatus compact state="failed" where="on this device" onRetry={args.onRetry} />
    </div>
  ),
  args: { onRetry: fn() } as never,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const onRetry = (args as unknown as { onRetry: () => void }).onRetry;
    const saved = canvas.getByRole("button", { name: "Saved" });
    await expect(canvas.getByRole("button", { name: "Saving" })).toHaveTextContent("Saving");
    const retry = canvas.getByRole("button", { name: "Retry" });
    await expect(retry).toHaveAccessibleDescription("Couldn't save. Tap to try again");
    await expect(saved.getBoundingClientRect().width).toBe(saved.getBoundingClientRect().height);
    const finger = userEvent.setup();
    await finger.pointer({ keys: "[TouchA]", target: saved });
    const tip = await within(canvasElement.ownerDocument.body).findByRole("tooltip");
    await expect(tip).toHaveTextContent("Saved on this device just now");
    await finger.pointer({ keys: "[TouchA]", target: retry });
    await expect(onRetry).toHaveBeenCalledOnce();
  },
};
