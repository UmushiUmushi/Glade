// The light chain as plain numbers, on a small made-up chain: the tone curve and its undoing, a
// table's row at an hour, the sun and the fill on a surface, colours written as they look, haze by
// distance, cloud shadows, and a style that resolves its looks with the chain.

import { describe, expect, it } from "vitest";
import {
  asLitLight,
  baseOf,
  chainAt,
  chainColor,
  cloudAt,
  cloudLight,
  cloudMean,
  cloudPattern,
  CLOUD_SIZE,
  fillLight,
  hazeColor,
  hazeCover,
  hexLight,
  lightHex,
  lightOn,
  onScreen,
  resolveLook,
  resolveLookAt,
  rowAt,
  styleProblems,
  sunDirection,
  sunLight,
  toneCurve,
  untone,
  type ChainStyle,
  type Dir,
  type Style,
  type ToneCurve,
} from "../src";

const tone: ToneCurve = [1.3, 0.05, 0.5, 0.15];

const chain: ChainStyle = {
  sun: 2,
  fill: 1,
  tone,
  hours: [
    { hour: 5, sun: "#404080", sky: "#202040", side: "#202040", below: "#101020" },
    { hour: 10, sun: "#ffffff", sky: "#8080ff", side: "#808080", below: "#404040" },
    { hour: 14, sun: "#ffffff", sky: "#8080ff", side: "#808080", below: "#404040" },
    { hour: 19, sun: "#404080", sky: "#202040", side: "#202040", below: "#101020" },
  ],
  glow: { strength: 0.1, radius: 0.4, threshold: 0.8 },
  clouds: {
    size: 80,
    speed: 0.5,
    heading: 90,
    strength: 0.2,
    hours: [
      { hour: 6, share: 0.5 },
      { hour: 12, share: 1 },
      { hour: 18, share: 0.5 },
    ],
  },
  haze: {
    from: 40,
    thickens: 50,
    stops: [50, 70, 100],
    firstCover: 0.5,
    high: { height: 10, share: 0.5 },
    hours: [
      { hour: 0, colors: ["#000010", "#000020", "#000040"] },
      { hour: 12, colors: ["#002040", "#004080", "#2080ff"] },
    ],
  },
};

const up: Dir = [0, 1, 0];

describe("the tone curve", () => {
  it("darkens the darkest tones a little, leaves the middle almost alone, flattens the brightest", () => {
    expect(toneCurve(tone, 0)).toBe(0);
    expect(toneCurve(tone, 0.05)).toBeCloseTo(0.03, 2);
    expect(toneCurve(tone, 0.18)).toBeCloseTo(0.19, 2);
    expect(toneCurve(tone, 0.5)).toBeCloseTo(0.54, 2);
    expect(toneCurve(tone, 1)).toBeCloseTo(0.82, 2);
    expect(toneCurve(tone, 1.78)).toBeCloseTo(1, 2);
    // White is white: nothing passes 1, and nothing goes below 0.
    expect(toneCurve(tone, 50)).toBe(1);
    expect(toneCurve(tone, -1)).toBe(0);
  });

  it("only rises", () => {
    let before = -1;
    for (let x = 0; x <= 1.75; x += 0.005) {
      const y = toneCurve(tone, x);
      expect(y).toBeGreaterThan(before);
      before = y;
    }
  });

  it("is undone exactly: a colour written to be shown comes out as written", () => {
    for (let y = 0; y <= 1; y += 0.01) expect(toneCurve(tone, untone(tone, y))).toBeCloseTo(y, 9);
    expect(untone(tone, 0)).toBe(0);
    for (const hex of ["#000000", "#1a6cae", "#88b943", "#ffffff"]) {
      const lit = hexLight(hex).map((x) => untone(tone, x)) as [number, number, number];
      expect(onScreen(chainAt(chain, 12), lit)).toBe(hex);
    }
  });
});

describe("screen values and light values", () => {
  it("turn into each other and back", () => {
    for (const hex of ["#000000", "#0a141e", "#88b943", "#fefdfc", "#ffffff"]) {
      expect(lightHex(hexLight(hex))).toBe(hex);
    }
    expect(hexLight("#ffffff")).toEqual([1, 1, 1]);
    expect(hexLight("#808080")[0]).toBeCloseTo(0.2159, 4);
  });
});

