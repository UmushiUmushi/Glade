// Picking and camera math for the 3D view: pure, like the 2D view math.

import { describe, expect, it } from "vitest";
import { rectToBox } from "@glade/core";
import { terrainAtPoint } from "../../games/petit-planet/profile/src/maps/planet/render2d";
import { hitToMinor } from "../../games/petit-planet/profile/src/maps/planet/render3d/pick";
import { spaceOf } from "../../games/petit-planet/profile/src/maps/planet/space";
import {
  boxBounds,
  CAMERA_PRESETS,
  cloudShare,
  distanceRange,
  EDGE_FADE,
  edgeFade,
  edgeFadeShare,
  fitDistance,
  isoHazeBegins,
  lensFit,
  ORBIT_PITCH,
  orbitPosition,
  orbitStep,
  orthoHalfHeight,
  rayBentGround,
  rayCurvedGround,
  rayPlaneY,
  yawPitch,
  shadowFit,
  shadowMapSize,
  topHalfRange,
  facingOf,
  walkMove,
  walkLens,
  walkRange,
  walkSpan,
  walkZoom,
  yawOf,
  zoomStep,
  WHOLE_PICTURE,
  type V3,
} from "../../three/src/pick";
import { poseCamera } from "../../three/src/capture";
import { PerspectiveCamera, Vector3 } from "three";

const spec = { majorW: 160, majorH: 144, areaSize: 16 };

describe("3D picking", () => {
  it("a hit on a top face maps world x, z straight to minor x, y", () => {
    expect(hitToMinor([80.5, 2, 41.25], [0, 1, 0], spec)).toEqual({ x: 80.5, y: 41.25 });
  });

  it("a hit on a cliff face picks the higher block the face belongs to", () => {
    // Block 40 (minor 79..80) at level 3 with a lower neighbor to the east: its east face is the
    // plane x = 81 with normal +x. The hit lies on the boundary; the nudge lands in block 40.
    const p = hitToMinor([81, 2.5, 80], [1, 0, 0], spec);
    expect(terrainAtPoint(p)).toEqual({ x: 40, y: 40 });
    // A west-facing face of block 41 at x = 81 belongs to block 41.
    expect(terrainAtPoint(hitToMinor([81, 2.5, 80], [-1, 0, 0], spec))).toEqual({ x: 41, y: 40 });
  });

  it("clamps to the map", () => {
    expect(hitToMinor([-3, 0, 400], [0, 1, 0], spec)).toEqual({ x: 0, y: 288 - 1e-6 });
  });

  it("intersects rays with a horizontal plane", () => {
    expect(rayPlaneY([10, 10, 10], [0, -1, 1], 2)).toEqual([10, 2, 18]);
    expect(rayPlaneY([0, 10, 0], [1, 0, 0], 2)).toBeNull();
    expect(rayPlaneY([0, 10, 0], [0, 1, 0], 2)).toBeNull(); // pointing away
  });
});

