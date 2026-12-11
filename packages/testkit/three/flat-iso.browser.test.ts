// Iso is a calm tabletop view, in a real browser (the `browser` test project): the real viewport
// with the real 3D scene. Iso opens, and Fit comes back, north up and square to the screen, looking
// down at 50° through a gentle lens (ISO_FOV), with the whole island filling the view. The ground
// stays flat: no bend, straight rows, the far edge a little narrower than the near one. The haze
// begins past the island, and the clouds' shadows are faint
// over the whole island. Walk bends the world as the style says. Iso to Walk and back shows the
// same spot in the middle of the view. And the pointer lands on the tile under it all over the
// view, at the island's corners and in its middle: the ground a click places on, and the thing a
// hover or a click picks. The sea runs to every edge of the view, coloured by its depth, and meets
// the sky with no line however low the view is tilted.

import { bind, type Doc, type Entity, type ThingRef } from "@glade/core";
import {
  deepSea,
  mirrorShare,
  petitPlanet,
  putPlant,
  seaLightAt,
  type Look,
} from "@glade/petit-planet-profile";
import { flatIsland, islandCatalog } from "@glade/petit-planet-profile/samples";
import {
  chainAt,
  hexLight,
  lightHex,
  resolveLook,
  resolveLookAt,
  skyAt,
  toneCurve,
  untone,
} from "@glade/render";
import { CAMERA_PRESETS, ISO_FOV, light, MapScene, shared } from "@glade/three";
import {
  createViewport,
  FIT_GLIDE_MS,
  GLIDE_MS,
  tileCentre,
  WHEEL_ZOOM_PER_NOTCH,
  type Viewport,
} from "@glade/viewport";
import { PerspectiveCamera, Vector3, type Camera } from "three";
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
  const doc = flatIsland("Iso", new Date("2026-12-01T00:00:00Z"));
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
// Letting go of the scene waits on the graphics, which other 3D tests share: as long as a test.
afterEach(() => {
  open?.vp.dispose();
  open = null;
}, 120_000);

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
 * `height`, the point that high over (x, y), in 3D units. `behind` is true for a point behind
 * the camera, which shows nowhere.
 */
function onScreen(
  s: Shown,
  x: number,
  y: number,
  height?: number,
): { x: number; y: number; behind: boolean } {
  const k = s.scene.scale;
  const cam = s.scene.stage.camera;
  cam.updateMatrixWorld();
  const world = new Vector3(x * k, height ?? s.scene.groundAt(x * k, y * k), y * k);
  const behind = world.clone().applyMatrix4(cam.matrixWorldInverse).z >= 0;
  const p = world.project(cam);
  return { x: ((p.x + 1) / 2) * W, y: ((1 - p.y) / 2) * H, behind };
}

/** Where a point of level ground shows: the lawn's height all over, the beach's slope left out. */
const onLevel = (s: Shown, x: number, y: number) => onScreen(s, x, y, 0);

/** Whether a point shows on the canvas. */
const inView = (p: { x: number; y: number; behind: boolean }) =>
  !p.behind && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H;

/** Whether a camera draws through a lens: far things smaller (its projection divides by depth). */
const throughLens = (cam: Camera) => cam.projectionMatrix.elements[15] === 0;

/** The camera's tilt: degrees down from level to what it looks at. */
function tilt(s: Shown): number {
  const { position, target } = s.vp.sceneCamera()!;
  const d = position.map((v, i) => v - target[i]);
  return (Math.asin(d[1] / Math.hypot(...d)) * 180) / Math.PI;
}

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

/** The island's four corners on screen, on level ground: north-west, north-east, south-west, south-east. */
const corners = (s: Shown) => {
  const [x0, y0, x1, y1] = [bounds.x, bounds.y, bounds.x + bounds.w, bounds.y + bounds.h];
  return [onLevel(s, x0, y0), onLevel(s, x1, y0), onLevel(s, x0, y1), onLevel(s, x1, y1)];
};

