// Dialog stories: a dialog opened from a button. Play steps check its name and role, that Escape
// and the Close button both close it, and that focus goes back to the button that opened it. A
// dialog opened from a menu row gives focus back to the button that opened the menu.

import type { Meta, StoryObj } from "@storybook/react-vite";
import { useRef, useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "./button";
import { Dialog } from "./dialog";
import { Menu, MenuItem } from "./menu";

function SaveDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="primary" onPress={() => setOpen(true)}>
        Save Map As
      </Button>
      <Dialog title="Save a copy" subtitle="Lagoon Village" isOpen={open} onOpenChange={setOpen}>
        <p style={{ margin: 0 }}>The copy goes to your Library as a draft.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Button onPress={() => setOpen(false)}>Cancel</Button>
          <Button variant="primary" onPress={() => setOpen(false)}>
            Save
          </Button>
        </div>
      </Dialog>
    </>
  );
}

const meta = { title: "Glade/Controls/Dialog", component: SaveDialog } satisfies Meta<
  typeof SaveDialog
>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OpenAndClose: Story = {
  play: async ({ canvasElement }) => {
    const opener = within(canvasElement).getByRole("button", { name: "Save Map As" });
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(opener);
    const dialog = await body.findByRole("dialog", { name: "Save a copy" });
    await expect(dialog).toHaveTextContent("Lagoon Village");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(opener).toHaveFocus());

    await userEvent.click(opener);
    const again = await body.findByRole("dialog");
    await userEvent.click(within(again).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
  },
};

function FromAMenu() {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLSpanElement>(null);
  return (
    <>
      <span ref={opener}>
        <Menu label="More" trigger={<Button>More</Button>} onAction={() => setOpen(true)}>
          <MenuItem id="rename">Rename</MenuItem>
        </Menu>
      </span>
      <Dialog
        title="Rename the map"
        isOpen={open}
        onOpenChange={setOpen}
        unitWidth={480}
        returnFocus={() => opener.current?.querySelector("button") ?? null}
      >
        <p style={{ margin: 0 }}>The row that opened this is gone, so focus returns to More.</p>
      </Dialog>
    </>
  );
}

/** Opened from a menu row: the row is gone when the dialog closes, so focus goes to the menu's button. */
export const OpenedFromAMenu: Story = {
  render: () => <FromAMenu />,
  play: async ({ canvasElement }) => {
    const more = within(canvasElement).getByRole("button", { name: "More" });
    const body = within(canvasElement.ownerDocument.body);
    more.focus();
    await userEvent.keyboard("{Enter}");
    await body.findByRole("menuitem", { name: "Rename" });
    await userEvent.keyboard("{Enter}");
    const dialog = await body.findByRole("dialog", { name: "Rename the map" });
    // Its width is in interface pixels, so it grows with the interface size.
    const unit = parseFloat(getComputedStyle(dialog).getPropertyValue("--u"));
    const modal = dialog.parentElement as HTMLElement;
    await expect(modal.getBoundingClientRect().width).toBeCloseTo(480 * unit, 0);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(body.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(more).toHaveFocus());
  },
};
