// The planner on a phone (docs/planner/screen.md, Phone), with made-up modes, layer rows and time
// stops, driven by the planner's reducer, on a phone's screen: 390 × 844, and 844 × 390 held
// sideways. Play steps check each part of it. The top bar: the Menu and the game picker pinned on
// the left, the rest in a row that scrolls sideways, the tools and select first. Each item works
// as on the rail: a tap uses it or opens its flyout under the bar, a long press shows its name and
// letting go then does not use it. The toolbox is a sheet whose top line reads the mode's name and
// the tool in hand; a tap or a drag on the line opens or closes it. The mode buttons ride above
// the sheet on the left and the FPS pill on the right; Undo, Redo and the save status sit under
// the viewport menu (beside it, sideways). The page never scrolls.

import { GamePicker, type GameChoice } from "@glade/ui";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useReducer } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import { MainMenu } from "./main-menu";
import type { ModeDef } from "./mode-buttons";
import { PlannerLayout } from "./planner-layout";
import { TopBar } from "./rail";
import {
  initialPlanner,
  plannerReducer,
  toolInHandName,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
} from "./state";
import type { TimeStop } from "./time";
import { Toolbox } from "./toolbox";
import { SaveStatus, ViewportHud } from "./viewport-hud";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things" },
  { id: "draw", label: "Draw", icon: "pencil", tip: "Draw mode: draw lines" },
  { id: "dig", label: "Dig", icon: "layers", tip: "Dig mode: shape the ground" },
];

const ROWS: LayerRow[] = [
  { id: "houses", label: "Houses", icon: "home", layers: ["things"] },
  { id: "notes", label: "Notes", icon: "pencil", layers: ["notes"] },
  { id: "grid", label: "Grid", icon: "grid", layers: [], host: "grid" },
  { id: "area", label: "Area", icon: "layers", layers: [], host: "area" },
];

const STOPS: TimeStop[] = [
  { label: "Early", hour: 7, sky: "#e39aac", icon: "sunrise" },
  { label: "Noon", hour: 12, sky: "#69d2ff", icon: "sun" },
  { label: "Late", hour: 16.5, sky: "#efc05a", icon: "sunset" },
  { label: "Dark", hour: 21, sky: "#10283b", icon: "moon" },
];

const GAMES: GameChoice[] = [
  { id: "made-up", title: "Made-up game", ready: true, logo: "globe" },
  { id: "later", title: "Later game", ready: false },
];

/** A phone, upright and held sideways, as Storybook's viewports (the story tests use them). */
const PHONE_VIEWPORTS = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
  sideways: {
    name: "Phone sideways, 844 × 390",
    styles: { width: "844px", height: "390px" },
    type: "mobile",
  },
} as const;

/** A made-up map: a blue field with the phone's controls over it. */
function PhoneMap(props: {
  state: PlannerState;
  dispatch: (action: PlannerAction) => void;
  onFit: () => void;
}) {
  return (
    <div
      data-testid="map"
      style={{ position: "relative", width: "100%", height: "100%", background: "#0c6d8f" }}
    >
      <ViewportHud
        phone
        state={props.state}
        dispatch={props.dispatch}
        modes={MODES}
        views={["2d", "3d"]}
        onFit={props.onFit}
        onZoom={() => {}}
        onTurn={() => {}}
        onNorthUp={() => {}}
        heading={0}
        fps={60}
        coords={null}
        saveStatus={<SaveStatus compact state="saved" where="on this device" onRetry={() => {}} />}
      />
    </div>
  );
}

function PhonePlanner(props: { onClear: () => void; onFit: () => void }) {
  const [state, dispatch] = useReducer(
    plannerReducer,
    { mode: MODES[0].id, view: "2d" },
    initialPlanner,
  );
  const mode = MODES.find((m) => m.id === state.mode);
  return (
    <PlannerLayout
      phone
      preview={state.preview}
      sheetOpen={state.sheetOpen}
      bar={
        <TopBar
          state={state}
          dispatch={dispatch}
          menu={
            <MainMenu
              mapName="A made-up map"
              placement="bottom start"
              onHome={() => {}}
              onSettings={() => {}}
            />
          }
          picker={
            <GamePicker
              games={GAMES}
              current="made-up"
              compact
              placement="bottom start"
              onPick={() => {}}
            />
          }
          layers={ROWS}
          time={{ stops: STOPS, hasSnow: true }}
          onClearSelection={props.onClear}
        />
      }
      viewport={<PhoneMap state={state} dispatch={dispatch} onFit={props.onFit} />}
      toolbox={
        <Toolbox
          mode={mode}
          sheet={{
            open: state.sheetOpen,
            onOpenChange: (open) => dispatch({ type: "sheet", open }),
            detail: toolInHandName(state),
          }}
        />
      }
    />
  );
}