describe("a table by the hour", () => {
  it("gives a row at its own hour, and an even blend between two rows", () => {
    expect(rowAt(chain.hours, 10).sun).toBe("#ffffff");
    expect(rowAt(chain.hours, 5).sky).toBe("#202040");
    // Half way from 05:00 to 10:00.
    expect(rowAt(chain.hours, 7.5)).toEqual({
      hour: 7.5,
      sun: "#a0a0c0",
      sky: "#5050a0",
      side: "#505060",
      below: "#282830",
    });
  });

  it("holds a stretch between two equal rows, and goes round midnight", () => {
    for (const h of [10, 11, 12.5, 14]) expect(rowAt(chain.hours, h).sun).toBe("#ffffff");
    for (const h of [19, 22, 0, 3, 5, 24, -2]) expect(rowAt(chain.hours, h).sun).toBe("#404080");
    // Rows in any order, and one row alone.
    expect(rowAt([...chain.hours].reverse(), 7.5).sun).toBe("#a0a0c0");
    expect(rowAt([chain.hours[1]], 3).sky).toBe("#8080ff");
    expect(() => rowAt([], 3)).toThrow("needs a row");
  });

  it("the chain at an hour carries its rows there and what does not change", () => {
    const noon = chainAt(chain, 12);
    expect(noon).toMatchObject({
      sun: "#ffffff",
      sunStrength: 2,
      sky: "#8080ff",
      fillStrength: 1,
      tone,
      glow: chain.glow,
    });
    // Cloud shadows are weakest at dawn and at dusk; the haze takes its hour's colours.
    expect(noon.clouds).toEqual({ size: 80, speed: 0.5, heading: 90, strength: 0.2 });
    expect(chainAt(chain, 6).clouds?.strength).toBeCloseTo(0.1, 9);
    expect(chainAt(chain, 9).clouds?.strength).toBeCloseTo(0.15, 9);
    expect(noon.haze?.colors).toEqual(["#002040", "#004080", "#2080ff"]);
    expect(chainAt(chain, 6).haze?.colors).toEqual(["#001028", "#002050", "#1040a0"]);
    expect(noon.haze).not.toHaveProperty("hours");
    // A chain with only the light table.
    const bare = chainAt({ sun: 1, fill: 1, tone, hours: chain.hours }, 12);
    expect(bare.clouds).toBeUndefined();
    expect(bare.haze).toBeUndefined();
    expect(bare.glow).toBeUndefined();
    expect(bare.asLit).toBeUndefined();
    // Clouds with no hours of their own are as strong all day.
    const even = { ...chain, clouds: { ...chain.clouds!, hours: [] } };
    expect(chainAt(even, 6).clouds?.strength).toBe(0.2);
  });
});