describe("3D camera math", () => {
  it("yaw 0 puts the camera south of the target, 90 east; pitch lifts it", () => {
    const t: [number, number, number] = [100, 0, 100];
    const south = orbitPosition(t, 10, 0, 0);
    expect(south[0]).toBeCloseTo(100);
    expect(south[2]).toBeCloseTo(110);
    const east = orbitPosition(t, 10, 90, 0);
    expect(east[0]).toBeCloseTo(110);
    const above = orbitPosition(t, 10, 0, 90);
    expect(above[1]).toBeCloseTo(10);
  });

  it("yawPitch inverts orbitPosition", () => {
    const t: [number, number, number] = [5, 1, 7];
    const back = yawPitch(orbitPosition(t, 42, 45, 35), t);
    expect(back.yaw).toBeCloseTo(45);
    expect(back.pitch).toBeCloseTo(35);
    expect(back.distance).toBeCloseTo(42);
  });

  it("fits a rect's bounds in the view", () => {
    const box = rectToBox(spaceOf(spec), { grid: "major", x: 16, y: 16, w: 16, h: 16 });
    const area = boxBounds(box, 2, 1, 3);
    expect(area).toEqual({ x0: 32, x1: 64, z0: 32, z1: 64, y0: 1, y1: 3 });
    // The bounding sphere (radius ~22.7) fits in a 40° square view at ~66 units.
    expect(fitDistance(area, 40, 1)).toBeCloseTo(22.69 / Math.sin((20 * Math.PI) / 180), 0);
    // Wider than tall: a landscape canvas fits the height, a portrait one the width.
    expect(orthoHalfHeight(area, 2, 1)).toBe(16);
    expect(orthoHalfHeight(area, 0.5, 1)).toBe(32);
  });

  it("fits the sun's shadow box to the view: small close up, the whole map far out", () => {
    const walk = shadowFit(26, true, 215);
    expect(walk.half).toBeCloseTo(33.8);
    expect(walk.ahead).toBeGreaterThan(0);
    expect(shadowFit(5, false, 215).half).toBe(18);
    expect(shadowFit(900, false, 215).half).toBe(215);
    // The map grows until a blur of 0.25 units is about 4 texels, up to 4096.
    expect(shadowMapSize(34, 0.25)).toBe(2048);
    expect(shadowMapSize(12, 0.25)).toBe(1024);
    expect(shadowMapSize(215, 0.25)).toBe(4096);
  });
});

describe("walk camera zoom and reference poses", () => {
  // A camera that moves nearer and farther, as some games' do.
  const walk = {
    fov: 27,
    pitch: 20,
    distance: 20,
    eye: 2.5,
    near: { distance: 16, pitch: 12 },
    far: { distance: 30, pitch: 25 },
  };
  const span = (distance: number) => walkSpan({ distance, fov: 27 });

  it("zooms from near to far, or 0.4x to 1.6x the distance without them", () => {
    const [lo, hi] = walkRange(walk);
    expect(lo).toBeCloseTo(span(16));
    expect(hi).toBeCloseTo(span(30));
    const [lo2, hi2] = walkRange({ fov: 30, pitch: 20, distance: 10, eye: 1 });
    expect(lo2).toBeCloseTo(walkSpan({ distance: 4, fov: 30 }));
    expect(hi2).toBeCloseTo(walkSpan({ distance: 16, fov: 30 }));
  });

  it("moves the camera nearer, blending pitch near -> default -> far, flat past the ends", () => {
    expect(walkLens(walk, span(20))).toEqual({ distance: 20, pitch: 20, fov: 27 });
    expect(walkLens(walk, span(16)).pitch).toBeCloseTo(12);
    expect(walkLens(walk, span(10))).toEqual({ distance: 16, pitch: 12, fov: 27 });
    const between = walkLens(walk, span(18));
    expect(between.distance).toBeCloseTo(18);
    expect(between.fov).toBeCloseTo(27);
    expect(between.pitch).toBeGreaterThan(12);
    expect(between.pitch).toBeLessThan(20);
    expect(walkLens(walk, span(40)).pitch).toBe(25);
  });

  it("puts a pose's figure straight below the screen centre", () => {
    const feet: [number, number, number] = [139, 1.65, 156];
    const { camera, target, distance } = poseCamera({ at: [0, 0], yaw: 0 }, walk, feet, 2.22);
    expect(target).toEqual([139, 4.15, 156]);
    expect(distance).toBe(20);
    expect(camera.fov).toBe(27);
    // Behind the figure to the south, 20 degrees up.
    expect(camera.position.x).toBeCloseTo(139);
    expect(camera.position.z).toBeCloseTo(156 + 20 * Math.cos((20 * Math.PI) / 180));
    const c = new Vector3(...target).project(camera);
    expect(c.x).toBeCloseTo(0);
    expect(c.y).toBeCloseTo(0);
    const f = new Vector3(...feet).project(camera);
    expect(f.x).toBeCloseTo(0);
    expect(f.y).toBeLessThan(-0.3);
    // A pose's own values win over the style's; yaw 90 puts the camera to the east.
    const p = poseCamera({ at: [0, 0], yaw: 90, distance: 30, fov: 20 }, walk, feet, 2);
    expect(p.camera.fov).toBe(20);
    expect(p.camera.position.x).toBeGreaterThan(feet[0] + 25);
  });
});