const meta = {
  title: "Glade/Planner/Phone",
  component: PhonePlanner,
  args: { onClear: fn(), onFit: fn() },
  parameters: { frame: false, layout: "fullscreen", viewport: { options: PHONE_VIEWPORTS } },
  globals: { viewport: { value: "phone", isRotated: false } },
} satisfies Meta<typeof PhonePlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Held sideways: 844 × 390. */
const SIDEWAYS = { viewport: { value: "sideways", isRotated: false } };

/** One interface pixel where `el` is (the theme root's --u), in CSS pixels. */
const unit = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--u")) || 1;

const box = (el: Element) => el.getBoundingClientRect();

const bodyOf = (el: HTMLElement) => within(el.ownerDocument.body);

/** The page is exactly the screen: nothing to scroll, either way. */
async function pageDoesNotScroll(canvasElement: HTMLElement) {
  const doc = canvasElement.ownerDocument;
  const win = doc.defaultView as Window;
  await expect(doc.documentElement.scrollHeight).toBeLessThanOrEqual(win.innerHeight);
  await expect(doc.documentElement.scrollWidth).toBeLessThanOrEqual(win.innerWidth);
  win.scrollTo(40, 40);
  await expect([win.scrollX, win.scrollY]).toEqual([0, 0]);
}

function parts(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const bar = canvas.getByRole("navigation", { name: "Planner controls" });
  const strip = bar.querySelector(".glade-bar-strip") as HTMLElement;
  const pinned = bar.querySelector(".glade-bar-pinned") as HTMLElement;
  const sheet = canvas.getByRole("region", { name: "Toolbox" });
  const line = within(sheet).getByRole("button");
  return { canvas, bar, strip, pinned, sheet, line };
}

/** A finger pressing `el`, held for `ms`, then lifted, with the click a browser may send after. */
async function press(el: HTMLElement, ms: number) {
  const r = box(el);
  const at = {
    pointerId: 7,
    pointerType: "touch",
    isPrimary: true,
    // A real finger has a size and a pressure: React Aria takes one without for a screen reader.
    width: 20,
    height: 20,
    pressure: 0.5,
    button: 0,
    clientX: r.left + r.width / 2,
    clientY: r.top + r.height / 2,
  };
  await fireEvent.pointerDown(el, { ...at, buttons: 1 });
  await new Promise((done) => setTimeout(done, ms));
  await fireEvent.pointerUp(el, { ...at, buttons: 0 });
  await fireEvent.click(el, { clientX: at.clientX, clientY: at.clientY });
}

/** The top bar, Menu and game picker pinned on the left, then the tools and select. */
async function topBarParts(canvasElement: HTMLElement) {
  const { canvas, bar, strip, pinned } = parts(canvasElement);
  const u = unit(bar);
  await expect(box(bar).top).toBe(0);
  await expect(box(bar).height).toBeCloseTo(64 * u, 0);
  await expect(canvas.queryByRole("complementary")).toBeNull();
  await expect(canvas.queryByRole("button", { name: "Expand panel" })).toBeNull();
  // Pinned: the Menu, then the game picker.
  const pinnedNames = within(pinned)
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label"));
  await expect(pinnedNames).toEqual(["Menu, not logged in", "Game: Made-up game. Switch game"]);
  // The row: the tools button first, then select, clear, the ruler, the time, snow, the layers.
  const names = within(strip)
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label"));
  await expect(names).toEqual([
    "Pointer: tap to swap",
    "Select: Rectangle select, set",
    "Clear selection",
    "Ruler",
    "Time of day: Noon",
    "Snow",
    "Houses",
    "Notes",
    "Grid",
    "Area (tick Always on to use)",
    "Always on: Area",
    "Always on: Grid",
  ]);
  // The tools and select show without scrolling.
  const win = canvasElement.ownerDocument.defaultView as Window;
  for (const name of names.slice(0, 2)) {
    const r = box(within(strip).getByRole("button", { name: name as string }));
    await expect(r.left).toBeGreaterThanOrEqual(box(strip).left);
    await expect(r.right).toBeLessThanOrEqual(win.innerWidth);
  }
  return { bar, strip, pinned };
}