describe("light on a surface", () => {
  const c = chainAt(chain, 12);

  it("the sun's direction: north is -z, east +x, up +y", () => {
    const d = (az: number, el: number) =>
      sunDirection(az, el).map((v) => Math.round(v * 1e6) / 1e6 + 0);
    expect(d(0, 0)).toEqual([0, 0, -1]);
    expect(d(90, 0)).toEqual([1, 0, 0]);
    expect(d(180, 90)[1]).toBe(1);
  });

  it("the sun lights a surface in proportion to how far it is turned to it, smoothly", () => {
    const sun = sunDirection(180, 90);
    expect(sunLight(c, up, sun)).toEqual([2, 2, 2]);
    expect(sunLight(c, [0, -1, 0], sun)).toEqual([0, 0, 0]);
    expect(sunLight(c, [1, 0, 0], sun)[0]).toBeCloseTo(0, 9);
    expect(sunLight(c, up, sunDirection(180, 30))[0]).toBeCloseTo(1, 9);
    // No steps: a degree more turned away is a little less light, all the way round.
    let before = 2.0001;
    for (let el = 90; el >= 0; el -= 1) {
      const now = sunLight(c, up, sunDirection(180, el))[0];
      expect(before - now).toBeGreaterThan(0);
      expect(before - now).toBeLessThan(0.04);
      before = now;
    }
  });

  it("the fill is the sky's colour facing up, the side's upright, the colour from below facing down", () => {
    expect(fillLight(c, up)).toEqual(hexLight("#8080ff"));
    expect(fillLight(c, [1, 0, 0])).toEqual(hexLight("#808080"));
    expect(fillLight(c, [0, -1, 0])).toEqual(hexLight("#404040"));
    // Between: a blend, no step.
    const tilted = fillLight(c, [Math.SQRT1_2, Math.SQRT1_2, 0]);
    expect(tilted[2]).toBeCloseTo((hexLight("#8080ff")[2] + hexLight("#808080")[2]) / 2, 9);
  });

  it("a shadow takes away the sun only; a crease dims the fill only", () => {
    const sun = sunDirection(180, 60);
    const lit = lightOn(c, up, sun);
    const shadow = lightOn(c, up, sun, 0);
    const crease = lightOn(c, up, sun, 1, 0.5);
    expect(shadow).toEqual(fillLight(c, up));
    const fill = fillLight(c, up);
    for (const i of [0, 1, 2]) {
      expect(lit[i] - shadow[i]).toBeCloseTo(sunLight(c, up, sun)[i], 9);
      expect(lit[i] - crease[i]).toBeCloseTo(fill[i] / 2, 9);
    }
    // So a shadow under a blue sky is cooler than the lit surface, never grey.
    expect(shadow[2] / shadow[0]).toBeGreaterThan(lit[2] / lit[0]);
  });

  it("the chain puts a base colour on the screen", () => {
    const sun = sunDirection(180, 90);
    // Base 0.25, light 2 + fill: through the curve.
    const light = lightOn(c, up, sun);
    const want = lightHex(light.map((l) => toneCurve(tone, 0.25 * l)) as [number, number, number]);
    expect(chainColor(c, [0.25, 0.25, 0.25], up, sun)).toBe(want);
    expect(chainColor(c, [0, 0, 0], up, sun)).toBe("#000000");
    expect(chainColor(c, [9, 9, 9], up, sun)).toBe("#ffffff");
  });
});

describe("colours written as they look", () => {
  const lit = { ...chain, asLit: { hour: 12, azimuth: 180, elevation: 60 } };
  const c = chainAt(lit, 12);
  const sun = sunDirection(180, 60);

  it("come out as written in that light, facing up in the sun", () => {
    expect(c.asLit).toEqual({
      hour: 12,
      azimuth: 180,
      elevation: 60,
      sun: "#ffffff",
      sky: "#8080ff",
      side: "#808080",
      below: "#404040",
    });
    expect(asLitLight(c)).toEqual(lightOn(c, up, sun));
    // On another surface: the same light, by its own normal.
    expect(asLitLight(c, [1, 0, 0])).toEqual(lightOn(c, [1, 0, 0], sun));
    for (const hex of ["#88b943", "#c98f83", "#101418", "#f6f3ea"]) {
      expect(chainColor(c, baseOf(c, hex), up, sun)).toBe(hex);
    }
  });

  it("take the hour's light at another hour: the same base colour, another colour on screen", () => {
    const night = chainAt(lit, 22);
    // The reference is the table at the hour colours are written in, not at the look's hour.
    expect(night.asLit?.sun).toBe("#ffffff");
    expect(baseOf(night, "#88b943")).toEqual(baseOf(c, "#88b943"));
    const shown = hexLight(chainColor(night, baseOf(night, "#88b943"), up, sun));
    const written = hexLight("#88b943");
    expect(shown[1]).toBeLessThan(written[1]);
    // Bluer under the night's light.
    expect(shown[2] / shown[0]).toBeGreaterThan(written[2] / written[0]);
  });

  it("without it, a written colour is the base colour", () => {
    const plain = chainAt(chain, 12);
    expect(asLitLight(plain)).toBeNull();
    expect(baseOf(plain, "#88b943")).toEqual(hexLight("#88b943"));
  });
});