/** Iso as it opens, and as Fit brings it back: north up, square, tilted 50°, the island filling it. */
function expectFitted(s: Shown): void {
  const { stage } = s.scene;
  expect(stage.mode).toBe("iso");
  expect(s.vp.heading()).toBeCloseTo(0, 6);
  expect(tilt(s)).toBeCloseTo(CAMERA_PRESETS.iso.pitch, 6);
  expect(tilt(s)).toBeGreaterThanOrEqual(50);
  expect(tilt(s)).toBeLessThanOrEqual(55);
  // Through a real, gentle lens.
  expect(throughLens(stage.camera)).toBe(true);
  expect((stage.camera as PerspectiveCamera).fov).toBe(ISO_FOV);
  expect(ISO_FOV).toBeGreaterThanOrEqual(30);
  expect(ISO_FOV).toBeLessThanOrEqual(35);
  const [nw, ne, sw, se] = corners(s);
  // Square to the screen: the far edge and the near edge level, the island in the middle.
  expect(ne.y).toBeCloseTo(nw.y, 6);
  expect(se.y).toBeCloseTo(sw.y, 6);
  expect((nw.x + ne.x) / 2).toBeCloseTo(W / 2, 1);
  expect((sw.x + se.x) / 2).toBeCloseTo(W / 2, 1);
  // The far edge gently narrower than the near one.
  const far = ne.x - nw.x;
  const near = se.x - sw.x;
  expect(far / near).toBeGreaterThan(0.6);
  expect(far / near).toBeLessThan(0.9);
  // The whole island in view, filling it: the map's box, as high as its land may rise, with 4 %
  // of the view round it where it is tightest (the Plan's margin).
  for (const p of [nw, ne, sw, se]) expect(inView(p)).toBe(true);
  const box = s.scene.stage.world;
  const cam = s.scene.stage.camera;
  const reach = [box.x0, box.x1].flatMap((x) =>
    [box.y0, box.y1].flatMap((y) => [box.z0, box.z1].map((z) => new Vector3(x, y, z).project(cam))),
  );
  const across = Math.max(...reach.map((p) => Math.abs(p.x)));
  const up = Math.max(...reach.map((p) => Math.abs(p.y)));
  expect(across).toBeLessThanOrEqual(0.92 + 1e-6);
  expect(up).toBeLessThanOrEqual(0.92 + 1e-6);
  expect(Math.max(across, up)).toBeCloseTo(0.92, 4);
}

