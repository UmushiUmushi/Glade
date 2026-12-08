// The Menu and the Settings window in the app, on a game's planner. Play steps open the Menu from
// the panel and from the rail, by keyboard, logged out and logged in; read its three parts; go
// Home; open Settings from it, and from View Profile on Account; check that every tab has an icon
// and the close button sits on the tab's heading line; walk the tabs and close with Esc (focus
// returns to the Menu button); change every Appearance setting and see it apply at once; read,
// filter, copy, download and clear the log in Debugging; follow About's links; and reload the app
// to see the choices kept.

import { ok } from "@glade/errors";
import type { LogLine } from "@glade/logging";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import type { ApiClient } from "../platform/api-client";
import { App, type AppProps } from "./app";
import { memoryHistory } from "./routes";
import { browserSettings, memoryLog, memorySettings, SETTINGS_KEY } from "./settings";

const api: ApiClient = {
  getJson: async () => ok({ status: "ok", version: "0.1.0", checks: {} }) as never,
};

const PLANNER = "/petit-planet/planner";

/** The first 3D picture is drawn in software in the test browser, which takes a while. */
const SLOW = { timeout: 30_000 };

/**
 * Shows the plan (2D). The test browser draws 3D in software, which holds the page up for seconds
 * at a time; the plan is quick, so the steps after it run at once.
 */
async function showPlan(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  if (view.getAttribute("aria-label") === "View: Plan. Change view") return;
  await userEvent.click(view);
  const menu = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Plan" }));
  await canvas.findByRole("button", { name: "View: Plan. Change view" });
}

/** A log line at a time of day on this computer's clock. */
function logLine(
  at: [number, number, number],
  sevText: LogLine["sevText"],
  event: string,
  attrs = {},
): LogLine {
  const ts = new Date(2026, 11, 6, ...at).toISOString();
  return { ts, mono: at[2], sev: 9, sevText, event, session: "s_story", attrs };
}

const LINES: LogLine[] = [
  logLine([14, 2, 11], "INFO", "session.started", {
    screen: "desktop",
    touch: false,
    gpu: "unknown",
    browser: "chrome",
    browserVersion: 141,
  }),
  logLine([14, 3, 40], "WARN", "log.dropped", { reason: "unknown-event", event: "map.slow" }),
  logLine([14, 7, 44], "ERROR", "app.error", { code: "GLD-STORE-001", step: "storage" }),
];