describe("the walk view's figure", () => {
  const map = { x0: 0, x1: 100, z0: 0, z1: 80 };
  // The camera south of the figure, looking north (and up above it: only the heading counts).
  const camera: [number, number, number] = [50, 12, 60];
  const figure: [number, number, number] = [50, 3, 40];

  it("walks forward the way the view looks, and back", () => {
    expect(walkMove(camera, figure, 4, 0, map)).toEqual([0, -4]);
    expect(walkMove(camera, figure, -4, 0, map)).toEqual([0, 4]);
  });

  it("steps right and left of the way the view looks", () => {
    const [dx, dz] = walkMove(camera, figure, 0, 3, map);
    expect(dx).toBe(3);
    expect(dz).toBeCloseTo(0);
    // Looking west from the east, right is north.
    const [nx, nz] = walkMove([70, 12, 40], figure, 0, 3, map);
    expect(nx).toBeCloseTo(0);
    expect(nz).toBeCloseTo(-3);
  });

  it("walks as far on a slant: a step is the same length whichever way the view looks", () => {
    const [dx, dz] = walkMove([60, 12, 50], figure, 5, 0, map);
    expect(Math.hypot(dx, dz)).toBeCloseTo(5);
    expect(dx).toBeCloseTo(-5 / Math.SQRT2);
    expect(dz).toBeCloseTo(-5 / Math.SQRT2);
  });

  it("stays on the map", () => {
    expect(walkMove(camera, [50, 3, 1], 10, 0, map)).toEqual([0, -1]);
    expect(walkMove([99, 12, 60], [99, 3, 40], 0, 10, map)).toEqual([1, 0]);
  });

  it("walks north when the view looks straight down", () => {
    expect(walkMove([50, 30, 40], figure, 2, 0, map)).toEqual([0, -2]);
  });

  it("faces the way the view looks: north from the south, east from the west", () => {
    expect(facingOf(0)).toBe(0);
    expect(facingOf(90)).toBe(270);
    expect(facingOf(-90)).toBe(90);
    expect(facingOf(180)).toBe(180);
    for (const facing of [0, 45, 90, 135, 180, 270, 315])
      expect(facingOf(yawOf(facing))).toBe(facing);
  });
});

describe("the walk view's zoom", () => {
  // Petit Planet's camera: it stays where it is and narrows its lens to zoom in, as the game does.
  const walk = {
    fov: 27,
    pitch: 24.5,
    distance: 20.5,
    eye: 3,
    near: { fov: 14.4 },
    far: { fov: 47.7 },
  };
  const middle = walkSpan(walk);

  it("shows less, by the zoom's factor, zooming in, and more zooming out", () => {
    expect(walkZoom(walk, middle, 0.75)).toBeCloseTo(middle * 0.75);
    expect(walkZoom(walk, middle, 1.5)).toBeCloseTo(middle * 1.5);
  });

  it("narrows the lens and leaves the camera where it is, as Petit Planet does", () => {
    const nearer = walkLens(walk, middle * 0.6);
    expect(nearer.distance).toBeCloseTo(20.5);
    expect(nearer.pitch).toBeCloseTo(24.5);
    // 0.6 times as much shown: 0.6 times the tangent of half the lens's angle.
    const half = (fov: number) => Math.tan((fov * Math.PI) / 360);
    expect(half(nearer.fov)).toBeCloseTo(half(27) * 0.6, 6);
    expect(walkLens(walk, middle).fov).toBeCloseTo(27);
  });

  it("stops at the style's near and far lenses", () => {
    const [lo, hi] = walkRange(walk);
    expect(walkZoom(walk, middle, 0.1)).toBe(lo);
    expect(walkZoom(walk, middle, 10)).toBe(hi);
    // Zoomed all the way in and out: the lens of shot 2 and of shot 3 (docs/look/README.md).
    expect(walkLens(walk, lo).fov).toBeCloseTo(14.4);
    expect(walkLens(walk, hi).fov).toBeCloseTo(47.7);
    expect(walkLens(walk, lo / 2)).toEqual(walkLens(walk, lo));
  });
});

