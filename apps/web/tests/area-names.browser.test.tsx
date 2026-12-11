// The areas named along the island's edges on the planner page, in a real browser (the `browser`
// test project): the whole page as it opens Petit Planet's island, its bars and panels and the
// controls over the map, in a desktop's window (1440 × 900) and a phone's (390 × 844), with
// "Always on: Area" ticked and Fit pressed. In Iso and in the Plan every row's letter and every
// column's number shows once; no two names cover each other or the island; the letters lie down
// its west side and the numbers along its near (south) side; and each name lies in the part of
// the map that the room the page reports to Fit (mapRoom) leaves free, so no panel or bar covers
// it. In Iso the far letters are smaller than the near ones (they lie on the ground, through the
// lens), and they are white on the deep sea by day and a soft dark slate on the light sea of dawn. Zoomed in to a
// few areas across, none shows. The 3D scene is laid out but never drawn:
// the test browser draws 3D in software, which is slow.

import { ok } from "@glade/errors";
import { mapRoom } from "@glade/planner";
import { AREA_LOOK, type LineColor } from "@glade/render";
import { MapScene, shown } from "@glade/three";
import { createRoot, type Root } from "react-dom/client";
import { Vector3 } from "three";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { App } from "../src/app/app";
import { games, type GamePlanner } from "../src/app/games";
import { memoryHistory } from "../src/app/routes";

const island = (games.find((g) => g.id === "petit-planet")?.planner as GamePlanner).map;
const bounds = island.space.bounds;

const SIZES = {
  desktop: { w: 1440, h: 900 },
  phone: { w: 390, h: 844 },
} as const;

/**
 * Each test opens the whole page, as a story does, and on a busy machine (CI with coverage, or a
 * laptop running other tests) that alone took more than the browser project's 30 s.
 */
const PAGE_TIMEOUT_MS = 120_000;

type Point = { x: number; y: number };
/** A name on the page: its text and the four corners of its box, in CSS px. */
type Shown = { text: string; corners: Point[] };
/** A box on the page, in CSS px. */
type Rect = { left: number; top: number; right: number; bottom: number };

/** The 3D scenes the page made: laid out, never drawn. */
const scenes: MapScene[] = [];
const draw = MapScene.prototype.render;
beforeAll(() => {
  MapScene.prototype.render = function (this: MapScene) {
    if (!scenes.includes(this)) scenes.push(this);
  };
});
afterAll(() => {
  MapScene.prototype.render = draw;
});

let open: { root: Root; host: HTMLElement } | null = null;
afterEach(() => {
  open?.root.unmount();
  open?.host.remove();
  open = null;
  scenes.length = 0;
});

/** The planner page on Petit Planet's island at a size, "Always on: Area" ticked. */
async function openPlanner(size: { w: number; h: number }, phone: boolean) {
  await page.viewport(size.w, size.h);
  document.body.style.margin = "0";
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  open = { root, host };
  root.render(
    <App
      api={{ getJson: async () => ok({ status: "ok", version: "0.1.0", checks: {} }) as never }}
      history={memoryHistory("/petit-planet/planner")}
      onError={() => {}}
    />,
  );
  const map = await vi.waitFor(
    () => {
      const box = host.querySelector<HTMLElement>('[role="img"][aria-label$="map, new and empty"]');
      if (!box) throw new Error("no map yet");
      return box;
    },
    { timeout: PAGE_TIMEOUT_MS / 2 },
  );
  const press = (name: string | RegExp) => userEvent.click(page.getByRole("button", { name }));
  if (phone) {
    await press("Always on: Area");
  } else {
    // Layers starts folded in Items.
    await press(/^Layers/);
    await userEvent.click(page.getByRole("checkbox", { name: "Always on: Area" }), { force: true });
  }
  return {
    map,
    fit: () => press(phone ? "Fit: back to the default view" : /^Fit/),
    zoomIn: () => press("Zoom in"),
    async showPlan() {
      if (phone) {
        await press(/^View: .*Change view$/);
        await userEvent.click(page.getByRole("menuitemradio", { name: "Plan" }));
      } else {
        await userEvent.click(page.getByRole("radio", { name: "Plan" }));
      }
    },
  };
}

