// The Menu and the Settings window in the app, on a game's planner. Play steps open the Menu from
// the panel and from the rail, by keyboard; check its three parts; go Home; open Settings, walk
// its tabs and close it with Esc (focus returns to the Menu button); change every Appearance
// setting and see it apply at once; and reload the app to see the choices kept.

import { ok } from "@glade/errors";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";
import type { ApiClient } from "../platform/api-client";
import { App, type AppProps } from "./app";
import { memoryHistory } from "./routes";
import { browserSettings, memorySettings, SETTINGS_KEY } from "./settings";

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

const menuButton = (canvasElement: HTMLElement) =>
  within(canvasElement).findByRole("button", { name: "Menu, not logged in" });

/** Opens the Menu with Enter on its button; focus lands on Home. */
async function openMenuByKeyboard(canvasElement: HTMLElement) {
  await showPlan(canvasElement);
  const button = await menuButton(canvasElement);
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

/** Opens Settings on its Appearance tab. */
async function openAppearance(canvasElement: HTMLElement) {
  const { button, settings } = await openSettingsByKeyboard(canvasElement);
  await userEvent.click(within(settings).getByRole("tab", { name: "Appearance" }));
  return { button, settings, panel: within(within(settings).getByRole("tabpanel")) };
}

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
  await expect(within(settings).getByText("abc1234")).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
  await waitFor(() => expect(button).toHaveFocus());
}

/** The Menu, opened from the panel: the app row, Account, and Map with the map's name. */
export const MenuFromThePanel: Story = {
  play: async ({ canvasElement }) => {
    const { menu } = await openMenuByKeyboard(canvasElement);
    await expect(rootOf(menu).dataset.theme).toBe("petit-planet");
    const apps = within(within(menu).getByRole("toolbar", { name: "Glade" }));
    await expect(apps.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Home",
      "Settings",
      "Guide",
      "Report an issue",
    ]);
    await expect(apps.getByRole("button", { name: "Guide" })).toBeDisabled();
    await expect(apps.getByRole("button", { name: "Report an issue" })).toBeDisabled();
    const account = within(within(menu).getByRole("region", { name: "Account" }));
    await expect(account.getByRole("button", { name: "Log in" })).toBeDisabled();
    await expect(account.getByRole("button", { name: "Library" })).toBeDisabled();
    const map = within(within(menu).getByRole("region", { name: "Map" }));
    await expect(map.getByText("Island")).toBeVisible();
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

/** Settings → Appearance, as it opens: Match system, 100 %, FPS and coordinates on. */
export const SettingsAppearance: Story = {
  args: { settings: memorySettings({ theme: "light" }) },
  play: async ({ canvasElement }) => {
    const { panel } = await openAppearance(canvasElement);
    await expect(panel.getByRole("radio", { name: "Light" })).toBeChecked();
    await expect(panel.getByRole("slider", { name: "Interface size" })).toHaveAttribute(
      "aria-valuetext",
      "100 %",
    );
    await expect(panel.getByRole("switch", { name: "Show FPS counter" })).toBeChecked();
    await expect(panel.getByRole("switch", { name: "Show coordinates" })).toBeChecked();
    await expect(panel.getByRole("switch", { name: "Reduce motion" })).not.toBeChecked();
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
  const map = canvas.getByRole("img", { name: /map, new and empty/ });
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
    await expect(panel.getByText("130 %", { selector: ".glade-settings-note" })).toBeVisible();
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

/** Choices made in Appearance are still there after a reload. */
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
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(bodyOf(canvasElement).queryByRole("dialog")).toBeNull());
    await expect(JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "null")).toEqual({
      theme: "dark",
      interfaceSize: 120,
      showFps: false,
      showCoords: false,
      reduceMotion: true,
    });

    await userEvent.click(within(canvasElement).getByRole("button", { name: "Reload" }));
    const again = await menuButton(canvasElement);
    await expect(again).not.toBe(first.button);
    const root = rootOf(again);
    await expect(root.dataset.mode).toBe("dark");
    await expect(unitOf(again)).toBeCloseTo(0.8 * 1.2, 5);
    await expect(root).toHaveAttribute("data-reduce-motion");

    const { panel } = await openAppearance(canvasElement);
    await expect(panel.getByRole("radio", { name: "Dark" })).toBeChecked();
    await expect(panel.getByRole("slider", { name: "Interface size" })).toHaveValue("120");
    await expect(panel.getByRole("switch", { name: "Show FPS counter" })).not.toBeChecked();
    await expect(panel.getByRole("switch", { name: "Show coordinates" })).not.toBeChecked();
    await expect(panel.getByRole("switch", { name: "Reduce motion" })).toBeChecked();
  },
};