describe("orbiting", () => {
  const target: [number, number, number] = [10, 0, 20];
  const start = orbitPosition(target, 100, 45, 35);

  it("turns round the target by the yaw step, keeping the distance and the pitch", () => {
    const turned = yawPitch(orbitStep(start, target, 30, 0), target);
    expect(turned.yaw).toBeCloseTo(75);
    expect(turned.pitch).toBeCloseTo(35);
    expect(turned.distance).toBeCloseTo(100);
  });

  it("more yaw turns the heading left: from looking north to looking west", () => {
    // Yaw 0 is the camera south of the target, looking north (-z); +x is east.
    const south = orbitPosition(target, 100, 0, 35);
    const east = orbitStep(south, target, 90, 0);
    expect(east[0]).toBeGreaterThan(target[0]);
    expect(east[2]).toBeCloseTo(target[2]);
  });

  it("tilts no lower than 15° above the ground, and no further than straight down", () => {
    expect(ORBIT_PITCH.min).toBe(15);
    expect(ORBIT_PITCH.max).toBeLessThanOrEqual(90);
    expect(ORBIT_PITCH.max).toBeGreaterThan(88);
  });

  it("tips up and down by the pitch step, between the ground and straight down", () => {
    expect(yawPitch(orbitStep(start, target, 0, 20), target).pitch).toBeCloseTo(55);
    expect(yawPitch(orbitStep(start, target, 0, 500), target).pitch).toBeCloseTo(ORBIT_PITCH.max);
    const low = yawPitch(orbitStep(start, target, 0, -500), target);
    expect(low.pitch).toBeCloseTo(ORBIT_PITCH.min);
    // At the limits the camera still knows which way it faces.
    expect(low.yaw).toBeCloseTo(45);
    expect(yawPitch(orbitStep(start, target, 0, 500), target).yaw).toBeCloseTo(45);
  });

  it("can be held to one pitch (the walk view's)", () => {
    const fixed = yawPitch(orbitStep(start, target, 10, 0, { min: -90, max: 90 }), target);
    expect(fixed.pitch).toBeCloseTo(35);
    expect(fixed.yaw).toBeCloseTo(55);
  });
});

describe("zoom limits", () => {
  // A map 100 × 60 wide and 10 high, tiles 2 units wide, in a 40° view twice as wide as tall.
  const world = { x0: 0, x1: 100, y0: 0, y1: 10, z0: 0, z1: 60 };
  const limits = { margin: 0.1, tiles: 4, tile: 2 };
  const tan20 = Math.tan((20 * Math.PI) / 180);

  it("fits a map with a margin: farther than without one", () => {
    const r = 0.5 * Math.hypot(100, 10, 60);
    // The sphere fills the middle 80 % of the view's tighter side (its height here).
    const half = Math.atan(0.8 * tan20);
    expect(fitDistance(world, 40, 2, 0.1)).toBeCloseTo(r / Math.sin(half));
    expect(fitDistance(world, 40, 2, 0.1)).toBeGreaterThan(fitDistance(world, 40, 2));
  });

  it("perspective: in to 4 tiles across the view, out to the whole map with 10 % round it", () => {
    const range = distanceRange(world, limits, 40, 2);
    // At the nearest, the view is 8 units (4 tiles) wide where the camera looks.
    expect(2 * range.min * tan20 * 2).toBeCloseTo(8);
    expect(range.max).toBeCloseTo(fitDistance(world, 40, 2, 0.1));
  });

  it("from the top: in to 4 tiles across, out to the whole map with 10 % round it", () => {
    const range = topHalfRange(world, limits, 2);
    // Twice as wide as tall: 8 units across is a half-height of 2.
    expect(2 * range.min * 2).toBeCloseTo(8);
    // The map's height (60) is the tighter side: it fills the middle 80 % of the view's height.
    expect(range.max).toBeCloseTo(30 / 0.8);
  });

  it("on a map smaller than 4 tiles, the whole map is as close as it gets", () => {
    const tiny = { x0: 0, x1: 4, y0: 0, y1: 0, z0: 0, z1: 4 };
    const near = distanceRange(tiny, limits, 40, 1);
    expect(near.min).toBe(near.max);
    const top = topHalfRange(tiny, limits, 1);
    expect(top.min).toBe(top.max);
  });
});

