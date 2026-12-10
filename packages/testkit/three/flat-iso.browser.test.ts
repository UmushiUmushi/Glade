// Iso shows the island flat, in a real browser (the `browser` test project): the real viewport
// with the real 3D scene. In Iso the world does not bend and its camera has no lens, so a tile at
// the near edge is as wide on screen as one at the far edge and a row of tiles is a straight line.
// The camera still stands somewhere, so the look's haze and grass detail go by its distance.
// Walk bends the world as the style says. Iso to Walk and back shows the same spot in the middle
// of the view. And the pointer lands on the tile under it, in the middle of the island and at its
// edge: the ground a click places on, and the thing a hover or a click picks.

import { bind, type Doc, type Entity, type ThingRef } from "@glade/core";
import { petitPlanet, putPlant } from "@glade/petit-planet-profile";
import { flatIsland, islandCatalog } from "@glade/petit-planet-profile/samples";
import { resolveLook } from "@glade/render";
import { MapScene, shared } from "@glade/three";
import { createViewport, tileCentre, type Viewport } from "@glade/viewport";
import { Vector3, type Camera } from "three";
import { afterEach, describe, expect, it } from "vitest";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const bounds = island.space.bounds;
const W = 640;
const H = 400;
const MIDDLE = { x: W / 2, y: H / 2 };

/** A tree on the tile at the island's north-west corner, and one in its middle. */
const cornerTree: Entity = { id: "corner", type: "island-oak", X: 3, Y: 3 };
const middleTree: Entity = { id: "middle", type: "island-oak", X: 80, Y: 72 };

/** The island with its lawn all at one level: a new island's hills would stand in the way. */
function islandDoc(): Doc {
  const doc = flatIsland("Flat", new Date("2026-12-01T00:00:00Z"));
  putPlant(doc, cornerTree as never);
  putPlant(doc, middleTree as never);
  return doc;
}

interface Shown {
  vp: Viewport;
  scene: MapScene;
  hovered: (ThingRef | null)[];
  /** Draw one frame, `ms` after the last. */
  frame(ms?: number): void;
}

let open: Shown | null = null;
afterEach(() => {
  open?.vp.dispose();
  open = null;
});

/** The island in the viewport, in Iso, with one frame drawn. */
async function inIso(): Promise<Shown> {
  const canvas = () => document.createElement("canvas");
  let scene: MapScene | null = null;
  let run: ((now: number) => void) | null = null;
  let now = 0;
  const hovered: (ThingRef | null)[] = [];
  const vp = createViewport(
    { plan: canvas(), scene: canvas(), hover: canvas(), marks: canvas() },
    {
      requestFrame: (f) => ((run = f), 1),
      cancelFrame: () => {},
      load3d: async () => ({
        MapScene: class extends MapScene {
          constructor(c: HTMLCanvasElement) {
            super(c);
            // eslint-disable-next-line @typescript-eslint/no-this-alias -- the test reads the scene the viewport made
            scene = this;
          }
        },
      }),
      onHover: (thing) => hovered.push(thing),
    },
  );
  vp.resize({ w: W, h: H }, 1);
  vp.show(island, islandDoc());
  await vp.setView("3d");
  if (!scene) throw new Error("no 3D scene");
  const shown: Shown = {
    vp,
    scene,
    hovered,
    frame(ms = 16) {
      now += ms;
      run?.(now);
    },
  };
  open = shown;
  shown.frame();
  return shown;
}

/**
 * Where a point of the map's ground shows on the canvas, in CSS px (world units in); with
 * `height`, the point that high over (x, y), in 3D units.
 */
function onScreen(s: Shown, x: number, y: number, height?: number): { x: number; y: number } {
  const k = s.scene.scale;
  const cam = s.scene.stage.camera;
  cam.updateMatrixWorld();
  const p = new Vector3(x * k, height ?? s.scene.groundAt(x * k, y * k), y * k).project(cam);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H };
}

/** Where a point of level ground shows: the lawn's height all over, the beach's slope left out. */
const onLevel = (s: Shown, x: number, y: number) => onScreen(s, x, y, 0);

/**
 * Whether a camera draws with no lens: lines of sight side by side, nothing smaller for being
 * far. A lens divides by the depth (the last number of its projection is 0, not 1).
 */