describe("Iso is a calm tabletop view", () => {
  it("opens north up and square to the screen, tilted 50° through a gentle lens, the island filling the view", async () => {
    const s = await inIso();
    expectFitted(s);
  }, 120_000);

  it("comes back there on Fit, after a turn, a tilt and a zoom; Q / E and a right drag still turn and tilt", async () => {
    const s = await inIso();
    s.vp.turn(70);
    s.frame();
    expect(s.vp.heading()).not.toBeCloseTo(0, 1);
    const before = tilt(s);
    s.vp.drag("turn", 0, -50, MIDDLE);
    s.frame();
    expect(tilt(s)).toBeCloseTo(before - 20, 6);
    s.vp.zoom(3, { x: 200, y: 300 });
    s.frame();
    const from = { heading: s.vp.heading(), tilt: tilt(s) };
    // Fit glides there: half way in time, between where it was and north up at 50°.
    s.vp.fit();
    s.frame(FIT_GLIDE_MS / 2);
    const heading = s.vp.heading();
    expect(Math.abs(heading)).toBeGreaterThan(1);
    expect(Math.abs(heading)).toBeLessThan(Math.abs(from.heading));
    expect(tilt(s)).toBeGreaterThan(from.tilt);
    expect(tilt(s)).toBeLessThan(CAMERA_PRESETS.iso.pitch);
    s.frame(FIT_GLIDE_MS / 2);
    expectFitted(s);
  }, 120_000);

  it("glides a wheel's notch: the ground under the pointer stays under it, and picking hits the tile under it each frame", async () => {
    const s = await inIso();
    const tile = { x: bounds.x + 30, y: bounds.y + 20 };
    const at = onScreen(s, tile.x + 0.5, tile.y + 0.5);
    const distance = () => {
      const { position, target } = s.vp.sceneCamera()!;
      return Math.hypot(...position.map((v, i) => v - target[i]));
    };
    const before = distance();
    for (let i = 0; i < 3; i++) s.vp.zoom(WHEEL_ZOOM_PER_NOTCH, at, true);
    const seen: number[] = [];
    // Each frame is drawn in software, so few and far apart: 6 frames, 50 ms apart, land it.
    for (let i = 0; i < 6; i++) {
      s.frame(50);
      seen.push(distance());
      const now = onScreen(s, tile.x + 0.5, tile.y + 0.5);
      expect(now.x).toBeCloseTo(at.x, 3);
      expect(now.y).toBeCloseTo(at.y, 3);
      // Another tile, where it shows at this moment, is the one picked there.
      const other = { x: bounds.x + 50, y: bounds.y + 40 };
      expect(tileOf(s.vp.pointAt(onScreen(s, other.x + 0.5, other.y + 0.5)))).toEqual(other);
    }
    // It glided: frames in between, each nearer, never past where it goes.
    expect(seen[0]).toBeLessThan(before);
    expect(seen[0]).toBeGreaterThan(before / WHEEL_ZOOM_PER_NOTCH ** 3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeLessThanOrEqual(seen[i - 1] + 1e-9);
    expect(seen.at(-1)).toBeCloseTo(before / WHEEL_ZOOM_PER_NOTCH ** 3, 3);
  }, 120_000);

  it("glides the compass's turn step and N, and lands north up", async () => {
    const s = await inIso();
    s.vp.turnStep(1);
    s.frame();
    const part = s.vp.heading();
    expect(part).toBeGreaterThan(0);
    expect(part).toBeLessThan(45);
    // The rest of the glide in one frame: each is drawn in software, which takes its time.
    s.frame(2 * GLIDE_MS);
    // Turned left: north swings 45° to the right of up.
    expect(s.vp.heading()).toBeCloseTo(45, 6);
    s.vp.northUp();
    s.frame();
    expect(Math.abs(s.vp.heading())).toBeGreaterThan(0.5);
    s.frame(2 * GLIDE_MS);
    expectFitted(s);
  }, 120_000);

  it("glides Fit from the top too, and lands where Fit puts it", async () => {
    const s = await inIso();
    s.vp.setCamera("top");
    s.frame();
    s.vp.fit();
    s.frame(FIT_GLIDE_MS);
    const fitted = s.vp.sceneCamera()!;
    const across = () => {
      const nw = onLevel(s, bounds.x, bounds.y);
      const ne = onLevel(s, bounds.x + bounds.w, bounds.y);
      return ne.x - nw.x;
    };
    const whole = across();
    s.vp.zoom(4, { x: 200, y: 150 });
    s.vp.drag("pan", 60, -40, MIDDLE);
    s.frame();
    const close = across();
    expect(close).toBeGreaterThan(whole * 3);
    s.vp.fit();
    s.frame(FIT_GLIDE_MS / 2);
    // Half way: between how much it showed and the whole map, still looking straight down.
    expect(across()).toBeLessThan(close);
    expect(across()).toBeGreaterThan(whole);
    expect(s.vp.heading()).toBe(0);
    s.frame(FIT_GLIDE_MS / 2);
    expect(across()).toBeCloseTo(whole, 6);
    const landed = s.vp.sceneCamera()!;
    for (const i of [0, 1, 2]) {
      expect(landed.target[i]).toBeCloseTo(fitted.target[i], 6);
      expect(landed.position[i]).toBeCloseTo(fitted.position[i], 6);
    }
  }, 120_000);

  it("keeps the ground flat: no bend, and a row of tiles is a straight line, turned, tilted and zoomed", async () => {
    const s = await inIso();
    const straight = () => {
      // The world is not bent: the ground does not fall away toward the horizon.
      expect(shared.uCurve.value).toBe(0);
      const y = Math.floor(bounds.y + bounds.h / 2);
      const row = Array.from({ length: bounds.w + 1 }, (_, i) =>
        onLevel(s, bounds.x + i, y),
      ).filter(inView);
      expect(row.length).toBeGreaterThan(4);
      const [first, last] = [row[0], row[row.length - 1]];
      const length = Math.hypot(last.x - first.x, last.y - first.y);
      for (const p of row) {
        // How far the point is off the line from the first to the last, in px.
        const cross = (p.x - first.x) * (last.y - first.y) - (p.y - first.y) * (last.x - first.x);
        expect(Math.abs(cross) / length).toBeLessThan(1e-3);
      }
    };
    straight();
    s.vp.turn(70);
    s.vp.drag("turn", 0, -100, MIDDLE);
    s.vp.zoom(3, MIDDLE);
    s.frame();
    straight();
  }, 120_000);

  it("draws the haze, the lawn's leaves and the sky through its own lens, the haze beginning past the island", async () => {
    const s = await inIso();
    const { stage } = s.scene;
    // To three.js it is a perspective camera: the looks work out the haze and the lawn's leaves
    // from where it stands, as for Walk.
    const cam = stage.camera as { isPerspectiveCamera?: boolean; isOrthographicCamera?: boolean };
    expect(cam.isPerspectiveCamera).toBe(true);
    expect(cam.isOrthographicCamera).not.toBe(true);
    // The haze begins past the island's farthest corner from the camera: the island is clear.
    const [from, , , slide] = light.uHaze.value.toArray();
    const k = s.scene.scale;
    const p = stage.camera.position;
    let farthest = 0;
    for (const x of [bounds.x, bounds.x + bounds.w])
      for (const y of [bounds.y, bounds.y + bounds.h])
        farthest = Math.max(farthest, Math.hypot(x * k - p.x, y * k - p.z));
    expect(from + slide).toBeGreaterThanOrEqual(farthest - 1e-6);
    expect(from + slide).toBeLessThan(farthest + from);
    // Zoomed in, the haze stays behind what the camera looks at.
    s.vp.zoom(8, MIDDLE);
    s.frame();
    const t = stage.controls.target;
    const q = stage.camera.position;
    const [from2, , , slide2] = light.uHaze.value.toArray();
    expect(from2 + slide2).toBeGreaterThan(Math.hypot(t.x - q.x, t.z - q.z));
    // The sky is drawn through the camera's own lens: no stand-in lens of its own.
    const sky = stage.sky.material as unknown as { uniforms: Record<string, unknown> };
    expect(sky.uniforms.uLens).toBe(undefined);
  }, 120_000);

  it("shows the clouds' shadows faint over the whole island, and whole close in", async () => {
    const s = await inIso();
    const clouds = resolveLook(island.style.defaults).light.chain?.clouds;
    expect(clouds?.strength).toBeGreaterThan(0);
    // At Fit a quarter of their strength: the lawn is not blotched by them.
    expect(light.uCloud.value.y).toBeCloseTo(clouds!.strength * 0.25, 6);
    // Close in, all of it, as in the game's own camera.
    s.vp.zoom(20, MIDDLE);
    s.frame();
    expect(light.uCloud.value.y).toBeCloseTo(clouds!.strength, 6);
    s.vp.setCamera("walk");
    s.frame();
    expect(light.uCloud.value.y).toBeCloseTo(clouds!.strength, 6);
  }, 120_000);

  it("shows the lawn as one even green over the whole island, and its light and deep areas close in", async () => {
    const s = await inIso();
    const { stage } = s.scene;
    // The lawn's pattern fades by the distance from the camera along the ground, in tiles: whole
    // to far[0], gone by far[1] (Petit Planet's land.ts, patternShows).
    const look = resolveLook(island.style.defaults) as unknown as {
      terrain: { land: { lawn: { pattern: { far: [number, number] } } } };
    };
    const [whole, gone] = look.terrain.land.lawn.pattern.far;
    const k = s.scene.scale;
    const camera = () => ({ x: stage.camera.position.x / k, y: stage.camera.position.z / k });
    // At Fit the island's nearest point lies past where the pattern is gone: the whole island
    // is one even green, not blotched by the pattern's light and deep areas.
    const c = camera();
    const nearest = {
      x: Math.min(Math.max(c.x, bounds.x), bounds.x + bounds.w),
      y: Math.min(Math.max(c.y, bounds.y), bounds.y + bounds.h),
    };
    expect(Math.hypot(nearest.x - c.x, nearest.y - c.y)).toBeGreaterThan(gone);
    // Close in, the ground in the middle of the view shows the pattern whole.
    s.vp.zoom(20, MIDDLE);
    s.frame();
    const t = stage.controls.target;
    expect(Math.hypot(t.x / k - camera().x, t.z / k - camera().y)).toBeLessThan(whole);
    // And in Walk, round the figure.
    s.vp.setCamera("walk");
    s.frame();
    const f = stage.controls.target;
    expect(Math.hypot(f.x / k - camera().x, f.z / k - camera().y)).toBeLessThan(whole);
  }, 120_000);

  it("glides the figure to the middle of the map on Fit in Walk, at the game's own zoom", async () => {
    const s = await inIso();
    s.vp.stand({ x: bounds.x + 20.5, y: bounds.y + 30.5, facing: 90, zoom: 2 });
    s.frame();
    const middle = tileCentre(island, {
      x: bounds.x + bounds.w / 2,
      y: bounds.y + bounds.h / 2,
    });
    s.vp.fit();
    s.frame(FIT_GLIDE_MS / 2);
    const on = s.vp.figure()!;
    expect(on.x).toBeGreaterThan(bounds.x + 20.5);
    expect(on.x).toBeLessThan(middle.x);
    expect(on.zoom).toBeGreaterThan(1);
    expect(on.zoom).toBeLessThan(2);
    expect(on.facing).toBeCloseTo(90, 6);
    s.frame(FIT_GLIDE_MS / 2);
    expect(s.vp.figure()).toEqual({ ...middle, facing: 90, zoom: 1 });
  }, 120_000);

  it("leaves Walk curved: the style's bend, through the walk camera's lens", async () => {
    const s = await inIso();
    s.vp.setCamera("walk");
    s.frame();
    const look = resolveLook(island.style.defaults);
    expect(look.world.curvature.enabled).toBe(true);
    expect(shared.uCurve.value).toBeCloseTo(1 / (2 * look.world.curvature.radius), 12);
    // Back in Iso it is flat again.
    s.vp.setCamera("iso");
    s.frame();
    expect(shared.uCurve.value).toBe(0);
    expect((s.scene.stage.camera as PerspectiveCamera).fov).toBe(ISO_FOV);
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
    const tilted = tilt(s);

    s.vp.setCamera("walk");
    s.frame();
    // The figure stands on the tile that was in the middle of the view, in the middle of Walk's.
    const tile = tileCentre(island, spot!);
    expect(s.vp.figure()).toMatchObject(tile);
    expect(Math.hypot(tile.x - spot!.x, tile.y - spot!.y)).toBeLessThan(Math.SQRT1_2 + 1e-9);

    s.vp.setCamera("iso");
    s.frame();
    // Back: the very spot is in the middle again, as close in, as tilted and turned the same way.
    const back = s.vp.pointAt(MIDDLE);
    expect(back!.x).toBeCloseTo(spot!.x, 4);
    expect(back!.y).toBeCloseTo(spot!.y, 4);
    const besideBack = s.vp.pointAt({ x: MIDDLE.x + 120, y: MIDDLE.y + 40 });
    expect(besideBack!.x).toBeCloseTo(beside!.x, 4);
    expect(besideBack!.y).toBeCloseTo(beside!.y, 4);
    expect(s.vp.heading()).toBeCloseTo(heading, 6);
    expect(tilt(s)).toBeCloseTo(tilted, 6);
    expect(shared.uCurve.value).toBe(0);
  }, 120_000);

  it("comes back from a walk looking at where the figure stands, as close in", async () => {
    const s = await inIso();
    s.vp.zoom(6, MIDDLE);
    s.frame();
    /** How wide the tile in the middle of the view is on screen. */
    const wide = () => {
      const p = s.vp.pointAt(MIDDLE)!;
      const [a, b] = [onLevel(s, p.x - 0.5, p.y), onLevel(s, p.x + 0.5, p.y)];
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
    expect(wide()).toBeCloseTo(tileWidth, 4);
  }, 120_000);

  it("lands on the tile under the pointer all over the view", async () => {
    const s = await inIso();
    const sweep = () => {
      let hits = 0;
      for (let i = 0; i <= 8; i++) {
        for (let j = 0; j <= 8; j++) {
          const at = { x: (W * i) / 8, y: (H * j) / 8 };
          const p = s.vp.pointAt(at);
          if (!p) continue;
          hits++;
          // The point found shows right under the pointer: the very point, not only its tile.
          const back = onScreen(s, p.x, p.y);
          expect(back.x, `${at.x},${at.y} across`).toBeCloseTo(at.x, 2);
          expect(back.y, `${at.x},${at.y} down`).toBeCloseTo(at.y, 2);
        }
      }
      return hits;
    };
    // At Fit, half the view and more lies over the island (the sea is no ground to place on).
    expect(sweep()).toBeGreaterThan(40);
    // Turned, tilted low and zoomed in: far ground is past reach, the near is all hit.
    s.vp.turn(-110);
    s.vp.drag("turn", 0, -200, MIDDLE);
    s.vp.zoom(4, MIDDLE);
    s.frame();
    expect(sweep()).toBeGreaterThan(20);
  }, 120_000);

  it("lands on the tile under the pointer at the island's four corners and in its middle", async () => {
    const s = await inIso();
    const check = (want: number) => {
      let checked = 0;
      for (const tile of middleAndEdges()) {
        const at = onScreen(s, tile.x + 0.5, tile.y + 0.5);
        if (!inView(at)) continue;
        checked++;
        // What a click places on, and what the coordinates read: the very point, not only its
        // tile (a hundredth of a tile is under a pixel at the closest zoom).
        const p = s.vp.pointAt(at);
        expect(tileOf(p), `tile ${tile.x},${tile.y}`).toEqual(tile);
        expect(p!.x, `tile ${tile.x},${tile.y} across`).toBeCloseTo(tile.x + 0.5, 2);
        expect(p!.y, `tile ${tile.x},${tile.y} down`).toBeCloseTo(tile.y + 0.5, 2);
      }
      expect(checked).toBeGreaterThanOrEqual(want);
    };
    // The whole island in view: all nine.
    check(9);
    // Close in on the far corner, tilted low: the edge of the island, at the edge of the view.
    const corner = onScreen(s, bounds.x + 0.5, bounds.y + 0.5);
    s.vp.zoom(10, corner);
    s.vp.drag("turn", 0, -300, MIDDLE);
    s.frame();
    check(1);
    // And at the near corner, turned.
    s.vp.fit();
    s.frame(FIT_GLIDE_MS);
    s.vp.turn(-110);
    s.frame();
    s.vp.zoom(10, onScreen(s, bounds.x + bounds.w - 0.5, bounds.y + bounds.h - 0.5));
    s.frame();
    check(1);
  }, 120_000);

  it("hovers over and picks the thing under the pointer, in the middle and at the edge", async () => {
    const s = await inIso();
    s.vp.setPicking({ layers: ["plants"] });
    for (const tree of [middleTree, cornerTree]) {
      // Close in on the tree, as a person would to click it.
      s.vp.fit();
      s.frame(FIT_GLIDE_MS);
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

type Rgb = [number, number, number];

/** The picture the last frame drew, read off the 3D canvas straight after it. */
function picture(s: Shown): (x: number, y: number) => Rgb {
  s.frame();
  s.frame();
  const c = s.scene.stage.renderer.domElement;
  const off = new OffscreenCanvas(c.width, c.height);
  const g = off.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(c, 0, 0);
  const { data, width } = g.getImageData(0, 0, c.width, c.height);
  const k = c.width / W;
  return (x, y) => {
    const i = (Math.round(y * k) * width + Math.round(x * k)) * 4;
    return [data[i], data[i + 1], data[i + 2]];
  };
}

const step = (a: Rgb, b: Rgb) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

/** Tilt the camera to about `deg` degrees down (a right drag up or down), and draw. */
function tiltTo(s: Shown, deg: number): number {
  s.vp.drag("turn", 0, (deg - tilt(s)) / 0.4, MIDDLE);
  s.frame();
  return tilt(s);
}

/** The look of the island at an hour: its chain, its sea, its sky. */
function lookAtHour(hour: number): Look {
  return resolveLookAt(island.style.defaults, hour) as unknown as Look;
}

/**
 * The deep sea of an hour as drawn from a view that meets it at `deg` degrees: the water's light
 * (sea-look.ts deepSea) with the sky mirrored in it, through the tone curve, as "#rrggbb".
 */
function deepSeaShown(hour: number, deg: number): Rgb {
  const look = lookAtHour(hour);
  const chain = look.light.chain!;
  const S = look.sea;
  const s = Math.sin((deg * Math.PI) / 180);
  const sea = deepSea(S, seaLightAt(S, hour));
  const sky = hexLight(
    skyAt(look.sky, chainAt(island.style.defaults.chain as never, hour), deg),
  ).map((y) => untone(chain.tone, y));
  const share = mirrorShare(S, s);
  const lit = sea.map((x, i) => x + (sky[i] - x) * share);
  return rgbOf(lightHex(lit.map((x) => toneCurve(chain.tone, x)) as [number, number, number]));
}

const rgbOf = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

describe("The sea runs to every edge in Iso", () => {
  it("is the deep sea's colour of the hour in the view's four corners at Fit, at 12:00 and 16:30", async () => {
    const s = await inIso();
    for (const hour of [12, 16.5]) {
      s.vp.setEnvironment({ hour });
      s.vp.fit();
      s.frame(FIT_GLIDE_MS);
      // A flat view shows the sea to the horizon below it; the sky is the sky.
      expect(light.uSurround.value.w).toBe(1);
      const at = picture(s);
      // Seen at Fit the view meets the sea at 32° or more: 2 % of the sky in it.
      const want = deepSeaShown(hour, 40);
      for (const [x, y] of [
        [3, 3],
        [W - 4, 3],
        [3, H - 4],
        [W - 4, H - 4],
      ]) {
        const got = at(x, y);
        expect(
          step(got, want),
          `${hour}:00 at (${x}, ${y}): ${got}, the deep sea ${want}`,
        ).toBeLessThanOrEqual(4);
      }
    }
    // Walk has its own sea to its own horizon, bending away: the flat views' surround is off.
    s.vp.setCamera("walk");
    s.frame();
    expect(light.uSurround.value.w).toBe(0);
  }, 180_000);

  it("shows no step between rows from the sky down to the sea, at every tilt Iso goes to, at 12:00 and 16:30", async () => {
    const s = await inIso();
    const mid = bounds.x + bounds.w / 2;
    const fov = (ISO_FOV * Math.PI) / 180;
    for (const hour of [12, 16.5]) {
      s.vp.setEnvironment({ hour });
      s.vp.fit();
      s.frame(FIT_GLIDE_MS);
      let lowest = Infinity;
      for (const want of [50, 89, 65, 40, 30, 25, 20, 15]) {
        const t = tiltTo(s, want);
        lowest = Math.min(lowest, t);
        const at = picture(s);
        // Where the horizon is, level with the camera: in view only tilted low.
        const horizon = H / 2 - (H / 2) * (Math.tan((t * Math.PI) / 180) / Math.tan(fov / 2));
        if (t >= 30) expect(horizon, `tilt ${t}`).toBeLessThan(0);
        // From the top of the view down to the sea 16 tiles out from the island's far edge, past
        // the waves: the sky, the horizon and the sea mirroring more and more of it toward the
        // horizon. No row a step from the one above it, on any channel, across the whole width.
        const far = Math.min(H, onLevel(s, mid, bounds.y - 16).y);
        if (horizon > 0) expect(far, `tilt ${t}`).toBeGreaterThan(horizon + 10);
        let worst = 0;
        for (let x = 2; x < W - 2; x += 26)
          for (let y = 1; y < far; y++) worst = Math.max(worst, step(at(x, y - 1), at(x, y)));
        expect(worst, `${hour}:00, tilt ${t}: a step of ${worst} between rows`).toBeLessThanOrEqual(
          6,
        );
      }
      expect(lowest).toBeCloseTo(15, 0);
    }
  }, 400_000);

  it("is sand through the shallowest water, turquoise over the shallows and the deep sea's colour from 12 tiles out", async () => {
    const s = await inIso();
    const at = picture(s);
    // West of the island, through its middle, at Fit and noon.
    const y = bounds.y + bounds.h / 2;
    const out = (d: number) => {
      const p = onLevel(s, bounds.x - d, y);
      return at(p.x, p.y);
    };
    // A tile or two out the sand shows through the water, under the band of lace along the
    // waterline (from far an even pale tone): light, and far redder than the deep sea. Five or six
    // out it is turquoise (green and blue over red), and from 12 tiles out the deep sea.
    for (const d of [1.5, 2]) {
      const [r, g] = out(d);
      expect(r, `${d} tiles out: ${out(d)}`).toBeGreaterThan(150);
      expect(g, `${d} tiles out: ${out(d)}`).toBeGreaterThan(150);
    }
    for (const d of [5.5, 6]) {
      const [r, g, b] = out(d);
      expect(g, `${d} tiles out: ${out(d)}`).toBeGreaterThan(r + 40);
      expect(b, `${d} tiles out: ${out(d)}`).toBeGreaterThan(r + 40);
    }
    const deep = deepSeaShown(12, 50);
    for (const d of [14, 18, 24])
      expect(step(out(d), deep), `${d} tiles out: ${out(d)}`).toBeLessThanOrEqual(6);
  }, 120_000);
});
