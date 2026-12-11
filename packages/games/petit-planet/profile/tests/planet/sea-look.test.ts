// The sea round the island and its beach (docs/look/README.md, The sea and the shore; The beach;
// The sea is the backdrop (Iso); Check values): the sea's colour from its depth over a bed of wet
// sand, the water's light by the hour, the mirrored sky, the waves, and the one peach sand. The
// rules in sea-look.ts as plain numbers, against the page's numbers; and the shaders' twins of
// them. The same sea as drawn: packages/testkit/three/flat-iso.browser.test.ts ("The sea runs to
// every edge in Iso").

import {
  chainAt,
  hexLight,
  lightHex,
  lightOn,
  mergeStyle,
  resolveLook,
  styleProblems,
  sunDirection,
  toneCurve,
  type ChainLight,
  type Dir,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { ISLAND_COAST, materials } from "../../src/maps/planet/render3d/materials";
import { render3d } from "../../src/maps/planet/render3d";
import {
  bedDepth,
  cloudiness,
  coastDistance,
  crestHeight,
  deepSea,
  letThrough,
  mirrorShare,
  SEA_PARS,
  seaHour,
  seaLightAt,
  seaNoise,
  seaOwn,
  seaUniform,
  sinceWet,
  waterDepth,
  waterEdge,
  waveBend,
  wavePhase,
  waveStrength,
  wayThrough,
  wetness,
  wetSand,
} from "../../src/maps/planet/render3d/sea-look";
import { planet } from "../../src";
import { profile } from "../../src/maps/planet/data";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const lookAt = (preset: string, season = "spring") => resolveLook(style, preset, season) as Look;
const noon = lookAt("midday");
const S = noon.sea;
const [W, H, UNIT] = ISLAND_COAST;
const PRESETS = ["morning", "midday", "afternoon", "night"] as const;
const UP: Dir = [0, 1, 0];
/** The sine of Iso's 50° look down: the page's check values are seen from there. */
const ISO = Math.sin((50 * Math.PI) / 180);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** How far two colours are apart, in steps of 255 on the worst channel. */
const apart = (a: string, b: string) => Math.max(...rgb(a).map((v, i) => Math.abs(v - rgb(b)[i])));
const add = (a: Rgb, b: Rgb) => a.map((x, i) => x + b[i]) as Rgb;
const mul = (a: Rgb, b: Rgb) => a.map((x, i) => x * b[i]) as Rgb;
const k = (a: Rgb, s: number) => a.map((x) => x * s) as Rgb;

/** The light of a preset (its hour), as the chain has it, and on screen. */
function at(preset: string) {
  const look = lookAt(preset);
  const chain = chainAt(style.chain as never, seaHour(look)) as ChainLight;
  const sun = sunDirection(look.light.sun.azimuth, look.light.sun.elevation);
  const show = (v: Rgb) => lightHex(v.map((x) => toneCurve(chain.tone, x)) as Rgb);
  const light = (lit = 1) => lightOn(chain, UP, sun, lit);
  return { look, chain, show, light, water: seaLightAt(S, seaHour(look)) };
}

/** The sea's own colour `depth` tiles deep, seen from Iso, on screen (no foam, patches or sky). */
function seaAt(preset: string, depth: number, lit = 1): string {
  const { show, light, water } = at(preset);
  const bed = mul(wetSand(hexLight(S.sand)), light(lit));
  return show(seaOwn(S, bed, add(water.sky, k(water.sun, lit)), depth, ISO));
}

describe("the sea's colour comes from its depth", () => {
  it("lands on the page's check values for the sand and the sea at 12:00 and 16:30", () => {
    // docs/look/README.md, Check values: from Iso's 50°, no haze, glow, foam, patches or sky.
    const page = {
      midday: {
        drySun: "#f8d5a5",
        dryShade: "#a08374",
        wetSun: "#f2bb7e",
        water: { 0.5: "#d0c194", 1: "#92bfa6", 2: "#24a8b0", 4: "#0191b1" },
        deep: "#0089ae",
        deepShade: "#007aac",
      },
      afternoon: {
        drySun: "#f2b162",
        dryShade: "#d17739",
        wetSun: "#ec9444",
        water: { 0.5: "#c8984f", 1: "#8d9359", 2: "#39745d", 4: "#2d5459" },
        deep: "#2e4a54",
        deepShade: "#0a4153",
      },
    };
    for (const [preset, want] of Object.entries(page)) {
      const { show, light, water } = at(preset);
      const sand = hexLight(S.sand);
      // The light of 16:30 is the chain's, blended between its hours as screen values as the app
      // has it; the page blended them as light values. So within a few steps of the page.
      expect(apart(show(mul(sand, light(1))), want.drySun), preset).toBeLessThanOrEqual(6);
      expect(apart(show(mul(sand, light(0))), want.dryShade), preset).toBeLessThanOrEqual(6);
      expect(apart(show(mul(wetSand(sand), light(1))), want.wetSun), preset).toBeLessThanOrEqual(6);
      for (const [depth, hex] of Object.entries(want.water))
        expect(apart(seaAt(preset, Number(depth)), hex), `${preset} ${depth}`).toBeLessThanOrEqual(
          6,
        );
      // The deep sea is the water's light alone: within a step of the page.
      expect(apart(show(deepSea(S, water)), want.deep), preset).toBeLessThanOrEqual(1);
      expect(apart(show(deepSea(S, water, 0)), want.deepShade), preset).toBeLessThanOrEqual(1);
    }
  });

  it("is sand through the shallowest water, mint and turquoise over the shallows, and deep from 12 tiles out", () => {
    // The page's table "What a person sees from Iso": depth by tiles out, and the colours at noon.
    const table: [number, number, string][] = [
      [1, 0.15, "#ebbc83"],
      [2, 0.37, "#dbbf8d"],
      [3, 0.66, "#bdc39b"],
      [4, 1.0, "#90bfa6"],
      [5, 1.4, "#59b6ad"],
      [6, 1.9, "#2aabaf"],
      [8, 3.1, "#0396b1"],
      [10, 4.5, "#008eb0"],
      [12, 6.2, "#008bae"],
    ];
    for (const [out, depth, hex] of table) {
      expect(bedDepth(S, out), `${out} tiles out`).toBeCloseTo(depth, 1);
      expect(apart(seaAt("midday", bedDepth(S, out)), hex), `${out} tiles out`).toBeLessThanOrEqual(
        4,
      );
    }
    // Level from 12 tiles out; none on the sand.
    expect(bedDepth(S, 40)).toBe(bedDepth(S, 12));
    expect(bedDepth(S, -3)).toBe(0);
    // No band has an edge: tile by tile out, the colour changes a little at a time.
    let last = seaAt("midday", 0);
    for (let d = 0.1; d <= 14; d += 0.1) {
      const c = seaAt("midday", bedDepth(S, d));
      expect(apart(c, last), `${d.toFixed(1)} tiles out`).toBeLessThan(12);
      last = c;
    }
  });

  it("lets the bed through and clouds over as the page says", () => {
    // From Iso: under 1 tile of water the bed keeps #7eeef7, under 3 tiles #08749e.
    expect(apart(lightHex(letThrough(S, wayThrough(S, 1, 0.77))), "#7eeef7")).toBeLessThanOrEqual(
      3,
    );
    expect(apart(lightHex(letThrough(S, wayThrough(S, 3, 0.77))), "#08749e")).toBeLessThanOrEqual(
      3,
    );
    // Cloudiness 0.16 under half a tile, 0.62 under 2, 0.86 under 5; 0.88 at most.
    for (const [depth, c] of [
      [0.5, 0.16],
      [2, 0.62],
      [5, 0.86],
    ])
      expect(cloudiness(S, wayThrough(S, depth, 0.77))[0]).toBeCloseTo(c, 1);
    expect(cloudiness(S, 1e6)[0]).toBeCloseTo(0.88, 2);
    // The way is longer from low down, and never more than 83 tiles.
    expect(wayThrough(S, 1, 1)).toBeCloseTo(2, 9);
    expect(wayThrough(S, 1, 0.41)).toBeGreaterThan(wayThrough(S, 1, ISO));
    expect(wayThrough(S, 6.2, 0.01)).toBe(83);
  });

  it("follows the hour: teal blue by day, green teal at dawn, dark warm grey at dusk, dark teal at night", () => {
    const tone = noon.light.chain!.tone;
    const show = (v: Rgb) => lightHex(v.map((x) => toneCurve(tone, x)) as Rgb);
    // The page's table, the last column, and 17:30 and 21:00 below the check values.
    const deep: [number, string][] = [
      [0, "#005162"],
      [5, "#004d60"],
      [6, "#086d70"],
      [7, "#1aa69b"],
      [12, "#0089ae"],
      [17, "#353731"],
      [17.5, "#3b3832"],
      [18, "#403a32"],
      [19, "#004f60"],
      [21, "#005061"],
    ];
    for (const [hour, hex] of deep)
      expect(apart(show(deepSea(S, seaLightAt(S, hour))), hex), `${hour}:00`).toBeLessThanOrEqual(
        1,
      );
    // Blended evenly as light values between the table's hours (16:30 is the page's #2e4a54).
    expect(apart(show(deepSea(S, seaLightAt(S, 16.5))), "#2e4a54")).toBeLessThanOrEqual(1);
    // A shadow on deep sea is faint.
    expect(apart(show(deepSea(S, seaLightAt(S, 12), 0)), "#0089ae")).toBeLessThan(20);
  });
});

describe("the sky in the sea", () => {
  it("is 2 % of the colour from above and all of it at the horizon", () => {
    const at = (deg: number) => mirrorShare(S, Math.sin((deg * Math.PI) / 180));
    expect(at(90)).toBeCloseTo(0.02, 3);
    expect(at(30)).toBeCloseTo(0.02, 2);
    expect(at(25)).toBeCloseTo(0.03, 2);
    expect(at(15)).toBeCloseTo(0.09, 2);
    expect(at(10)).toBeCloseTo(0.2, 2);
    expect(at(5)).toBeCloseTo(0.45, 2);
    expect(at(2)).toBeCloseTo(0.73, 2);
    expect(at(0)).toBe(1);
  });
});

describe("the beach", () => {
  it("is one warm peach at every hour and in every season, and wet sand is deeper and richer", () => {
    for (const preset of PRESETS)
      for (const season of ["spring", "winter"])
        expect(lookAt(preset, season).sea.sand).toBe("#de9e75");
    expect(lightHex(wetSand(hexLight(S.sand)))).toBe("#d0845b");
    // No ramp of colours by the distance from the map's edge, and no backdrop of the hour.
    for (const preset of PRESETS) {
      const look = lookAt(preset);
      expect(look.sky).not.toHaveProperty("backdrop");
      for (const gone of ["sand", "sandWet", "sea", "seaShallow", "seaFoam"])
        expect(look.colors, `${preset} ${gone}`).not.toHaveProperty(gone);
    }
    expect(JSON.stringify(styleJson)).not.toMatch(/#f0e2b6|#d9c79a|#a3e2ea|#4aa9d6|#f5fbf8/i);
  });

  it("is dry from 2.1 tiles in, evenly wetter to 1.1 tiles in, and wet from there out", () => {
    expect(wetness(S, -5)).toBe(0);
    expect(wetness(S, -2.1)).toBe(0);
    expect(wetness(S, -1.6)).toBeCloseTo(0.5, 9);
    expect(wetness(S, -1.1)).toBe(1);
    expect(wetness(S, 0)).toBe(1);
    expect(wetness(S, 3)).toBe(1);
  });
});

describe("the waves", () => {
  const period = S.waves.apart / S.waves.speed;

  it("roll in every 6.8 seconds, crests 3.4 tiles apart, whole within 11 tiles and gone by 14", () => {
    expect(period).toBeCloseTo(6.8, 9);
    // A crest moves in at half a tile a second.
    const phi = (d: number, t: number) => wavePhase(S, d, 0, t);
    expect(phi(2, 0)).toBeCloseTo(phi(1.5, 1), 9);
    expect(crestHeight(0)).toBe(1);
    expect(crestHeight(0.8)).toBe(0);
    expect(crestHeight(1)).toBe(1);
    expect(waveStrength(S, 5)).toBe(1);
    expect(waveStrength(S, 11)).toBe(1);
    expect(waveStrength(S, 14)).toBe(0);
    // Crest lines bend by up to 2.7 tiles along the beach, never ruled lines.
    const bends = Array.from({ length: 400 }, (_, i) => waveBend(S, i * 2, -5, UNIT));
    expect(Math.max(...bends)).toBeLessThanOrEqual(2.7);
    expect(Math.max(...bends) - Math.min(...bends)).toBeGreaterThan(1.5);
  });

  it("push the water's edge up the sand at most 1.2 tiles and let it fall back half a tile out", () => {
    let [most, least] = [0, 0];
    for (let psi = 0; psi < 1; psi += 0.001) {
      const e = waterEdge(S, psi, 1);
      most = Math.min(most, e);
      least = Math.max(least, e);
    }
    expect(most).toBeCloseTo(-1.2, 3);
    expect(least).toBeCloseTo(0.5, 9);
    // Where the edge is, there is no water; seaward of it there is, and it thins to the edge.
    const e = waterEdge(S, 0.25, 1);
    expect(waterDepth(S, e, e, 0)).toBeCloseTo(0, 9);
    expect(waterDepth(S, e + 0.5, e, 0)).toBeGreaterThan(0);
    expect(waterDepth(S, e - 0.1, e, 0)).toBeLessThan(0);
  });

  it("leave the sand shining where the water has just been, for a second", () => {
    // At the top of a run-up the edge is 1.2 tiles in; on its way back it passes 0.6 tiles in.
    const where = -0.6;
    let passed = -1;
    for (let psi = 0.25; psi < 1; psi += 0.0005)
      if (passed < 0 && waterEdge(S, psi, 1) > where) passed = psi;
    expect(sinceWet(S, where, passed + 0.05, 1, period)).toBeCloseTo(0.05 * period, 1);
    // Still under water, or not reached by this wave: no shine.
    expect(sinceWet(S, where, 0.26, 1, period)).toBe(Infinity);
    expect(sinceWet(S, -2, 0.9, 1, period)).toBe(Infinity);
  });
});

describe("foam", () => {
  it("is white in the noon sun and a pale blue in shade, never grey; warm at 16:30", () => {
    const foam = (preset: string, lit: number) => {
      const { show, light, water } = at(preset);
      const own = mul(hexLight(S.foam.color), light(lit));
      return show(add(own, k(add(water.sky, k(water.sun, lit)), S.foam.water)));
    };
    expect(apart(foam("midday", 1), "#ffffff")).toBeLessThanOrEqual(2);
    expect(apart(foam("midday", 0), "#b0def5")).toBeLessThanOrEqual(6);
    expect(apart(foam("afternoon", 1), "#fbefdd")).toBeLessThanOrEqual(6);
  });
});

describe("the sea to the horizon (Iso)", () => {
  it("carries the deep sea on past its rim, the same colour the sea is there, mirroring the sky alike", () => {
    for (const preset of PRESETS) {
      const look = lookAt(preset);
      const s = render3d.surround!(look, planet as never);
      expect(s, preset).not.toBe(null);
      const { show, light, water } = at(preset);
      // Far out, the way through the water is long and the bed long gone: the sea's own colour.
      const bed = mul(wetSand(hexLight(S.sand)), light(1));
      const far = seaOwn(S, bed, add(water.sky, water.sun), bedDepth(S, 40), 0.1);
      expect(apart(show(s!.color as Rgb), show(far)), preset).toBeLessThanOrEqual(1);
      expect(s!.mirror).toEqual([S.mirror.least, S.mirror.power]);
      // At the sea plane's height.
      expect(s!.level).toBeCloseTo(look.world.sea!.level * look.units.heightScale, 9);
    }
  });
});

describe("the coast", () => {
  it("measures out from the map's edge in tiles: in on the beach, out at sea, round at the corners", () => {
    expect(coastDistance(W / 2, H / 2, W, H, UNIT)).toBeCloseTo(-H / 2 / UNIT, 9);
    expect(coastDistance(W / 2, 0, W, H, UNIT)).toBeCloseTo(0, 9);
    expect(coastDistance(W / 2, -10, W, H, UNIT)).toBeCloseTo(5, 9);
    expect(coastDistance(W + 6, H + 8, W, H, UNIT)).toBeCloseTo(5, 9);
    expect(coastDistance(W - 2, 4, W, H, UNIT)).toBeCloseTo(-1, 9);
  });

  it("has no jumps: its noise is smooth, 0 to 1, west and north of the map too", () => {
    let worst = 0;
    for (let x = -30; x < 30; x += 0.01) {
      const [a, b] = [seaNoise(x, -12.3, 51), seaNoise(x + 0.01, -12.3, 51)];
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      worst = Math.max(worst, Math.abs(b - a));
    }
    expect(worst).toBeLessThan(0.02);
  });
});

describe("the game's schema", () => {
  it("keeps the wet band in order and the waves dying out past where they are whole", () => {
    const bad = mergeStyle(style, { shared: { sea: { wet: [1, 2], waves: { reach: [14, 11] } } } });
    const problems = styleProblems(bad as never, planet.style);
    expect(problems.some((p) => p.includes("is dry further in than it is wet"))).toBe(true);
    expect(problems.some((p) => p.includes("has its waves die out"))).toBe(true);
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });
});

describe("the shaders' twins", () => {
  it("take the sea's numbers in the order the GLSL reads them", () => {
    const u = seaUniform(S);
    expect(SEA_PARS).toContain(`uniform float uSea[${u.length}];`);
    expect(u.slice(0, 2)).toEqual(S.wet);
    expect(u.slice(2, 5)).toEqual([...S.bed.slope, S.bed.out]);
    expect(u.slice(5, 10)).toEqual([
      S.way,
      S.letThrough.rate,
      S.cloudiness.rate,
      S.mirror.least,
      S.mirror.power,
    ]);
    expect(u[10]).toBe(S.edge);
    expect(u.slice(11, 21)).toEqual([
      ...S.waves.reach,
      S.waves.apart,
      S.waves.speed,
      S.waves.height,
      ...S.waves.bend,
      S.waves.up,
      S.waves.back,
      S.waves.shadow,
    ]);
    expect(u.at(-1)).toBe(S.far);
    // The noises' offset that keeps hashed cells above 0.
    expect(SEA_PARS).toContain("+ 4096");
  });

  it("give the sea and the beach's sand the same coast, numbers and light of the hour", () => {
    for (const preset of PRESETS) {
      const look = lookAt(preset);
      const m = materials(look, { flat: false, layers: {} }, 0);
      const water = seaLightAt(look.sea, seaHour(look));
      for (const key of ["terrain", "sea"]) {
        const u = m[key].uniforms!;
        expect(u.uSea, key).toEqual(seaUniform(look.sea));
        expect(u.uCoast, key).toEqual(ISLAND_COAST);
        expect(u.uSeaSand, key).toBe("#de9e75");
        expect(u.uSeaSky, key).toEqual(water.sky);
        expect(u.uSeaSun, key).toEqual(water.sun);
      }
      expect(m.sea.fragmentPatches!.flat().join("\n")).toContain("gladeSeaShore");
    }
    // The coast is the island's own edge: its tiles, two 3D units each.
    expect(ISLAND_COAST).toEqual([profile.major.w * 2, profile.major.h * 2, 2]);
  });
});
