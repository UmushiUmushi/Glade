// Night (docs/look/README.md, What good terrain looks like, line 10; docs/roadmap.md, Look 4): at
// the Night stop (21:00) the island stands in blue moonlight, as in shot 14. The moon is blue-grey
// and about half as bright as the noon sun; the lawn is blue-green; a shadow is deeper than the
// lawn and never near black. The lawn's colours go through the chain here as the land's shaders
// take them (lawnColours, grassColor, then the chain at the hour); the cliff faces at night are in
// cliff-face.test.ts. Dawn, noon and dusk keep their colours.

import {
  baseOf,
  chainColor,
  hexLight,
  lightHex,
  resolveLook,
  resolveLookAt,
  sunDirection,
  toLight,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { lawnColours, lawnGreens, litInSun, rgb, hex } from "../../src/maps/planet/render3d/greens";
import { grassColor, type Greens, openTone } from "../../src/maps/planet/render3d/land";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
/** The planner's Night stop. */
const NIGHT = 21;
/** The planner's Dawn, Day and Dusk stops. */
const DAY_STOPS = [
  [7, "morning"],
  [12, "midday"],
  [16.5, "afternoon"],
] as const;

const channels = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const luma = (h: string) => {
  const [r, g, b] = channels(h);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Brightness of a colour as light (its luma in light values). */
const light = (h: string) => {
  const [r, g, b] = hexLight(h);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** The look and its chain at an hour, with the sun (or the moon) where the look has it. */
function at(hour: number, season = "spring") {
  const look = resolveLookAt(style, hour, season) as Look;
  const c = look.light.chain!;
  return { look, c, sun: sunDirection(look.light.sun.azimuth, look.light.sun.elevation) };
}

/**
 * The open lawn at an hour as the chain shows it, in the sun or the moon (`lit` 1) or in a
 * shadow (0): its two greens as the shaders take them, mixed by the pattern (`w` 0 light to 1
 * deep) at the lawn's open tone and a little deeper or lighter.
 */
function lawnAt(hour: number, lit: number): string[] {
  const { look, c, sun } = at(hour);
  const two = lawnColours(look).map(rgb) as unknown as Greens;
  const tone = look.terrain.land.tone;
  return [0, 0.5, 1].flatMap((w) =>
    [-0.15, 0, 0.05].map((dt) => {
      const g = lightHex(grassColor(two, tone, openTone(tone) + dt, w).map(toLight) as Rgb);
      return chainColor(c, baseOf(c, g), [0, 1, 0], sun, lit);
    }),
  );
}

describe("the moonlight", () => {
  const moon = at(NIGHT).c;
  const noon = at(12).c;

  it("is blue-grey: blue over green over red, and nearly grey", () => {
    const [r, g, b] = channels(moon.sun);
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
    expect((b - r) / b).toBeLessThan(0.25);
  });

  it("is about half as bright as the noon sun, at the same strength", () => {
    expect(moon.sunStrength).toBe(noon.sunStrength);
    const half = light(moon.sun) / light(noon.sun);
    expect(half).toBeGreaterThan(0.4);
    expect(half).toBeLessThan(0.6);
  });
});

describe("the lawn at night", () => {
  const lit = lawnAt(NIGHT, 1);
  const shade = lawnAt(NIGHT, 0);

  it("takes the night greens of the table at the Night stop: a blue-green, not the day's", () => {
    const L = at(NIGHT).look.terrain.land.lawn;
    const [light, deep] = lawnGreens(L, "spring", NIGHT).map(hex);
    expect([light, deep]).toEqual(L.greens.spring.night);
    for (const c of [light, deep]) {
      const [r, g, b] = channels(c);
      expect(b, c).toBeGreaterThan(r + 40);
      expect(g, c).toBeGreaterThan(r + 40);
    }
  });

  it("is blue-green in the moonlight, as in shot 14: green and blue alike, red far under both", () => {
    for (const c of lit) {
      const [r, g, b] = channels(c);
      expect(g / b, c).toBeGreaterThan(0.8);
      expect(g / b, c).toBeLessThan(1.15);
      expect(r, c).toBeLessThan(0.5 * Math.min(g, b));
    }
  });

  it("is darker than the lawn at noon, about as the moon is than the sun, never dim", () => {
    const noon = lawnAt(12, 1);
    lit.forEach((c, i) => {
      const ratio = light(c) / light(noon[i]);
      expect(ratio, `${c} ${noon[i]}`).toBeLessThan(0.85);
      expect(ratio, `${c} ${noon[i]}`).toBeGreaterThan(0.4);
    });
  });

  it("still has its shadows: deeper than the lawn, still blue-green, never near black", () => {
    shade.forEach((c, i) => {
      expect(luma(c), `${c} ${lit[i]}`).toBeLessThan(0.75 * luma(lit[i]));
      expect(luma(c), c).toBeGreaterThan(45);
      const [r, g, b] = channels(c);
      expect(Math.min(g, b), c).toBeGreaterThan(2 * r);
    });
  });
});

describe("dawn, noon and dusk", () => {
  it("keep the day's lawn: the spring greens of the day column, as the check values have them", () => {
    for (const [hour] of DAY_STOPS) {
      const look = at(hour).look;
      expect(lawnColours(look), `${hour}`).toEqual(
        ["#88b943", "#67963c"].map((c) => hex(litInSun(rgb(c)))),
      );
    }
    expect(lawnColours(at(12).look)[0]).toBe("#bfe756");
  });

  it("keep their own faces: nothing of the night's colours reaches their stops", () => {
    for (const [hour, preset] of DAY_STOPS) {
      for (const season of ["spring", "winter"]) {
        const look = at(hour, season).look;
        expect(look.colors, `${hour} ${season}`).toEqual(resolveLook(style, preset, season).colors);
        expect(look.colors.land.low, `${hour} ${season}`).not.toEqual(
          style.presets.night.colors.land.low,
        );
      }
    }
  });
});
