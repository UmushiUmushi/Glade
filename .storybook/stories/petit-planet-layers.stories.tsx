// Petit Planet's Buildings and Furniture rows in the whole planner (the app, its registry and a
// real editor worker): the island holds a cottage (a building) and, east of it, a chair and a short
// picket fence. Buildings hides the cottage alone and Furniture the chair and the fence alone, in
// the Plan, in Iso and in Walk, from the side panel, the rail and the phone's top bar. Where the
// picture changes is read back through the coordinates pill: the pointer is put there and the pill
// names the tile. A hidden cottage still counts: the map stays the same, and so do its problems.
// The real-size sample island opens in "Sample island", for pictures (not a test: 3D is slow in
// the test browser).

import { bind, loadMap, validate, type Bound, type Doc } from "@glade/core";
import { petitPlanet, putItem, type Item, type MapDoc } from "@glade/petit-planet-profile";
import { islandCatalog, maps, modelsCatalog } from "@glade/petit-planet-profile/samples";
import { App } from "@glade/web/src/app/app";
import { games as registry, type GladeGame } from "@glade/web/src/app/games";
import { memoryHistory } from "@glade/web/src/app/routes";
import type { ApiClient } from "@glade/web/src/platform/api-client";
import type { RenderableMap } from "@glade/render";
import {
  browserEditor,
  type EditorBridge,
  type OpenEditor,
} from "@glade/web/src/platform/editor-bridge";
import { MapScene } from "@glade/three";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo } from "react";
import type { Group } from "three";
import { expect, fireEvent, fn, userEvent, waitFor, within } from "storybook/test";

/** The planner never asks the server anything yet (only the home page does). */
const api: ApiClient = { getJson: () => new Promise(() => {}) };

const petit = registry.find((g) => g.id === "petit-planet") as GladeGame;
const planner = petit.planner!;
/** The island bound to made-up items with real models: a cottage, a chair, a picket. */
const island = bind(petitPlanet.maps[petitPlanet.defaultMap], modelsCatalog);
/** The app's games, Petit Planet's island bound to `map`'s catalog. */
const gamesWith = (map: Bound<RenderableMap>): GladeGame[] =>
  registry.map((g) => (g === petit ? { ...g, planner: { ...planner, map } } : g));
const games = gamesWith(island);
/** The real-size sample island, with its own made-up catalog. */
const sample = bind(petitPlanet.maps[petitPlanet.defaultMap], islandCatalog);

const COTTAGE = { x: 30, y: 30, w: 3, h: 2 };
const FURNITURE = { x: 38, y: 30, w: 3, h: 4 };

/**
 * The island with a cottage and, a few tiles east, a chair and three linked pickets; and, when
 * asked, a second chair on the cottage.
 */
function islandDoc(chairOnTheCottage = false): Doc {
  const doc = island.newDoc("Layers", {}, new Date("2026-12-01T00:00:00Z")) as MapDoc;
  const at = (id: string, type: string, x: number, y: number): Item => ({
    id,
    type,
    mx: 2 * x,
    my: 2 * y,
    rot: 0,
  });
  for (const thing of [
    at("cottage", "sample-cottage", COTTAGE.x, COTTAGE.y),
    at("chair", "sample-chair", 40, 30),
    at("p1", "sample-picket", 38, 33),
    at("p2", "sample-picket", 39, 33),
    at("p3", "sample-picket", 40, 33),
    ...(chairOnTheCottage ? [at("chair2", "sample-chair", 31, 30)] : []),
  ]) {
    putItem(doc, thing);
  }
  return doc;
}

/** The bridge the page opened last: its copy is the map the page draws. */
let lastBridge: EditorBridge | null = null;

/** Real editor workers, each loaded with the map `doc` makes. */
function editors(onError: () => void, doc: () => Doc = islandDoc): OpenEditor {
  return () => {
    const bridge = browserEditor(window, onError);
    lastBridge = bridge;
    return {
      ...bridge,
      load: (_source, catalog) => bridge.load({ kind: "doc", doc: doc() }, catalog),
    };
  };
}

function IslandPlanner(props: {
  layout: "desktop" | "phone";
  /** The small island above, or the real-size sample island. */
  sample?: "small" | "island";
  onError: () => void;
}) {
  const history = useMemo(() => memoryHistory("/petit-planet/planner"), []);
  const real = props.sample === "island";
  const open = useMemo(
    () => editors(props.onError, real ? () => loadMap(maps.island, petitPlanet) : islandDoc),
    [props.onError, real],
  );
  return (
    <App
      api={api}
      history={history}
      onError={props.onError}
      games={real ? gamesWith(sample) : games}
      layout={props.layout}
      openEditor={open}
    />
  );
}

