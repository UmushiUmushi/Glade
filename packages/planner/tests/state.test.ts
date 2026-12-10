// The planner's own state: one active tool, the select mode and ruler, hiding layer rows, the
// "Always on" ticks locking the grid and area rows, the panels, the phone's toolbox sheet, and the
// map layers and host lines that follow; the item drawer's tab, search and order in each mode; and
// the swatch picked in each mode's palette.

import { describe, expect, it } from "vitest";
import {
  activeTool,
  drawerView,
  hostLines,
  initialPlanner,
  isHandHeld,
  isLocked,
  isVisible,
  mapLayers,
  plannerReducer,
  railSwap,
  railViewTool,
  toolInHandName,
  type LayerRow,
  type PlannerAction,
  type PlannerState,
} from "../src/state";
import { pickedSwatch, type Swatch } from "../src/palette";

const run = (...actions: PlannerAction[]): PlannerState =>
  actions.reduce(plannerReducer, initialPlanner());

describe("a new planner", () => {
  it("starts with the Pointer, Set, no ruler, every row shown, the grid always on", () => {
    const s = initialPlanner();
    expect(s.tool).toBe("pointer");
    expect(s.selectMode).toBe("set");
    expect(s.ruler).toBe(false);
    expect(s.hidden).toEqual([]);
    expect(s.alwaysOn).toEqual({ grid: true, area: false });
    expect(s.panels).toEqual({});
    expect(s.hour).toBe(12);
    expect(s.snow).toBe(false);
    expect(initialPlanner({ hour: 7 })).toMatchObject({ hour: 7 });
  });
});

describe("holding Space", () => {
  const hold: PlannerAction = { type: "hold-hand", on: true };
  const letGo: PlannerAction = { type: "hold-hand", on: false };

  it("gives the Hand from any tool, keeping the picked tool, shown with the held dot", () => {
    for (const tool of ["pointer", "lasso", "magic"] as const) {
      const s = run({ type: "tool", tool }, hold);
      expect(s.tool).toBe(tool);
      expect(activeTool(s)).toBe("hand");
      expect(isHandHeld(s)).toBe(true);
    }
  });

  it("gives the picked tool back when Space is let go", () => {
    const s = run({ type: "tool", tool: "lasso" }, hold, letGo);
    expect(activeTool(s)).toBe("lasso");
    expect(isHandHeld(s)).toBe(false);
  });

  it("with the Hand picked already, shows no held dot and keeps the Hand", () => {
    const s = run({ type: "tool", tool: "hand" }, hold);
    expect(activeTool(s)).toBe("hand");
    expect(isHandHeld(s)).toBe(false);
    expect(activeTool(plannerReducer(s, letGo))).toBe("hand");
  });

  it("is the same state when nothing changes", () => {
    const s = initialPlanner();
    expect(plannerReducer(s, letGo)).toBe(s);
  });
});

describe("the rail's Tools button", () => {
  const hold: PlannerAction = { type: "hold-hand", on: true };

  it("shows the Pointer on a new map, and swaps to the Camera and back", () => {
    const s = initialPlanner();
    expect(railViewTool(s)).toBe("pointer");
    expect(railSwap(s)).toBe("hand");
    const camera = plannerReducer(s, { type: "tool", tool: railSwap(s) });
    expect(railViewTool(camera)).toBe("hand");
    expect(railSwap(camera)).toBe("pointer");
  });

  it("with a select tool in hand, shows the one last in hand and takes it", () => {
    const fromCamera = run({ type: "tool", tool: "hand" }, { type: "tool", tool: "lasso" });
    expect(railViewTool(fromCamera)).toBe("hand");
    expect(railSwap(fromCamera)).toBe("hand");
    const fromPointer = run(
      { type: "tool", tool: "hand" },
      { type: "tool", tool: "pointer" },
      { type: "tool", tool: "magic" },
    );
    expect(railViewTool(fromPointer)).toBe("pointer");
    expect(railSwap(fromPointer)).toBe("pointer");
  });

  it("shows the Camera while Space is held, and the picked one after", () => {
    const s = run({ type: "tool", tool: "lasso" }, hold);
    expect(railViewTool(s)).toBe("hand");
    expect(s.lastViewTool).toBe("pointer");
    expect(railViewTool(plannerReducer(s, { type: "hold-hand", on: false }))).toBe("pointer");
  });
});

