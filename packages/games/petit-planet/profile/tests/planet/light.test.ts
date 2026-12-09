// The game's light, hour by hour (docs/look/README.md, The chain, Light by hour, Shadows, Haze,
// Check values; docs/roadmap.md, Look 2.7): what a machine can check of it. The look's tables are
// the document's, row for row. The chain turns the document's base greens into its check values.
// Through a day the light is blue-grey, cream, orange and blue-grey again, and no hour is grey or
// flat. A shadow takes the sun and nothing else, so on grass it is a deeper, cooler green; a crease
// dims the fill and nothing else, so in the sun it stays bright. Cloud shadows drift and dim the
// sun a little, least at dawn and dusk. Nothing comes after the tone curve: no grade, no blur.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  asLitLight,
  baseOf,
  chainAt,
  chainColor,
  CLOUD_SIZE,
  cloudAt,
  cloudLight,
  hazeColor,
  hazeCover,
  hexLight,
  lightHex,
  lightOn,
  resolveLook,
  resolveLookAt,
  styleProblems,
  sunDirection,
  toLight,
  toneCurve,
  toScreen,
  type ChainLight,
  type Dir,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { TEST_GREEN, testLawnStyle } from "../../samples";
import { planet } from "../../src";
import {
  hex as hexOf,
  lawnColours,
  litInSun,
  rgb as rgbOf,
} from "../../src/maps/planet/render3d/greens";
import {
  grassColor,
  type Greens,
  lawnPattern,
  openTone,
  TILE,
  tuftGap,
} from "../../src/maps/planet/render3d/land";
import { materials } from "../../src/maps/planet/render3d/materials";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const chain = style.chain!;
const up: Dir = [0, 1, 0];
const DOC = readFileSync(join(__dirname, "../../../../../../docs/look/README.md"), "utf8");

