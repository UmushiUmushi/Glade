// The problems chip over a plain backdrop, in the top bar right of Undo and Redo (on a phone, at the
// map's top right, left of the viewport menu), fed made-up refusals, on a clock the play steps move by hand. Play steps check the chip
// (hidden with no message, then the alert disc and the count), a new message widening it with its
// title and closing by itself after 4 seconds, the pointer and the keyboard holding it, a repeat
// counting up ("×3"), at most 6 messages, the tray (by a click and by F8, Details, Dismiss, Dismiss
// all, the X and Esc), what screen readers hear, and that nothing counts down. "On a phone" puts it
// in the phone's places.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useReducer, useRef } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { keyAction } from "./keys";
import {
  MESSAGE_SHOW_MS,
  NO_PROBLEMS,
  problemsReducer,
  type RuleTextTable,
  type Timers,
} from "./problems";
import { ProblemsChip, type ProblemsChipHandle } from "./problems-chip";
import { initialPlanner, plannerReducer } from "./state";
import { StudioTopBar, type StudioTopBarProps } from "./studio-top-bar";
import { ViewportHud } from "./viewport-hud";
import "./studio.css";

const TEXT: RuleTextTable = {
  A1: {
    title: "Things overlap",
    explanation: "Two things can't share the same space.",
    fix: "Move one of them.",
  },
  A2: { title: "Too steep", explanation: "Ground may rise 3 levels at most.", fix: "Add a step." },
  B1: { title: "Off the map", explanation: "Things stay on the map.", fix: "Move it inland." },
  B2: { title: "Needs flat ground", explanation: "It stands on flat ground.", fix: "Level it." },
  B3: { title: "Too close to the edge", explanation: "Paths stay a tile in.", fix: "Move it." },
  B4: { title: "Path can't go here", explanation: "Paths stay on flat ground.", fix: "Move it." },
  B5: { title: "Tree needs space", explanation: "Trees keep a tile free.", fix: "Leave a gap." },
};

/** A clock the play steps move by hand: timers run when `advance` passes their time. */
function handClock() {
  let now = 0;
  let next = 1;
  const waiting = new Map<number, { at: number; run: () => void }>();
  const timers: Timers = {
    set: (run, ms) => {
      waiting.set(next, { at: now + ms, run });
      return next++;
    },
    clear: (handle) => waiting.delete(handle as number),
    now: () => now,
  };
  return {
    timers,
    advance(ms: number) {
      now += ms;
      for (const [id, t] of [...waiting].sort((a, b) => a[1].at - b[1].at)) {
        if (t.at > now) continue;
        waiting.delete(id);
        t.run();
      }
    },
  };
}

/** The story's clock and its way to refuse, for the play steps. */
const driver = { clock: handClock(), refuse: (_rules: string[]) => {} };

/** The top bar, as the Studio layout floats it: Undo, Redo, the chip and Preview. */
function TopBar(props: Pick<StudioTopBarProps, "state" | "dispatch" | "problems">) {
  return (
    <nav className="glade-studio-card glade-studio-bar" aria-label="Planner controls">
      <StudioTopBar {...props} menu={null} picker={null} mapName="Map" modes={[]} />
    </nav>
  );
}

function Corner(props: { phone?: boolean }) {
  const [problems, dispatch] = useReducer(problemsReducer, NO_PROBLEMS);
  const [state, plan] = useReducer(plannerReducer, { mode: "", view: "2d" }, initialPlanner);
  const chip = useRef<ProblemsChipHandle>(null);
  useEffect(() => {
    driver.refuse = (rules) => dispatch({ type: "refused", rules, text: TEXT });
  }, []);
  // F8, as the planner page hears it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = keyAction({ key: e.key }, state, { modes: [], views: ["2d"] });
      if (key?.type === "problems") chip.current?.openAtNewest();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);
  const problemsChip = (
    <ProblemsChip
      ref={chip}
      problems={problems}
      onDismiss={(ruleId) => dispatch({ type: "dismiss", ruleId })}
      onDismissAll={() => dispatch({ type: "dismiss-all" })}
      phone={props.phone}
      timers={driver.clock.timers}
    />
  );
  return (
    <div
      className="glade-hud-root"
      style={{
        position: "relative",
        width: props.phone ? 390 : 900,
        height: props.phone ? 640 : 560,
        overflow: "hidden",
        containerType: "inline-size",
        background: "linear-gradient(160deg, #a4c148, #6f9a3a)",
        borderRadius: 16,
      }}
    >
      {!props.phone && <TopBar state={state} dispatch={plan} problems={problemsChip} />}
      <ViewportHud
        state={state}
        dispatch={plan}
        modes={[]}
        views={["2d"]}
        onFit={() => {}}
        onZoom={() => {}}
        onTurn={() => {}}
        onNorthUp={() => {}}
        heading={0}
        fps={null}
        coords={null}
        phone={props.phone}
        problems={props.phone ? problemsChip : undefined}
      />
    </div>
  );
}