const lensFree = (cam: Camera) => cam.projectionMatrix.elements[15] === 1;

const tileOf = (p: { x: number; y: number } | null) =>
  p ? { x: Math.floor(p.x), y: Math.floor(p.y) } : null;

/** A handful of tiles: the middle of the island, its four corners and the middle of each edge. */
function middleAndEdges(): { x: number; y: number }[] {
  const [x0, y0] = [bounds.x, bounds.y];
  const [x1, y1] = [bounds.x + bounds.w - 1, bounds.y + bounds.h - 1];
  const [mx, my] = [Math.floor((x0 + x1) / 2), Math.floor((y0 + y1) / 2)];
  return [
    { x: mx, y: my },
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x0, y: y1 },
    { x: x1, y: y1 },
    { x: mx, y: y0 },
    { x: mx, y: y1 },
    { x: x0, y: my },
    { x: x1, y: my },
  ];
}

describe("Iso shows the island flat", () => {
  it("draws every tile the same size, near and far, and a row of tiles as a straight line", async () => {
    const s = await inIso();
    const { stage } = s.scene;
    expect(lensFree(stage.camera)).toBe(true);
    // The world is not bent: the ground does not fall away toward the horizon.
    expect(shared.uCurve.value).toBe(0);
    // How wide a tile is on screen: from its west corner to its east one.
    const wide = (x: number, y: number) => {
      const [a, b] = [onLevel(s, x, y), onLevel(s, x + 1, y)];
      return Math.hypot(b.x - a.x, b.y - a.y);
    };
    const y = Math.floor(bounds.y + bounds.h / 2);
    // Iso looks north-west: the south-east corner is the near edge, the north-west one the far.
    const near = wide(bounds.x + bounds.w - 1, bounds.y + bounds.h - 1);
    const far = wide(bounds.x, bounds.y);
    expect(near).toBeGreaterThan(1);
    expect(far).toBeCloseTo(near, 6);
    expect(wide(bounds.x + bounds.w / 2, y)).toBeCloseTo(near, 6);
    // A row of tiles, from the west edge to the east: evenly spaced along one straight line.
    const row = Array.from({ length: bounds.w + 1 }, (_, i) => onLevel(s, bounds.x + i, y));
    const [first, last] = [row[0], row[row.length - 1]];
    const length = Math.hypot(last.x - first.x, last.y - first.y);
    let off = 0;
    let uneven = 0;
    row.forEach((p, i) => {
      // How far the point is off the line from the first to the last, in px.
      const cross = (p.x - first.x) * (last.y - first.y) - (p.y - first.y) * (last.x - first.x);
      off = Math.max(off, Math.abs(cross) / length);
      const along = Math.hypot(p.x - first.x, p.y - first.y);
      uneven = Math.max(uneven, Math.abs(along - (i / bounds.w) * length));
    });
    expect(off).toBeLessThan(1e-6);
    expect(uneven).toBeLessThan(1e-6);
    // And the other way round: evenly spaced points on a line of the screen are evenly spaced
    // on a straight line of the ground.
    const picks = [-150, -75, 0, 75, 150].map((dx) => s.vp.pointAt({ x: MIDDLE.x + dx, y: 220 }));
    expect(picks.every((p) => p !== null)).toBe(true);
    const steps = picks.slice(1).map((p, i) => ({ x: p!.x - picks[i]!.x, y: p!.y - picks[i]!.y }));
    for (const step of steps) {
      expect(step.x).toBeCloseTo(steps[0].x, 3);
      expect(step.y).toBeCloseTo(steps[0].y, 3);
    }
  }, 120_000);

  it("stays flat turned, tilted and zoomed", async () => {
    const s = await inIso();
    s.vp.turn(70);
    s.vp.drag("turn", 0, -200, MIDDLE);
    s.vp.zoom(3, { x: 200, y: 300 });
    s.frame();
    expect(lensFree(s.scene.stage.camera)).toBe(true);
    expect(shared.uCurve.value).toBe(0);
    const size = (x: number, y: number) => {
      const [a, b, c] = [onLevel(s, x, y), onLevel(s, x + 1, y), onLevel(s, x, y + 1)];
      return [Math.hypot(b.x - a.x, b.y - a.y), Math.hypot(c.x - a.x, c.y - a.y)];
    };
    const near = size(bounds.x + bounds.w - 1, bounds.y + bounds.h - 1);
    const far = size(bounds.x, bounds.y);
    expect(far[0]).toBeCloseTo(near[0], 6);
    expect(far[1]).toBeCloseTo(near[1], 6);
  }, 120_000);

  it("stands its camera where a lens showing as much would, so the look's distances hold", async () => {
    const s = await inIso();
    const away = () => {
      const cam = s.vp.sceneCamera()!;
      return Math.hypot(...cam.position.map((v, i) => v - cam.target[i]));
    };
    // How tall the picture is where the camera looks, in 3D units: the canvas over a unit's px.
    const shown = () => {
      const { target } = s.vp.sceneCamera()!;
      const k = s.scene.scale;
      const at = (dy: number) => onScreen(s, target[0] / k, target[2] / k, target[1] + dy);
      const pitch = Math.asin((s.vp.sceneCamera()!.position[1] - target[1]) / away());
      // A unit straight up shows cos(pitch) of its length.
      return (H / Math.abs(at(1).y - at(0).y)) * Math.cos(pitch);
    };
    const tan20 = Math.tan((20 * Math.PI) / 180);
    const far = away();
    expect(far * tan20 * 2).toBeCloseTo(shown(), 4);
    // One step closer shows 25 % less, and the camera comes as much nearer.
    s.vp.zoomStep(1);
    s.frame();
    expect(away()).toBeCloseTo(far * 0.8, 6);
    expect(away() * tan20 * 2).toBeCloseTo(shown(), 4);
    // To three.js it is no orthographic camera: that one stands nowhere, and the look would leave
    // out its haze and the lawn's leaves, which go by the camera's distance.
    const cam = s.scene.stage.camera as { isOrthographicCamera?: boolean };
    expect(cam.isOrthographicCamera).not.toBe(true);
  }, 120_000);

  it("leaves Walk curved: the style's bend, through the walk camera's lens", async () => {
    const s = await inIso();
    s.vp.setCamera("walk");
    s.frame();
    const look = resolveLook(island.style.defaults);
    expect(look.world.curvature.enabled).toBe(true);
    expect(shared.uCurve.value).toBeCloseTo(1 / (2 * look.world.curvature.radius), 12);
    expect(lensFree(s.scene.stage.camera)).toBe(false);
    // Back in Iso it is flat again.
    s.vp.setCamera("iso");
    s.frame();
    expect(shared.uCurve.value).toBe(0);
    expect(lensFree(s.scene.stage.camera)).toBe(true);
  }, 120_000);

  it("keeps the spot in the middle of the view from Iso to Walk and back", async () => {
    const s = await inIso();
    // Somewhere off the middle of the island, close in, turned: as a person builds.
    s.vp.zoom(6, { x: 180, y: 120 });
    s.vp.drag("pan", 37, -23, { x: 300, y: 200 });
    s.vp.turn(25);
    s.frame();
    const spot = s.vp.pointAt(MIDDLE);
    const beside = s.vp.pointAt({ x: MIDDLE.x + 120, y: MIDDLE.y + 40 });
    expect(spot).not.toBeNull();
    const heading = s.vp.heading();

    s.vp.setCamera("walk");
    s.frame();
    // The figure stands on the tile that was in the middle of the view, in the middle of Walk's.
    const tile = tileCentre(island, spot!);
    expect(s.vp.figure()).toMatchObject(tile);
    expect(Math.hypot(tile.x - spot!.x, tile.y - spot!.y)).toBeLessThan(Math.SQRT1_2 + 1e-9);

    s.vp.setCamera("iso");
    s.frame();
    // Back: the very spot is in the middle again, as close in and turned the same way.
    const back = s.vp.pointAt(MIDDLE);
    expect(back!.x).toBeCloseTo(spot!.x, 4);
    expect(back!.y).toBeCloseTo(spot!.y, 4);
    const besideBack = s.vp.pointAt({ x: MIDDLE.x + 120, y: MIDDLE.y + 40 });
    expect(besideBack!.x).toBeCloseTo(beside!.x, 4);
    expect(besideBack!.y).toBeCloseTo(beside!.y, 4);
    expect(s.vp.heading()).toBeCloseTo(heading, 6);
    expect(shared.uCurve.value).toBe(0);
  }, 120_000);

  it("comes back from a walk looking at where the figure stands", async () => {
    const s = await inIso();
    s.vp.zoom(6, MIDDLE);
    s.frame();
    const wide = () => {
      const [a, b] = [onLevel(s, 80, 72), onLevel(s, 81, 72)];
      return Math.hypot(b.x - a.x, b.y - a.y);
    };
    const tileWidth = wide();
    s.vp.setCamera("walk");
    s.frame();
    const start = s.vp.figure()!;
    // Five tiles ahead and two to the right.
    const k = s.scene.scale;
    s.scene.stage.walkStep(5 * k, 2 * k, 0);
    s.frame();
    const stood = s.vp.figure()!;
    expect(Math.hypot(stood.x - start.x, stood.y - start.y)).toBeCloseTo(Math.hypot(5, 2), 4);
    s.vp.setCamera("iso");
    s.frame();
    const middle = s.vp.pointAt(MIDDLE);
    expect(middle!.x).toBeCloseTo(stood.x, 4);
    expect(middle!.y).toBeCloseTo(stood.y, 4);
    // As close in as Iso was left.
    expect(wide()).toBeCloseTo(tileWidth, 6);
  }, 120_000);

  it("lands on the tile under the pointer, in the middle of the island and at its edge", async () => {
    const s = await inIso();
    const check = () => {
      for (const tile of middleAndEdges()) {
        const at = onScreen(s, tile.x + 0.5, tile.y + 0.5);
        // What a click places on, and what the coordinates read: the very point, not only its
        // tile (a hundredth of a tile is under a pixel at the closest zoom).
        const p = s.vp.pointAt(at);
        expect(tileOf(p), `tile ${tile.x},${tile.y}`).toEqual(tile);
        expect(p!.x, `tile ${tile.x},${tile.y} across`).toBeCloseTo(tile.x + 0.5, 2);
        expect(p!.y, `tile ${tile.x},${tile.y} down`).toBeCloseTo(tile.y + 0.5, 2);
      }
    };
    // The whole island in view.
    check();
    // Close in on the far corner, tilted low: the edge of the island, at the edge of the view.
    const corner = onScreen(s, bounds.x + 0.5, bounds.y + 0.5);
    s.vp.zoom(10, corner);
    s.vp.drag("turn", 0, -300, MIDDLE);
    s.frame();
    check();
    // And at the near corner, turned.
    s.vp.fit();
    s.vp.turn(-110);
    s.vp.zoom(10, onScreen(s, bounds.x + bounds.w - 0.5, bounds.y + bounds.h - 0.5));
    s.frame();
    check();
  }, 120_000);

  it("hovers over and picks the thing under the pointer, in the middle and at the edge", async () => {
    const s = await inIso();
    s.vp.setPicking({ layers: ["plants"] });
    for (const tree of [middleTree, cornerTree]) {
      // Close in on the tree, as a person would to click it.
      s.vp.fit();
      const foot = onScreen(s, (tree.X as number) + 0.5, (tree.Y as number) + 0.5);
      s.vp.zoom(12, foot);
      s.frame();
      const [shape] = s.scene.thingShapes([{ layer: "plants", thing: tree }]);
      expect(shape?.length).toBeGreaterThan(0);
      // The middle of the tree's first triangle on screen: a point of the tree itself.
      const at = {
        x: (shape![0] + shape![3] + shape![6]) / 3,
        y: (shape![1] + shape![4] + shape![7]) / 3,
      };
      const ref = { layer: "plants", id: tree.id };
      // A click selects it.
      expect(s.vp.thingAt(at)).toEqual(ref);
      // A hover outlines it.
      s.vp.setPointer(at);
      s.frame();
      expect(s.hovered[s.hovered.length - 1]).toEqual(ref);
      // Its foot is on its own tile.
      const ground = onScreen(s, (tree.X as number) + 0.5, (tree.Y as number) + 0.5);
      expect(tileOf(s.vp.pointAt(ground))).toEqual({ x: tree.X, y: tree.Y });
    }
  }, 120_000);
});