const meta = {
  title: "Glade/Web app/Menu and Settings",
  component: App,
  args: {
    api,
    history: memoryHistory(PLANNER),
    onError: fn(),
    // The test browser is narrower than a desktop: force the desktop layout.
    layout: "desktop",
    build: { version: "0.1.0", commit: "abc1234" },
  },
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof App>;

export default meta;
type Story = StoryObj<typeof meta>;

const bodyOf = (canvasElement: HTMLElement) => within(canvasElement.ownerDocument.body);

/** The app's own theme root (Storybook's toolbar theme sits further out). */
const rootOf = (el: Element) => el.closest<HTMLElement>("[data-theme]") as HTMLElement;

/** One interface pixel in the app, in CSS pixels. */
const unitOf = (el: Element) => parseFloat(rootOf(el).style.getPropertyValue("--u"));

/** The middle of an element, top to bottom. */
const middleOf = (el: Element) => {
  const box = el.getBoundingClientRect();
  return box.top + box.height / 2;
};

const menuButton = (canvasElement: HTMLElement, name = "Menu, not logged in") =>
  within(canvasElement).findByRole("button", { name });

/** Opens the Menu with Enter on its button; focus lands on Home. */
async function openMenuByKeyboard(canvasElement: HTMLElement, name?: string) {
  await showPlan(canvasElement);
  const button = await menuButton(canvasElement, name);
  button.focus();
  await userEvent.keyboard("{Enter}");
  const menu = await bodyOf(canvasElement).findByRole("dialog", { name: "Menu" });
  await waitFor(() => expect(within(menu).getByRole("button", { name: "Home" })).toHaveFocus());
  return { button, menu };
}

/** Menu, right arrow to Settings, Enter: all by keyboard. */
async function openSettingsByKeyboard(canvasElement: HTMLElement) {
  const { button } = await openMenuByKeyboard(canvasElement);
  await userEvent.keyboard("{ArrowRight}{Enter}");
  const settings = await bodyOf(canvasElement).findByRole("dialog", { name: "Settings" });
  return { button, settings };
}

/** Opens Settings on one of its tabs. */
async function openTab(canvasElement: HTMLElement, name: string) {
  const { button, settings } = await openSettingsByKeyboard(canvasElement);
  await userEvent.click(within(settings).getByRole("tab", { name }));
  return { button, settings, panel: within(within(settings).getByRole("tabpanel")) };
}

const openAppearance = (canvasElement: HTMLElement) => openTab(canvasElement, "Appearance");

/** Walks the five tabs with the down arrow, closes with Esc, and expects focus on the Menu button. */
async function walkTabsAndClose(canvasElement: HTMLElement) {
  const { button, settings } = await openSettingsByKeyboard(canvasElement);
  const tabs = within(settings).getAllByRole("tab");
  await expect(tabs.map((t) => t.textContent)).toEqual([
    "Account",
    "Appearance",
    "Keybindings",
    "Debugging",
    "About",
  ]);
  await expect(within(settings).getByRole("tablist")).toHaveAttribute(
    "aria-orientation",
    "vertical",
  );
  // Down the left: the tabs sit in a column, left of the chosen tab's settings.
  const panel = within(settings).getByRole("tabpanel");
  await expect(tabs[1].getBoundingClientRect().top).toBeGreaterThan(
    tabs[0].getBoundingClientRect().top,
  );
  await expect(panel.getBoundingClientRect().left).toBeGreaterThan(
    tabs[0].getBoundingClientRect().right,
  );
  tabs[0].focus();
  // Keys pressed in the window are the window's: 2 does not pick the second mode behind it.
  await userEvent.keyboard("2");
  await expect(
    within(canvasElement).getByRole("button", { name: "Items mode", hidden: true }),
  ).toHaveAttribute("aria-pressed", "true");
  for (const name of ["Appearance", "Keybindings", "Debugging", "About"]) {
    await userEvent.keyboard("{ArrowDown}");
    await expect(within(settings).getByRole("tab", { name })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(within(settings).getByRole("heading", { level: 3, name })).toBeVisible();
  }
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(button).toHaveFocus());
}

/** The Menu, opened from the panel: the app row, Account, and Map with its name and Private pill. */
export const MenuFromThePanel: Story = {
  play: async ({ canvasElement }) => {
    const { button, menu } = await openMenuByKeyboard(canvasElement);
    await expect(rootOf(menu).dataset.theme).toBe("petit-planet");
    // Logged out, the Menu button is the dark one with three dots.
    await expect(button).toHaveAttribute("data-variant", "strong");
    const apps = within(within(menu).getByRole("toolbar", { name: "Glade" }));
    await expect(apps.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Home",
      "Settings",
      "Guide",
      "Report Issue",
    ]);
    await expect(apps.getByRole("button", { name: "Guide" })).toBeDisabled();
    await expect(apps.getByRole("button", { name: "Report Issue" })).toBeDisabled();
    const account = within(within(menu).getByRole("group", { name: "Account" }));
    await expect(account.getByRole("button", { name: "Log In" })).toBeDisabled();
    await expect(account.getByText("Log in to save, share and keep your Library.")).toBeVisible();
    await expect(account.getByRole("button", { name: /^Library/ })).toBeDisabled();
    const map = within(within(menu).getByRole("group", { name: "Map" }));
    await expect(map.getByText("Island")).toBeVisible();
    await expect(map.getByRole("button", { name: /^Private/ })).toHaveTextContent("Private");
    for (const name of ["New", "Save As", "Share"]) {
      await expect(map.getByRole("button", { name })).toBeDisabled();
    }
  },
};

/** The same Menu in dark. */
export const MenuInDark: Story = {
  args: { settings: memorySettings({ theme: "dark" }) },
  play: async ({ canvasElement }) => {
    const { menu } = await openMenuByKeyboard(canvasElement);
    await expect(rootOf(menu).dataset.mode).toBe("dark");
  },
};

/**
 * Logged in: the Menu button is lagoon blue with a person; the Menu shows who you are, the Library
 * and Log Out; View Profile opens Settings on Account, where the same person is.
 */
