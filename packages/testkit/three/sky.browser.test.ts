// The sky as the graphics card draws it, in a real browser (the `browser` test project): the
// calibration lawn (docs/look/README.md, The sky) at noon in spring with the game's own look, seen
// from where reference shots 10 and 3 were taken. The sky's colour is read off the picture row by
// row (each row's median across the left of the view, away from the figure and the sun), and the
// sun, the stars and the clouds as patches of their colours. The same sky as plain numbers:
// packages/games/petit-planet/profile/tests/planet/sky.test.ts.

import {
  resolveLook,
  resolveLookAt,
  skyAt,
  starsIn,
  type ChainLight,
  type ReferencePose,
  type RenderRequest,
  type Style,
} from "@glade/render";
import { MapScene } from "@glade/three";
import { describe, expect, it } from "vitest";
import { bound, games } from "../src/games";

const entry = games["petit-planet"];
const def = entry.game.maps.planet;
const samples = entry.maps.planet;

type Rgb = [number, number, number];

interface Picture {
  width: number;
  height: number;
  at(x: number, y: number): Rgb;
}

/** The calibration lawn drawn with the game's look, from a reference pose at noon in spring. */
async function draw(pose: ReferencePose): Promise<Picture> {
  const lawn = samples.lawn;
  if (!lawn) throw new Error("no calibration lawn");
  const map = bound(def, { ...samples, items: lawn.items });
  const style = map.style.defaults as Style;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const scene = new MapScene(canvas);
  const req: RenderRequest = { pose, time: 12, season: "spring", size: 512 };
  let png: string;
  try {
    scene.stage.resize(64, 64);
    scene.setMap(map);
    scene.setDoc(lawn.map());
    scene.setLayers(Object.fromEntries(map.ui.layerNames().map((l) => [l.id, l.default])));
    const restore = () => scene.setLook(resolveLook(style), { flat: false, curvature: false });
    restore();
    png = await scene.capture(req, {
      lookFor: (preset, season, time) =>
        time === undefined
          ? resolveLook(style, preset, season)
          : resolveLookAt(style, time, season),
      restore,
    });
  } finally {
    scene.stage.renderer.dispose();
  }
  const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const off = new OffscreenCanvas(bitmap.width, bitmap.height);
  const g = off.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("no 2D canvas");
  g.drawImage(bitmap, 0, 0);
  const { data, width, height } = g.getImageData(0, 0, bitmap.width, bitmap.height);
  return {
    width,
    height,
    at: (x, y) => {
      const i = (y * width + x) * 4;
      return [data[i], data[i + 1], data[i + 2]];
    },
  };
}

/** Each row's median colour across columns [x0, x1). */
function rows(p: Picture, x0: number, x1: number): Rgb[] {
  return Array.from({ length: p.height }, (_, y) => {
    const median = (k: number) => {
      const v: number[] = [];
      for (let x = x0; x < x1; x++) v.push(p.at(x, y)[k]);
      return v.sort((a, b) => a - b)[v.length >> 1];
    };
    return [median(0), median(1), median(2)] as Rgb;
  });
}

interface Patch {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  area: number;
}

/** The patches of touching pixels that pass `is`, in rows [0, below). */
function patches(p: Picture, below: number, is: (c: Rgb) => boolean): Patch[] {
  const seen = new Uint8Array(p.width * p.height);
  const out: Patch[] = [];
  for (let y = 0; y < below; y++) {
    for (let x = 0; x < p.width; x++) {
      if (seen[y * p.width + x] || !is(p.at(x, y))) continue;
      const patch: Patch = { x0: x, x1: x, y0: y, y1: y, area: 0 };
      const todo = [[x, y]];
      seen[y * p.width + x] = 1;
      while (todo.length) {
        const [px, py] = todo.pop() as [number, number];
        patch.area++;
        [patch.x0, patch.x1] = [Math.min(patch.x0, px), Math.max(patch.x1, px)];
        [patch.y0, patch.y1] = [Math.min(patch.y0, py), Math.max(patch.y1, py)];
        for (const [nx, ny] of [
          [px + 1, py],
          [px - 1, py],
          [px, py + 1],
          [px, py - 1],
        ]) {
          if (nx < 0 || ny < 0 || nx >= p.width || ny >= below) continue;
          if (seen[ny * p.width + nx] || !is(p.at(nx, ny))) continue;
          seen[ny * p.width + nx] = 1;
          todo.push([nx, ny]);
        }
      }
      out.push(patch);
    }
  }
  return out;
}