describe("Iso, through a gentle lens", () => {
  // A map 100 × 60 wide and 10 high.
  const world = { x0: 0, x1: 100, y0: 0, y1: 10, z0: 0, z1: 60 };
  const fov = 35;

  /** Where the map's corners show, -1 to 1 across and up the picture, for a lensFit. */
  function shown(b: typeof world, yaw: number, pitch: number, aspect: number, margin = 0.04) {
    const fit = lensFit(b, yaw, pitch, fov, aspect, margin, b.y0);
    const cam = new PerspectiveCamera(fov, aspect, 0.1, 5000);
    cam.position.set(...orbitPosition(fit.target, fit.distance, yaw, pitch));
    cam.lookAt(...fit.target);
    cam.updateMatrixWorld();
    const at = (x: number, y: number, z: number) => new Vector3(x, y, z).project(cam);
    const corners = [b.x0, b.x1].flatMap((x) =>
      [b.y0, b.y1].flatMap((y) => [b.z0, b.z1].map((z) => at(x, y, z))),
    );
    return { fit, at, corners };
  }

  it("opens north up, square to the screen, looking down at 50°", () => {
    expect(CAMERA_PRESETS.iso.yaw).toBe(0);
    expect(facingOf(CAMERA_PRESETS.iso.yaw)).toBe(0);
    expect(CAMERA_PRESETS.iso.pitch).toBeGreaterThanOrEqual(50);
    expect(CAMERA_PRESETS.iso.pitch).toBeLessThanOrEqual(55);
  });

  it("fits the whole map, filling the picture with 4 % round it where it is tightest", () => {
    for (const aspect of [1.6, 390 / 844]) {
      const { corners } = shown(world, 0, 50, aspect);
      const xs = corners.map((p) => p.x);
      const ys = corners.map((p) => p.y);
      // Every corner in the picture, inside the margin.
      for (const v of [...xs, ...ys]) expect(Math.abs(v)).toBeLessThanOrEqual(0.92 + 1e-6);
      // In the middle: as much room left as right, and above as below.
      expect(Math.max(...xs)).toBeCloseTo(-Math.min(...xs), 4);
      expect(Math.max(...ys)).toBeCloseTo(-Math.min(...ys), 4);
      // And as big as it can be: one way round it touches the margin.
      expect(Math.max(Math.max(...xs), Math.max(...ys))).toBeCloseTo(0.92, 4);
    }
  });

  it("looks at the ground in the middle of the picture, a little short of the map's middle", () => {
    const { fit, at } = shown({ ...world, y1: 0 }, 0, 50, 1.6);
    expect(fit.target[1]).toBe(0);
    const mid = at(...fit.target);
    expect(mid.x).toBeCloseTo(0, 6);
    expect(mid.y).toBeCloseTo(0, 6);
    // North is -z. The near half of the map is bigger on screen, so the middle of the picture
    // lies short of (south of) the map's middle, and the camera is south of the map.
    expect(fit.target[0]).toBeCloseTo(50, 6);
    expect(fit.target[2]).toBeGreaterThan(30);
    expect(fit.target[2]).toBeLessThan(45);
    expect(orbitPosition(fit.target, fit.distance, 0, 50)[2]).toBeGreaterThan(60);
  });

  it("draws the far edge a little narrower than the near one, and straight", () => {
    const flat = { ...world, y1: 0 };
    const { at } = shown(flat, 0, 50, 1.6);
    const wide = (z: number) => at(100, 0, z).x - at(0, 0, z).x;
    const [far, near] = [wide(0), wide(60)];
    // Gently: the far edge is a fifth to a third narrower, not a point and not the same.
    expect(far / near).toBeGreaterThan(0.65);
    expect(far / near).toBeLessThan(0.85);
    // Square to the screen: both edges level, and the middle of each on the picture's middle.
    expect(at(0, 0, 0).y).toBeCloseTo(at(100, 0, 0).y, 6);
    expect(at(0, 0, 60).y).toBeCloseTo(at(100, 0, 60).y, 6);
    expect(at(50, 0, 0).x).toBeCloseTo(0, 6);
    // A row of tiles is a straight line: its middle point is on the line between its ends.
    const [a, m, b] = [at(0, 0, 20), at(37, 0, 20), at(100, 0, 20)];
    expect(m.y).toBeCloseTo(a.y + ((b.y - a.y) * (m.x - a.x)) / (b.x - a.x), 6);
  });

  it("fits a turned view too", () => {
    const { corners } = shown(world, 70, 30, 1.6);
    for (const p of corners) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(0.92 + 1e-6);
      expect(Math.abs(p.y)).toBeLessThanOrEqual(0.92 + 1e-6);
    }
  });

  it("fits the whole map in a part of the picture, in its middle, 4 % of it round the map", () => {
    // The part a desktop's panels leave free at 1440 × 900: 54 px in from the left, 109 down
    // from the top, 288 in from the right and 64 up from the bottom.
    const [w, h] = [1440, 900];
    const part = {
      x0: -1 + (2 * 54) / w,
      x1: 1 - (2 * 288) / w,
      y0: -1 + (2 * 64) / h,
      y1: 1 - (2 * 109) / h,
    };
    for (const pitch of [50, 30]) {
      const fit = lensFit(world, 0, pitch, fov, w / h, 0.04, world.y0, part);
      const cam = new PerspectiveCamera(fov, w / h, 0.1, 5000);
      cam.position.set(...orbitPosition(fit.target, fit.distance, 0, pitch));
      cam.lookAt(...fit.target);
      cam.updateMatrixWorld();
      const corners = [world.x0, world.x1].flatMap((x) =>
        [world.y0, world.y1].flatMap((y) =>
          [world.z0, world.z1].map((z) => new Vector3(x, y, z).project(cam)),
        ),
      );
      const [xs, ys] = [corners.map((p) => p.x), corners.map((p) => p.y)];
      // Inside the part, with 4 % of it left round the map, and in its middle both ways.
      const [mx, my] = [(part.x0 + part.x1) / 2, (part.y0 + part.y1) / 2];
      const [hx, hy] = [((part.x1 - part.x0) / 2) * 0.92, ((part.y1 - part.y0) / 2) * 0.92];
      for (const x of xs) expect(Math.abs(x - mx)).toBeLessThanOrEqual(hx + 1e-6);
      for (const y of ys) expect(Math.abs(y - my)).toBeLessThanOrEqual(hy + 1e-6);
      expect(Math.max(...xs) - mx).toBeCloseTo(mx - Math.min(...xs), 4);
      expect(Math.max(...ys) - my).toBeCloseTo(my - Math.min(...ys), 4);
      // As big as it can be there: one way round it touches the margin.
      const reach = Math.max((Math.max(...xs) - mx) / hx, (Math.max(...ys) - my) / hy);
      expect(reach).toBeCloseTo(1, 4);
    }
    // The whole picture is the part left out.
    expect(lensFit(world, 0, 50, fov, 1.6, 0.04, 0, WHOLE_PICTURE)).toEqual(
      lensFit(world, 0, 50, fov, 1.6, 0.04, 0),
    );
  });

  it("frames a view with no size yet as a square one, and a very narrow one too", () => {
    const square = lensFit(world, 0, 50, fov, 1);
    for (const aspect of [0, Number.NaN])
      expect(lensFit(world, 0, 50, fov, aspect)).toEqual(square);
    expect(Number.isFinite(lensFit(world, 0, 50, fov, 1e-6).distance)).toBe(true);
  });

  it("begins its haze past the map's farthest corner, and behind what it looks at", () => {
    const map = { x0: 0, x1: 100, z0: 0, z1: 60 };
    // From the south (north is -z): the far corners are the north ones.
    expect(isoHazeBegins([50, 200], [50, 30], map, 20)).toBeCloseTo(Math.hypot(50, 200));
    // Looking at a spot close to the far edge, the haze stays as far behind it as in Walk.
    expect(isoHazeBegins([50, 100], [50, 5], map, 40)).toBeCloseTo(135);
  });

  it("shows the clouds' shadows whole close in and faint over the whole island", () => {
    // Walk's picture is about 10 units tall; a cloud 166 across.
    expect(cloudShare(10, 166)).toBe(1);
    expect(cloudShare(83, 166)).toBe(1);
    expect(cloudShare(270, 166)).toBe(0.25);
    expect(cloudShare(800, 166)).toBe(0.25);
    // In between it eases down.
    const mid = cloudShare(166, 166);
    expect(mid).toBeGreaterThan(0.25);
    expect(mid).toBeLessThan(1);
    // No clouds: nothing to fade.
    expect(cloudShare(800, 0)).toBe(1);
  });
});