/** A small desktop, and a phone upright. */
const VIEWPORTS = {
  small: { name: "Small desktop, 960 × 600", styles: { width: "960px", height: "600px" } },
  phone: { name: "Phone, 390 × 844", styles: { width: "390px", height: "844px" }, type: "mobile" },
} as const;

const meta = {
  title: "Petit Planet/Planner layers",
  component: IslandPlanner,
  args: { layout: "desktop", onError: fn() },
  parameters: { frame: false, layout: "fullscreen", viewport: { options: VIEWPORTS } },
  globals: { viewport: { value: "small", isRotated: false } },
  // The scenes of the stories before this one are not on this page.
  beforeEach: () => {
    scenes.length = 0;
  },
} satisfies Meta<typeof IslandPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first picture takes a while in the test browser. */
const SLOW = { timeout: 30_000 };

/** Picks a view from the View control: "Plan", "Iso" or "Walk". */
async function pickView(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement);
  const view = await canvas.findByRole("button", { name: /^View: .*\. Change view$/ }, SLOW);
  await userEvent.click(view);
  const menu = await within(canvasElement.ownerDocument.body).findByRole("menu", {
    name: /Change view$/,
  });
  await userEvent.click(within(menu).getByRole("menuitemradio", { name }));
  const shown = await canvas.findByRole("button", { name: `View: ${name}. Change view` }, SLOW);
  await waitFor(() => expect(shown).toHaveFocus());
  shown.blur();
}

interface Picture {
  data: Uint8ClampedArray;
  width: number;
  canvas: HTMLCanvasElement;
}

/** The map's picture once the next frames are drawn: the plan's canvas, or the 3D one. */
async function picture(canvasElement: HTMLElement, layer: "plan" | "scene"): Promise<Picture> {
  for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
  const find = () =>
    canvasElement.querySelector<HTMLCanvasElement>(`canvas[data-layer="${layer}"]`);
  // The first story of the file may get here before the map is on the page.
  await waitFor(() => expect(find(), `the map has a ${layer} canvas`).not.toBeNull(), SLOW);
  const canvas = find() as HTMLCanvasElement;
  const copy = new OffscreenCanvas(canvas.width, canvas.height);
  const g = copy.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(canvas, 0, 0);
  return {
    data: g.getImageData(0, 0, canvas.width, canvas.height).data,
    width: canvas.width,
    canvas,
  };
}

/** The plan once it holds still: the map loaded, fitted and drawn, twice the same. */
async function settledPlan(canvasElement: HTMLElement): Promise<Picture> {
  let last = await picture(canvasElement, "plan");
  for (let i = 0; i < 50; i++) {
    const next = await picture(canvasElement, "plan");
    if (next.width === last.width && changed(last, next).n === 0) return next;
    last = next;
  }
  throw new Error("the plan never held still");
}

/** Where two pictures differ: how many pixels, and the middle of the box round them. */
function changed(a: Picture, b: Picture) {
  let n = 0;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - b.data[i + k])));
    if (d <= 6) continue;
    n++;
    const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  }
  return { n, middle: { x: (x0 + x1) / 2, y: (y0 + y1) / 2 } };
}

/** The tile the coordinates pill names with the pointer on a pixel of the map's canvas. */
async function tileAt(canvasElement: HTMLElement, pic: Picture, p: { x: number; y: number }) {
  const map = within(canvasElement).getByRole("img", { name: /map/ });
  await waitFor(() => expect(within(canvasElement).queryByText(/^Tile /)).toBeNull());
  const box = pic.canvas.getBoundingClientRect();
  const scale = box.width / pic.canvas.width;
  await fireEvent.pointerMove(map, {
    clientX: box.left + p.x * scale,
    clientY: box.top + p.y * scale,
  });
  const pill = await within(canvasElement).findByText(/^Tile /);
  const [, x, y] = /^Tile ([\d.]+), ([\d.]+)/.exec(pill.textContent ?? "") ?? [];
  await fireEvent.pointerOut(map, { relatedTarget: canvasElement.ownerDocument.body });
  return { x: Number(x), y: Number(y) };
}