const meta = {
  title: "Glade/Planner/Problems chip",
  component: Corner,
  args: { phone: false },
  beforeEach: () => {
    driver.clock = handClock();
  },
} satisfies Meta<typeof Corner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The chip, once there is a message: its name is what screen readers hear. */
const chipOf = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("button", { name: /messages?\. (Show|Hide) details$/ });

const showing = (chip: HTMLElement) => chip.hasAttribute("data-showing");

/** The chip's own live region: Undo and Redo over the map have theirs too. */
const status = (canvasElement: HTMLElement) => {
  const problems = canvasElement.querySelector<HTMLElement>(".glade-problems");
  if (!problems) throw new Error("no problems chip");
  return within(problems).getByRole("status");
};

const trayOf = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("dialog", { name: "Problems" });

/** The tray's messages, as they read on screen: "Things overlap×3". */
const messageNames = (tray: HTMLElement) =>
  within(tray)
    .getAllByRole("listitem")
    .map((li) =>
      [...(li.querySelector(".glade-problems-name")?.childNodes ?? [])]
        .filter((n) => !(n instanceof Element && n.classList.contains("glade-visually-hidden")))
        .map((n) => n.textContent)
        .join(""),
    );

const refuse = async (...rules: string[]) => {
  driver.refuse(rules);
  await Promise.resolve();
};

/**
 * A refusal: the chip appears, widened with the title, and is read out; it closes by itself after
 * 4 seconds, not before, and the pointer or the keyboard on it hold it. A repeat counts up and
 * shows again; nothing counts down anywhere.
 */
export const NewMessage: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /details$/ })).toBeNull();

    await refuse("A1");
    const chip = await chipOf(canvasElement);
    await waitFor(() =>
      expect(chip).toHaveAccessibleName("New: Things overlap. 1 message. Show details"),
    );
    await expect(chip).toHaveTextContent("Things overlap1");
    await expect(showing(chip)).toBe(true);
    await waitFor(() =>
      expect(status(canvasElement)).toHaveTextContent("New: Things overlap. 1 message."),
    );
    // The chip is in the top bar, right of Redo and left of Preview.
    const bar = canvas.getByRole("navigation", { name: "Planner controls" });
    await expect(bar).toContainElement(chip);
    const redo = canvas.getByRole("button", { name: "Nothing to redo" });
    const preview = canvas.getByRole("button", { name: /^Preview/ });
    await expect(chip.getBoundingClientRect().left).toBeGreaterThan(
      redo.getBoundingClientRect().right,
    );
    await expect(chip.getBoundingClientRect().right).toBeLessThan(
      preview.getBoundingClientRect().left,
    );

    // It closes by itself after 4 seconds, not before.
    driver.clock.advance(MESSAGE_SHOW_MS - 100);
    await expect(showing(chip)).toBe(true);
    driver.clock.advance(100);
    await waitFor(() => expect(showing(chip)).toBe(false));
    await expect(chip).toHaveAccessibleName("1 message. Show details");

    // The pointer on it holds it: 20 seconds later it still shows; once the pointer has left,
    // what was left runs on.
    await refuse("A1");
    await waitFor(() => expect(showing(chip)).toBe(true));
    await waitFor(() =>
      expect(status(canvasElement)).toHaveTextContent("New: Things overlap, 2 times. 1 message."),
    );
    driver.clock.advance(1000);
    await userEvent.hover(chip);
    driver.clock.advance(20_000);
    await expect(showing(chip)).toBe(true);
    await userEvent.unhover(chip);
    driver.clock.advance(2900);
    await expect(showing(chip)).toBe(true);
    driver.clock.advance(100);
    await waitFor(() => expect(showing(chip)).toBe(false));

    // The keyboard on it holds it too.
    await refuse("A2");
    await waitFor(() =>
      expect(chip).toHaveAccessibleName("New: Too steep. 2 messages. Show details"),
    );
    chip.focus();
    await fireEvent.keyDown(chip, { key: "Shift" });
    driver.clock.advance(20_000);
    await expect(showing(chip)).toBe(true);
    chip.blur();
    driver.clock.advance(MESSAGE_SHOW_MS);
    await waitFor(() => expect(showing(chip)).toBe(false));

    // Nothing counts down: no bar, no timer, no number but the count.
    const tray = await (async () => {
      await userEvent.click(chip);
      return trayOf(canvasElement);
    })();
    await expect(canvasElement.querySelector('[role="progressbar"], [role="timer"]')).toBeNull();
    await expect(messageNames(tray)).toEqual(["Too steep", "Things overlap×2"]);
  },
};

/** Details opens the explanation and the fix tip under the title, and closes them again. */
async function opensDetails(message: HTMLElement) {
  const details = within(message).getByRole("button", { name: "Details" });
  await expect(details).toHaveAttribute("aria-expanded", "false");
  await userEvent.click(details);
  await expect(details).toHaveAttribute("aria-expanded", "true");
  await expect(message).toHaveTextContent(
    "Two things can't share the same space. Move one of them.",
  );
  await userEvent.click(details);
  await expect(message).not.toHaveTextContent("Move one of them.");
}

/**
 * The tray: a click on the chip drops it down, sun yellow while it is open; each message has
 * Details (the explanation and the fix tip) and Dismiss; the same rule again counts up; at most 6
 * are kept; the X closes it, and F8 opens it again at the newest message; Esc closes it; Dismiss
 * all clears it and the chip goes.
 */