describe("Iso's soft edges", () => {
  it("fades the picture's edges into the backdrop and leaves its middle, round a rounded box", () => {
    expect(edgeFade(0, 0)).toBe(0);
    expect(edgeFade(0.5, 0.5)).toBe(0);
    expect(edgeFade(EDGE_FADE[0], 0)).toBe(0);
    // At the edges most of the way, but not whole: the corners are the backdrop.
    for (const [x, y] of [
      [1, 0],
      [0, -1],
      [-1, 0.3],
    ]) {
      expect(edgeFade(x, y)).toBeGreaterThan(0.6);
      expect(edgeFade(x, y)).toBeLessThan(1);
    }
    expect(edgeFade(1, 1)).toBe(1);
    // Smooth: no step anywhere across the picture.
    let worst = 0;
    for (let x = -1.2; x < 1.2; x += 0.001)
      worst = Math.max(worst, Math.abs(edgeFade(x + 0.001, 0.6) - edgeFade(x, 0.6)));
    expect(worst).toBeLessThan(0.01);
  });

  it("is whole with the whole island in view, and gone close in", () => {
    expect(edgeFadeShare(100, 100)).toBe(1);
    expect(edgeFadeShare(150, 100)).toBe(1);
    expect(edgeFadeShare(90, 100)).toBe(1);
    expect(edgeFadeShare(60, 100)).toBeGreaterThan(0.3);
    expect(edgeFadeShare(60, 100)).toBeLessThan(0.7);
    expect(edgeFadeShare(33, 100)).toBe(0);
    expect(edgeFadeShare(5, 100)).toBe(0);
    expect(edgeFadeShare(5, 0)).toBe(0);
  });
});