describe("haze", () => {
  const haze = chainAt(chain, 12).haze!;

  it("is none up to its start, then grows with the distance and never passes all", () => {
    for (const d of [0, 10, 39.9, 40]) expect(hazeCover(haze, d)).toBe(0);
    let before = 0;
    for (let d = 40.5; d <= 400; d += 0.5) {
      const now = hazeCover(haze, d);
      expect(now).toBeGreaterThanOrEqual(before);
      expect(now).toBeLessThan(1);
      before = now;
    }
    expect(hazeCover(haze, 90)).toBeCloseTo(1 - Math.exp(-1), 9);
  });

  it("covers at most half up to its first stop", () => {
    const thick = { ...haze, thickens: 1 };
    expect(hazeCover(thick, 45)).toBeCloseTo(0.5, 2);
    expect(hazeCover(thick, 50)).toBeCloseTo(0.5, 9);
    expect(hazeCover(thick, 60)).toBeCloseTo(0.75, 9);
    expect(hazeCover(thick, 70)).toBeCloseTo(1, 3);
  });

  it("is thinner on high ground", () => {
    expect(hazeCover(haze, 90, 10)).toBeCloseTo(hazeCover(haze, 90) / 2, 9);
    expect(hazeCover(haze, 90, 50)).toBeCloseTo(hazeCover(haze, 90) / 2, 9);
    expect(hazeCover(haze, 90, 5)).toBeCloseTo(hazeCover(haze, 90) * 0.75, 9);
    expect(hazeCover(haze, 90, -3)).toBe(hazeCover(haze, 90));
  });

  it("changes colour with the distance through its three stops", () => {
    expect(lightHex(hazeColor(haze, 0))).toBe("#002040");
    expect(lightHex(hazeColor(haze, 50))).toBe("#002040");
    expect(lightHex(hazeColor(haze, 70))).toBe("#004080");
    expect(lightHex(hazeColor(haze, 100))).toBe("#2080ff");
    expect(lightHex(hazeColor(haze, 500))).toBe("#2080ff");
    const between = hazeColor(haze, 60);
    expect(between[2]).toBeCloseTo((hexLight("#002040")[2] + hexLight("#004080")[2]) / 2, 9);
  });
});

describe("cloud shadows", () => {
  const clouds = chainAt(chain, 12).clouds!;

  it("the pattern is soft, tiles, and has open sky and cloud in it", () => {
    const p = cloudPattern();
    expect(p).toHaveLength(CLOUD_SIZE * CLOUD_SIZE);
    expect(cloudPattern()).toBe(p);
    expect(Math.min(...p)).toBe(0);
    expect(Math.max(...p)).toBe(255);
    expect(cloudMean()).toBeGreaterThan(0.25);
    expect(cloudMean()).toBeLessThan(0.75);
    // Soft: one texel to the next is a small step, also across the seam where it repeats.
    let step = 0;
    for (let y = 0; y < CLOUD_SIZE; y++) {
      for (let x = 0; x < CLOUD_SIZE; x++) {
        const a = p[y * CLOUD_SIZE + x];
        step = Math.max(step, Math.abs(a - p[y * CLOUD_SIZE + ((x + 1) % CLOUD_SIZE)]));
        step = Math.max(step, Math.abs(a - p[((y + 1) % CLOUD_SIZE) * CLOUD_SIZE + x]));
      }
    }
    expect(step).toBeLessThan(40);
    expect(cloudAt(0.3, 0.7)).toBeCloseTo(cloudAt(1.3, -0.3), 9);
  });

  it("change the sunlight a little either way, and not at all on average", () => {
    let sum = 0;
    let [lo, hi] = [9, 0];
    const N = 160;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const k = cloudLight(clouds, (i + 0.5) * (80 / N), (j + 0.5) * (80 / N));
        sum += k;
        lo = Math.min(lo, k);
        hi = Math.max(hi, k);
      }
    }
    expect(sum / (N * N)).toBeCloseTo(1, 3);
    expect(lo).toBeLessThan(0.95);
    expect(lo).toBeGreaterThanOrEqual(1 - 0.2);
    expect(hi).toBeGreaterThan(1.03);
    expect(hi).toBeLessThanOrEqual(1 + 0.2);
  });

  it("drift the way they head, at their speed", () => {
    // Heading east (90) at half a unit a second: after 10 s the pattern is 5 units further east.
    for (const [x, y] of [
      [3, 4],
      [31.5, 60],
      [77, 12.25],
    ]) {
      expect(cloudLight(clouds, x + 5, y, 10)).toBeCloseTo(cloudLight(clouds, x, y, 0), 9);
    }
    const north = { ...clouds, heading: 0 };
    expect(cloudLight(north, 10, 20 - 5, 10)).toBeCloseTo(cloudLight(north, 10, 20, 0), 9);
  });
});

