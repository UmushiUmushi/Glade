// The Menu, logged out and logged in, opened under its button (the panel) and beside it (the
// rail). Play steps check the button's look and name for each, open the menu by mouse and by
// keyboard, read its three parts word for word, check that Home, Settings, View Profile and Log Out
// work and the rest are disabled, and that Esc closes it and gives focus back to the button.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { MainMenu, type MainMenuProps } from "./main-menu";

const meta = {
  title: "Glade/Planner/Menu",
  component: MainMenu,
  args: { mapName: "Lagoon Village", onHome: fn(), onSettings: fn() },
  decorators: [
    (Story) => (
      <div style={{ minHeight: 480 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MainMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

const MIKA = { username: "Mika" };

/** A colour as the browser computes it, to compare one element's with a theme token's. */
function tokenColor(el: Element, token: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(${token})`;
  (el.closest(".glade-root") ?? el.ownerDocument.body).appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  return color;
}

/** Opens the menu with a click on its button. */
async function openMenu(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(within(canvasElement).getByRole("button", { name: /^Menu/ }));
  return within(await body.findByRole("dialog", { name: "Menu" }));
}

/** The words on an element: its pieces of text, in order, joined by spaces. */
function textOf(el: Node): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.textContent?.trim();
    if (t) parts.push(t);
  }
  return parts.join(" ");
}

/** The words of the menu's buttons, in order. */
function words(scope: ReturnType<typeof within>) {
  return scope.getAllByRole("button").map((b: HTMLElement) => textOf(b));
}

/** Logged out: the app row, Log In with its sentence and the Library, then the map. */
export const LoggedOut: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Menu, not logged in" });
    // Dark, with three dots.
    await expect(getComputedStyle(button).backgroundColor).toBe(tokenColor(button, "--strong"));
    await expect(button).toHaveAttribute("data-variant", "strong");

    const menu = await openMenu(canvasElement);
    const apps = within(menu.getByRole("toolbar", { name: "Glade" }));
    await expect(words(apps)).toEqual(["Home", "Settings", "Guide", "Report Issue"]);
    await expect(apps.getByRole("button", { name: "Home" })).toBeEnabled();
    await expect(apps.getByRole("button", { name: "Settings" })).toBeEnabled();
    await expect(apps.getByRole("button", { name: "Guide" })).toBeDisabled();
    await expect(apps.getByRole("button", { name: "Report Issue" })).toBeDisabled();

    const account = within(menu.getByRole("group", { name: "Account" }));
    await expect(words(account)).toEqual(["Log In", "Library Maps · Packs"]);
    await expect(account.getByText("Log in to save, share and keep your Library.")).toBeVisible();
    await expect(account.getByRole("button", { name: "Log In" })).toBeDisabled();
    await expect(account.getByRole("button", { name: /^Library/ })).toBeDisabled();
    await expect(account.queryByRole("button", { name: /View Profile|Log Out/ })).toBeNull();

    const map = within(menu.getByRole("group", { name: "Map" }));
    await expect(map.getByText("Map")).toBeVisible();
    await expect(map.getByText("Lagoon Village")).toBeVisible();
    for (const name of ["New", "Save As", "Share"]) {
      await expect(map.getByRole("button", { name })).toBeDisabled();
    }
  },
};

/** Logged in: the accent button with a person; who you are, the Library and Log Out. */
export const LoggedIn: Story = {
  args: { account: MIKA, onProfile: fn(), onLogOut: fn() },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const button = within(canvasElement).getByRole("button", {
      name: "Menu, logged in as Mika",
    });
    await expect(getComputedStyle(button).backgroundColor).toBe(tokenColor(button, "--accent"));
    await expect(button).toHaveAttribute("data-variant", "accent");

    let menu = await openMenu(canvasElement);
    const account = within(menu.getByRole("group", { name: "Account" }));
    await expect(words(account)).toEqual(["Mika View Profile", "Library Maps · Packs", "Log Out"]);
    await expect(account.queryByRole("button", { name: "Log In" })).toBeNull();

    // View Profile opens Settings → Account: the page's work, after the menu closes.
    await userEvent.click(account.getByRole("button", { name: /View Profile/ }));
    await waitFor(() => expect(args.onProfile).toHaveBeenCalledOnce());
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());

    menu = await openMenu(canvasElement);
    await userEvent.click(menu.getByRole("button", { name: "Log Out" }));
    await waitFor(() => expect(args.onLogOut).toHaveBeenCalledOnce());
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
  },
};

/** The map's name has its Private pill: a lock and "Private", disabled until sharing arrives. */
export const PrivatePill: Story = {
  play: async ({ canvasElement }) => {
    const menu = await openMenu(canvasElement);
    const map = within(menu.getByRole("group", { name: "Map" }));
    const pill = map.getByRole("button", { name: "Private: only you can see it. Click to share" });
    await expect(pill).toHaveTextContent("Private");
    await expect(pill).toBeDisabled();
    await expect(pill.querySelector("svg")).not.toBeNull();
    // On the name's line, right of the name.
    const name = map.getByText("Lagoon Village").getBoundingClientRect();
    const box = pill.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(name.right);
    await expect(Math.abs(box.top + box.height / 2 - (name.top + name.height / 2))).toBeLessThan(2);
  },
};

function TwoButtons(args: MainMenuProps) {
  return (
    <div style={{ display: "flex", gap: 24 }}>
      <MainMenu {...args} account={null} />
      <MainMenu {...args} account={MIKA} />
    </div>
  );
}

/** The two Menu buttons side by side: logged out (dark, three dots), logged in (accent, a person). */
export const BothButtons: Story = {
  render: (args) => <TwoButtons {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const out = canvas.getByRole("button", { name: "Menu, not logged in" });
    const inn = canvas.getByRole("button", { name: "Menu, logged in as Mika" });
    await expect(getComputedStyle(out).backgroundColor).toBe(tokenColor(out, "--strong"));
    await expect(getComputedStyle(inn).backgroundColor).toBe(tokenColor(inn, "--accent"));
    await expect(getComputedStyle(inn).boxShadow).toContain("inset");
    await expect(out.innerHTML).not.toBe(inn.innerHTML);
  },
};

/** By keyboard: Enter opens it on Home, the right arrow moves to Settings, Enter presses it. */
export const ByKeyboard: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const button = within(canvasElement).getByRole("button", { name: /^Menu/ });
    button.focus();
    await userEvent.keyboard("{Enter}");
    const menu = within(await body.findByRole("dialog", { name: "Menu" }));
    await waitFor(() => expect(menu.getByRole("button", { name: "Home" })).toHaveFocus());
    // Open, the button takes the selected colour.
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(getComputedStyle(button).backgroundColor).toBe(tokenColor(button, "--selected"));
    await userEvent.keyboard("{ArrowRight}");
    await expect(menu.getByRole("button", { name: "Settings" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(args.onSettings).toHaveBeenCalledOnce());
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());

    // Home closes the menu too; Esc closes it and gives focus back to the button.
    await userEvent.keyboard("{Enter}");
    await userEvent.click(await body.findByRole("button", { name: "Home" }));
    await waitFor(() => expect(args.onHome).toHaveBeenCalledOnce());
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    button.focus();
    await userEvent.keyboard("{Enter}");
    await body.findByRole("dialog", { name: "Menu" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** On the rail the menu opens beside its button, not under it. */
export const BesideTheRail: Story = {
  args: { placement: "end top" },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const button = within(canvasElement).getByRole("button", { name: /^Menu/ });
    await userEvent.click(button);
    const menu = await body.findByRole("dialog", { name: "Menu" });
    await waitFor(() =>
      expect(menu.getBoundingClientRect().left).toBeGreaterThan(
        button.getBoundingClientRect().right,
      ),
    );
  },
};