describe("zoomStep", () => {
  it("is the factor asked for, away from the limits", () => {
    expect(zoomStep(100, 0.5, 3, 3000)).toBeCloseTo(0.5);
    expect(zoomStep(100, 2, 3, 3000)).toBeCloseTo(2);
  });

  it("is what the limits leave, and 1 at a limit: nothing moves", () => {
    expect(zoomStep(100, 0.01, 50, 3000)).toBeCloseTo(0.5);
    expect(zoomStep(2000, 4, 3, 3000)).toBeCloseTo(1.5);
    expect(zoomStep(3, 0.5, 3, 3000)).toBe(1);
    expect(zoomStep(3000, 2, 3, 3000)).toBe(1);
  });

  it("past a limit already (as Fit can be), never goes the other way", () => {
    // Out past the farthest: out stays put, in steps in as asked.
    expect(zoomStep(4000, 2, 3, 3000)).toBe(1);
    expect(zoomStep(4000, 0.5, 3, 3000)).toBeCloseTo(0.5);
    expect(zoomStep(2, 0.5, 3, 3000)).toBe(1);
  });
});

describe("picking the ground on a bent world", () => {
  const origin: [number, number, number] = [0, 50, 100];
  const dir: [number, number, number] = [0.1, -0.6, -0.8];
  const center: [number, number] = [0, 0];

  it("is the level plane when the world does not bend", () => {
    const flat = rayCurvedGround(origin, dir, 2, center, 0);
    const plane = rayPlaneY(origin, dir, 2);
    expect(flat?.[0]).toBeCloseTo(plane?.[0] ?? NaN);
    expect(flat?.[2]).toBeCloseTo(plane?.[2] ?? NaN);
    expect(flat?.[1]).toBe(2);
  });

  it("finds the ground where it is drawn: lower, the farther from the center", () => {
    const curve = 1 / 600;
    const hit = rayCurvedGround(origin, dir, 2, center, curve);
    if (!hit) throw new Error("the ray meets the ground");
    // The same point, bent as the shader bends it, lies on the ray.
    const drawnY = 2 - (hit[0] ** 2 + hit[2] ** 2) * curve;
    const s = (hit[0] - origin[0]) / dir[0];
    expect(origin[1] + dir[1] * s).toBeCloseTo(drawnY);
    expect(origin[2] + dir[2] * s).toBeCloseTo(hit[2]);
    // Bent ground drops away, so the ray travels farther than to the level plane.
    const plane = rayPlaneY(origin, dir, 2);
    expect(Math.hypot(hit[0], hit[2] - 100)).toBeGreaterThan(
      Math.hypot(plane?.[0] ?? 0, (plane?.[2] ?? 0) - 100),
    );
  });

  it("is nothing over the horizon, and nothing behind the camera", () => {
    expect(rayCurvedGround(origin, [0, -0.05, -1], 2, center, 1 / 100)).toBeNull();
    expect(rayCurvedGround(origin, [0, 1, 0], 2, center, 1 / 600)).toBeNull();
    expect(rayCurvedGround(origin, [0, 0, -1], 2, center, 0)).toBeNull();
  });

  it("straight down is straight down, bent or not", () => {
    const hit = rayCurvedGround([30, 400, 40], [0, -1, 0], 0, center, 1 / 600);
    expect(hit).toEqual([30, 0, 40]);
  });
});