const inside = (t: { x: number; y: number }, r: typeof COTTAGE) =>
  t.x >= r.x - 0.5 && t.x < r.x + r.w + 0.5 && t.y >= r.y - 0.5 && t.y < r.y + r.h + 0.5;

/** A row's toggle, in the side panel or on the rail or the top bar. */
type Toggle = (name: "Buildings" | "Furniture") => Promise<void>;

/**
 * In the Plan: Buildings hides what stands on the cottage's tiles and nothing else, Furniture what
 * stands on the chair's and the fence's, and with both shown again the picture is as it was.
 */
async function planHidesEachOwn(canvasElement: HTMLElement, toggle: Toggle) {
  const start = await settledPlan(canvasElement);
  await toggle("Buildings");
  const noHouses = await picture(canvasElement, "plan");
  const houses = changed(start, noHouses);
  await expect(houses.n).toBeGreaterThan(20);
  const house = await tileAt(canvasElement, start, houses.middle);
  await expect(inside(house, COTTAGE), `the change is at ${JSON.stringify(house)}`).toBe(true);
  await toggle("Buildings");
  await toggle("Furniture");
  const noFurniture = await picture(canvasElement, "plan");
  const furniture = changed(start, noFurniture);
  await expect(furniture.n).toBeGreaterThan(10);
  const chair = await tileAt(canvasElement, start, furniture.middle);
  await expect(inside(chair, FURNITURE), `the change is at ${JSON.stringify(chair)}`).toBe(true);
  // Hiding the furniture left the cottage as it was, and the other way round.
  await expect(changed(noHouses, noFurniture).n).toBe(houses.n + furniture.n);
  await toggle("Furniture");
  await expect(changed(start, await picture(canvasElement, "plan")).n).toBe(0);
}

/** Each 3D scene the page made, the last one last: the story hears of it when it gets layers. */
const scenes: MapScene[] = [];
const setLayers = MapScene.prototype.setLayers;
MapScene.prototype.setLayers = function (this: MapScene, layers: Record<string, boolean>) {
  if (!scenes.includes(this)) scenes.push(this);
  setLayers.call(this, layers);
};

/**
 * How often the page draws, in ms between frames: 0 for every frame the browser offers. The test
 * browser draws 3D in software, about a second of the page's time per frame of the island, back to
 * back, so a click waits several frames and a 3D story ran past its 90 s in CI. The 3D checks read
 * the scene, not its picture, so while they run the page draws one frame every few seconds.
 */
let frameEvery = 0;
{
  const raf = window.requestAnimationFrame.bind(window);
  const caf = window.cancelAnimationFrame.bind(window);
  /** Each slowed frame (a negative id, never the browser's): its timer, then its real frame. */
  const slowed = new Map<number, { timer: number; frame?: number }>();
  let last = 0;
  window.requestAnimationFrame = (run) => {
    if (frameEvery === 0) return raf(run);
    const id = --last;
    const wait: { timer: number; frame?: number } = {
      timer: window.setTimeout(() => {
        wait.frame = raf((now) => {
          slowed.delete(id);
          run(now);
        });
      }, frameEvery),
    };
    slowed.set(id, wait);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const wait = slowed.get(id);
    if (!wait) return caf(id);
    slowed.delete(id);
    window.clearTimeout(wait.timer);
    if (wait.frame !== undefined) caf(wait.frame);
  };
}

/** Whether the 3D scene on screen shows each of its layer groups, and what each holds. */
function sceneGroups() {
  const scene = scenes.at(-1);
  if (!scene) throw new Error("the page has a 3D scene");
  const groups = scene.debug().layerGroups as Map<string, Group>;
  const shown = (id: string) => groups.get(id)?.visible;
  const meshes = (id: string) => groups.get(id)?.children.length ?? 0;
  return { shown, meshes };
}

/**
 * In 3D (the picture there moves with the clouds, so the scene itself is read): the houses are in
 * the scene's buildings group and the rest in its items group; Buildings hides the one and
 * Furniture the other, and nothing else.
 */
async function sceneHidesEachOwn(canvasElement: HTMLElement, toggle: Toggle) {
  await waitFor(() => expect(sceneGroups().meshes("buildings")).toBeGreaterThan(0), SLOW);
  await expect(sceneGroups().meshes("items")).toBeGreaterThan(0);
  const shows = async (want: [boolean, boolean]) =>
    waitFor(
      () =>
        expect(["buildings", "items"].map(sceneGroups().shown), `${scenes.length} scenes`).toEqual(
          want,
        ),
      SLOW,
    );
  await shows([true, true]);
  await toggle("Buildings");
  await shows([false, true]);
  await toggle("Buildings");
  await toggle("Furniture");
  await shows([true, false]);
  await toggle("Furniture");
  await shows([true, true]);
}