describe("Preview", () => {
  it("puts the Hand in hand, and gives the tool from before back when it ends", () => {
    const s = run({ type: "tool", tool: "lasso" }, { type: "preview", on: true });
    expect(activeTool(s)).toBe("hand");
    expect(activeTool(plannerReducer(s, { type: "preview", on: false }))).toBe("lasso");
  });
});

describe("tools", () => {
  it("hold one active tool: picking one puts the last one down", () => {
    expect(run({ type: "tool", tool: "hand" }).tool).toBe("hand");
    expect(run({ type: "tool", tool: "hand" }, { type: "tool", tool: "lasso" }).tool).toBe("lasso");
  });

  it("remember the select tool used last, through other tools", () => {
    expect(initialPlanner().lastSelectTool).toBe("select-rect");
    const s = run({ type: "tool", tool: "lasso" }, { type: "tool", tool: "hand" });
    expect(s.tool).toBe("hand");
    expect(s.lastSelectTool).toBe("lasso");
  });

  it("do nothing when the active one is picked again", () => {
    const s = initialPlanner();
    expect(plannerReducer(s, { type: "tool", tool: "pointer" })).toBe(s);
  });
});

describe("select mode and ruler", () => {
  it("change, and stay the same object when nothing changes", () => {
    const s = run({ type: "select-mode", mode: "add" }, { type: "ruler", on: true });
    expect(s.selectMode).toBe("add");
    expect(s.ruler).toBe(true);
    expect(plannerReducer(s, { type: "ruler", on: true })).toBe(s);
    expect(plannerReducer(s, { type: "select-mode", mode: "add" })).toBe(s);
  });
});

describe("layer rows", () => {
  it("hide and show again", () => {
    const hidden = run({ type: "toggle-layer", id: "flowers" });
    expect(isVisible(hidden, "flowers")).toBe(false);
    expect(
      isVisible(plannerReducer(hidden, { type: "toggle-layer", id: "flowers" }), "flowers"),
    ).toBe(true);
  });

  it("lock the area row until Always on: Area is ticked, and the grid row when it's unticked", () => {
    const s = initialPlanner();
    expect(isLocked(s, "area")).toBe(true);
    expect(isVisible(s, "area")).toBe(false);
    expect(isLocked(s, "grid")).toBe(false);
    expect(plannerReducer(s, { type: "toggle-layer", id: "area" })).toBe(s);
    const ticked = plannerReducer(s, { type: "always-on", layer: "area", on: true });
    expect(isVisible(ticked, "area")).toBe(true);
    const gridOff = plannerReducer(s, { type: "always-on", layer: "grid", on: false });
    expect(isVisible(gridOff, "grid")).toBe(false);
    expect(plannerReducer(gridOff, { type: "always-on", layer: "grid", on: false })).toBe(gridOff);
  });
});

describe("the phone's toolbox sheet", () => {
  it("starts open, closes and opens, and stays the same object when nothing changes", () => {
    expect(initialPlanner().sheetOpen).toBe(true);
    const closed = run({ type: "sheet", open: false });
    expect(closed.sheetOpen).toBe(false);
    expect(plannerReducer(closed, { type: "sheet", open: false })).toBe(closed);
    expect(plannerReducer(closed, { type: "sheet", open: true }).sheetOpen).toBe(true);
  });

  it("names the tool in hand: the Camera, the Pointer, or Select for any select tool", () => {
    expect(toolInHandName(initialPlanner())).toBe("Pointer");
    expect(toolInHandName(run({ type: "tool", tool: "hand" }))).toBe("Camera");
    expect(toolInHandName(run({ type: "tool", tool: "lasso" }))).toBe("Select");
    expect(toolInHandName(run({ type: "tool", tool: "magic" }))).toBe("Select");
    // Space held: the Camera, whatever is picked.
    expect(toolInHandName(run({ type: "hold-hand", on: true }))).toBe("Camera");
  });
});