/** The island's scene, once the page laid out the island in 3D. */
async function sceneOf(): Promise<MapScene> {
  return vi.waitFor(
    () => {
      const scene = scenes.at(-1);
      if (!scene) throw new Error("no 3D scene yet");
      return scene;
    },
    { timeout: PAGE_TIMEOUT_MS / 2 },
  );
}

/** The names in Iso, and the island's corners at the ground along its edge, on the page. */
function isoNames(scene: MapScene, map: HTMLElement) {
  const at = map.getBoundingClientRect();
  const move = (p: Point) => ({ x: p.x + at.left, y: p.y + at.top });
  const names = scene.edgeNamesOnScreen().map((n) => ({ ...n, corners: n.corners.map(move) }));
  const k = scene.scale;
  const cam = scene.stage.camera;
  cam.updateMatrixWorld();
  const [x0, y0, x1, y1] = [bounds.x, bounds.y, bounds.x + bounds.w, bounds.y + bounds.h];
  const island = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ].map(([x, y]) => {
    const p = new Vector3(x * k, scene.groundAt(x * k, y * k), y * k).project(cam);
    return move({ x: ((p.x + 1) / 2) * at.width, y: ((1 - p.y) / 2) * at.height });
  });
  return { names, island };
}

/**
 * Watches the plan's layer over the map. Of the last frame it drew (each starts by clearing it):
 * the names along the edges, as boxes on the page (each text's width as measured, and as tall as
 * its font, round the middle it is drawn at), and the island's corners there (the ends of the
 * areas' faint lines, which run across all of it).
 */
function watchPlanLayer(map: HTMLElement) {
  const canvas = map.querySelector<HTMLCanvasElement>('canvas[data-layer="hover"]');
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) throw new Error("no layer over the plan");
  const at = map.getBoundingClientRect();
  const dpr = canvas.width / at.width;
  let frames = 0;
  let names: Shown[] = [];
  let ends: Point[] = [];
  const toPage = (x: number, y: number) => {
    const m = ctx.getTransform();
    const p = { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
    return { x: at.left + p.x / dpr, y: at.top + p.y / dpr };
  };
  const { clearRect, fillText, moveTo, lineTo } = ctx;
  ctx.clearRect = (x: number, y: number, w: number, h: number) => {
    frames++;
    names = [];
    ends = [];
    clearRect.call(ctx, x, y, w, h);
  };
  ctx.fillText = (text: string, x: number, y: number) => {
    // Only the names along the edges: one or two letters or digits.
    if (/^[A-Z0-9]{1,2}$/.test(text)) {
      const scale = ctx.getTransform().a / dpr;
      const w = (ctx.measureText(text).width * scale) / 2;
      const h = (parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? "0") * scale) / 2;
      const c = toPage(x, y);
      const corners = [
        { x: c.x - w, y: c.y - h },
        { x: c.x + w, y: c.y - h },
        { x: c.x + w, y: c.y + h },
        { x: c.x - w, y: c.y + h },
      ];
      names.push({ text, corners });
    }
    fillText.call(ctx, text, x, y);
  };
  ctx.moveTo = (x: number, y: number) => (ends.push(toPage(x, y)), moveTo.call(ctx, x, y));
  ctx.lineTo = (x: number, y: number) => (ends.push(toPage(x, y)), lineTo.call(ctx, x, y));
  return {
    frames: () => frames,
    names: () => names,
    island(): Point[] {
      const xs = ends.map((p) => p.x);
      const ys = ends.map((p) => p.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return [
        { x: x0, y: y0 },
        { x: x1, y: y0 },
        { x: x1, y: y1 },
        { x: x0, y: y1 },
      ];
    },
    stop: () => Object.assign(ctx, { clearRect, fillText, moveTo, lineTo }),
  };
}

/**
 * The page's own parts over the map, where they show: every part it says covers the map (its top
 * bar, rail, options bar and panels; the view bar and the hint; on a phone the menu column, the
 * mode row and the sheet), and the regions and toolbars a person sees there, found by name.
 */
