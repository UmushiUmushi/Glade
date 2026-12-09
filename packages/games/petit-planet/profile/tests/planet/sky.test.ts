// Petit Planet's sky (docs/look/README.md, The sky; terrain table line 8), as plain numbers with
// the game's look: the colour from the horizon up at noon and at dusk, a few small gold
// four-pointed stars, a round glowing sun, small flat clouds over the far cliffs, seen through the
// cameras of reference shots 3 and 10. The same sky as drawn: packages/testkit/three/sky.browser.test.ts.

import {
  chainAt,
  cloudsAt,
  hazeColor,
  hazeCover,
  hexLight,
  onScreen,
  resolveLook,
  resolveLookAt,
  skyAngle,
  skyAt,
  skyHaze,
  starsIn,
  sunAt,
  sunShows,
  type ChainLight,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { LAWN_SHOT_10, LAWN_SHOTS } from "../../samples";
import type { Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const walk = style.world.camera!.walk!;
/** The world's bend: y drops by d² · k at d from the camera's ground point. */
const bend = 1 / (2 * style.world.curvature.radius);

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const apart = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i])));
const luma = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Hue in degrees (0 red, 30 orange, 60 yellow). */
function hue(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  if (max === min) return 0;
  const h =
    max === r
      ? (g - b) / (max - min)
      : max === g
        ? 2 + (b - r) / (max - min)
        : 4 + (r - g) / (max - min);
  return (h * 60 + 360) % 360;
}

/**
 * What a camera of the walk view sees of the sky: compass degrees round (az0 to az1) and degrees up
 * from the horizon it sees (up0 to up1). `facing` compass degrees, `pitch` down, `height` of the
 * camera over the ground (3D units), `fov` tall, at the game's aspect.
 */
function view(facing: number, pitch: number, height: number, fov: number) {
  const dip = (Math.atan(2 * Math.sqrt(height * bend)) * 180) / Math.PI;
  const half = (Math.atan((walk.aspect ?? 1) * Math.tan((fov * Math.PI) / 360)) * 180) / Math.PI;
  return {
    az0: facing - half,
    az1: facing + half,
    up0: -pitch - fov / 2 + dip,
    up1: -pitch + fov / 2 + dip,
  };
}

const rad = Math.PI / 180;
/** Shot 3: the walk camera zoomed out all the way, behind the figure and above it. */
const shot3 = view(
  LAWN_SHOTS[3].facing,
  walk.pitch,
  walk.eye + walk.distance * Math.sin(walk.pitch * rad),
  walk.far!.fov!,
);
/** Shot 10: the pose of the calibration lawn, low behind the figure and level. */
const shot10 = view(
  -LAWN_SHOT_10.yaw,
  LAWN_SHOT_10.pitch!,
  walk.eye + LAWN_SHOT_10.distance! * Math.sin(LAWN_SHOT_10.pitch! * rad),
  LAWN_SHOT_10.fov!,
);

const noon = resolveLook(style, "midday");
const noonChain = noon.light.chain as ChainLight;
const dusk = resolveLookAt(style, 17.5);
const duskChain = dusk.light.chain as ChainLight;

describe("the sky's colour", () => {
  it("at noon is deep blue above and lighter at the horizon, as in shots 3 and 10", () => {
    // The game's sky up from the horizon (shots 10 and 3, by their lenses): pale cyan, then
    // deeper and deeper blue.
    for (const [deg, game] of [
      [0, "#b5e7f1"],
      [2.3, "#94d9e9"],
      [9.5, "#2893c9"],
      [16, "#1d85c2"],
    ] as const) {
      const at = skyAt(noon.sky, noonChain, deg);
      expect(apart(at, game), `${deg}°: ${at}`).toBeLessThan(24);
    }
    const lumas = [0, 3, 6, 9, 12, 20, 30, 45].map((d) => luma(skyAt(noon.sky, noonChain, d)));
    lumas.slice(1).forEach((l, i) => expect(l).toBeLessThanOrEqual(lumas[i]));
    expect(lumas[0] - lumas[lumas.length - 1]).toBeGreaterThan(100);
    // Blue all the way up, and no haze on it by day.
    const top = rgb(skyAt(noon.sky, noonChain, 45));
    expect(top[2]).toBeGreaterThan(top[0] + 100);
    expect(skyHaze(noonChain, 0)).toBe(0);
  });

  it("at 17:30 is the haze's orange at the horizon, blue still above", () => {
    const horizon = skyAt(dusk.sky, duskChain, 0);
    const [r, g, b] = rgb(horizon);
    expect(r, horizon).toBeGreaterThan(200);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThanOrEqual(b);
    expect(hue(horizon)).toBeGreaterThan(5);
    expect(hue(horizon)).toBeLessThan(40);
    // It is the haze's own colour: far land all in haze shows it too.
    expect(horizon).toBe(onScreen(duskChain, hexLight(duskChain.haze!.colors[2])));
    const above = rgb(skyAt(dusk.sky, duskChain, 30));
    expect(above[2]).toBeGreaterThan(above[0] + 60);
  });

  it("leaves no orange rim under a blue sky: far land in the haze meets the sky in one colour", () => {
    // Far land, the sea round the island seen from Iso, 300 tiles off: whatever its own colour,
    // the haze has it, and it shows as the sky just over it does.
    const haze = duskChain.haze!;
    const cover = hazeCover(haze, 300);
    for (const land of ["#2a6c8c", "#e8c98a", "#ffffff", "#000000"]) {
      const lit = hexLight(land).map((x, i) => x + (hazeColor(haze, 300)[i] - x) * cover) as Rgb;
      expect(
        apart(onScreen(duskChain, lit), skyAt(dusk.sky, duskChain, 0)),
        land,
      ).toBeLessThanOrEqual(8);
    }
    // And the sky a little above the land's edge is still that orange, not blue.
    const low = rgb(skyAt(dusk.sky, duskChain, 2));
    expect(low[0]).toBeGreaterThan(low[2] + 60);
  });

  it("follows the hour: the haze comes onto the sky late in the afternoon and leaves by night", () => {
    const at = (h: number) => skyHaze(chainAt(style.chain!, h), 0);
    expect(at(7)).toBe(0);
    expect(at(12)).toBe(0);
    expect(at(15.5)).toBeGreaterThan(0);
    expect(at(17)).toBe(1);
    expect(at(18)).toBe(1);
    expect(at(21)).toBe(0);
  });
});

