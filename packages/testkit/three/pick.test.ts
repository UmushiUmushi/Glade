// Picking and camera math for the 3D view: pure, like the 2D view math.

import { describe, expect, it } from "vitest";
import { rectToBox } from "@glade/core";
import { terrainAtPoint } from "../../games/petit-planet/profile/src/maps/planet/render2d";
import { hitToMinor } from "../../games/petit-planet/profile/src/maps/planet/render3d/pick";
import { spaceOf } from "../../games/petit-planet/profile/src/maps/planet/space";
import {
  boxBounds,
  distanceRange,
  fitDistance,
  ORBIT_PITCH,
  orbitPosition,
  orbitStep,
  orthoHalfHeight,
  rayCurvedGround,
  rayPlaneY,
  yawPitch,
  shadowFit,
  shadowMapSize,
  topHalfRange,
  walkPitch,
  walkRange,
  zoomStep,
} from "../../three/src/pick";
import { poseCamera } from "../../three/src/capture";
import { Vector3 } from "three";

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
  const walk = {
    fov: 27,
    pitch: 20,
    distance: 20,
    eye: 2.5,
    near: { distance: 16, pitch: 12 },
    far: { distance: 30, pitch: 25 },
  };

  it("zooms from near to far, or 0.4x to 1.6x without them", () => {
    expect(walkRange(walk)).toEqual([16, 30]);
    expect(walkRange({ fov: 30, pitch: 20, distance: 10, eye: 1 })).toEqual([4, 16]);
  });

  it("blends pitch near -> default -> far, flat past the ends", () => {
    expect(walkPitch(walk, 10)).toBe(12);
    expect(walkPitch(walk, 16)).toBe(12);
    expect(walkPitch(walk, 18)).toBeCloseTo(16);
    expect(walkPitch(walk, 20)).toBe(20);
    expect(walkPitch(walk, 25)).toBeCloseTo(22.5);
    expect(walkPitch(walk, 40)).toBe(25);
    expect(walkPitch({ fov: 30, pitch: 20, distance: 10, eye: 1 }, 3)).toBe(20);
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