function pageParts(phone: boolean): { name: string; rect: Rect }[] {
  const named = phone
    ? [
        page.getByRole("toolbar", { name: "Viewport menu" }),
        page.getByRole("button", { name: "Nothing to undo" }),
        page.getByRole("button", { name: "Items mode" }),
        page.getByRole("region", { name: "Toolbox" }),
      ]
    : [
        page.getByRole("navigation", { name: "Planner controls" }),
        page.getByRole("region", { name: "Tool rail" }),
        page.getByRole("region", { name: "Tool options" }),
        page.getByRole("complementary", { name: "Panels" }).getByRole("region"),
        page.getByRole("toolbar", { name: "View controls" }),
      ];
  const elements = [
    ...named.flatMap((l) => l.elements()),
    ...Array.from(document.querySelectorAll("[data-covers-map]")),
  ];
  return elements
    .map((el) => ({
      name: el.getAttribute("aria-label") ?? el.className,
      r: el.getBoundingClientRect(),
    }))
    .filter(({ r }) => r.width > 0 && r.height > 0)
    .map(({ name, r }) => ({
      name,
      rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
    }));
}

/** Every name along the edges in Iso is drawn in `ink`, as the look's post turns it to show. */
function expectInk(scene: MapScene, ink: LineColor): void {
  const names = scene.edgeNamesOnScreen();
  expect(names).toHaveLength(19);
  const color = `#${shown(`rgb(${ink.color})`, scene.stage.post).getHexString()}`;
  for (const n of names) {
    expect(n.color, n.text).toBe(color);
    expect(n.opacity, n.text).toBeCloseTo(ink.alpha);
  }
}

/** The part of the map the room the page reports to Fit leaves free, on the page. */
function freePart(map: HTMLElement): Rect {
  const room = mapRoom(map);
  const at = map.getBoundingClientRect();
  return {
    left: at.left + room.left,
    top: at.top + room.top,
    right: at.right - room.right,
    bottom: at.bottom - room.bottom,
  };
}

const cornersOf = (r: Rect): Point[] => [
  { x: r.left, y: r.top },
  { x: r.right, y: r.top },
  { x: r.right, y: r.bottom },
  { x: r.left, y: r.bottom },
];

/** Whether two convex shapes on screen overlap: no line along one's sides parts them. */
function overlap(a: Point[], b: Point[]): boolean {
  for (const shape of [a, b]) {
    for (let i = 0; i < shape.length; i++) {
      const p = shape[i];
      const q = shape[(i + 1) % shape.length];
      const axis = { x: q.y - p.y, y: p.x - q.x };
      const along = (s: Point[]) => s.map((v) => v.x * axis.x + v.y * axis.y);
      const [pa, pb] = [along(a), along(b)];
      if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
    }
  }
  return true;
}

/** How tall a name shows: its box's height on screen. */
const heightOf = (s: Shown) =>
  Math.max(...s.corners.map((c) => c.y)) - Math.min(...s.corners.map((c) => c.y));

/**
 * The checks every view's names pass: all there; none covering another or the island; each in the
 * part of the map the page's room leaves free, so clear of every part of the page over the map;
 * the letters off the island's west edge and the numbers off its south edge.
 */
function expectReadable(names: Shown[], island: Point[], map: HTMLElement, phone: boolean): void {
  // Rows A to I down the west side, columns 1 to 10 along the south side: each once.
  expect(names.map((n) => n.text).sort()).toEqual(
    [..."ABCDEFGHI", ..."12345678910".match(/10|\d/g)!].sort(),
  );
  const free = freePart(map);
  const parts = pageParts(phone);
  // The page has its parts over the map, and the room it reports keeps clear of every one.
  expect(parts.length).toBeGreaterThanOrEqual(phone ? 4 : 6);
  for (const part of parts) {
    expect(overlap(cornersOf(free), cornersOf(part.rect)), `room over ${part.name}`).toBe(false);
  }
  for (const a of names) {
    for (const b of names) {
      if (a !== b) expect(overlap(a.corners, b.corners), `${a.text} and ${b.text}`).toBe(false);
    }
    expect(overlap(a.corners, island), `${a.text} on the island`).toBe(false);
    for (const c of a.corners) {
      expect(c.x, `${a.text} across`).toBeGreaterThanOrEqual(free.left);
      expect(c.x, `${a.text} across`).toBeLessThanOrEqual(free.right);
      expect(c.y, `${a.text} down`).toBeGreaterThanOrEqual(free.top);
      expect(c.y, `${a.text} down`).toBeLessThanOrEqual(free.bottom);
    }
    for (const part of parts) {
      expect(overlap(a.corners, cornersOf(part.rect)), `${a.text} under ${part.name}`).toBe(false);
    }
  }
  // Letters outside the island's west edge, numbers outside its south edge: corners NW, NE, SE, SW.
  const [nw, , se, sw] = island;
  const middle = {
    x: island.reduce((t, c) => t + c.x, 0) / 4,
    y: island.reduce((t, c) => t + c.y, 0) / 4,
  };
  /** Which side of the line from a to b a point is on: the sign of their cross product. */
  const side = (a: Point, b: Point, p: Point) =>
    Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  for (const n of names) {
    const [a, b] = /[A-Z]/.test(n.text) ? [nw, sw] : [sw, se];
    for (const c of n.corners) {
      expect(side(a, b, c), `${n.text} off the island's edge`).toBe(-side(a, b, middle));
    }
  }
}