describe("the stars", () => {
  const stars = noon.sky.stars!;

  it("are small and gold", () => {
    const [r, g, b] = rgb(stars.color);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b + 40);
    expect(hue(stars.color)).toBeGreaterThan(35);
    expect(hue(stars.color)).toBeLessThan(50);
    expect(stars.size[1]).toBeLessThanOrEqual(1);
    expect(stars.amount).toBe(1);
  });

  it("are a few in the views of shots 3 and 10, as there", () => {
    // Shot 3 shows about eight gold stars, shot 10 about seven, over less sky.
    const in3 = starsIn(stars, shot3.az0, shot3.az1, 4, shot3.up1);
    expect(in3.length).toBeGreaterThanOrEqual(4);
    expect(in3.length).toBeLessThanOrEqual(16);
    const in10 = starsIn(stars, shot10.az0, shot10.az1, 6, shot10.up1);
    expect(in10.length).toBeGreaterThanOrEqual(2);
    expect(in10.length).toBeLessThanOrEqual(10);
  });

  it("are the same in every stop of the day", () => {
    for (const p of Object.values(style.presets)) expect(p.sky.stars).toEqual(stars);
  });
});

describe("the sun", () => {
  const sun = noon.sky.sun!;

  it("is round: the paw of shot 10 is the game's cosmetic option, not its sky", () => {
    for (const p of Object.values(style.presets)) expect(p.sky.sun?.shape).toBe("round");
  });

  it("glows, warm and light, round a disc a little over two degrees across", () => {
    expect(sun.size).toBeGreaterThan(1.8);
    expect(sun.size).toBeLessThan(3.2);
    for (const c of [sun.core, sun.rim, sun.glow.color]) {
      const [r, g, b] = rgb(c);
      expect(r).toBeGreaterThanOrEqual(g);
      expect(g).toBeGreaterThan(b);
      expect(luma(c)).toBeGreaterThan(190);
    }
    // The glow reaches past the rim further than the disc is wide, still a tenth as strong there.
    expect(sunAt(sun, sun.size / 2 + sun.size).glow / sun.glow.strength).toBeGreaterThan(0.1);
  });

  it("stands in view from the spots of shots 3 and 10, low over the far cliffs", () => {
    for (const v of [shot3, shot10]) {
      expect(sun.azimuth).toBeGreaterThan(v.az0 + sun.size);
      expect(sun.azimuth).toBeLessThan(v.az1 - sun.size);
      expect(sun.elevation + sun.size / 2).toBeLessThan(v.up1);
    }
    // In shot 3 it stands just over the far cliffs, which reach about 7 degrees up.
    expect(sun.elevation - sun.size / 2).toBeGreaterThan(7);
    // Off the middle of the view to the right, as in both shots.
    expect(skyAngle(sun.azimuth, 0, LAWN_SHOTS[3].facing, 0)).toBeGreaterThan(5);
  });

  it("shows by day and not at night", () => {
    const shows = (h: number) => sunShows(chainAt(style.chain!, h));
    for (const h of [6, 7, 12, 16.5, 17.5, 18]) expect(shows(h), `${h}:00`).toBe(1);
    for (const h of [19, 21, 0, 3, 5]) expect(shows(h), `${h}:00`).toBe(0);
  });
});

describe("the clouds", () => {
  const clouds = noon.sky.clouds!;

  it("are small and flat, light, and partly see-through", () => {
    expect(clouds.size[1]).toBeLessThanOrEqual(3);
    expect(luma(clouds.color)).toBeGreaterThan(230);
    expect(clouds.amount).toBeGreaterThan(0.3);
    expect(clouds.amount).toBeLessThan(1);
  });

  it("stand in the sky over the far cliffs from the spot of shot 3", () => {
    const seen = cloudsAt(clouds).filter(
      (c) => c.az > shot3.az0 + c.width && c.az < shot3.az1 - c.width,
    );
    expect(seen.length).toBeGreaterThanOrEqual(2);
    for (const c of seen) {
      // Over the far cliffs (about 7 degrees up), under the top of the view.
      expect(c.up - c.width / 6).toBeGreaterThan(7);
      expect(c.up + c.width / 3).toBeLessThan(shot3.up1);
    }
  });

  it("drift slowly round the sky", () => {
    expect(clouds.speed).toBeGreaterThan(0);
    // A minute moves them by a few degrees, less than one cloud's slice of the sky.
    expect(clouds.speed * 60).toBeLessThan(360 / clouds.count / 4);
  });
});
