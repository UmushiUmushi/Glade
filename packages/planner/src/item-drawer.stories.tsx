// The item drawer in the planner's layout, with a made-up catalog and made-up modes (Build has the
// drawer, Draw and Dig don't), driven by the planner's reducer and keys, on a desktop (the Build
// panel) and on a phone (the toolbox sheet). Play steps check each part (docs/planner/screen.md, Items mode: the item drawer): search
// from its round button or `/`, by name, kind, id, category and tags, across every tab, forgiving a
// typo; the tabs (All and the categories), Sort's four orders, the count; the cards' pictures,
// names and footprints; the keyboard from the field to the cards and along them; the tab and the
// search kept through a change of mode; and on a phone, the count on the sheet's top line.

import type { Model } from "@glade/render";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useReducer, useRef } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";
import type { DrawerCategory, DrawerItem } from "./drawer-items";
import { drawerCount, ItemDrawer, type ItemDrawerHandle } from "./item-drawer";
import { keyAction } from "./keys";
import { ModeButtons, type ModeDef } from "./mode-buttons";
import { PlannerLayout } from "./planner-layout";
import { drawerView, initialPlanner, plannerReducer } from "./state";
import { StudioPanels } from "./studio-panels";
import { Toolbox } from "./toolbox";

const MODES: ModeDef[] = [
  { id: "build", label: "Build", icon: "home", tip: "Build mode: place things", drawer: true },
  { id: "draw", label: "Draw", icon: "pencil", tip: "Draw mode: draw lines" },
  { id: "dig", label: "Dig", icon: "layers", tip: "Dig mode: shape the ground" },
];

const CATEGORIES: DrawerCategory[] = [
  { id: "seats", label: "Seats" },
  { id: "tables", label: "Tables" },
  { id: "lights", label: "Lights" },
  { id: "storage", label: "Storage" },
  { id: "outdoors", label: "Outdoors" },
  { id: "other", label: "Other" },
];

const box = (at: [number, number, number], size: [number, number, number], color: string) => ({
  shape: "box" as const,
  at,
  size,
  color,
});
const post = (x: number, z: number, h: number, color: string) => ({
  shape: "cylinder" as const,
  at: [x, 0, z] as [number, number, number],
  radius: 0.04,
  height: h,
  color,
});
const model = (...parts: Model["parts"]): Model => ({ parts });

const WOOD = "#b98552";
const DARK = "#7a5234";