describe("time and snow", () => {
  it("change, and stay the same object when nothing changes", () => {
    const s = run({ type: "hour", hour: 16.5 }, { type: "snow", on: true });
    expect(s).toMatchObject({ hour: 16.5, snow: true });
    expect(plannerReducer(s, { type: "hour", hour: 16.5 })).toBe(s);
    expect(plannerReducer(s, { type: "snow", on: true })).toBe(s);
  });
});

describe("the viewport", () => {
  it("starts in 3D with the iso camera, the menu open, no preview, in the mode given", () => {
    expect(initialPlanner({ mode: "first" })).toMatchObject({
      mode: "first",
      view: "3d",
      camera: "iso",
      preview: false,
      viewMenu: "open",
    });
    expect(initialPlanner({ view: "2d" }).view).toBe("2d");
  });

  it("changes mode, view, camera, preview and the menu, and stays the same when nothing changes", () => {
    const s = run(
      { type: "mode", mode: "second" },
      { type: "view", view: "2d" },
      { type: "camera", camera: "walk" },
      { type: "preview", on: true },
      { type: "view-menu", open: false },
    );
    expect(s).toMatchObject({
      mode: "second",
      view: "2d",
      camera: "walk",
      preview: true,
      viewMenu: "closed",
    });
    for (const a of [
      { type: "mode", mode: "second" },
      { type: "view", view: "2d" },
      { type: "camera", camera: "walk" },
      { type: "preview", on: true },
      { type: "view-menu", open: false },
    ] as PlannerAction[]) {
      expect(plannerReducer(s, a)).toBe(s);
    }
  });
});

describe("a mode change", () => {
  it("never arms a tool: the tool in hand stays in hand", () => {
    for (const tool of ["pointer", "hand", "lasso", "magic"] as const) {
      const s = run({ type: "mode", mode: "first" }, { type: "tool", tool });
      const after = plannerReducer(s, { type: "mode", mode: "second" });
      expect(after.mode).toBe("second");
      expect(after.tool).toBe(tool);
      expect(activeTool(after)).toBe(tool);
    }
  });

  it("keeps the Hand held by Space, and gives the tool back after", () => {
    const s = run({ type: "hold-hand", on: true }, { type: "mode", mode: "second" });
    expect(activeTool(s)).toBe("hand");
    expect(activeTool(plannerReducer(s, { type: "hold-hand", on: false }))).toBe("pointer");
  });
});

describe("the panels", () => {
  it("keep what a person folded or opened, each on its own", () => {
    const s = run(
      { type: "fold", panel: "layers", open: false },
      { type: "fold", panel: "environment", open: true },
    );
    expect(s.panels).toEqual({ layers: false, environment: true });
    expect(plannerReducer(s, { type: "fold", panel: "layers", open: false })).toBe(s);
  });

  it("stay folded or open through a change of mode and Preview", () => {
    const s = run(
      { type: "fold", panel: "layers", open: false },
      { type: "mode", mode: "second" },
      { type: "preview", on: true },
      { type: "preview", on: false },
    );
    expect(s.panels).toEqual({ layers: false });
  });
});

describe("mapLayers", () => {
  const rows: LayerRow[] = [
    { id: "big", label: "Big things", icon: "x", layers: ["things"] },
    { id: "small", label: "Small things", icon: "x", layers: ["things"] },
    { id: "ground", label: "Ground", icon: "x", layers: ["ground", "edges"] },
  ];
  const defaults = { things: true, ground: true, edges: true, sky: true };

  it("shows every map layer while every row shows", () => {
    expect(mapLayers(initialPlanner(), rows, defaults)).toEqual(defaults);
  });

  it("hides a map layer when any row that names it is hidden, and leaves unnamed ones alone", () => {
    const s = run({ type: "toggle-layer", id: "small" }, { type: "toggle-layer", id: "ground" });
    expect(mapLayers(s, rows, defaults)).toEqual({
      things: false,
      ground: false,
      edges: false,
      sky: true,
    });
  });
});