/**
 * Under 900 px wide: the top bar in place of the side panel, 64 interface pixels tall. The Menu
 * and the game picker stay pinned on the left; the rest scrolls sideways, the tools and select
 * first, a fade on the right edge while there is more.
 */
export const TopBarOnAPhone: Story = {
  play: async ({ canvasElement }) => {
    const { strip, pinned } = await topBarParts(canvasElement);
    await expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth);
    await waitFor(() => expect(strip).toHaveAttribute("data-more"));
    const menuAt = box(within(pinned).getAllByRole("button")[0]).left;
    const tools = within(strip).getByRole("button", { name: "Pointer: tap to swap" });
    const toolsAt = box(tools).left;
    strip.scrollTo({ left: strip.scrollWidth });
    await waitFor(() => expect(strip).not.toHaveAttribute("data-more"));
    // The row moved; the pinned part did not.
    await expect(box(tools).left).toBeLessThan(toolsAt);
    await expect(box(within(pinned).getAllByRole("button")[0]).left).toBe(menuAt);
    await expect(
      box(within(strip).getByRole("button", { name: "Always on: Grid" })).right,
    ).toBeLessThanOrEqual(box(strip).right);
    await pageDoesNotScroll(canvasElement);
  },
};

/** Under 500 px tall (a phone held sideways), the same top bar. */
export const TopBarSideways: Story = {
  globals: SIDEWAYS,
  play: async ({ canvasElement }) => {
    const win = canvasElement.ownerDocument.defaultView as Window;
    await expect([win.innerWidth, win.innerHeight]).toEqual([844, 390]);
    await topBarParts(canvasElement);
    await pageDoesNotScroll(canvasElement);
  },
};

/**
 * Each item works as on the rail. A tap swaps the Camera and the Pointer; a tap on select takes
 * the tool and opens its flyout under the bar, where a tap on a tool takes it and closes the
 * flyout. Clear, the ruler, snow and the layers work at a tap; the time opens its slider under
 * the bar, and a tap outside closes it.
 */