/** A made-up catalog: 13 items in 6 categories, two from packs, each with a small model. */
const ITEMS: DrawerItem[] = [
  [
    "oak-chair",
    "Oak Chair",
    "Seat",
    "seats",
    ["wood", "sittable"],
    4,
    "1 × 1 tile",
    model(
      post(0.2, 0.2, 0.4, DARK),
      post(0.8, 0.2, 0.4, DARK),
      post(0.2, 0.8, 0.4, DARK),
      post(0.8, 0.8, 0.4, DARK),
      box([0.5, 0.4, 0.5], [0.75, 0.08, 0.75], WOOD),
      box([0.5, 0.48, 0.15], [0.75, 0.55, 0.07], WOOD),
    ),
  ],
  [
    "sofa",
    "Sofa",
    "Seat",
    "seats",
    ["fabric", "sittable"],
    8,
    "2 × 1 tiles",
    model(
      box([1, 0, 0.5], [1.8, 0.35, 0.8], "#5aa0a0"),
      box([1, 0.35, 0.15], [1.8, 0.45, 0.15], "#5aa0a0"),
      box([0.15, 0.35, 0.5], [0.15, 0.2, 0.8], "#4a8a8a"),
      box([1.85, 0.35, 0.5], [0.15, 0.2, 0.8], "#4a8a8a"),
    ),
  ],
  [
    "stool",
    "Stool",
    "Seat",
    "seats",
    ["wood", "sittable"],
    1,
    "½ × ½ tile",
    model(
      { shape: "cylinder", at: [0.25, 0, 0.25], radius: 0.05, height: 0.35, color: DARK },
      { shape: "cylinder", at: [0.25, 0.35, 0.25], radius: 0.2, height: 0.06, color: WOOD },
    ),
  ],
  [
    "round-table",
    "Round Table",
    "Table",
    "tables",
    ["wood", "surface"],
    16,
    "2 × 2 tiles",
    model(
      { shape: "cylinder", at: [1, 0, 1], radius: 0.12, height: 0.55, color: DARK },
      { shape: "cylinder", at: [1, 0.55, 1], radius: 0.9, height: 0.08, color: WOOD, sides: 24 },
    ),
  ],
  [
    "long-table",
    "Long Table",
    "Table",
    "tables",
    ["wood", "surface"],
    12,
    "3 × 1 tiles",
    model(
      box([1.5, 0.6, 0.5], [2.8, 0.08, 0.9], WOOD),
      post(0.3, 0.2, 0.6, DARK),
      post(2.7, 0.2, 0.6, DARK),
      post(0.3, 0.8, 0.6, DARK),
      post(2.7, 0.8, 0.6, DARK),
    ),
  ],
  [
    "lamp-post",
    "Lamp Post",
    "Lamp",
    "lights",
    ["metal", "light"],
    1,
    "½ × ½ tile",
    model(
      { shape: "cylinder", at: [0.25, 0, 0.25], radius: 0.05, height: 1.6, color: "#3d3a40" },
      { shape: "sphere", at: [0.25, 1.75, 0.25], radius: 0.16, color: "#ffe9a0", finish: "glow" },
    ),
    "Lantern Lights",
  ],
  [
    "paper-lantern",
    "Paper Lantern",
    "Lamp",
    "lights",
    ["paper", "light"],
    1,
    "½ × ½ tile",
    model({
      shape: "sphere",
      at: [0.25, 0.3, 0.25],
      radius: 0.22,
      squash: 1.2,
      color: "#f4a3a3",
      finish: "glow",
    }),
    "Lantern Lights",
  ],
  [
    "bookshelf",
    "Bookshelf",
    "Shelf",
    "storage",
    ["wood", "storage"],
    2,
    "1 × ½ tiles",
    model(
      box([0.5, 0, 0.25], [0.95, 1.4, 0.45], DARK),
      box([0.5, 0.45, 0.27], [0.85, 0.3, 0.42], "#c45b4a"),
      box([0.5, 0.9, 0.27], [0.85, 0.3, 0.42], "#4a7ac4"),
    ),
  ],
  [
    "crate",
    "Crate",
    "Box",
    "storage",
    ["wood", "storage"],
    4,
    "1 × 1 tile",
    model(box([0.5, 0, 0.5], [0.8, 0.6, 0.8], WOOD)),
  ],
  [
    "camp-fire",
    "Camp Fire",
    "Fire",
    "outdoors",
    ["stone", "light"],
    4,
    "1 × 1 tile",
    model(
      {
        shape: "cylinder",
        at: [0.5, 0, 0.5],
        radius: 0.4,
        height: 0.12,
        color: "#9a948a",
        sides: 12,
      },
      {
        shape: "cone",
        at: [0.5, 0.12, 0.5],
        radius: 0.22,
        height: 0.45,
        color: "#ff9a3c",
        finish: "glow",
      },
    ),
    "Camping",
  ],
  [
    "swing",
    "Swing",
    "Toy",
    "outdoors",
    ["wood", "rope"],
    6,
    "1½ × 1 tiles",
    model(
      post(0.1, 0.5, 1.5, DARK),
      post(1.4, 0.5, 1.5, DARK),
      box([0.75, 1.5, 0.5], [1.4, 0.08, 0.08], DARK),
      box([0.75, 0.45, 0.5], [0.5, 0.06, 0.25], WOOD),
    ),
  ],
  [
    "mailbox",
    "Mailbox",
    "Sign",
    "other",
    ["metal"],
    1,
    "½ × ½ tile",
    model(post(0.25, 0.25, 0.8, DARK), box([0.25, 0.8, 0.25], [0.3, 0.25, 0.4], "#d8342c")),
  ],
  [
    "barrel",
    "Barrel",
    "Box",
    "storage",
    ["wood", "storage"],
    4,
    "1 × 1 tile",
    model({
      shape: "cylinder",
      at: [0.5, 0, 0.5],
      radius: 0.35,
      height: 0.8,
      color: WOOD,
      sides: 16,
    }),
  ],
].map(([id, name, kind, category, tags, area, footprint, m, pack], added) => ({
  id: `demo-${id as string}`,
  name: name as string,
  kind: kind as string,
  category: category as string,
  tags: tags as string[],
  area: area as number,
  footprint: footprint as string,
  picture: { model: m as Model },
  added,
  ...(pack ? { pack: pack as string } : {}),
}));