/** A table of the document under a heading: each row's cells, without the head. */
function docTable(heading: string): string[][] {
  const lines = DOC.slice(DOC.indexOf(`### ${heading}`)).split("\n");
  const from = lines.findIndex((l) => l.startsWith("|"));
  const rows: string[][] = [];
  for (let i = from + 2; lines[i]?.startsWith("|"); i++) {
    rows.push(
      lines[i]
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim().replace(/`/g, "")),
    );
  }
  return rows;
}

/** "19:00 to 05:00" -> [19, 5]; "07:00" -> [7]. */
const hoursOf = (cell: string) => [...cell.matchAll(/(\d\d):00/g)].map((m) => Number(m[1]));

const byHour = <T extends { hour: number }>(rows: T[]) => [...rows].sort((a, b) => a.hour - b.hour);

const luma = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** How vivid a colour is, 0 (grey) to 1. */
const vivid = (hex: string) =>
  (Math.max(...rgb(hex)) - Math.min(...rgb(hex))) / Math.max(...rgb(hex));

/** The look and its chain at an hour, with the sun where the look has it. */
function at(hour: number, s: Style = style) {
  const look = resolveLookAt(s, hour, "spring") as Look;
  const c = look.light.chain!;
  return { look, c, sun: sunDirection(look.light.sun.azimuth, look.light.sun.elevation) };
}

/**
 * A colour of the look (written as it looks in the noon sun) as the chain shows it at an hour, on
 * a surface with normal n: `lit` of the sun let through, the fill times `crease`.
 */
function shown(hex: string, hour: number, lit = 1, crease = 1, n: Dir = up): string {
  const { c, sun } = at(hour);
  return chainColor(c, baseOf(c, hex), n, sun, lit, crease);
}

describe("the light table", () => {
  it("is the document's, row for row: sun or moon, and the fill from the sky, the side and below", () => {
    const doc = docTable("Light by hour").flatMap(([hours, sun, sky, side, below]) =>
      hoursOf(hours).map((hour) => ({ hour, sun, sky, side, below })),
    );
    expect(doc).toHaveLength(8);
    expect(byHour(chain.hours)).toEqual(byHour(doc));
  });

  it("has the document's strengths at every hour, for the moon too, and its tone curve", () => {
    expect(chain.sun).toBe(2.23);
    expect(chain.fill).toBe(1.2);
    expect(chain.tone).toEqual([1.3, 0.05, 0.5, 0.15]);
    for (const h of [0, 5.5, 7, 12, 17.5, 21]) {
      expect(at(h).c.sunStrength).toBe(2.23);
      expect(at(h).c.fillStrength).toBe(1.2);
    }
  });

  it("blends evenly between its hours, and the night is one light from 19:00 to 05:00", () => {
    expect(at(6.5).c.sun).toBe("#ccb86f");
    expect(at(12).c).toEqual(at(10).c);
    expect(at(13.9).c.sky).toBe("#a1bee6");
    for (const h of [19, 21, 0, 3, 5]) expect(at(h).c.sun, `${h}`).toBe("#8f9bb2");
    // 15:30 is half way from 14:00 to 17:00.
    expect(at(15.5).c.sky).toBe("#c4b6ad");
  });

  it("the haze's colours are the document's, at 50, 67 and 100 tiles", () => {
    const doc = docTable("Haze").flatMap(([hours, ...colors]) =>
      hoursOf(hours).map((hour) => ({ hour, colors })),
    );
    expect(doc).toHaveLength(7);
    expect(byHour(chain.haze!.hours)).toEqual(byHour(doc));
    expect(chain.haze!.stops).toEqual([50, 67, 100]);
    expect(chain.haze!.from).toBe(42);
  });

  it("the look file holds no problem, and the game's schema takes it", () => {
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });
});

describe("the check values", () => {
  // docs/look/README.md, Check values: a flat lawn at noon, no haze, no glow, no tint.
  const rows = docTable("Check values");
  /** The document's base greens by day: light / deep. */
  const dayGreens = (season: string) => {
    const row = DOC.split("\n").find((l) => l.startsWith(`| ${season} `))!;
    return row.split("|")[3].match(/#[0-9a-f]{6}/g)!;
  };
  const base: Record<string, string> = {
    "Spring, light green": dayGreens("Spring")[0],
    "Spring, deep green": dayGreens("Spring")[1],
    "Summer, light green": dayGreens("Summer")[0],
    "Summer, deep green": dayGreens("Summer")[1],
  };

  it("the document gives four lawns, and the first is the test lawn's green", () => {
    expect(rows.map((r) => r[0])).toEqual(Object.keys(base));
    expect(base["Spring, light green"]).toBe(TEST_GREEN);
    expect(rows[0].slice(1)).toEqual(["#b5e150", "#bfe756", "#569d35"]);
  });

  it("the chain turns each base green into its three values, to the last digit", () => {
    const noon = chainAt(chain, 12);
    for (const [name, sun45, sun60, shadow] of rows) {
      const green = hexLight(base[name]);
      expect(chainColor(noon, green, up, sunDirection(200, 45)), `${name} 45`).toBe(sun45);
      expect(chainColor(noon, green, up, sunDirection(200, 60)), `${name} 60`).toBe(sun60);
      expect(chainColor(noon, green, up, sunDirection(200, 60), 0), `${name} shadow`).toBe(shadow);
    }
  });

  it("the flat test lawn is that green all over, as a base colour, the noon sun as high as asked", () => {
    for (const elevation of [45, 60]) {
      const flat = testLawnStyle(style, elevation);
      expect(styleProblems(flat as never, planet.style)).toEqual([]);
      const look = resolveLookAt(flat, 12, "spring") as Look;
      const c = look.light.chain!;
      expect(look.light.sun.elevation).toBe(elevation);
      // Colours are base colours there, and nothing else moves the lawn's colour.
      expect(asLitLight(c)).toBeNull();
      expect(c.clouds).toBeUndefined();
      expect(c.haze).toBeUndefined();
      expect(c.glow).toBeUndefined();
      const land = look.terrain.land;
      // Both of the lawn's greens, as they are: no hand-over through the noon sun.
      expect(lawnColours(look)).toEqual([TEST_GREEN, TEST_GREEN]);
      const greens = lawnColours(look).map(rgbOf) as unknown as Greens;
      for (const t of [0, 0.3, 0.5, 0.8, 1.2]) {
        for (const w of [0, 0.5, 1]) {
          const c = grassColor(greens, land.tone, t, w);
          expect(lightHex(c.map(toLight) as Rgb)).toBe(TEST_GREEN);
        }
      }
      expect(tuftGap(land.leaves.tufts, 1)).toBe(1);
      expect(land.leaves.tufts.colour).toBe(0);
      // What the lawn's shader is given, through the chain: the check values.
      const sun = sunDirection(look.light.sun.azimuth, elevation);
      const green = baseOf(c, TEST_GREEN);
      expect(chainColor(c, green, up, sun)).toBe(elevation === 45 ? "#b5e150" : "#bfe756");
      expect(chainColor(c, green, up, sun, 0)).toBe("#569d35");
    }
  });
});

describe("colours as written", () => {
  it("the look's colours are written as they look in the noon sun: the midday light", () => {
    const midday = style.presets.midday;
    expect(chain.asLit).toEqual({
      hour: midday.hour,
      azimuth: midday.light.sun.azimuth,
      elevation: midday.light.sun.elevation,
    });
  });

  it("so at noon, facing up in the sun, every colour comes out as written", () => {
    const look = resolveLook(style, "midday", "spring") as Look;
    const { colors } = look;
    for (const hex of [...lawnColours(look), colors.sand, colors.water, "#9d968e", "#ffffff"]) {
      expect(shown(hex, 12)).toBe(hex);
    }
  });

  it("the lawn's greens are handed over in that light: the chain lights the table's greens", () => {
    // greens.ts litInSun is the chain at its asLit hour, so baseOf undoes it to the table's green.
    const noon = chainAt(chain, 12);
    const sun = sunDirection(chain.asLit!.azimuth, chain.asLit!.elevation);
    const table = style.shared.terrain.land.lawn.greens;
    for (const row of Object.values(table))
      for (const pair of Object.values(row))
        for (const green of pair) {
          const written = hexOf(litInSun(rgbOf(green)));
          expect(written, green).toBe(chainColor(noon, hexLight(green), up, sun));
          const back = lightHex(baseOf(noon, written));
          rgb(back).forEach((x, i) =>
            expect(Math.abs(x - rgb(green)[i]), green).toBeLessThanOrEqual(1),
          );
        }
  });

  it("the land's shaders get that light, to work each colour back to its base colour", () => {
    const { look, c } = at(17);
    const u = materials(look, { flat: false, layers: {} }, 1).lawn.uniforms!;
    const noon = chainAt(chain, 12);
    expect(u.uRefSunDir).toEqual(sunDirection(200, 60));
    expect(u.uRefSun).toEqual(hexLight(noon.sun).map((x) => x * 2.23));
    expect(u.uRefSky).toEqual(hexLight(noon.sky).map((x) => x * 1.2));
    expect(u.uRefSide).toEqual(hexLight(noon.side).map((x) => x * 1.2));
    expect(u.uRefBelow).toEqual(hexLight(noon.below).map((x) => x * 1.2));
    // The same light at every hour: 17:00's own light is not it.
    expect(c.sky).not.toBe(noon.sky);
    expect(asLitLight(c)).toEqual(asLitLight(noon));
  });
});

describe("through a day", () => {
  const grass = lawnColours(resolveLook(style, "midday", "spring") as Look)[0];
  const HOURS = [0, 3, 5, 6, 7, 8.5, 10, 12, 14, 15.5, 17, 18, 19, 21];

  it("the light is blue-grey at night, cream by day, orange toward dusk, and blue-grey again", () => {
    const warmth = (h: number) => {
      const [r, , b] = rgb(at(h).c.sun);
      return r / b;
    };
    for (const h of [21, 0, 3, 5, 19]) expect(warmth(h), `${h}`).toBeLessThan(0.85);
    for (const h of [10, 12, 14]) {
      expect(warmth(h), `${h}`).toBeGreaterThan(1.15);
      expect(warmth(h), `${h}`).toBeLessThan(1.35);
    }
    expect(warmth(18)).toBeGreaterThan(1.5);
    // The fill turns orange too: at 18:00 the sky's fill is as warm as the sun.
    const [r, , b] = rgb(at(18).c.sky);
    expect(r / b).toBeGreaterThan(2);
    expect(at(21).c).toEqual(at(3).c);
  });

  it("no hour is grey: the lawn stays vivid in sun and in shadow, green but at 18:00, golden then", () => {
    // The game's spring green is a yellow green: in the orange light of 17:30 to 18:00 it turns
    // golden, its red level with its green (docs/look/README.md, Open: which evening).
    for (const h of [...HOURS, 17.5]) {
      for (const lit of [1, 0]) {
        const c = shown(grass, h, lit);
        const [r, g, b] = rgb(c);
        expect(vivid(c), `${h} ${lit} ${c}`).toBeGreaterThan(0.45);
        expect(g, `${h} ${lit} ${c}`).toBeGreaterThan(b * 1.5);
        if (h >= 17.5 && h <= 18) expect(g, `${h} ${lit} ${c}`).toBeGreaterThan(r * 0.9);
        else expect(g, `${h} ${lit} ${c}`).toBeGreaterThan(Math.max(r, b));
      }
    }
  });

  it("no hour is flat: a shadow is always well darker than the sun beside it", () => {
    for (const h of HOURS) {
      const [sun, shade] = [shown(grass, h), shown(grass, h, 0)];
      expect(1 - luma(shade) / luma(sun), `${h}`).toBeGreaterThan(0.2);
    }
  });

  it("the lawn's colour follows the light: cooler at night, warmer toward dusk than at noon", () => {
    const redBlue = (h: number) => {
      const [r, , b] = rgb(shown(grass, h));
      return r / b;
    };
    expect(redBlue(18)).toBeGreaterThan(redBlue(12) * 1.1);
    expect(redBlue(21)).toBeLessThan(redBlue(12) * 0.9);
    expect(luma(shown(grass, 21))).toBeLessThan(luma(shown(grass, 12)));
  });
});

describe("a shadow on grass", () => {
  const greens = ["spring", "summer"].flatMap((season) => {
    const look = resolveLookAt(style, 12, season) as Look;
    const two = lawnColours(look).map(rgbOf) as unknown as Greens;
    const tone = look.terrain.land.tone;
    // The lawn's tones: its open tone and a little darker or lighter.
    return [0, 0.5, 1].flatMap((w) =>
      [-0.15, -0.05, 0, 0.05].map((dt) =>
        lightHex(grassColor(two, tone, openTone(tone) + dt, w).map(toLight) as Rgb),
      ),
    );
  });

  it("takes the sun away and nothing else: it is the lawn's green in the sky's light", () => {
    const { c, sun } = at(12);
    const fill = lightOn(c, up, sun, 0);
    expect(fill).toEqual(hexLight(c.sky).map((x) => x * c.fillStrength));
    for (const g of greens) {
      const base = baseOf(c, g);
      const want = lightHex(base.map((b, i) => toneCurve(c.tone, b * fill[i])) as Rgb);
      expect(shown(g, 12, 0)).toBe(want);
    }
  });

  it("is a deeper, cooler green: darker, bluer for its green, and still green, never grey", () => {
    for (const g of greens) {
      const dark = shown(g, 12, 0);
      const darker = 1 - luma(dark) / luma(g);
      expect(darker, g).toBeGreaterThan(0.25);
      expect(darker, g).toBeLessThan(0.55);
      const [r, gr, b] = rgb(dark);
      const [r0, g0, b0] = rgb(g);
      // Cooler: less red for its green, and more blue for its red.
      expect(r / gr, g).toBeLessThan(r0 / g0);
      expect(b / r, g).toBeGreaterThan(b0 / r0);
      expect(gr, g).toBeGreaterThan(Math.max(r, b) * 1.4);
    }
  });

  it("the look has no shadow colours of its own left: no tints, no grade", () => {
    for (const [name, p] of Object.entries(style.presets)) {
      const colors = p.colors as unknown as Record<string, unknown>;
      expect("shadowTint" in colors, name).toBe(false);
      expect("occlusion" in colors, name).toBe(false);
      expect("shade" in (colors.land as object), name).toBe(false);
      expect(p.light.grade, name).toBeUndefined();
      expect(p.light.focus, name).toBeUndefined();
    }
    expect("daylight" in style.shared.terrain.land).toBe(false);
  });
});

describe("a crease", () => {
  const look = resolveLook(style, "midday", "spring") as Look;
  const { terrain } = look;
  const green = lawnColours(look)[1];
  const contact = terrain.contact!;
  const gap = tuftGap(terrain.land.leaves.tufts, 1);

  it("dims the fill and nothing else: in the sun it stays bright, in shade it goes darker", () => {
    for (const crease of [1 - contact.strength, gap]) {
      const inSun = luma(shown(green, 12, 1, crease)) / luma(shown(green, 12));
      const inShade = luma(shown(green, 12, 0, crease)) / luma(shown(green, 12, 0));
      expect(inSun, `${crease}`).toBeGreaterThan(0.9);
      expect(inSun, `${crease}`).toBeLessThan(1);
      expect(inShade, `${crease}`).toBeLessThan(inSun - 0.08);
    }
  });

  it("reaches up to 1.3 tiles from a cliff's foot", () => {
    // contact.width is in 3D units, two to a tile.
    expect(contact.width / 2).toBeCloseTo(1.3, 9);
    expect(contact.strength).toBeGreaterThan(0);
    expect(contact.strength).toBeLessThan(1);
  });

  it("the strip at a cliff's foot multiplies the ground under it, and is lit to know the sun", () => {
    const m = materials(
      resolveLook(style, "midday", "spring") as Look,
      { flat: false, layers: {} },
      1,
    );
    expect(m.contact.blend).toBe("multiply");
    expect(m.contact.base).toBe("toon");
    expect(m.contact.uniforms?.uContact).toBe(contact.strength);
  });
});

describe("cloud shadows", () => {
  const clouds = chain.clouds!;
  const green = lawnColours(resolveLook(style, "midday", "spring") as Look)[1];

  /**
   * The open lawn's brightness under the clouds at an hour, a point every tile over one pattern:
   * one green, or (`mixed`) the lawn's two greens mixed by its pattern there, as on the island.
   */
  function lawnUnder(hour: number, lit = 1, mixed = false): number[] {
    const { c, sun, look } = at(hour);
    const { tone, lawn } = look.terrain.land;
    const two = lawnColours(look).map(rgbOf) as unknown as Greens;
    const base = baseOf(c, green);
    const out: number[] = [];
    for (let x = 0; x < clouds.size; x++) {
      for (let y = 0; y < clouds.size; y++) {
        const k = lit * cloudLight(c.clouds!, x, y, 0);
        const w = lawnPattern(lawn.pattern, x * TILE, y * TILE);
        const here = mixed ? baseOf(c, hexOf(grassColor(two, tone, openTone(tone), w))) : base;
        out.push(luma(chainColor(c, here, up, sun, k)));
      }
    }
    return out;
  }
  const spread = (xs: number[]) => {
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length) / mean;
  };

  it("one pattern is about 83 tiles across and drifts two thirds of a tile a second", () => {
    expect(clouds.size).toBe(83);
    expect(clouds.speed).toBeCloseTo(2 / 3, 2);
    const c = at(12).c.clouds!;
    // After a second the pattern has moved on by its speed, along its heading.
    const a = (clouds.heading * Math.PI) / 180;
    const [dx, dy] = [Math.sin(a) * clouds.speed, -Math.cos(a) * clouds.speed];
    expect(cloudLight(c, 10 + dx, 20 + dy, 1)).toBeCloseTo(cloudLight(c, 10, 20, 0), 9);
    expect(cloudLight(c, 10, 20, 30)).not.toBeCloseTo(cloudLight(c, 10, 20, 0), 3);
  });

  it("open lawn in the noon sun varies by about 6 % in brightness, as reference 15's", () => {
    // Its two greens (lawn-greens.test.ts) and the cloud shadows over them, together.
    const s = spread(lawnUnder(12, 1, true));
    expect(s).toBeGreaterThan(0.04);
    expect(s).toBeLessThan(0.08);
    // The clouds' own share, on one green: a few percent.
    expect(spread(lawnUnder(12))).toBeGreaterThan(0.025);
    expect(spread(lawnUnder(12))).toBeLessThan(s);
  });

  it("they dim the sun only: in a shadow the lawn does not change under them", () => {
    expect(spread(lawnUnder(12, 0))).toBeLessThan(1e-9);
  });

  it("the sunlight is the same on the whole: as much brighter between them as weaker under them", () => {
    const c = at(12).c.clouds!;
    let sum = 0;
    for (let i = 0; i < CLOUD_SIZE; i++)
      for (let j = 0; j < CLOUD_SIZE; j++) {
        sum += cloudLight(
          c,
          ((i + 0.5) / CLOUD_SIZE) * c.size,
          ((j + 0.5) / CLOUD_SIZE) * c.size,
          0,
        );
      }
    expect(sum / CLOUD_SIZE ** 2).toBeCloseTo(1, 3);
    expect(cloudAt(0.2, 0.7)).toBeGreaterThanOrEqual(0);
  });

  it("are weakest at dawn and at dusk", () => {
    const strength = (h: number) => at(h).c.clouds!.strength;
    expect(strength(12)).toBe(clouds.strength);
    for (const h of [6, 18]) {
      expect(strength(h), `${h}`).toBeLessThan(strength(12) * 0.5);
      expect(strength(h), `${h}`).toBeLessThanOrEqual(strength(8));
      expect(strength(h), `${h}`).toBeLessThanOrEqual(strength(16));
    }
  });

  it("the lawn has no brighter areas of its own any more: its tone has no patches", () => {
    // Its lighter and deeper areas are its two greens (lawn-greens.test.ts), not its tone.
    const tone = style.shared.terrain.land.tone as unknown as Record<string, unknown>;
    for (const k of ["patch", "patchSize", "patchFrom", "patchTo"])
      expect(k in tone, k).toBe(false);
    const { look } = at(12);
    const uTone = materials(look, { flat: false, layers: {} }, 1).lawn.uniforms!.uTone as number[];
    // Eighteen, and tone.gain last (grass's shade by its shape).
    expect(uTone.length).toBe(19);
    expect(uTone[18]).toBe(look.terrain.land.tone.gain);
  });
});

describe("haze", () => {
  const haze = (h: number) => at(h).c.haze!;

  it("there is none up to 42 tiles; then it grows: about 40 % at 67 tiles, 55 % at 83, 90 % at 167", () => {
    for (const d of [0, 20, 42]) expect(hazeCover(haze(12), d)).toBe(0);
    expect(hazeCover(haze(12), 67)).toBeCloseTo(0.4, 1);
    expect(hazeCover(haze(12), 83)).toBeCloseTo(0.55, 1);
    expect(hazeCover(haze(12), 167)).toBeCloseTo(0.9, 1);
    let before = 0;
    for (let d = 42; d < 400; d += 1) {
      expect(hazeCover(haze(12), d)).toBeGreaterThanOrEqual(before);
      before = hazeCover(haze(12), d);
    }
  });

  it("the first stop covers at most half, and high ground takes less than low ground", () => {
    expect(hazeCover(haze(12), 50)).toBeLessThanOrEqual(0.5);
    expect(hazeCover(haze(12), 120, 8)).toBeLessThan(hazeCover(haze(12), 120, 0));
    expect(hazeCover(haze(12), 120, 8)).toBeGreaterThan(0);
  });

  it("its colour goes through the three stops, and changes with the hour", () => {
    expect(lightHex(hazeColor(haze(12), 50))).toBe("#00274c");
    expect(lightHex(hazeColor(haze(12), 67))).toBe("#004080");
    expect(lightHex(hazeColor(haze(12), 100))).toBe("#1a8cff");
    expect(lightHex(hazeColor(haze(12), 400))).toBe("#1a8cff");
    expect(lightHex(hazeColor(haze(17.5), 100))).toBe("#ff4000");
    expect(lightHex(hazeColor(haze(0), 67))).toBe("#001933");
  });
});

describe("after the tone curve", () => {
  it("there is nothing: a colour on screen is the tone curve's own, for every channel alike", () => {
    const c: ChainLight = at(12).c;
    for (const x of [0, 0.05, 0.18, 0.5, 1, 1.78, 4]) {
      const v = Math.round(toScreen(toneCurve(c.tone, x)) * 255);
      const hex = `#${v.toString(16).padStart(2, "0").repeat(3)}`;
      expect(lightHex([x, x, x].map((y) => toneCurve(c.tone, y)) as Rgb)).toBe(hex);
    }
  });

  it("a little glow is added before it: parts brighter than 0.8 spread, the brighter the more", () => {
    expect(chain.glow!.threshold).toBe(0.8);
    expect(chain.glow!.strength).toBeGreaterThan(0);
    expect(chain.glow!.strength).toBeLessThan(0.15);
    expect(chain.glow!.rise).toBeGreaterThan(0);
  });
});