describe("hostLines", () => {
  const rows: LayerRow[] = [
    { id: "things", label: "Things", icon: "x", layers: ["things"] },
    { id: "grid", label: "Grid", icon: "x", layers: [], host: "grid" },
    { id: "area", label: "Area", icon: "x", layers: [], host: "area" },
  ];
  const blocks = { grid: "block" };

  it("shows the mode's grid, else the map's first, and only the area under the pointer", () => {
    expect(hostLines(initialPlanner(), rows, blocks, "tile")).toEqual({
      grid: "block",
      areas: "pointer",
    });
    expect(hostLines(initialPlanner(), rows, undefined, "tile")).toEqual({
      grid: "tile",
      areas: "pointer",
    });
    expect(hostLines(initialPlanner(), rows, {}, "tile").grid).toBe("tile");
  });

  it("hides the grid with the Grid row's eye, and shows it again", () => {
    const off = run({ type: "toggle-layer", id: "grid" });
    expect(hostLines(off, rows, blocks, "tile").grid).toBeNull();
    const on = plannerReducer(off, { type: "toggle-layer", id: "grid" });
    expect(hostLines(on, rows, blocks, "tile").grid).toBe("block");
  });

  it("shows no grid while Always on: Grid is unticked (the spotlight comes later)", () => {
    const s = run({ type: "always-on", layer: "grid", on: false });
    expect(hostLines(s, rows, blocks, "tile").grid).toBeNull();
  });

  it("shows every area once Always on: Area is ticked, and none with the Area row's eye closed", () => {
    const all = run({ type: "always-on", layer: "area", on: true });
    expect(hostLines(all, rows, blocks, "tile").areas).toBe("all");
    const closed = plannerReducer(all, { type: "toggle-layer", id: "area" });
    expect(hostLines(closed, rows, blocks, "tile").areas).toBe("none");
    const unticked = plannerReducer(closed, { type: "always-on", layer: "area", on: false });
    expect(hostLines(unticked, rows, blocks, "tile").areas).toBe("pointer");
  });

  it("shows none of a row's lines on a map without the row", () => {
    const s = run({ type: "always-on", layer: "area", on: true });
    expect(hostLines(s, rows.slice(0, 2), undefined, "cell")).toEqual({
      grid: "cell",
      areas: "none",
    });
    expect(hostLines(s, rows.slice(0, 1), undefined, "cell").grid).toBeNull();
  });

  it("shows no grid on a map that has none", () => {
    expect(hostLines(initialPlanner(), rows, undefined, null).grid).toBeNull();
  });
});

describe("the item drawer", () => {
  const s = initialPlanner({ mode: "items" });

  it("starts on All, with no search, by name, in every mode", () => {
    expect(drawerView(s, "items")).toEqual({
      tab: "all",
      query: "",
      searching: false,
      sort: "name",
    });
    expect(drawerView(s, "other")).toEqual(drawerView(s, "items"));
  });

  it("keeps each mode's tab, search and order, through a change of mode", () => {
    let t = plannerReducer(s, { type: "drawer", mode: "items", change: { tab: "seats" } });
    t = plannerReducer(t, {
      type: "drawer",
      mode: "items",
      change: { searching: true, query: "oak", sort: "newest" },
    });
    t = plannerReducer(t, { type: "drawer", mode: "floor", change: { tab: "lights" } });
    t = plannerReducer(t, { type: "mode", mode: "paths" });
    t = plannerReducer(t, { type: "mode", mode: "items" });
    expect(drawerView(t, "items")).toEqual({
      tab: "seats",
      query: "oak",
      searching: true,
      sort: "newest",
    });
    expect(drawerView(t, "floor").tab).toBe("lights");
  });

  it("stays the same object when nothing changes", () => {
    expect(plannerReducer(s, { type: "drawer", mode: "items", change: { tab: "all" } })).toBe(s);
    const t = plannerReducer(s, { type: "drawer", mode: "items", change: { query: "a" } });
    expect(plannerReducer(t, { type: "drawer", mode: "items", change: { query: "a" } })).toBe(t);
  });
});