/** A phone, upright, as Storybook's viewport (the story tests use it). */
const PHONE_VIEWPORTS = {
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

function Planner(props: { phone: boolean }) {
  const [state, dispatch] = useReducer(
    plannerReducer,
    { mode: MODES[0].id, panel: "rail" },
    initialPlanner,
  );
  const drawer = useRef<ItemDrawerHandle>(null);
  const mode = MODES.find((m) => m.id === state.mode);
  const view = drawerView(state, state.mode);
  // The planner's keys, as the page hears them: the modes, and `/` for the search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement;
      const action = keyAction({ key: e.key, typing }, state, {
        modes: MODES.map((m) => m.id),
        views: ["2d"],
        drawers: MODES.filter((m) => m.drawer).map((m) => m.id),
      });
      if (action?.type === "search") {
        e.preventDefault();
        if (!state.sheetOpen) dispatch({ type: "sheet", open: true });
        drawer.current?.openSearch();
      } else if (action?.type === "mode") dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);
  const drawerHere = mode?.drawer && (
    <ItemDrawer
      ref={drawer}
      items={ITEMS}
      categories={CATEGORIES}
      view={view}
      onView={(change) => dispatch({ type: "drawer", mode: state.mode, change })}
      phone={props.phone}
      panel={!props.phone}
    />
  );
  const viewport = (
    <div style={{ padding: 18 }}>
      <ModeButtons state={state} dispatch={dispatch} modes={MODES} compact={props.phone} />
    </div>
  );
  if (!props.phone) {
    return (
      <PlannerLayout
        bar={<div />}
        viewport={viewport}
        panels={
          <StudioPanels
            state={state}
            dispatch={dispatch}
            mode={mode}
            first={
              mode?.drawer
                ? {
                    title: mode.label,
                    detail: drawerCount(ITEMS, CATEGORIES, view),
                    content: drawerHere,
                    grow: true,
                  }
                : undefined
            }
            layers={[]}
          />
        }
      />
    );
  }
  return (
    <PlannerLayout
      phone
      sheetOpen={state.sheetOpen}
      bar={<div />}
      viewport={viewport}
      toolbox={
        <Toolbox
          mode={mode}
          sheet={{
            open: state.sheetOpen,
            onOpenChange: (open: boolean) => dispatch({ type: "sheet", open }),
            detail: mode?.drawer ? drawerCount(ITEMS, CATEGORIES, view) : "Pointer",
          }}
        >
          {drawerHere}
        </Toolbox>
      }
    />
  );
}

const meta = {
  title: "Glade/Planner/Item drawer",
  component: Planner,
  args: { phone: false },
  parameters: { layout: "fullscreen", viewport: { options: PHONE_VIEWPORTS } },
} satisfies Meta<typeof Planner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Where the drawer is: the phone's toolbox sheet, or on the desktop the Build panel. */
const toolboxOf = (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  return within(
    canvas.queryByRole("region", { name: "Toolbox" }) ??
      canvas.getByRole("region", { name: "Build" }),
  );
};

/** `value`, which the step needs: a missing one fails it. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`No ${what}`);
  return value;
}

/** The names on the cards, in order (New Item first). */
function cardNames(canvasElement: HTMLElement): string[] {
  const cards = toolboxOf(canvasElement).getByRole("toolbar");
  return [...cards.querySelectorAll("[data-card]")].map(
    (c) => c.querySelector(".glade-card-name")?.textContent ?? "",
  );
}