describe.each(Object.entries(SIZES))("the names along the edges at Fit, %s", (kind, size) => {
  const phone = kind === "phone";

  it(
    "in Iso: all there, none covering another or the island, none under a panel or bar",
    { timeout: PAGE_TIMEOUT_MS },
    async () => {
      const s = await openPlanner(size, phone);
      const scene = await sceneOf();
      await s.fit();
      const { names, island: islandBox } = isoNames(scene, s.map);
      expectReadable(names, islandBox, s.map, phone);
      // They lie on the ground, through the lens: the far letters are smaller than the near ones.
      const letter = (t: string) => names.find((n) => n.text === t)!;
      expect(heightOf(letter("A"))).toBeLessThan(heightOf(letter("I")));
      // By day, on the deep teal blue sea round the island, they are white.
      const { color, alpha } = AREA_LOOK.edge;
      expectInk(scene, { color, alpha });
    },
  );

  if (!phone) {
    it(
      "in Iso at dawn: a soft dark slate, on the light green teal sea",
      { timeout: PAGE_TIMEOUT_MS },
      async () => {
        const s = await openPlanner(size, phone);
        const scene = await sceneOf();
        await userEvent.click(page.getByRole("button", { name: /^Environment/ }));
        const slider = page.getByRole("slider", { name: "Time of day" });
        (slider.element() as HTMLElement).focus();
        await userEvent.keyboard("{Home}");
        await expect.element(slider).toHaveAttribute("aria-valuetext", "Dawn, 7:00 AM");
        await s.fit();
        await vi.waitFor(() => expectInk(scene, AREA_LOOK.edge.onLight), { timeout: 10_000 });
      },
    );
  }

  it("in the Plan: the same", { timeout: PAGE_TIMEOUT_MS }, async () => {
    const s = await openPlanner(size, phone);
    await s.showPlan();
    const layer = watchPlanLayer(s.map);
    await s.fit();
    // The frame after Fit, with every name in it.
    await vi.waitFor(() => expect(layer.names()).toHaveLength(19), { timeout: 10_000 });
    expectReadable(layer.names(), layer.island(), s.map, phone);
    layer.stop();
  });

  it(
    "zoomed in to a few areas across, none shows, in either view",
    { timeout: PAGE_TIMEOUT_MS },
    async () => {
      const s = await openPlanner(size, phone);
      const scene = await sceneOf();
      // Each step glides there over several frames: the view settles with no names.
      for (let i = 0; i < 8; i++) await s.zoomIn();
      await vi.waitFor(
        () => {
          expect(scene.edgeNamesOnScreen()).toEqual([]);
          expect(scene.areaFade()).toBe(0);
        },
        { timeout: 10_000 },
      );
      await s.showPlan();
      const layer = watchPlanLayer(s.map);
      for (let i = 0; i < 7; i++) await s.zoomIn();
      const before = layer.frames();
      await s.zoomIn();
      // Once the glide lands, the frame shows only the grid and the land.
      await vi.waitFor(
        () => {
          expect(layer.frames()).toBeGreaterThan(before);
          expect(layer.names()).toEqual([]);
        },
        { timeout: 10_000 },
      );
      layer.stop();
    },
  );
});