export const MenuLoggedIn: Story = {
  args: { account: { username: "Mika" } },
  play: async ({ canvasElement }) => {
    const { button, menu } = await openMenuByKeyboard(canvasElement, "Menu, logged in as Mika");
    await expect(button).toHaveAttribute("data-variant", "accent");
    const account = within(within(menu).getByRole("group", { name: "Account" }));
    await expect(account.getByText("Mika")).toBeVisible();
    await expect(account.getByText("View Profile")).toBeVisible();
    await expect(account.getByRole("button", { name: /^Library/ })).toBeVisible();
    await expect(account.getByRole("button", { name: "Log Out" })).toBeVisible();
    await expect(account.queryByRole("button", { name: "Log In" })).toBeNull();

    await userEvent.click(account.getByRole("button", { name: /View Profile/ }));
    const settings = await bodyOf(canvasElement).findByRole("dialog", { name: "Settings" });
    await expect(within(settings).getByRole("tab", { name: "Account" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const panel = within(within(settings).getByRole("tabpanel"));
    await expect(panel.getByText("Mika")).toBeVisible();
    await expect(panel.getByText("Signed in with Google")).toBeVisible();
    await expect(panel.getByText("Download my data")).toBeVisible();
    await expect(panel.getByText("Delete my account")).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** View Profile opens Settings on Account even when another tab was open last. */
export const ViewProfileOpensAccount: Story = {
  args: { account: { username: "Mika" } },
  play: async ({ canvasElement }) => {
    await showPlan(canvasElement);
    const button = await menuButton(canvasElement, "Menu, logged in as Mika");
    await userEvent.click(button);
    let menu = within(await bodyOf(canvasElement).findByRole("dialog", { name: "Menu" }));
    await userEvent.click(menu.getByRole("button", { name: "Settings" }));
    let settings = await bodyOf(canvasElement).findByRole("dialog", { name: "Settings" });
    await userEvent.click(within(settings).getByRole("tab", { name: "About" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());

    await userEvent.click(button);
    menu = within(await bodyOf(canvasElement).findByRole("dialog", { name: "Menu" }));
    await userEvent.click(menu.getByRole("button", { name: /View Profile/ }));
    settings = await bodyOf(canvasElement).findByRole("dialog", { name: "Settings" });
    await expect(within(settings).getByRole("tab", { name: "Account" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  },
};

/** Home, the first button of the Menu, goes to the home page. */
export const HomeFromTheMenu: Story = {
  args: { history: memoryHistory(PLANNER) },
  play: async ({ canvasElement, args }) => {
    await openMenuByKeyboard(canvasElement);
    await userEvent.keyboard("{Enter}");
    await expect(
      await within(canvasElement).findByRole("heading", { level: 1, name: "Glade" }),
    ).toBeVisible();
    await expect(args.history.path()).toBe("/");
  },
};

/** From the panel, all by keyboard: Menu, Settings, the five tabs, Esc, and back on the Menu button. */
export const SettingsFromThePanel: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByRole("complementary", { name: "Planner controls" }),
    ).toBeVisible();
    await walkTabsAndClose(canvasElement);
  },
};

/** The same from the rail: its Menu opens beside it, and Esc gives focus back to the rail's button. */
export const SettingsFromTheRail: Story = {
  args: { layout: "tablet" },
  play: async ({ canvasElement }) => {
    const rail = await within(canvasElement).findByRole("navigation", {
      name: "Planner controls, minimized",
    });
    const { button, menu } = await openMenuByKeyboard(canvasElement);
    await expect(rail).toContainElement(button);
    await waitFor(() =>
      expect(menu.getBoundingClientRect().left).toBeGreaterThan(
        button.getBoundingClientRect().right,
      ),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
    await walkTabsAndClose(canvasElement);
  },
};

/**
 * Every tab has an icon before its name, and the close X sits at the right end of the open tab's
 * heading line; it closes the window.
 */
export const TabIconsAndTheClose: Story = {
  play: async ({ canvasElement }) => {
    const { button, settings } = await openSettingsByKeyboard(canvasElement);
    const window = within(settings);
    await expect(window.getByRole("heading", { name: "Settings" })).toBeVisible();
    for (const tab of window.getAllByRole("tab")) {
      await userEvent.click(tab);
      const icon = tab.querySelector("svg") as SVGElement;
      await expect(icon).not.toBeNull();
      await expect(icon.getBoundingClientRect().right).toBeLessThanOrEqual(
        tab.getBoundingClientRect().left + tab.getBoundingClientRect().width / 2,
      );
      const panel = within(window.getByRole("tabpanel"));
      const heading = panel.getByRole("heading", { level: 3, name: tab.textContent ?? "" });
      const close = panel.getByRole("button", { name: "Close" });
      // On the heading's line, at its right end, inside the open tab's card.
      await expect(Math.abs(middleOf(close) - middleOf(heading))).toBeLessThan(2);
      await expect(close.getBoundingClientRect().left).toBeGreaterThan(
        heading.getBoundingClientRect().right,
      );
      await expect(window.getAllByRole("button", { name: "Close" })).toHaveLength(1);
    }
    await userEvent.click(window.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** Settings → Account, logged out: one card with Log in, and Delete my data under it. */
export const SettingsAccount: Story = {
  play: async ({ canvasElement }) => {
    const { panel } = await openTab(canvasElement, "Account");
    await expect(panel.getByText("You’re not logged in")).toBeVisible();
    await expect(
      panel.getByText("Log in to keep your maps in your Library and share them."),
    ).toBeVisible();
    await expect(panel.getByRole("button", { name: "Log in" })).toBeDisabled();
    await expect(panel.getByText("Delete my data")).toBeVisible();
    await expect(panel.getByRole("button", { name: "Delete data" })).toBeDisabled();
  },
};

/**
 * Settings → Appearance, as it opens: Theme as three picture cards (Light chosen), 100 %, FPS and
 * coordinates on, and each switch with its quiet line.
 */
export const SettingsAppearance: Story = {
  args: { settings: memorySettings({ theme: "light" }) },
  play: async ({ canvasElement }) => {
    const { panel } = await openAppearance(canvasElement);
    const themes = within(panel.getByRole("radiogroup", { name: "Theme" }));
    const cards = ["Light", "Dark", "Match system"].map((name) =>
      themes.getByRole("radio", { name }),
    );
    await expect(cards[0]).toBeChecked();
    // Three cards side by side, each a picture of the look over its name.
    const cardOf = (radio: HTMLElement) => radio.closest("label") as HTMLElement;
    const boxes = cards.map((c) => cardOf(c).getBoundingClientRect());
    await expect(boxes[1].left).toBeGreaterThan(boxes[0].right - 1);
    await expect(boxes[2].left).toBeGreaterThan(boxes[1].right - 1);
    for (const card of cards) {
      const picture = cardOf(card).querySelector(".glade-card-choice-picture");
      await expect(picture?.getBoundingClientRect().height).toBeGreaterThan(40);
    }
    // Match system is half light, half dark.
    const system = cardOf(cards[2]).querySelector<HTMLElement>(".glade-settings-look");
    await expect(system?.style.background).toContain("linear-gradient");

    await expect(panel.getByRole("slider", { name: "Interface size" })).toHaveAttribute(
      "aria-valuetext",
      "100 %",
    );
    await expect(panel.getByText("100 %", { selector: ".glade-settings-value" })).toBeVisible();
    const notes: [string, string][] = [
      ["Show FPS counter", "The frame rate pill at the bottom of the map."],
      ["Show coordinates", "Where your cursor is, next to the FPS counter."],
      ["Reduce motion", "Fewer animations, like the sun sliding and chips growing."],
    ];
    for (const [name, note] of notes) {
      const toggle = panel.getByRole("switch", { name });
      await expect(toggle).toHaveAccessibleDescription(note);
      await expect(panel.getByText(note)).toBeVisible();
    }
    await expect(panel.getByRole("switch", { name: "Show FPS counter" })).toBeChecked();
    await expect(panel.getByRole("switch", { name: "Show coordinates" })).toBeChecked();
    await expect(panel.getByRole("switch", { name: "Reduce motion" })).not.toBeChecked();
    await expect(panel.queryByRole("switch", { name: /Peek/ })).toBeNull();
  },
};

/** The same in dark. */
export const SettingsAppearanceInDark: Story = {
  args: { settings: memorySettings({ theme: "dark" }) },
  play: async ({ canvasElement }) => {
    const { settings, panel } = await openAppearance(canvasElement);
    await expect(panel.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect(rootOf(settings).dataset.mode).toBe("dark");
  },
};

/** Rests the pointer on the plan, and waits for both pills over the map. */
async function showBothPills(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await showPlan(canvasElement);
  const map = await canvas.findByRole("img", { name: /map, new and empty/ });
  const box = map.getBoundingClientRect();
  await waitFor(async () => {
    await fireEvent.pointerMove(map, {
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
    });
    await expect(canvas.getByText(/^Tile /)).toBeVisible();
  }, SLOW);
  await expect(await canvas.findByText(/ FPS$/, undefined, SLOW)).toBeVisible();
}

/** Every Appearance setting changes the screen as soon as it is changed. */
export const AppearanceAppliesAtOnce: Story = {
  args: { settings: memorySettings({ theme: "light" }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await showBothPills(canvasElement);
    const { settings, panel } = await openAppearance(canvasElement);
    const root = rootOf(settings);

    // Theme: Light, Dark, Match system.
    await expect(root.dataset.mode).toBe("light");
    const lightPaper = root.style.getPropertyValue("--paper");
    await userEvent.click(panel.getByRole("radio", { name: "Dark" }));
    await expect(root.dataset.mode).toBe("dark");
    await expect(root.style.getPropertyValue("--paper")).not.toBe(lightPaper);
    await userEvent.click(panel.getByRole("radio", { name: "Match system" }));
    const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    await expect(root.dataset.mode).toBe(system);
    await userEvent.click(panel.getByRole("radio", { name: "Light" }));
    await expect(root.dataset.mode).toBe("light");

    // Interface size: 70 % to 130 % of the normal size (0.8 px to an interface pixel).
    const size = panel.getByRole("slider", { name: "Interface size" });
    await expect(size).toHaveAttribute("min", "70");
    await expect(size).toHaveAttribute("max", "130");
    await expect(unitOf(settings)).toBeCloseTo(0.8, 5);
    const heightBefore = canvas
      .getByRole("button", { name: "Menu, not logged in", hidden: true })
      .getBoundingClientRect().height;
    await fireEvent.change(size, { target: { value: "130" } });
    await expect(unitOf(settings)).toBeCloseTo(0.8 * 1.3, 5);
    await expect(panel.getByText("130 %", { selector: ".glade-settings-value" })).toBeVisible();
    await expect(
      canvas
        .getByRole("button", { name: "Menu, not logged in", hidden: true })
        .getBoundingClientRect().height,
    ).toBeCloseTo(heightBefore * 1.3, 1);
    await fireEvent.change(size, { target: { value: "70" } });
    await expect(unitOf(settings)).toBeCloseTo(0.8 * 0.7, 5);
    await fireEvent.change(size, { target: { value: "100" } });

    // Show FPS counter and Show coordinates: the two pills over the map.
    await userEvent.click(panel.getByRole("switch", { name: "Show FPS counter" }));
    await expect(canvas.queryByText(/ FPS$/)).toBeNull();
    await expect(canvas.getByText(/^Tile /)).toBeInTheDocument();
    await userEvent.click(panel.getByRole("switch", { name: "Show coordinates" }));
    await expect(canvas.queryByText(/^Tile /)).toBeNull();
    await userEvent.click(panel.getByRole("switch", { name: "Show FPS counter" }));
    await userEvent.click(panel.getByRole("switch", { name: "Show coordinates" }));
    await expect(canvas.getByText(/ FPS$/)).toBeInTheDocument();
    await expect(canvas.getByText(/^Tile /)).toBeInTheDocument();

    // Reduce motion: the theme root turns every transition and animation off (base.css).
    const motion = panel.getByRole("switch", { name: "Reduce motion" });
    await expect(root).not.toHaveAttribute("data-reduce-motion");
    await userEvent.click(motion);
    await expect(root).toHaveAttribute("data-reduce-motion");
    await userEvent.click(motion);
    await expect(root).not.toHaveAttribute("data-reduce-motion");
  },
};

/** A fresh log with three lines in it, for each run of a story that changes it. */
const freshLog = async () => ({ log: memoryLog(LINES) });
const logOf = (loaded: unknown) => (loaded as Awaited<ReturnType<typeof freshLog>>).log;

/** The app with the story's own log. */
const WITH_LOG: Pick<Story, "loaders" | "render"> = {
  loaders: [freshLog],
  render: (args, { loaded }) => <App {...args} log={logOf(loaded)} />,
};

/**
 * Settings → Debugging lists this browser's log: one line per entry with its time, its level and a
 * message. The filter shows one level; Copy copies what is shown and reads "Copied"; Download
 * saves the file.
 */
export const SettingsDebugging: Story = {
  ...WITH_LOG,
  play: async ({ canvasElement, loaded }) => {
    const debugLog = logOf(loaded);
    const { panel } = await openTab(canvasElement, "Debugging");
    const list = within(panel.getByRole("log", { name: "Logs" }));
    const rows = () =>
      list.queryAllByText(/^\d\d:\d\d:\d\d$/).map((t) => t.parentElement as HTMLElement);
    await expect(rows().map((r) => r.textContent)).toEqual([
      "14:02:11INFOGlade started · Chrome 141 on a desktop screen",
      "14:03:40WARNA log line was left out (unknown-event: map.slow)",
      expect.stringMatching(/^14:07:44ERRORGLD-STORE-001: /),
    ]);

    // The filter: All, Info, Warnings, Errors.
    const filter = within(panel.getByRole("radiogroup", { name: "Show" }));
    await expect(filter.getAllByRole("radio").map((r) => r.closest("label")?.textContent)).toEqual([
      "All",
      "Info",
      "Warnings",
      "Errors",
    ]);
    await expect(filter.getByRole("radio", { name: "All" })).toBeChecked();
    await userEvent.click(filter.getByRole("radio", { name: "Warnings" }));
    await expect(rows().map((r) => r.textContent)).toEqual([
      "14:03:40WARNA log line was left out (unknown-event: map.slow)",
    ]);

    // Copy: what is shown, as text; the button says so for a moment.
    await userEvent.click(panel.getByRole("button", { name: "Copy" }));
    await expect(await panel.findByRole("button", { name: "Copied" })).toBeVisible();
    await expect(debugLog.copied).toEqual([
      "14:03:40 WARN A log line was left out (unknown-event: map.slow)",
    ]);
    await expect(
      await panel.findByRole("button", { name: "Copy" }, { timeout: 3000 }),
    ).toBeVisible();

    await userEvent.click(panel.getByRole("button", { name: "Download" }));
    await expect(debugLog.downloads).toBe(1);

    // Under the box: the switch with its quiet line, and which Glade and browser this is.
    const attach = panel.getByRole("switch", { name: "Attach logs when I report an issue" });
    await expect(attach).toHaveAccessibleDescription("Helps us see what went wrong.");
    await expect(attach).toBeChecked();
    await expect(panel.getByText("Glade 0.1.0 · build abc1234 · Chrome 141")).toBeVisible();

    await userEvent.click(filter.getByRole("radio", { name: "All" }));
    await expect(rows()).toHaveLength(3);
  },
};

/** Clear empties the list, and the log stored in the browser. */
export const DebuggingClear: Story = {
  ...WITH_LOG,
  play: async ({ canvasElement, loaded }) => {
    const { panel } = await openTab(canvasElement, "Debugging");
    const list = within(panel.getByRole("log", { name: "Logs" }));
    await expect(list.getByText("14:02:11")).toBeVisible();
    await userEvent.click(panel.getByRole("button", { name: "Clear" }));
    await expect(await list.findByText("Nothing logged yet.")).toBeVisible();
    await expect(logOf(loaded).lines()).toEqual([]);
  },
};

/** Settings → About: the mark and version, the five link rows, and the fan-made line. */
export const SettingsAbout: Story = {
  play: async ({ canvasElement }) => {
    const { panel } = await openTab(canvasElement, "About");
    await expect(
      panel.getByText("Glade", { selector: ".glade-settings-about-name" }),
    ).toBeVisible();
    await expect(panel.getByText("Version 0.1.0 · planners for cosy building games")).toBeVisible();
    // The build is in Debugging, not here.
    await expect(panel.queryByText(/abc1234/)).toBeNull();

    const links = panel.getAllByRole("link");
    await expect(
      links.map((l) => l.querySelector(".glade-settings-link-name")?.textContent),
    ).toEqual(["GitHub", "License", "Privacy policy", "Report an issue", "Buy me a Ko-fi"]);
    await expect(
      links.map((l) => l.querySelector(".glade-settings-link-note")?.textContent),
    ).toEqual([
      "Source code and releases · github.com/UmushiUmushi/Glade",
      "MIT · free and open source",
      "What Glade keeps and why",
      "Something broken? Tell us",
      "Help keep Glade running",
    ]);
    // Each row: an icon, its words, and the "opens outside" arrow at the right end.
    for (const link of links) await expect(link.querySelectorAll("svg")).toHaveLength(2);
    await expect(links[0]).toHaveAttribute("href", "https://github.com/UmushiUmushi/Glade");
    await expect(links[1]).toHaveAttribute(
      "href",
      "https://github.com/UmushiUmushi/Glade/blob/main/LICENSE",
    );
    for (const link of links.slice(0, 2)) await expect(link).toHaveAttribute("target", "_blank");
    // Nowhere to go yet: greyed.
    for (const link of links.slice(2)) await expect(link).toHaveAttribute("aria-disabled", "true");
    // Ko-fi in the warm fill.
    await expect(links[4]).toHaveAttribute("data-warm");
    await expect(
      panel.getByText(
        "Glade is a fan-made tool. It isn’t made by or affiliated with the makers of Petit Planet.",
      ),
    ).toBeVisible();
  },
};

/** The app with the browser's real storage, and a button that opens it afresh, as a reload does. */
function Reloadable(props: AppProps) {
  const [visit, setVisit] = useState(1);
  return (
    <>
      <button type="button" onClick={() => setVisit(visit + 1)}>
        Reload
      </button>
      <App
        key={visit}
        {...props}
        history={memoryHistory(PLANNER)}
        settings={browserSettings(window)}
      />
    </>
  );
}

/** Choices made in Appearance and Debugging are still there after a reload. */
export const AReloadKeepsTheChoices: Story = {
  render: (args) => <Reloadable {...args} />,
  beforeEach: () => {
    window.localStorage.removeItem(SETTINGS_KEY);
    return () => window.localStorage.removeItem(SETTINGS_KEY);
  },
  play: async ({ canvasElement }) => {
    const first = await openAppearance(canvasElement);
    await userEvent.click(first.panel.getByRole("radio", { name: "Dark" }));
    await fireEvent.change(first.panel.getByRole("slider", { name: "Interface size" }), {
      target: { value: "120" },
    });
    await userEvent.click(first.panel.getByRole("switch", { name: "Show FPS counter" }));
    await userEvent.click(first.panel.getByRole("switch", { name: "Show coordinates" }));
    await userEvent.click(first.panel.getByRole("switch", { name: "Reduce motion" }));
    await userEvent.click(within(first.settings).getByRole("tab", { name: "Debugging" }));
    await userEvent.click(
      within(first.settings).getByRole("switch", { name: "Attach logs when I report an issue" }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
    await expect(JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null")).toEqual({
      theme: "dark",
      interfaceSize: 120,
      showFps: false,
      showCoords: false,
      reduceMotion: true,
      attachLogs: false,
    });

    await userEvent.click(within(canvasElement).getByRole("button", { name: "Reload" }));
    const again = await menuButton(canvasElement);
    await expect(again).not.toBe(first.button);
    const root = rootOf(again);
    await expect(root.dataset.mode).toBe("dark");
    await expect(unitOf(again)).toBeCloseTo(0.8 * 1.2, 5);
    await expect(root).toHaveAttribute("data-reduce-motion");

    const { panel, settings } = await openAppearance(canvasElement);
    await expect(panel.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect(panel.getByRole("slider", { name: "Interface size" })).toHaveValue("120");
    await expect(panel.getByRole("switch", { name: "Show FPS counter" })).not.toBeChecked();
    await expect(panel.getByRole("switch", { name: "Show coordinates" })).not.toBeChecked();
    await expect(panel.getByRole("switch", { name: "Reduce motion" })).toBeChecked();
    await userEvent.click(within(settings).getByRole("tab", { name: "Debugging" }));
    await expect(
      within(settings).getByRole("switch", { name: "Attach logs when I report an issue" }),
    ).not.toBeChecked();
  },
};