export const TapUsesOrOpensItsFlyout: Story = {
  play: async ({ canvasElement, args }) => {
    const { canvas, bar, strip } = parts(canvasElement);
    const item = (name: string | RegExp) => within(strip).getByRole("button", { name });
    const body = bodyOf(canvasElement);

    await userEvent.click(item("Pointer: tap to swap"));
    await expect(item("Camera: tap to swap")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(item("Camera: tap to swap"));
    await expect(item("Pointer: tap to swap")).toBeVisible();

    // Select: the tool, and its flyout under the bar.
    await userEvent.click(item("Select: Rectangle select, set"));
    await expect(item("Select: Rectangle select, set")).toHaveAttribute("aria-pressed", "true");
    await expect(item("Pointer: tap to swap")).toHaveAttribute("aria-pressed", "false");
    const flyout = await body.findByRole("group", { name: "Selection options" });
    await expect(box(flyout).top).toBeGreaterThanOrEqual(box(bar).bottom);
    // After a tap the phone says the finger left; only a mouse leaving closes a flyout.
    const anchor = item("Select: Rectangle select, set").closest(".glade-flyout-anchor");
    const away = { relatedTarget: canvas.getByTestId("map") };
    await fireEvent.pointerOut(anchor as Element, { ...away, pointerType: "touch" });
    await fireEvent.mouseOut(anchor as Element, away);
    await new Promise((done) => setTimeout(done, 400));
    await expect(body.getByRole("group", { name: "Selection options" })).toBeVisible();
    const tools = within(flyout).getByRole("radiogroup", { name: "Selection tool" });
    await expect(within(tools).getAllByRole("radio")).toHaveLength(4);
    await expect(
      within(within(flyout).getByRole("radiogroup", { name: "Selection mode" })).getAllByRole(
        "radio",
      ),
    ).toHaveLength(3);
    await userEvent.click(within(tools).getByRole("radio", { name: "Lasso" }));
    await waitFor(() =>
      expect(body.queryByRole("group", { name: "Selection options" })).toBeNull(),
    );
    await expect(item("Select: Lasso, set")).toHaveAttribute("aria-pressed", "true");

    // Clear, the ruler, snow and a layer: a tap uses each.
    await userEvent.click(item("Clear selection"));
    await expect(args.onClear).toHaveBeenCalledTimes(1);
    await userEvent.click(item("Ruler"));
    await expect(item("Ruler")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(item("Snow"));
    await expect(item("Snow")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(item("Houses"));
    await expect(item("Houses")).toHaveAttribute("aria-pressed", "false");

    // The time: its slider under the bar; a tap on the map closes it.
    await userEvent.click(item("Time of day: Noon"));
    const time = await body.findByRole("group", { name: "Time of day" });
    await expect(box(time).top).toBeGreaterThanOrEqual(box(bar).bottom);
    await expect(within(time).getByRole("slider")).toBeVisible();
    await userEvent.click(canvas.getByTestId("map"));
    await waitFor(() => expect(body.queryByRole("group", { name: "Time of day" })).toBeNull());
  },
};

/**
 * A long press shows an item's name under it, and letting go does not use it; a short tap still
 * does. The pinned Menu and game picker show their names too.
 */
export const LongPressShowsTheName: Story = {
  play: async ({ canvasElement }) => {
    const { strip, pinned } = parts(canvasElement);
    const body = bodyOf(canvasElement);
    const ruler = within(strip).getByRole("button", { name: "Ruler" });

    await press(ruler, 700);
    const tip = await body.findByRole("tooltip");
    await expect(tip).toHaveTextContent(/^Ruler/);
    await expect(box(tip).top).toBeGreaterThanOrEqual(box(ruler).bottom);
    await expect(ruler).toHaveAttribute("aria-pressed", "false");
    // It goes again a moment later.
    await waitFor(() => expect(body.queryByRole("tooltip")).toBeNull(), { timeout: 3000 });

    // A short tap uses it.
    await press(ruler, 50);
    await expect(ruler).toHaveAttribute("aria-pressed", "true");

    // The tools button: named, not swapped.
    const tools = within(strip).getByRole("button", { name: "Pointer: tap to swap" });
    await press(tools, 700);
    await expect(await body.findByRole("tooltip")).toHaveTextContent("Pointer: tap to swap");
    await expect(tools).toHaveAccessibleName("Pointer: tap to swap");

    // The game picker names its game; its menu stays shut.
    const picker = within(pinned).getByRole("button", { name: /^Game: / });
    await press(picker, 700);
    await waitFor(() =>
      expect(body.getAllByRole("tooltip").some((t) => t.textContent === "Made-up game")).toBe(true),
    );
    await expect(body.queryByRole("menu")).toBeNull();
  },
};

/**
 * The toolbox is a sheet over the bottom of the map. Its top line reads the mode's name and the
 * tool in hand; a tap on it closes the sheet to that line and opens it again; so does a drag,
 * down to close and up to open. A slight wobble is still a tap.
 */
export const SheetOpensAndCloses: Story = {
  play: async ({ canvasElement }) => {
    const { canvas, sheet, line, strip } = parts(canvasElement);
    const u = unit(sheet);
    const win = canvasElement.ownerDocument.defaultView as Window;
    await expect(within(sheet).getByRole("heading", { level: 2 })).toContainElement(line);
    await expect(line).toHaveAccessibleName("Build Pointer");
    await expect(line).toHaveAttribute("aria-expanded", "true");
    await expect(box(sheet).bottom).toBeCloseTo(win.innerHeight, 0);
    await expect(box(sheet).height).toBeCloseTo(200 * u, 0);

    // A tap closes it to its top line, and opens it again.
    await userEvent.click(line);
    await expect(line).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(box(sheet).height).toBeLessThan(80 * u));
    await expect(box(sheet).bottom).toBeCloseTo(win.innerHeight, 0);
    await userEvent.click(line);
    await expect(line).toHaveAttribute("aria-expanded", "true");
    await expect(box(sheet).height).toBeCloseTo(200 * u, 0);

    // A drag: down closes, up opens.
    const drag = async (dy: number) => {
      const r = box(line);
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const p = { pointerId: 3, pointerType: "touch", isPrimary: true, button: 0, clientX: x };
      await fireEvent.pointerDown(line, { ...p, clientY: y, buttons: 1 });
      await fireEvent.pointerMove(line, { ...p, clientY: y + dy / 2, buttons: 1 });
      await fireEvent.pointerMove(line, { ...p, clientY: y + dy, buttons: 1 });
      await fireEvent.pointerUp(line, { ...p, clientY: y + dy, buttons: 0 });
      await fireEvent.click(line);
    };
    await drag(80);
    await expect(line).toHaveAttribute("aria-expanded", "false");
    await drag(-80);
    await expect(line).toHaveAttribute("aria-expanded", "true");
    // A drag the wrong way leaves it as it is.
    await drag(-80);
    await expect(line).toHaveAttribute("aria-expanded", "true");
    // A wobble smaller than a drag is a tap.
    await drag(4);
    await expect(line).toHaveAttribute("aria-expanded", "false");

    // By keyboard: Enter on the line.
    line.focus();
    await userEvent.keyboard("{Enter}");
    await expect(line).toHaveAttribute("aria-expanded", "true");

    // It follows the mode and the tool in hand.
    await userEvent.click(canvas.getByRole("button", { name: "Dig mode" }));
    await expect(line).toHaveAccessibleName("Dig Pointer");
    await userEvent.click(within(strip).getByRole("button", { name: "Pointer: tap to swap" }));
    await expect(line).toHaveAccessibleName("Dig Camera");
    await pageDoesNotScroll(canvasElement);
  },
};

/**
 * The controls over the map on a phone. The mode buttons ride just above the sheet on the left
 * and the FPS pill on the right, and follow it down when it closes. Undo, Redo and the save
 * status sit under the viewport menu, on the right. Nothing covers anything else.
 */
async function controlsRideOnTheSheet(canvasElement: HTMLElement, sideways: boolean) {
  const { canvas, sheet, line } = parts(canvasElement);
  const u = unit(sheet);
  const win = canvasElement.ownerDocument.defaultView as Window;
  const modes = canvas.getByRole("toolbar", { name: "Viewport mode" });
  const fps = canvas.getByText("60 FPS");
  const menu = canvas.getByRole("toolbar", { name: "Viewport menu" });
  const undo = canvas.getByRole("button", { name: "Nothing to undo" });
  const redo = canvas.getByRole("button", { name: "Nothing to redo" });
  const save = canvas.getByRole("button", { name: "Saved" });
  await expect(save).toBeVisible();
  await expect(save).toHaveTextContent(/^Saved/);

  const check = async () => {
    const top = box(sheet).top;
    // Just above the sheet: modes on the left, the FPS pill on the right.
    for (const el of [modes, fps]) {
      await expect(box(el).bottom).toBeLessThanOrEqual(top);
      await expect(box(el).bottom).toBeGreaterThan(top - 20 * u);
    }
    await expect(box(modes).left).toBeLessThan(20 * u);
    await expect(win.innerWidth - box(fps).right).toBeLessThan(20 * u);
    // The menu and the history on the right, clear of the pill and the sheet.
    for (const el of [menu, undo, redo, save]) {
      await expect(box(el).bottom).toBeLessThanOrEqual(box(fps).top);
      await expect(win.innerWidth - box(el).right).toBeLessThan((sideways ? 160 : 80) * u);
      await expect(box(el).left).toBeGreaterThan(box(modes).right);
    }
    await expect(box(undo).top).toBeLessThan(box(redo).top);
    await expect(box(redo).top).toBeLessThan(box(save).top);
    if (sideways) {
      // Too short for one column: the history stands beside the menu, on its left.
      await expect(box(undo).right).toBeLessThanOrEqual(box(menu).left);
    } else {
      // Under the viewport menu.
      await expect(box(undo).top).toBeGreaterThanOrEqual(box(menu).bottom);
    }
  };
  // The layout tells the controls the sheet's height once it has measured it: on a cold page the
  // play steps can start before that.
  await waitFor(check);
  const modesAt = box(modes).bottom;
  await userEvent.click(line);
  await expect(line).toHaveAttribute("aria-expanded", "false");
  await waitFor(() => expect(box(modes).bottom).toBeGreaterThan(modesAt));
  await check();
  await pageDoesNotScroll(canvasElement);
  return { menu };
}

/** Upright, 390 × 844. */
export const ControlsRideOnTheSheet: Story = {
  play: async ({ canvasElement }) => {
    await controlsRideOnTheSheet(canvasElement, false);
  },
};

/**
 * Sideways, 844 × 390. The viewport menu is taller than the room above the open sheet: it
 * scrolls in its card, and every control in it can still be reached.
 */
export const ControlsSideways: Story = {
  globals: SIDEWAYS,
  play: async ({ canvasElement, args }) => {
    const { menu } = await controlsRideOnTheSheet(canvasElement, true);
    const { line } = parts(canvasElement);
    await userEvent.click(line);
    await expect(line).toHaveAttribute("aria-expanded", "true");
    await expect(menu.scrollHeight).toBeGreaterThan(menu.clientHeight);
    const fit = within(menu).getByRole("button", { name: "Fit: back to the default view" });
    fit.scrollIntoView({ block: "nearest" });
    await userEvent.click(fit);
    await expect(args.onFit).toHaveBeenCalledTimes(1);
    await pageDoesNotScroll(canvasElement);
  },
};
