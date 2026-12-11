// Steps the whole-planner stories share: picking a view as a person would (the desktop's View tabs,
// or the phone's View control and its menu), finding the item drawer (the desktop's Items panel,
// or the phone's toolbox sheet) and the Layers panel, opened if folded, and waiting for the view to
// land after a zoom, a turn or Fit, which glide.

import { FIT_GLIDE_MS } from "@glade/viewport";
import { expect, userEvent, waitFor, within } from "storybook/test";

/**
 * Waits until a zoom, a turn or Fit has landed: they glide for FIT_GLIDE_MS at most, by the clock,
 * so any frame drawn after that has them where they go.
 */
export async function glideLanded() {
  await new Promise((done) => setTimeout(done, FIT_GLIDE_MS + 150));
  for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
}

/** The first 3D picture is drawn in software in the test browser, which takes a while. */
const SLOW = { timeout: 30_000 };

/**
 * Picks a view, "Plan", "Iso" or "Walk", and gives the keyboard back to the page: a made-up click
 * leaves the control showing its focus ring, as if reached by keyboard, and such a control keeps
 * Space.
 */
export async function pickView(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const control = await waitFor(
    () =>
      canvas.queryByRole("radio", { name }) ??
      canvas.getByRole("button", { name: /^View: .*\. Change view$/ }),
    SLOW,
  );
  if (control.getAttribute("role") === "radio") {
    if (control.getAttribute("aria-checked") !== "true") await userEvent.click(control);
    await waitFor(() => expect(control).toBeChecked(), SLOW);
    control.blur();
    return;
  }
  if (control.getAttribute("aria-label") === `View: ${name}. Change view`) return;
  await userEvent.click(control);
  const menu = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name }));
  const shown = await canvas.findByRole("button", { name: `View: ${name}. Change view` }, SLOW);
  await waitFor(() => expect(shown).toHaveFocus());
  shown.blur();
}

/** A desktop panel by its heading ("Items", "Layers"), opened if it is folded. */
export async function openPanel(canvasElement: HTMLElement, title: string) {
  const region = within(canvasElement).getByRole("region", { name: title });
  const head = within(within(region).getByRole("heading", { level: 2 })).getByRole("button");
  if (head.getAttribute("aria-expanded") !== "true") await userEvent.click(head);
  return region;
}

/** Where the item drawer is: the phone's toolbox sheet, or the desktop's Items panel. */
export function drawerPlace(canvasElement: HTMLElement): HTMLElement {
  const canvas = within(canvasElement);
  return (
    canvas.queryByRole("region", { name: "Toolbox" }) ??
    canvas.getByRole("region", { name: "Items" })
  );
}