describe("rayBentGround", () => {
  const center: [number, number] = [0, 0];
  const origin: V3 = [0, 50, 80];
  const dir: V3 = [0, -0.5, -1];

  it("is rayCurvedGround on level ground", () => {
    const level = () => 2;
    expect(rayBentGround(origin, dir, 2, center, 1 / 600, level)).toEqual(
      rayCurvedGround(origin, dir, 2, center, 1 / 600),
    );
    expect(rayBentGround(origin, dir, 2, center, 0, level)).toEqual(
      rayCurvedGround(origin, dir, 2, center, 0),
    );
  });

  it("lands on the bent ground at the height the ground has there", () => {
    // A step: ground at 4 north of z = 0, at 0 south of it.
    const step = (_x: number, z: number) => (z < 0 ? 4 : 0);
    const curve = 1 / 600;
    const hit = rayBentGround(origin, dir, 0, center, curve, step)!;
    expect(hit[1]).toBe(step(hit[0], hit[2]));
    // On the ray, and on the ground as drawn: its height there, lowered by the bend.
    const s = (origin[2] - hit[2]) / -dir[2];
    const drawn = hit[1] - curve * (hit[0] ** 2 + hit[2] ** 2);
    expect(origin[1] + dir[1] * s).toBeCloseTo(drawn, 9);
  });

  it("is null past the horizon", () => {
    expect(rayBentGround([0, 10, 0], [0, -0.01, -1], 0, center, 1 / 50, () => 0)).toBeNull();
  });
});
