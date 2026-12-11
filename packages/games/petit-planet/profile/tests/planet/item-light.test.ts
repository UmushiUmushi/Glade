// Light on items (docs/look/README.md, Items; docs/roadmap.md, Look 5): each colour of a model has
// its own colour strip. The sun lights an item as the chain lights everything; where the sun does
// not reach, its shade is a deeper tone of its own colour, never the sky's colour on it, so never
// grey and never near black, at every hour. The rules in item-light.ts as plain numbers, and the
// shaders' twins of them. As drawn: packages/testkit/three/items.browser.test.ts.

import {
  baseOf,
  chainColor,
  hexLight,
  lightHex,
  resolveLookAt,
  styleProblems,
  sunDirection,
  type Dir,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { lawnCatalog } from "../../samples";
import { planet } from "../../src";
import {
  fromOklab,
  ITEM_PARS,
  itemBases,
  itemColor,
  itemDeep,
  itemShadeUniform,
  toOklab,
} from "../../src/maps/planet/render3d/item-light";
import { materials } from "../../src/maps/planet/render3d/materials";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const S = style.shared.objects.shade;

/** The planner's four stops: Dawn, Day, Dusk and Night. */
const HOURS = [7, 12, 16.5, 21];

/**
 * A wood, a stone and a leaf: the base items' colours (the catalog's shapes.ts: a shed's walls, a
 * boulder, a tree's crown), and the calibration lawn's log posts.
 */
const ITEMS = { wood: "#b07d52", stone: "#b9b2a6", leaf: "#62a34c", log: "#8a6446" };

/** A colour in OKLCH: lightness, chroma and hue (degrees). */
function lch(hex: string) {
  const [L, a, b] = toOklab(hexLight(hex));
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}
/** How far apart two hues are, in degrees. */
const hueGap = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/** How saturated a colour is: its chroma for its lightness. */
const saturation = (hex: string) => lch(hex).C / lch(hex).L;
const channels = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Within `steps` of 255 on every channel. */
const near = (a: string, b: string, steps = 1) =>
  channels(a).every((v, i) => Math.abs(v - channels(b)[i]) <= steps);

/** The look and its chain at an hour, the sun (or the moon) where the look has it. */
function at(hour: number) {
  const look = resolveLookAt(style, hour, "spring") as Look;
  const sun = sunDirection(look.light.sun.azimuth, look.light.sun.elevation);
  const across = Math.hypot(sun[0], sun[2]);
  // An upright side turned to the sun, and one turned away from it.
  const toward: Dir = [sun[0] / across, 0, sun[2] / across];
  const away: Dir = [-toward[0], 0, -toward[2]];
  return { look, c: look.light.chain!, sun, toward, away };
}
const up: Dir = [0, 1, 0];

describe("an item colour's strip", () => {
  it("is in the look: its deep end 0.65 as light and 0.8 as colourful, the hue kept", () => {
    expect(S).toEqual({ lightness: 0.65, chroma: 0.8 });
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });

  it("goes to OKLab and back", () => {
    for (const hex of Object.values(ITEMS)) {
      const c = hexLight(hex);
      fromOklab(toOklab(c)).forEach((x, i) => expect(x).toBeCloseTo(c[i], 6));
    }
    expect(toOklab([1, 1, 1])[0]).toBeCloseTo(1, 4);
  });

  it("ends in a deeper tone of the colour: its hue, less light, and richer for its light", () => {
    const okLch = (c: Rgb) => {
      const [L, a, b] = toOklab(c);
      return { L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI };
    };
    for (const hex of Object.values(ITEMS)) {
      const [own, d] = [okLch(hexLight(hex)), okLch(itemDeep(S, hexLight(hex)))];
      expect(hueGap(d.h, own.h)).toBeLessThan(0.01);
      expect(d.L / own.L).toBeCloseTo(0.65, 4);
      expect(d.C / own.C).toBeCloseTo(0.8, 4);
      expect(d.C / d.L).toBeGreaterThan(own.C / own.L);
    }
  });
});

describe("an item in the noon sun", () => {
  const { c, sun, away } = at(12);

  it("shows its colour as written on a top: the colours are handed over in the noon sun", () => {
    for (const hex of [...Object.values(ITEMS), "#eac28a", "#f7d64a", "#c9e6f1", "#4f545c"]) {
      expect(near(itemColor(c, S, hex, up, sun), hex)).toBe(true);
      // Nothing of the colour is lost to the strip: its sun part stays above zero.
      expect(Math.min(...itemBases(c, S, hex).sun)).toBeGreaterThan(0);
    }
  });

  it("shows its strip's deep end on its side away from the sun", () => {
    for (const hex of Object.values(ITEMS)) {
      const deep = lightHex(itemDeep(S, hexLight(hex)));
      expect(near(itemColor(c, S, hex, away, sun), deep)).toBe(true);
    }
  });

  it("is lit by the sun as the chain lights everything: on a side turned to the sun as before", () => {
    const { toward } = at(12);
    for (const hex of Object.values(ITEMS)) {
      const was = chainColor(c, baseOf(c, hex), toward, sun);
      expect(Math.abs(lch(itemColor(c, S, hex, toward, sun)).L - lch(was).L)).toBeLessThan(0.03);
    }
  });

  it("takes none of the blue sky into its shade: the chain's fill turned stone blue-grey", () => {
    const stone = ITEMS.stone;
    const was = chainColor(c, baseOf(c, stone), away, sun);
    expect(hueGap(lch(was).h, lch(stone).h)).toBeGreaterThan(90);
    expect(hueGap(lch(itemColor(c, S, stone, away, sun)).h, lch(stone).h)).toBeLessThan(5);
  });
});

describe.each(HOURS)("at %s:00, the shaded side of a wood, a stone and a leaf", (hour) => {
  const { c, sun, toward, away } = at(hour);

  for (const [name, hex] of Object.entries(ITEMS)) {
    const own = lch(hex);
    const lit = lch(itemColor(c, S, hex, toward, sun));
    // Turned from the sun, and a top under a shadow: both lit by the fill alone.
    const shades = [itemColor(c, S, hex, away, sun), itemColor(c, S, hex, up, sun, 0)];

    it(`${name}: is a deeper tone of its own colour, never grey or near black`, () => {
      for (const shade of shades) {
        const s = lch(shade);
        // Its own hue: brown stays brown, stone stays stone, green stays green.
        expect(hueGap(s.h, own.h), shade).toBeLessThan(8);
        // Deeper: darker than its colour and than its side in the sun.
        expect(s.L, shade).toBeLessThan(own.L);
        expect(s.L, shade).toBeLessThan(lit.L);
        // Never grey: at least as colourful for its lightness as its own colour.
        expect(saturation(shade), shade).toBeGreaterThanOrEqual(saturation(hex));
        // Never near black: lighter than #222 and at least 0.45 as light as its colour.
        expect(s.L, shade).toBeGreaterThan(0.25);
        expect(s.L / own.L, shade).toBeGreaterThan(0.45);
      }
    });
  }
});

describe("the calibration lawn's posts at the hour of shot 5 (16:30, the sun low in the west)", () => {
  const { c, sun, toward, away } = at(16.5);
  const entry = lawnCatalog.entries.find((e) => e.type === "lawn-logs");
  const parts = (entry && "model" in entry && entry.model?.parts) || [];
  const [side, end] = [parts[0], parts[1]].map((p) => (p && "color" in p ? p.color : ""));
  const top = itemColor(c, S, end, up, sun);
  const lit = itemColor(c, S, side, toward, sun);
  const shade = itemColor(c, S, side, away, sun);

  it("have pale tops, as shot 5's #d0a468", () => {
    expect(lch(top).L).toBeGreaterThan(0.7);
    expect(near(top, "#d0a468", 8)).toBe(true);
    expect(lch(top).L).toBeGreaterThan(lch(lit).L + 0.15);
  });

  it("have brown sides, a deeper brown on the side away from the sun", () => {
    for (const hex of [lit, shade]) {
      // Brown: an orange hue, low in lightness.
      expect(lch(hex).h).toBeGreaterThan(45);
      expect(lch(hex).h).toBeLessThan(75);
      expect(lch(hex).L).toBeLessThan(0.6);
    }
    expect(lch(shade).L).toBeLessThan(lch(lit).L - 0.1);
    expect(hueGap(lch(shade).h, lch(side).h)).toBeLessThan(5);
    expect(saturation(shade)).toBeGreaterThan(saturation(side));
  });
});

describe("in the shaders", () => {
  const look = resolveLookAt(style, 12, "spring") as Look;
  const m = materials(look, { flat: false, layers: {} }, 1);

  it("every finish of a model takes the strip: matte, glowing and see-through parts", () => {
    for (const name of ["objects", "objects-glow", "objects-glass"]) {
      const spec = m[name];
      expect(spec.uniforms?.uItemShade).toEqual(itemShadeUniform(S));
      expect(spec.uniforms?.uRefSun).toBeDefined();
      const code = spec.fragmentPatches?.map(([, b]) => b).join("\n") ?? "";
      expect(code).toContain(ITEM_PARS);
      expect(code).toContain("gladeOwnLight = uChain > 0.5;");
      expect(code).toContain(
        "outgoingLight = gladeHazed(gladeItemLit(diffuseColor.rgb, gladeWN, vGladeWorld, gladeShade), vGladeWorld)",
      );
    }
  });

  it("light an item as item-light.ts does", () => {
    for (const line of [
      "return max(gladeFromOklab(vec3(lab.x * uItemShade.x, lab.yz * uItemShade.y)), 0.0);",
      "shadeBase = gladeUntone(shadeBase) / max(gladeLuma(uRefSide), 1e-4);",
      "sunBase = max(gladeUntone(c) - shadeBase * gladeLuma(uRefSky), 0.0)",
      "/ max(uRefSun * max(uRefSunDir.y, 0.0), vec3(1e-4));",
      "return sunBase * gladeSun(n, p, shade) + shadeBase * gladeLuma(gladeFill(n));",
    ]) {
      expect(ITEM_PARS).toContain(line);
    }
  });
});