/** Search: from its round button and from `/`, by every field, across every tab, with a typo. */
export const Search: Story = {
  play: async ({ canvasElement, step }) => {
    const toolbox = toolboxOf(canvasElement);
    const field = () => toolbox.getByRole("searchbox", { name: "Search the catalog" });
    const count = () => toolbox.getByRole("status");

    await step("the round button opens the field, with the keyboard in it", async () => {
      await expect(toolbox.queryByRole("searchbox")).toBeNull();
      await userEvent.click(toolbox.getByRole("button", { name: "Search the catalog" }));
      await expect(field()).toHaveFocus();
      await expect(field()).toHaveAttribute("placeholder", "Search by name, kind or ID");
      // About 60 % of the row.
      const row = need(field().closest(".glade-drawer-row"), "row").getBoundingClientRect().width;
      const grown = need(field().closest(".glade-drawer-search"), "field").getBoundingClientRect()
        .width;
      await expect(grown / row).toBeCloseTo(0.6, 1);
      await userEvent.click(toolbox.getByRole("button", { name: "Close search" }));
      await expect(toolbox.queryByRole("searchbox")).toBeNull();
      await expect(toolbox.getByRole("button", { name: "Search the catalog" })).toHaveFocus();
    });

    await step("`/` opens it from anywhere", async () => {
      (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
      await userEvent.keyboard("/");
      await expect(field()).toHaveFocus();
      await expect(field()).toHaveValue("");
    });

    await step("it finds across every tab: Lights chosen, a seat found", async () => {
      await userEvent.click(toolbox.getByRole("tab", { name: "Lights" }));
      await userEvent.click(field());
      await userEvent.type(field(), "sofa");
      await expect(cardNames(canvasElement)).toEqual(["New Item", "Sofa"]);
      await expect(count()).toHaveTextContent("1 item matches");
      await expect(toolbox.getByRole("toolbar", { name: "Search results" })).toBeVisible();
    });

    const search = async (query: string, names: string[]) => {
      await userEvent.clear(field());
      await userEvent.type(field(), query);
      await expect(cardNames(canvasElement).slice(1)).toEqual(names);
      await expect(count()).toHaveTextContent(
        `${names.length} ${names.length === 1 ? "item matches" : "items match"}`,
      );
    };
    await step("by name, kind, id, category and tags", async () => {
      await search("lantern", ["Paper Lantern"]);
      await search("toy", ["Swing"]);
      await search("demo-crate", ["Crate"]);
      await search("outdoors", ["Camp Fire", "Swing"]);
      await search("rope", ["Swing"]);
    });

    await step("forgiving a typo", async () => {
      await search("chiar", ["Oak Chair"]);
      await search("bookshlef", ["Bookshelf"]);
      await search("mialbox", ["Mailbox"]);
    });

    await step("saying so when nothing matches", async () => {
      await userEvent.clear(field());
      await userEvent.type(field(), "zebra");
      await expect(cardNames(canvasElement)).toEqual(["New Item"]);
      await expect(count()).toHaveTextContent("0 items match");
      await expect(toolbox.getByText(/^Nothing matches “zebra”/)).toBeVisible();
    });

    await step("Esc clears the field, then closes it", async () => {
      await userEvent.keyboard("{Escape}");
      await expect(field()).toHaveValue("");
      await expect(count()).toHaveTextContent("2 items");
      await userEvent.keyboard("{Escape}");
      await expect(toolbox.queryByRole("searchbox")).toBeNull();
    });
  },
};

/** Tabs: All and the game's categories. Sort's four orders. The count. */
export const TabsSortAndCount: Story = {
  play: async ({ canvasElement, step }) => {
    const toolbox = toolboxOf(canvasElement);
    const doc = within(canvasElement.ownerDocument.body);

    await step("the tabs are All, then the categories", async () => {
      const tabs = toolbox.getAllByRole("tab").map((t) => t.textContent);
      await expect(tabs).toEqual(["All", ...CATEGORIES.map((c) => c.label)]);
      await expect(toolbox.getByRole("tab", { name: "All" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(toolbox.getByRole("status")).toHaveTextContent("13 items");
    });

    await step("a tab shows its category, and the count follows", async () => {
      await userEvent.click(toolbox.getByRole("tab", { name: "Storage" }));
      await expect(cardNames(canvasElement)).toEqual(["New Item", "Barrel", "Bookshelf", "Crate"]);
      await expect(toolbox.getByRole("status")).toHaveTextContent("3 items");
      await userEvent.click(toolbox.getByRole("tab", { name: "All" }));
    });

    const sortBy = async (order: string) => {
      await userEvent.click(toolbox.getByRole("button", { name: /^Sort: / }));
      const menu = await doc.findByRole("menu", { name: /^Sort: / });
      const rows = within(menu).getAllByRole("menuitemradio");
      await expect(rows.map((r) => r.textContent)).toEqual([
        "Name A–Z",
        "Newest first",
        "Biggest first",
        "Pack",
      ]);
      await userEvent.click(within(menu).getByRole("menuitemradio", { name: order }));
      await waitFor(() => expect(doc.queryByRole("menu")).toBeNull());
      await expect(toolbox.getByRole("button", { name: `Sort: ${order}` })).toBeVisible();
    };

    await step("Sort opens a menu downward in the panel, with four orders", async () => {
      const sort = toolbox.getByRole("button", { name: "Sort: Name A–Z" });
      await userEvent.click(sort);
      const menu = await doc.findByRole("menu", { name: /^Sort: / });
      await expect(menu.getBoundingClientRect().top).toBeGreaterThanOrEqual(
        sort.getBoundingClientRect().bottom,
      );
      await expect(within(menu).getByRole("menuitemradio", { name: "Name A–Z" })).toHaveAttribute(
        "aria-checked",
        "true",
      );
      await userEvent.keyboard("{Escape}");
    });

    await step("Name A–Z", async () => {
      await expect(cardNames(canvasElement).slice(1, 4)).toEqual([
        "Barrel",
        "Bookshelf",
        "Camp Fire",
      ]);
    });
    await step("Newest first", async () => {
      await sortBy("Newest first");
      await expect(cardNames(canvasElement).slice(1, 3)).toEqual(["Barrel", "Mailbox"]);
    });
    await step("Biggest first", async () => {
      await sortBy("Biggest first");
      await expect(cardNames(canvasElement).slice(1, 4)).toEqual([
        "Round Table",
        "Long Table",
        "Sofa",
      ]);
    });
    await step("Pack: the game's own first, then each pack", async () => {
      await sortBy("Pack");
      await expect(cardNames(canvasElement).slice(-3)).toEqual([
        "Camp Fire",
        "Lamp Post",
        "Paper Lantern",
      ]);
    });
  },
};

/** Cards: New Item (greyed), then each item's picture, name, and footprint on hover. */
export const Cards: Story = {
  play: async ({ canvasElement, step }) => {
    const toolbox = toolboxOf(canvasElement);
    const doc = within(canvasElement.ownerDocument.body);

    await step("New Item comes first, greyed", async () => {
      const add = toolbox.getByRole("button", { name: "New item: open the builder" });
      await expect(add).toHaveAttribute("aria-disabled", "true");
      await expect(cardNames(canvasElement)[0]).toBe("New Item");
    });

    await step("each card has its name and a picture drawn from its model", async () => {
      const chair = toolbox.getByRole("button", { name: "Oak Chair, Seat" });
      await expect(chair).toHaveTextContent("Oak Chair");
      const picture = need(chair.querySelector("canvas"), "picture");
      await waitFor(() => expect(picture).toHaveAttribute("data-drawn"));
      const { width, height } = picture;
      const pixels = need(picture.getContext("2d"), "2D canvas").getImageData(
        0,
        0,
        width,
        height,
      ).data;
      const painted = (x: number, y: number) => pixels[(y * width + x) * 4 + 3] > 0;
      // Painted in the middle, clear in the corners.
      await expect(painted(width >> 1, height >> 1)).toBe(true);
      await expect(painted(1, 1)).toBe(false);
      // Another model, another picture.
      const sofa = need(
        toolbox.getByRole("button", { name: "Sofa, Seat" }).querySelector("canvas"),
        "picture",
      );
      await waitFor(() => expect(sofa).toHaveAttribute("data-drawn"));
      await expect(sofa.toDataURL()).not.toBe(picture.toDataURL());
    });

    await step("its whole name and its footprint show on hover", async () => {
      await userEvent.hover(toolbox.getByRole("button", { name: "Sofa, Seat" }));
      await expect(await doc.findByRole("tooltip")).toHaveTextContent("Sofa · 2 × 1 tiles");
      await userEvent.unhover(toolbox.getByRole("button", { name: "Sofa, Seat" }));
    });
  },
};

/** The keyboard: `↓` from the field to the first card, the arrows along the cards, `↑` back. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const toolbox = toolboxOf(canvasElement);
    const focused = () => canvasElement.ownerDocument.activeElement;
    await userEvent.keyboard("/");
    const field = toolbox.getByRole("searchbox", { name: "Search the catalog" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(focused()).toHaveAccessibleName("Barrel, Box");
    await userEvent.keyboard("{ArrowRight}");
    await expect(focused()).toHaveAccessibleName("Bookshelf, Shelf");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await expect(focused()).toHaveAccessibleName("New item: open the builder");
    await userEvent.keyboard("{ArrowLeft}");
    await expect(focused()).toHaveAccessibleName("New item: open the builder");
    await userEvent.keyboard("{End}");
    await expect(focused()).toHaveAccessibleName("Swing, Toy");
    // The card in view: the row scrolled to it.
    const row = toolbox.getByRole("toolbar", { name: "Items" }).getBoundingClientRect();
    const card = (focused() as Element).getBoundingClientRect();
    await expect(card.right).toBeLessThanOrEqual(row.right + 1);
    await userEvent.keyboard("{Home}");
    await expect(focused()).toHaveAccessibleName("New item: open the builder");
    await userEvent.keyboard("{ArrowUp}");
    await expect(field).toHaveFocus();
    // Tab leaves the field for the tabs, and reaches one card, the one the keyboard was on.
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    await expect(focused()).toHaveAccessibleName("Bookshelf, Shelf");
    await userEvent.click(field);
    await userEvent.tab();
    await expect(focused()).toHaveAccessibleName("Close search");
    await userEvent.tab();
    await expect(focused()).toHaveAttribute("role", "tab");
    await userEvent.tab();
    await expect(focused()).toHaveAccessibleName("Sort: Name A–Z");
    await userEvent.tab();
    await expect(focused()).toHaveAccessibleName("Bookshelf, Shelf");
  },
};

/** The tab and the search survive a change of mode, and come back with it. */
export const SurvivesAModeChange: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toolbox = toolboxOf(canvasElement);
    await userEvent.click(toolbox.getByRole("tab", { name: "Lights" }));
    await userEvent.click(toolbox.getByRole("button", { name: "Search the catalog" }));
    await userEvent.type(toolbox.getByRole("searchbox"), "post");
    await expect(cardNames(canvasElement)).toEqual(["New Item", "Lamp Post"]);

    // Draw has no drawer: no Build panel, no search, no tabs.
    await userEvent.click(canvas.getByRole("button", { name: "Draw mode" }));
    await expect(canvas.queryByRole("region", { name: "Build" })).toBeNull();
    await expect(canvas.queryByRole("searchbox")).toBeNull();
    await expect(canvas.queryByRole("tab")).toBeNull();
    // A mode key, with the keyboard out of the field.
    await userEvent.keyboard("3");
    await expect(canvas.getByRole("button", { name: "Dig mode" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await userEvent.keyboard("1");
    const back = toolboxOf(canvasElement);
    await expect(back.getByRole("searchbox")).toHaveValue("post");
    await expect(cardNames(canvasElement)).toEqual(["New Item", "Lamp Post"]);
    await userEvent.click(back.getByRole("button", { name: "Close search" }));
    await expect(back.getByRole("tab", { name: "Lights" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(cardNames(canvasElement)).toEqual(["New Item", "Lamp Post", "Paper Lantern"]);
  },
};

/** On a phone: the sheet's top line reads the mode and the item count, which follows a search. */
export const OnAPhone: Story = {
  args: { phone: true },
  parameters: { frame: false },
  globals: { viewport: { value: "phone", isRotated: false } },
  play: async ({ canvasElement }) => {
    const toolbox = toolboxOf(canvasElement);
    const line = toolbox.getByRole("button", { name: "Build 13 items" });
    await expect(line).toHaveAttribute("aria-expanded", "true");
    // The count is on the line, not in the drawer's row.
    await expect(toolbox.queryByRole("status")).toBeNull();
    await expect(toolbox.getByRole("tab", { name: "All" })).toBeVisible();
    await expect(toolbox.getByRole("button", { name: /^Sort: / })).toBeVisible();
    const chair = toolbox.getByRole("button", { name: "Oak Chair, Seat" });
    await expect(chair.getBoundingClientRect().width).toBeLessThan(
      toolbox.getByRole("button", { name: "New item: open the builder" }).getBoundingClientRect()
        .width + 1,
    );
    await waitFor(() => expect(chair.querySelector("canvas")).toHaveAttribute("data-drawn"));

    await userEvent.click(toolbox.getByRole("tab", { name: "Storage" }));
    await expect(toolbox.getByRole("button", { name: "Build 3 items" })).toBeVisible();
    await userEvent.click(toolbox.getByRole("button", { name: "Search the catalog" }));
    await userEvent.type(toolbox.getByRole("searchbox"), "wood");
    await expect(toolbox.getByRole("button", { name: "Build 8 items match" })).toBeVisible();

    // Closed, the line still reads the count; `/` opens the sheet and the search.
    await userEvent.click(toolbox.getByRole("button", { name: "Build 8 items match" }));
    await expect(toolbox.getByRole("button", { name: "Build 8 items match" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("/");
    await expect(toolbox.getByRole("searchbox")).toHaveFocus();
    await expect(toolbox.getByRole("button", { name: "Build 8 items match" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  },
};