type Where = "panel" | "rail" | "bar";

/**
 * A row's toggle where a person finds it: in the side panel, on the rail (the panel minimized
 * first) or on the phone's top bar. A click hides the row, another shows it again.
 */
async function rowsIn(canvasElement: HTMLElement, where: Where): Promise<Toggle> {
  const canvas = within(canvasElement);
  let rows;
  if (where === "panel") rows = within(canvas.getByRole("complementary"));
  else if (where === "bar")
    rows = within(canvas.getByRole("navigation", { name: "Planner controls" }));
  else {
    await userEvent.click(canvas.getByRole("button", { name: "Minimize panel" }));
    rows = within(await canvas.findByRole("navigation", { name: "Planner controls, minimized" }));
  }
  return async (name) => {
    const row = rows.getByRole("button", { name });
    const was = row.getAttribute("aria-pressed");
    await userEvent.click(row);
    await waitFor(() => expect(row.getAttribute("aria-pressed")).not.toBe(was), SLOW);
  };
}

/**
 * Buildings and Furniture from `where`, in one view. One 3D view per story: the test browser
 * draws 3D in software, which takes a while.
 */
function layersStory(where: Where, view: "Plan" | "Iso" | "Walk"): Story {
  return {
    ...(where === "bar"
      ? { args: { layout: "phone" }, globals: { viewport: { value: "phone", isRotated: false } } }
      : {}),
    play: async ({ canvasElement, args }) => {
      await pickView(canvasElement, view);
      const toggle = await rowsIn(canvasElement, where);
      if (view === "Plan") await planHidesEachOwn(canvasElement, toggle);
      else {
        frameEvery = 5_000;
        try {
          await sceneHidesEachOwn(canvasElement, toggle);
        } finally {
          frameEvery = 0;
        }
      }
      await expect(args.onError).not.toHaveBeenCalled();
    },
  };
}

// The panel, the rail and the top bar change the same row, and the Plan and 3D read the same
// rows: each place is checked in the Plan, and each 3D view once, since a 3D story takes about a
// minute in the test browser. (Every pairing passes; `layersStory("rail", "Walk")` and the rest.)
export const PanelInThePlan = layersStory("panel", "Plan");
export const RailInThePlan = layersStory("rail", "Plan");
export const PhoneTopBarInThePlan = layersStory("bar", "Plan");
export const PanelInIso = layersStory("panel", "Iso");
export const PhoneTopBarInWalk = layersStory("bar", "Walk");

/**
 * The row hidden, the cottage is still on the map: the page's copy of the map is the very same,
 * and the rules find the chair standing on the cottage (I3) all the same.
 */
export const HiddenStillCounts: Story = {
  play: async ({ mount, args, canvasElement }) => {
    const open = editors(args.onError, () => islandDoc(true));
    const canvas = await mount(
      <App
        api={api}
        history={memoryHistory("/petit-planet/planner")}
        onError={args.onError}
        games={games}
        layout="desktop"
        openEditor={open}
      />,
    );
    await pickView(canvasElement, "Plan");
    await waitFor(() => expect(lastBridge?.doc()).toBeTruthy(), SLOW);
    const problems = (doc: Doc | null | undefined) =>
      doc ? validate(doc, island).map((v) => `${v.ruleId}: ${v.message}`) : [];
    const before = lastBridge?.doc();
    const shown = problems(before);
    await expect(shown).toContain(
      "I3: sample-cottage cottage overlaps sample-chair chair2 on 4 minor cell(s)",
    );
    const buildings = within(canvas.getByRole("complementary")).getByRole("button", {
      name: "Buildings",
    });
    await userEvent.click(buildings);
    await expect(buildings).toHaveAttribute("aria-pressed", "false");
    await picture(canvasElement, "plan");
    await expect(lastBridge?.doc()).toBe(before);
    await expect(problems(lastBridge?.doc())).toEqual(shown);
  },
};

/** The real-size sample island, to look at and take pictures of. */
export const SampleIsland: Story = {
  args: { sample: "island" },
  globals: { viewport: { value: undefined } },
  tags: ["!test"],
};