describe("a style with a chain", () => {
  const preset = (hour: number) => ({
    hour,
    sky: { top: "#000000", horizon: "#000000", fog: { color: "#000000", near: 10, far: 100 } },
    light: {
      sun: { color: "#ffffff", intensity: 1, azimuth: 180, elevation: 40 },
      ambient: { sky: "#ffffff", ground: "#000000", intensity: 0.5 },
    },
    colors: {},
  });
  const style = {
    units: { heightScale: 1 },
    world: {},
    shared: {},
    presets: { morning: preset(5), noon: preset(12) },
    chain,
  } as unknown as Style;

  it("lights every look by the chain at its hour", () => {
    expect(resolveLook(style, "noon").light.chain).toEqual(chainAt(chain, 12));
    expect(resolveLook(style, "morning").light.chain?.sun).toBe("#404080");
    // Between two presets the chain is the table's at that hour, not a blend of the presets'.
    const at = resolveLookAt(style, 7.5);
    expect(at.light.chain).toEqual(chainAt(chain, 7.5));
    expect(at.light.chain?.sun).toBe("#a0a0c0");
    expect(resolveLookAt(style, 12).light.chain).toEqual(chainAt(chain, 12));
    // The preset's own sun stays what it wrote: flat views are lit by it.
    expect(at.light.sun.intensity).toBe(1);
  });

  it("a preset without an hour takes the hour colours are written in, or noon", () => {
    const fixed = { ...style, presets: { only: { ...preset(0), hour: undefined } } } as never;
    expect(resolveLook(fixed, "only").light.chain?.sun).toBe("#ffffff");
    const lit = {
      ...(fixed as Style),
      chain: { ...chain, asLit: { hour: 5, azimuth: 0, elevation: 30 } },
    };
    expect(resolveLook(lit as never, "only").light.chain?.sun).toBe("#404080");
  });

  it("a style without a chain has none in its looks", () => {
    const { chain: _chain, ...plain } = style;
    expect(resolveLook(plain as Style, "noon").light.chain).toBeUndefined();
    expect(resolveLookAt(plain as Style, 7.5).light.chain).toBeUndefined();
  });

  it("names what is wrong in a chain", () => {
    expect(styleProblems(style)).toEqual([]);
    const bad = (patch: object) =>
      styleProblems({ ...style, chain: { ...chain, ...patch } } as never);
    expect(bad({ sun: 0 })).toEqual(["chain.sun must be > 0"]);
    expect(bad({ fill: -1 })).toEqual(["chain.fill must be >= 0"]);
    expect(bad({ tone: [1, 2, 3] })).toEqual(["chain.tone needs four numbers"]);
    expect(bad({ hours: [] })).toEqual(["chain.hours needs at least one row"]);
    expect(bad({ hours: [{ ...chain.hours[1] }, { ...chain.hours[0] }] })).toEqual([
      "chain.hours[1].hour must be later than the row before",
    ]);
    expect(bad({ hours: [{ ...chain.hours[0], hour: 24 }] })).toEqual([
      "chain.hours[0].hour must be a number in 0..24",
    ]);
    expect(bad({ hours: [{ ...chain.hours[0], sun: "red" }] })).toEqual([
      'chain.hours[0].sun: "red" is not #rrggbb',
    ]);
    expect(bad({ haze: { ...chain.haze, stops: [30, 70, 100] } })).toEqual([
      "chain.haze.stops must go farther, stop by stop, from chain.haze.from on",
    ]);
    expect(bad({ haze: { ...chain.haze, hours: [] } })).toEqual([
      "chain.haze.hours needs at least one row",
    ]);
    expect(bad({ clouds: { ...chain.clouds, size: 0 } })).toEqual([
      "chain.clouds.size must be > 0",
    ]);
    expect(styleProblems({ ...style, chain: 3 } as never)).toEqual(["chain must be an object"]);
  });
});