describe("the palette's pick", () => {
  const swatch = (id: string): Swatch => ({
    id,
    name: id.toUpperCase(),
    picture: { color: "#808080", size: 1, shapes: [] },
  });
  const swatches = ["stone", "brick", "dirt"].map(swatch);
  const pick = (id: string) => ({ type: "palette", mode: "paths", pick: id }) as const;

  it("is the first swatch until one is picked: one is always picked", () => {
    const s = initialPlanner();
    expect(pickedSwatch(swatches, s.palettes.paths)?.id).toBe("stone");
    expect(pickedSwatch(swatches, "gone")?.id).toBe("stone");
    expect(pickedSwatch([], undefined)).toBeUndefined();
  });

  it("is kept for each mode, through a visit to another mode", () => {
    const s = run(
      { type: "mode", mode: "paths" },
      pick("brick"),
      { type: "palette", mode: "decor", pick: "rose" },
      { type: "mode", mode: "items" },
      { type: "mode", mode: "paths" },
    );
    expect(pickedSwatch(swatches, s.palettes.paths)?.id).toBe("brick");
    expect(s.palettes).toEqual({ paths: "brick", decor: "rose" });
  });

  it("stays the same object when the picked swatch is picked again", () => {
    const s = run(pick("dirt"));
    expect(plannerReducer(s, pick("dirt"))).toBe(s);
  });
});

describe("the item card in hand (Place)", () => {
  const take = { type: "card", card: "chair" } as const;

  it("is taken by a click on a card: Place is in hand, nothing else", () => {
    const s = run(take);
    expect(s.tool).toBe("place");
    expect(s.card).toBe("chair");
    expect(activeTool(s)).toBe("place");
    expect(toolInHandName(s)).toBe("Place");
    expect(railViewTool(s)).toBe("pointer");
  });

  it("is put down by a second click on it: the Pointer is in hand", () => {
    const s = run(take, take);
    expect(s.tool).toBe("pointer");
    expect(s.card).toBeNull();
  });

  it("is swapped for another card by a click on that one", () => {
    const s = run(take, { type: "card", card: "lamp" });
    expect(s.tool).toBe("place");
    expect(s.card).toBe("lamp");
  });

  it("is put down when another tool is picked", () => {
    for (const tool of ["pointer", "hand", "lasso"] as const) {
      const s = run(take, { type: "tool", tool });
      expect(s.tool).toBe(tool);
      expect(s.card).toBeNull();
    }
  });

  it("can't be picked as a tool without a card", () => {
    expect(run({ type: "tool", tool: "place" })).toEqual(initialPlanner());
  });

  it("stays in hand under the held Camera, and comes back when Space is let go", () => {
    const held = run(take, { type: "hold-hand", on: true });
    expect(activeTool(held)).toBe("hand");
    const back = plannerReducer(held, { type: "hold-hand", on: false });
    expect(activeTool(back)).toBe("place");
    expect(back.card).toBe("chair");
  });

  it("stays in a mode with the item drawer, and is put down in one without it", () => {
    const start = plannerReducer(initialPlanner({ mode: "items" }), take);
    const kept = plannerReducer(start, { type: "mode", mode: "more-items", drawer: true });
    expect(kept.card).toBe("chair");
    const down = plannerReducer(start, { type: "mode", mode: "paths" });
    expect(down.mode).toBe("paths");
    expect(down.tool).toBe("pointer");
    expect(down.card).toBeNull();
  });
});