export const Tray: Story = {
  play: async ({ canvasElement }) => {
    await refuse("A1");
    await refuse("A2");
    await refuse("A1");
    await refuse("A1");
    const chip = await chipOf(canvasElement);
    await expect(chip).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(chip);
    const tray = await trayOf(canvasElement);
    await expect(chip).toHaveAttribute("aria-expanded", "true");
    await expect(chip).toHaveAccessibleName("2 messages. Hide details");
    await expect(showing(chip)).toBe(false);
    await expect(within(tray).getByText("Problems")).toBeVisible();
    await expect(within(tray).getByRole("button", { name: "Dismiss all" })).toBeVisible();
    await expect(within(tray).getByRole("button", { name: "Close" })).toBeVisible();
    // It drops under the top bar, its right edge under the chip's.
    const bar = within(canvasElement).getByRole("navigation", { name: "Planner controls" });
    await expect(tray.getBoundingClientRect().top).toBeGreaterThan(
      bar.getBoundingClientRect().bottom,
    );

    // The newest first, the repeat counted up.
    await expect(messageNames(tray)).toEqual(["Things overlap×3", "Too steep"]);
    const [first] = within(tray).getAllByRole("listitem");
    await expect(first).toHaveAccessibleName("Things overlap, 3 times");

    await opensDetails(first);

    // Seven rules: the oldest goes, six stay.
    await refuse("B1");
    await refuse("B2");
    await refuse("B3");
    await refuse("B4");
    await refuse("B5");
    await waitFor(() => expect(within(tray).getAllByRole("listitem")).toHaveLength(6));
    await expect(messageNames(tray)).toEqual([
      "Tree needs space",
      "Path can't go here",
      "Too close to the edge",
      "Needs flat ground",
      "Off the map",
      "Things overlap×3",
    ]);
    await expect(chip).toHaveTextContent("6");

    // Dismiss takes one away.
    const offMap = within(tray).getAllByRole("listitem")[4];
    await userEvent.click(within(offMap).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(within(tray).getAllByRole("listitem")).toHaveLength(5));
    await expect(messageNames(tray)).not.toContain("Off the map");

    // The X closes the tray and gives the keyboard back to the chip.
    await userEvent.click(within(tray).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(canvasElement.querySelector('[role="dialog"]')).toBeNull());
    await expect(chip).toHaveFocus();

    // F8 opens it at the newest message; Esc closes it.
    chip.blur();
    await userEvent.keyboard("{F8}");
    const again = await trayOf(canvasElement);
    await waitFor(() => expect(within(again).getAllByRole("listitem")[0]).toHaveFocus());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvasElement.querySelector('[role="dialog"]')).toBeNull());
    await expect(chip).toHaveFocus();

    // Dismiss all clears it: the chip goes, and the keyboard goes on to Preview.
    await userEvent.keyboard("{F8}");
    const last = await trayOf(canvasElement);
    await userEvent.click(within(last).getByRole("button", { name: "Dismiss all" }));
    await waitFor(() =>
      expect(within(canvasElement).queryByRole("button", { name: /details$/ })).toBeNull(),
    );
    await expect(canvasElement.querySelector('[role="dialog"]')).toBeNull();
  },
};

/** For pictures: the chip widened with a new message's title. */
export const Widened: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await refuse("A1");
    await chipOf(canvasElement);
  },
};

/** For pictures: the tray open, a repeat counted up, the newest message's Details open. */
export const Open: Story = {
  tags: ["!test"],
  play: async ({ canvasElement }) => {
    await refuse("A2");
    await refuse("A1");
    await refuse("A1");
    await refuse("A1");
    await userEvent.click(await chipOf(canvasElement));
    const tray = await trayOf(canvasElement);
    await userEvent.click(within(tray).getAllByRole("button", { name: "Details" })[0]);
  },
};

/**
 * On a phone: the chip left of the viewport menu's column, at the top; the tray under it, as wide
 * as the map less its margins, inside the map.
 */
export const OnAPhone: Story = {
  args: { phone: true },
  play: async ({ canvasElement }) => {
    await refuse("A2");
    await refuse("A1");
    const chip = await chipOf(canvasElement);
    const menu = within(canvasElement).getByRole("toolbar", { name: "Viewport menu" });
    const m = menu.getBoundingClientRect();
    const c = chip.getBoundingClientRect();
    await expect(c.right).toBeLessThan(m.left);
    await expect(c.top).toBeLessThan(m.top + 44);
    await userEvent.click(chip);
    const tray = await trayOf(canvasElement);
    const map = (
      canvasElement.querySelector(".glade-hud-root") as HTMLElement
    ).getBoundingClientRect();
    const t = tray.getBoundingClientRect();
    await expect(t.left).toBeGreaterThanOrEqual(map.left);
    await expect(t.right).toBeLessThanOrEqual(map.right);
    await expect(t.top).toBeGreaterThan(c.bottom);
    await expect(within(tray).getAllByRole("listitem")).toHaveLength(2);
  },
};
