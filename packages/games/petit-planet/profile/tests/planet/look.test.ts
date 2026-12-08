// The time of day: four stops (morning, midday, afternoon, night) that the viewer's time slider
// blends between. Every stop has the same fields, so every value blends rather than jumping.

import { mergeStyle, presetHours, resolveLook, resolveLookAt, styleProblems } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { BLOCK_TILES, planet } from "../../src";
import type { Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;

/** Every leaf path of a JSON value ("light.sun.azimuth", ...). */
function paths(v: unknown, pre = ""): string[] {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v).flatMap(([k, x]) => paths(x, pre ? `${pre}.${k}` : k));
  }
  return [pre];
}

describe("time of day", () => {
  it("has four stops in order through the day", () => {
    expect(presetHours(style as never)).toEqual([
      { name: "morning", hour: 7 },
      { name: "midday", hour: 12 },
      { name: "afternoon", hour: 16.5 },
      { name: "night", hour: 21 },
    ]);
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });

  it("gives every stop the same fields, so every value blends", () => {
    const [first, ...rest] = Object.values(style.presets).map((p) => paths(p).sort());
    for (const r of rest) expect(r).toEqual(first);
  });

  it("blends halfway between stops, in every season", () => {
    for (const season of ["spring", "winter"]) {
      const a = resolveLook(style, "midday", season);
      const b = resolveLook(style, "afternoon", season);
      const mid = resolveLookAt(style, (12 + 16.5) / 2, season);
      expect(mid.light.sun.azimuth).toBeCloseTo((a.light.sun.azimuth + b.light.sun.azimuth) / 2);
      expect(mid.light.sun.elevation).toBeCloseTo(
        (a.light.sun.elevation + b.light.sun.elevation) / 2,
      );
      expect(mid.sky.top).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("wraps from night through midnight to morning", () => {
    const late = resolveLookAt(style, 2);
    const n = resolveLook(style, "night");
    const m = resolveLook(style, "morning");
    // 2:00 is half way from 21:00 to 7:00.
    expect(late.light.sun.azimuth).toBeCloseTo((n.light.sun.azimuth + m.light.sun.azimuth) / 2);
    // The light itself comes from the chain's table by the hour, not from the stops: the night's.
    expect(late.light.chain?.sun).toBe(n.light.chain?.sun);
  });

  it("has no paw prints: the sky's glyphs are not a game default", () => {
    for (const p of Object.values(style.presets)) expect(p.sky.glyphs).toBeUndefined();
  });

  it("no stop tints the picture: the hour's light does that (the chain), and nothing after it", () => {
    for (const [name, p] of Object.entries(style.presets)) {
      expect(p.light.grade, name).toBeUndefined();
      expect(resolveLook(style, name).light.chain, name).toBeDefined();
    }
  });
});

describe("the look's data", () => {
  it("the colours are written as they look in the midday light (chain.asLit)", () => {
    const midday = style.presets.midday;
    expect(style.chain?.asLit).toEqual({
      hour: midday.hour,
      azimuth: midday.light.sun.azimuth,
      elevation: midday.light.sun.elevation,
    });
  });

  it("paths take their colors from the catalog, not the look", () => {
    for (const p of Object.values(style.presets)) expect("paths" in p.colors).toBe(false);
    expect("pattern" in (style.shared.paths ?? {})).toBe(false);
  });

  it("winter snows the grass and the objects; spring keeps them green", () => {
    expect(Object.keys(style.seasons!)).toEqual(["spring", "winter"]);
    for (const name of Object.keys(style.presets)) {
      const spring = resolveLook(style, name, "spring");
      const winter = resolveLook(style, name, "winter");
      expect(spring.colors.grassTop).toEqual(style.presets[name].colors.grassTop);
      expect(winter.colors.grassTop).not.toEqual(spring.colors.grassTop);
      expect(winter.objects.snow).toBeGreaterThan(0);
      expect(spring.objects.snow ?? 0).toBe(0);
    }
  });

  it("the game's schema checks shared values and every stop's colors", () => {
    const bad = mergeStyle(style, {
      presets: { night: { colors: { strata: [] } } },
      shared: { water: { opacity: null } },
    });
    const problems = styleProblems(bad as never, planet.style);
    expect(problems).toContain("presets.night.colors.strata: is empty");
    expect(problems.some((p) => p.startsWith("shared.water.opacity:"))).toBe(true);
  });
});

describe("units", () => {
  it("a block is as tall as the item formula says, next to a tile", () => {
    expect(style.units.heightScale / 2).toBe(BLOCK_TILES);
  });
});