const luma = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (c: Rgb) => `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
const apart = (a: Rgb, b: string) =>
  Math.max(...a.map((v, i) => Math.abs(v - parseInt(b.slice(1 + 2 * i, 3 + 2 * i), 16))));
/** The sky's blue, any shade of it. */
const isSky = ([r, g, b]: Rgb) => b > r + 40 && b >= g;
/** The sun's disc: warm white to pale gold, as light as it gets. */
const isSun = ([r, g, b]: Rgb) => r > 240 && g > 200 && r > b + 20;
/** A star's gold: warm and deep, unlike the figure's pale head. */
const isGold = ([r, g, b]: Rgb) => r > 170 && r >= g && (r - b) / r > 0.35 && g > b + 40;
/** A cloud: near white, a touch blue. */
const isCloud = ([r, g, b]: Rgb) => r > 200 && g > 215 && b >= r && b - r < 40;

const look = entry.game.maps.planet.style.defaults as Style;
const walk = look.world.camera!.walk!;
const lawn = samples.lawn!;
const shot10 = lawn.poses![10];
const shot3: ReferencePose = { at: [50.5, 60.5], yaw: -2, fov: walk.far!.fov, aspect: walk.aspect };
const noon = resolveLookAt(look, 12, "spring");

/** How far the horizon the camera sees lies below level, in degrees: eye high on the bent world. */
const dip =
  (Math.atan(2 * Math.sqrt(walk.eye / (2 * look.world.curvature.radius))) * 180) / Math.PI;

/**
 * Where a point of the sky (compass degrees, degrees up from the horizon the camera sees) falls in
 * a picture from a level pose, in pixels.
 */
function onPicture(p: Picture, pose: ReferencePose, az: number, up: number): [number, number] {
  const r = Math.PI / 180;
  const facing = -pose.yaw * r;
  const [el, a] = [(up - dip) * r, az * r];
  const d = [Math.cos(el) * Math.sin(a), Math.sin(el), -Math.cos(el) * Math.cos(a)];
  const ahead = d[0] * Math.sin(facing) - d[2] * Math.cos(facing);
  const right = d[0] * Math.cos(facing) + d[2] * Math.sin(facing);
  const tall = Math.tan((pose.fov! / 2) * r);
  const wide = (tall * p.width) / p.height;
  return [((right / ahead / wide + 1) * p.width) / 2, ((1 - d[1] / ahead / tall) * p.height) / 2];
}

/** The last row, from the top, that is sky in the median of columns [x0, x1). */
function skyFoot(rs: Rgb[]): number {
  let y = 0;
  while (y + 1 < rs.length && isSky(rs[y + 1])) y++;
  return y;
}

describe("the sky at noon in spring, as drawn", () => {
  it("from the spot of shot 10: deep blue above, lighter low down, a glowing round sun, gold stars", async () => {
    const p = await draw(shot10);
    const rs = rows(p, 0, Math.round(p.width * 0.3));
    const foot = skyFoot(rs);
    expect(foot, "rows of sky").toBeGreaterThan(p.height * 0.4);
    const [top, low] = [rs[0], rs[foot - 2]];
    // Deep blue at the top of the view, as the formulas say for that height; lighter low down.
    expect(top[2] - top[0], hex(top)).toBeGreaterThan(120);
    // The top of the view is half the lens up from level, and level is above the horizon the
    // camera sees by its dip.
    const want = skyAt(noon.sky, noon.light.chain as ChainLight, shot10.fov! / 2 + dip);
    expect(apart(top, want), `${hex(top)} for ${want}`).toBeLessThan(20);
    expect(luma(low) - luma(top), `${hex(top)} to ${hex(low)}`).toBeGreaterThan(12);
    for (let y = 2; y < foot - 2; y++)
      expect(luma(rs[y]) + 2).toBeGreaterThanOrEqual(luma(rs[y - 2]));

    // The sun: one round disc, about its size, on the right of the view.
    // Its middle is the lightest thing there: not a gold star, nor the figure's head.
    const suns = patches(p, foot, isSun).filter(
      (s) => s.area > 20 && luma(p.at((s.x0 + s.x1) >> 1, (s.y0 + s.y1) >> 1)) > 240,
    );
    expect(suns, "sun discs").toHaveLength(1);
    const sun = suns[0];
    const [w, h] = [sun.x1 - sun.x0 + 1, sun.y1 - sun.y0 + 1];
    expect(w / h, `${w} × ${h}`).toBeGreaterThan(0.85);
    expect(w / h).toBeLessThan(1.18);
    expect(sun.area / ((Math.PI * w * h) / 4), "round, not square").toBeGreaterThan(0.8);
    expect(sun.area / ((Math.PI * w * h) / 4)).toBeLessThan(1.1);
    const across = (noon.sky.sun!.size / shot10.fov!) * p.height;
    expect(w / across).toBeGreaterThan(0.8);
    expect(w / across).toBeLessThan(1.2);
    expect((sun.x0 + sun.x1) / 2).toBeGreaterThan(p.width * 0.6);
    // Where the sky's settings put it.
    const [sx, sy] = onPicture(p, shot10, noon.sky.sun!.azimuth, noon.sky.sun!.elevation);
    expect(Math.hypot((sun.x0 + sun.x1) / 2 - sx, (sun.y0 + sun.y1) / 2 - sy)).toBeLessThan(3);
    // It glows: the sky just past its rim is lighter than the sky as far to its left.
    const [cx, cy] = [Math.round((sun.x0 + sun.x1) / 2), Math.round((sun.y0 + sun.y1) / 2)];
    const near = p.at(cx, Math.max(0, sun.y0 - Math.round(h * 0.4)));
    const far = rs[Math.max(0, sun.y0 - Math.round(h * 0.4))];
    expect(luma(near) - luma(far), `${hex(near)} by the sun, ${hex(far)} away`).toBeGreaterThan(25);

    // Stars: a few small patches of gold, away from the sun and its glow.
    const stars = patches(p, foot, isGold).filter(
      (s) => Math.hypot((s.x0 + s.x1) / 2 - cx, (s.y0 + s.y1) / 2 - cy) > w * 1.5 && s.area >= 2,
    );
    expect(stars.length, "gold stars").toBeGreaterThanOrEqual(2);
    expect(stars.length).toBeLessThanOrEqual(12);
    // Each one is a star of the formulas (sky.ts starsIn), where they put it.
    const placed = starsIn(noon.sky.stars!, -40, 40, 0, 40).map((s) =>
      onPicture(p, shot10, s.az, s.up),
    );
    for (const s of stars) {
      expect(s.x1 - s.x0 + 1, "a small star").toBeLessThanOrEqual(across * 0.5);
      const [mx, my] = [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2];
      const off = Math.min(...placed.map(([x, y]) => Math.hypot(x - mx, y - my)));
      expect(off, `the star at ${mx}, ${my}`).toBeLessThan(3);
    }
  }, 120_000);

  it("from the spot of shot 3: small flat clouds stand in the sky over the far cliffs", async () => {
    const p = await draw(shot3);
    const rs = rows(p, 0, Math.round(p.width * 0.3));
    const foot = skyFoot(rs);
    expect(foot, "rows of sky").toBeGreaterThan(10);
    const clouds = patches(p, foot + 20, isCloud).filter((c) => c.area >= 6);
    expect(clouds.length, "clouds").toBeGreaterThanOrEqual(2);
    for (const c of clouds) {
      const [w, h] = [c.x1 - c.x0 + 1, c.y1 - c.y0 + 1];
      // Flat: well over twice as wide as tall. Small: a few percent of the view across.
      expect(w / h, `${w} × ${h} at ${c.x0}, ${c.y0}`).toBeGreaterThan(2);
      expect(w).toBeLessThan(p.width * 0.06);
    }
  }, 120_000);
});
