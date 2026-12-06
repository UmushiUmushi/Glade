// The Menu, opened under its button (the panel) and beside it (the rail). Play steps open it by
// mouse and by keyboard, check its three parts, that Home and Settings work and the rest are
// disabled, and that Esc closes it and gives focus back to the button.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { MainMenu } from "./main-menu";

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

/** The three parts: the app row, Account, and Map. Only Home and Settings can be used. */
export const ThreeParts: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(within(canvasElement).getByRole("button", { name: /^Menu/ }));
    const menu = within(await body.findByRole("dialog", { name: "Menu" }));

    const apps = within(menu.getByRole("toolbar", { name: "Glade" }));
    const names = apps.getAllByRole("button").map((b) => b.textContent);
    await expect(names).toEqual(["Home", "Settings", "Guide", "Report an issue"]);
    await expect(apps.getByRole("button", { name: "Home" })).toBeEnabled();
    await expect(apps.getByRole("button", { name: "Settings" })).toBeEnabled();
    await expect(apps.getByRole("button", { name: "Guide" })).toBeDisabled();
    await expect(apps.getByRole("button", { name: "Report an issue" })).toBeDisabled();

    const account = within(menu.getByRole("region", { name: "Account" }));
    await expect(account.getByText("Log in to save, share and keep your Library.")).toBeVisible();
    await expect(account.getByRole("button", { name: "Log in" })).toBeDisabled();
    await expect(account.getByRole("button", { name: "Library" })).toBeDisabled();

    const map = within(menu.getByRole("region", { name: "Map" }));
    await expect(map.getByText("Lagoon Village")).toBeVisible();
    for (const name of ["New", "Save As", "Share"]) {
      await expect(map.getByRole("button", { name })).toBeDisabled();
    }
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
