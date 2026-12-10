// A cliff's face (docs/look/README.md, What good terrain looks like, line 6; docs/roadmap.md,
// Look 3). A low face, one level tall, is salmon with a soft darker band near its foot, as in shots
// 10 and 13; a tall face shows clean stripes of pink, rose, lavender and purple by height, as in
// shot 3. Its colours are written as they look in the noon sun, so the light chain shows them as
// written there; in the cap's shade and in shadow the face is deeper, never grey or near black.
// The colours on screen are worked here as the face shader works them (land.ts lowColour,
// tallColour, faceDay, then the chain); the shader is the same code in GLSL (FACE_PARS), and
// cliff-face.browser.test.ts reads them off a picture.

import {
  asLitLight,
  chainColor,
  mergeStyle,
  resolveLookAt,
  styleProblems,
  sunDirection,
  toLight,
  untone,
  type Dir,
  type Rgb,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { planet } from "../../src";
import { rgb } from "../../src/maps/planet/render3d/greens";
import {
  capShade,
  capUnder,
  FACE_PARS,
  faceDay,
  faceTall,
  faceUniform,
  lowColour,
  stripeDepth,
  tallColour,
} from "../../src/maps/planet/render3d/land";
import { materials } from "../../src/maps/planet/render3d/materials";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const look = resolveLookAt(style, 12, "spring") as Look;
const chain = look.light.chain!;
const asLit = chain.asLit!;
const land = look.terrain.land;
const F = land.face;
const C = land.cushion;
const hs = look.units.heightScale;
const colours = look.colors.land;
const low = colours.low.map(rgb);
const tall = colours.tall.map(rgb);
/** The land's default level: the lawn's. */
const BASE = 1;
/** The day's sun, which lights the faces at every hour (face.follow 0). */
const SUN = sunDirection(asLit.azimuth, asLit.elevation);
/** A face turned south, the noon sun in front of it; one turned east, in its shade. */
const SOUTH: Dir = [0, 0, 1];
const EAST: Dir = [1, 0, 0];
const NORTH: Dir = [0, 0, -1];

/**
 * Measured in the reference shots at the spots the calibration lawn copies (median colour of a
 * row across the face): the low block's face in shots 10 and 13, the tall cliff in the shade of
 * the near wall in shot 3.
 */
const SHOT = {
  salmon: ["#9c6050", "#915b4c"],
  band: ["#724c48", "#754e46"],
  below: ["#82524a", "#7e5048"],
  shaded: { mauve: "#6a4d54", lavender: "#766384", purple: "#5b4751" },
};

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luma = (hex: string) => {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** How vivid a colour is, 0 (grey) to 1. */
const vivid = (hex: string) => {
  const c = channels(hex);
  return (Math.max(...c) - Math.min(...c)) / Math.max(...c);
};
/** The largest difference on any channel between two colours. */
const apart = (a: string, b: string) => {
  const [p, q] = [channels(a), channels(b)];
  return Math.max(...p.map((v, i) => Math.abs(v - q[i])));
};

/**
 * What the chain shows of a face colour (sRGB) on a face with normal n, at an hour, with `lit` of
 * the sun let through and the fill times `crease`. As the shader: the colour times the face's own
 * light in the day and the preset's gain is written as it looks at noon; its base colour is worked
 * back with the noon light on that face (gladeLandBase) and lit by the hour (gladeLandLit).
 */
function shown(c: Rgb, n: Dir, hour = 12, lit = 1, crease = 1): string {
  const at = resolveLookAt(style, hour, "spring") as Look;
  const day = faceDay(F, n, SUN);
  const ref = asLitLight(chain, n)!;
  const base = c.map(
    (v, i) => untone(chain.tone, toLight(v * day[i] * at.colors.land.faceGain)) / ref[i],
  ) as Rgb;
  return chainColor(at.light.chain!, base, n, SUN, lit, crease);
}

/** How far a point `h` levels above a one-level face's foot is under its cap's lowest leaves. */
const belowCap = (h: number) => (1 - h) * hs - capUnder(C, land.leaves);

/** A low face `h` levels above its foot, with its cap's shade, at an hour. */
function lowAt(h: number, smudge = 0, n: Dir = SOUTH, hour = 12): string {
  const [sunK, fillK] = capShade(C, belowCap(h), n[0] * SUN[0] + n[2] * SUN[2], SUN[1]);
  return shown(lowColour(F, low, h, smudge), n, hour, sunK, fillK);
}

/** The top of a low face's visible part, in levels above its foot: its cap's lowest leaves. */
const capFoot = 1 - capUnder(C, land.leaves) / hs;

/** [h, luma] down a stretch of a face, every `step` levels. */
const profile = (from: number, to: number, step: number, at: (h: number) => string) => {
  const out: [number, number][] = [];
  for (let h = from; h <= to + 1e-9; h += step) out.push([h, luma(at(h))]);
  return out;
};

/**
 * The places along a profile darker than both sides (a run of equal values counts once, at its
 * middle): [h, luma].
 */
function dipsOf(p: [number, number][]): [number, number][] {
  const runs: [number, number][] = [];
  for (let i = 0; i < p.length;) {
    let j = i;
    while (j + 1 < p.length && p[j + 1][1] === p[i][1]) j++;
    runs.push([(p[i][0] + p[j][0]) / 2, p[i][1]]);
    i = j + 1;
  }
  return runs.filter(
    (q, i) => i > 0 && i < runs.length - 1 && q[1] < runs[i - 1][1] && q[1] < runs[i + 1][1],
  );
}

/**
 * How spread out the sharpest change along a profile is, in levels: its whole range over its
 * steepest slope. A clean edge is a big change over a short way.
 */
function spread(p: [number, number][]): number {
  const ls = p.map(([, l]) => l);
  let steepest = 0;
  for (let i = 1; i < p.length; i++) {
    steepest = Math.max(steepest, Math.abs(p[i][1] - p[i - 1][1]) / (p[i][0] - p[i - 1][0]));
  }
  return (Math.max(...ls) - Math.min(...ls)) / steepest;
}

describe("a low cliff's face", () => {
  it("shows the salmon of shots 10 and 13 at noon in spring, in its cap's shade", () => {
    // From above the band to the cap's lowest leaves.
    for (let h = F.bandAt + 1.6 * F.bandWidth; h <= capFoot; h += 0.02) {
      const hex = lowAt(h);
      for (const want of SHOT.salmon) expect(apart(hex, want), `${h} ${hex}`).toBeLessThan(12);
    }
    // It is written lighter than it shows there: a light salmon, in the cap's shade.
    expect(luma(colours.low[0])).toBeGreaterThan(luma(lowAt(capFoot - 0.05)) + 10);
  });

  it("has a soft darker band near its foot, the salmon below it, as in shots 10 and 13", () => {
    const p = profile(0.05, capFoot, 0.005, (h) => lowAt(h, 0.5));
    const darkest = p.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(Math.abs(darkest[0] - F.bandAt)).toBeLessThan(0.02);
    // The band, half broken up along the face (its smudges), as a row across the face shows it.
    const band = lowAt(F.bandAt, 0.5);
    for (const want of SHOT.band) expect(apart(band, want), band).toBeLessThan(14);
    // Below it, the foot's salmon, deeper than above the band and lighter than the band.
    const below = lowAt(0.12);
    for (const want of SHOT.below) expect(apart(below, want), below).toBeLessThan(10);
    expect(luma(below)).toBeGreaterThan(luma(band) + 6);
    expect(luma(lowAt(0.5))).toBeGreaterThan(luma(below) + 6);
    // Unbroken, the band is darker still; where it breaks up most, lighter.
    expect(luma(lowAt(F.bandAt, 0))).toBeLessThan(luma(band));
    expect(luma(lowAt(F.bandAt, 1))).toBeGreaterThan(luma(band) + 5);
  });

  it("has no hard dark line: its one dark band is as wide as in shot 10, at every hour", () => {
    // In shot 10 the band is about 0.11 of a level wide at half its depth; the thin dark lines
    // Glade drew before were 0.07. Down the face, the band is the only place darker than both
    // sides: the cap's shadow ends in a soft step, not a line.
    for (const hour of [7, 12, 15, 17]) {
      for (const smudge of [0, 0.5]) {
        const p = profile(0.05, capFoot, 0.002, (h) => lowAt(h, smudge, SOUTH, hour));
        const dips = dipsOf(p);
        expect(dips.length, `${hour}:00, smudge ${smudge}`).toBe(1);
        expect(Math.abs(dips[0][0] - F.bandAt)).toBeLessThan(0.02);
        const core = dips[0][1];
        const above = luma(lowAt(F.bandAt + 0.2, smudge, SOUTH, hour));
        const half = (core + above) / 2;
        const wide = p.filter(([h, l]) => Math.abs(h - F.bandAt) < 0.2 && l < half);
        expect(wide.length * 0.002, `${hour}:00, smudge ${smudge}`).toBeGreaterThan(0.09);
      }
    }
  });

  it("is deeper in its cap's shade and in shadow, never grey or near black", () => {
    const h = 0.55;
    const c = lowColour(F, low, h, 0);
    const inSun = shown(c, SOUTH);
    const deeper = [
      ["the cap's shade", lowAt(h)],
      ["a shadow at noon", shown(c, SOUTH, 12, 0)],
      ["a shadow at 07:00", shown(c, SOUTH, 7, 0)],
      ["a shadow at 15:00", shown(c, SOUTH, 15, 0)],
      ["a face turned away", shown(c, NORTH)],
      ["the cap's shade and a shadow", shown(c, SOUTH, 12, 0, capShade(C, 0.05, 0.5, 0.8)[1])],
    ];
    for (const [where, hex] of deeper) {
      expect(luma(hex), `${where} ${hex}`).toBeLessThan(luma(inSun));
      expect(luma(hex), `${where} ${hex}`).toBeGreaterThan(55);
      expect(vivid(hex), `${where} ${hex}`).toBeGreaterThan(0.3);
      // Still a salmon: red the strongest, then green, then blue at most a little above it.
      const [r, g, b] = channels(hex);
      expect(r, `${where} ${hex}`).toBeGreaterThan(Math.max(g, b) + 30);
    }
  });
});

describe("a tall cliff's face", () => {
  it("is a face two levels tall or more; a one-level step is a low face", () => {
    expect(faceTall(F, 1)).toBe(false);
    expect(faceTall(F, 1.33)).toBe(false); // a one-level bank, down to a dry pit's floor
    expect(faceTall(F, 2)).toBe(true);
    expect(faceTall(F, 3)).toBe(true);
  });

  it("has its stripes by height, the same on every tall face: a set every two levels up from the lawn, purple below it", () => {
    expect(F.period).toBe(2);
    // A set's top at the lawn + 2, + 4, ...; its foot at the lawn, + 2, ...
    expect(stripeDepth(F, BASE + 2 - 1e-6, BASE)).toBeCloseTo(0, 4);
    expect(stripeDepth(F, BASE + 1e-6, BASE)).toBeCloseTo(2, 4);
    expect(stripeDepth(F, BASE + 4 - 1e-6, BASE)).toBeCloseTo(0, 4);
    for (const y of [1.3, 1.9, 2.5]) {
      expect(stripeDepth(F, y + 2, BASE)).toBeCloseTo(stripeDepth(F, y, BASE), 9);
      expect(stripeDepth(F, y + 4, BASE)).toBeCloseTo(stripeDepth(F, y, BASE), 9);
    }
    // Below the lawn (a bank down to a river), purple, the foot of a set, without a step.
    for (const y of [-0.5, 0, 0.5, BASE - 1e-6]) expect(stripeDepth(F, y, BASE)).toBe(2);
  });

  /** A tall face's colour at noon, `d` levels down its set, on a face with normal n. */
  const stripe = (d: number, n: Dir = SOUTH) => shown(tallColour(F, tall, d), n);
  /** The middle of each stripe, levels down a set. */
  const middle = {
    pink: (capUnder(C, land.leaves) / hs + F.roseAt) / 2,
    rose: F.roseAt + 0.1,
    mauve: F.lavenderAt - 0.06,
    lavender: (F.lavenderAt + F.purpleFrom) / 2,
    purple: (F.purpleTo + F.period) / 2,
  };

  it("shows pink, rose, lavender and purple stripes, top down, as in shot 3", () => {
    // Every stripe shows below the cap's lowest leaves on a two-level wall.
    expect(F.roseAt - capUnder(C, land.leaves) / hs).toBeGreaterThan(0.2);
    const [pink, rose, mauve, lavender, purple] = [
      stripe(middle.pink),
      stripe(middle.rose),
      stripe(middle.mauve),
      stripe(middle.lavender),
      stripe(middle.purple),
    ];
    const [rP, gP, bP] = channels(pink);
    // Pink: light, red well over green and blue, which are close (shot 3: #d5aba8).
    expect(luma(pink)).toBeGreaterThan(160);
    expect(rP).toBeGreaterThan(Math.max(gP, bP) + 30);
    expect(Math.abs(gP - bP)).toBeLessThan(15);
    // Rose, deepening to mauve: red the strongest, darker than pink, blue over green.
    for (const hex of [rose, mauve]) {
      const [r, g, b] = channels(hex);
      expect(r, hex).toBeGreaterThan(b + 10);
      expect(b, hex).toBeGreaterThan(g);
    }
    expect(luma(rose)).toBeLessThan(luma(pink) - 25);
    expect(luma(mauve)).toBeLessThan(luma(rose));
    // Lavender: blue almost as strong as red, a light stripe under the deeper mauve.
    const [rL, gL, bL] = channels(lavender);
    expect(bL / rL).toBeGreaterThan(0.95);
    expect(bL).toBeGreaterThan(gL + 15);
    expect(luma(lavender)).toBeGreaterThan(luma(mauve) + 15);
    // Purple: blue over green, darker than the lavender.
    const [rU, gU, bU] = channels(purple);
    expect(bU / rU).toBeGreaterThan(0.85);
    expect(bU).toBeGreaterThan(gU + 10);
    expect(luma(purple)).toBeLessThan(luma(lavender) - 30);
  });

  it("in the shade of a face turned from the sun, the near wall of shot 3: mauve, lavender, purple", () => {
    expect(apart(stripe(middle.mauve, EAST), SHOT.shaded.mauve)).toBeLessThan(16);
    expect(apart(stripe(middle.lavender, EAST), SHOT.shaded.lavender)).toBeLessThan(12);
    expect(apart(stripe(middle.purple, EAST), SHOT.shaded.purple)).toBeLessThan(16);
  });

  it("has clean edges: rose meets pink, and lavender meets mauve, within three hundredths of a level", () => {
    for (const at of [F.roseAt, F.lavenderAt]) {
      const p = profile(at - 0.1, at + 0.1, 0.001, (d) => stripe(d));
      expect(spread(p), `${at}`).toBeLessThan(0.03);
    }
  });

  it("is deeper in its cap's shade and in shadow, never grey or near black", () => {
    for (const [name, d] of Object.entries(middle)) {
      const c = tallColour(F, tall, d);
      const inSun = shown(c, SOUTH);
      for (const [where, hex] of [
        ["the cap's shade", shown(c, SOUTH, 12, 1 - (C.shade?.sun ?? 0))],
        ["a shadow at noon", shown(c, SOUTH, 12, 0)],
        ["a shadow at 15:00", shown(c, SOUTH, 15, 0)],
        ["a face turned away", shown(c, EAST)],
      ]) {
        expect(luma(hex), `${name}, ${where} ${hex}`).toBeLessThan(luma(inSun));
        expect(luma(hex), `${name}, ${where} ${hex}`).toBeGreaterThan(50);
        expect(vivid(hex), `${name}, ${where} ${hex}`).toBeGreaterThan(0.15);
      }
    }
  });
});

describe("a face at night, as in shot 14", () => {
  /** The Night stop, and the faces' colours there (the night preset's). */
  const NIGHT = 21;
  const night = (resolveLookAt(style, NIGHT, "spring") as Look).colors.land;
  const nightLow = night.low.map(rgb);
  const nightTall = night.tall.map(rgb);
  /** The low block's face in shot 14, measured as SHOT (rows across the face, in the moonlight). */
  const SHOT_14 = ["#2d3261", "#2e3261"];
  /** A low face `h` levels above its foot at night, in its cap's shade. */
  const lowAtNight = (h: number, smudge = 0, n: Dir = SOUTH, lit = 1) => {
    const [sunK, fillK] = capShade(C, belowCap(h), n[0] * SUN[0] + n[2] * SUN[2], SUN[1]);
    return shown(lowColour(F, nightLow, h, smudge), n, NIGHT, sunK * lit, fillK);
  };
  /** Purple as the game's night shows it: blue well over red and green, which are close. */
  const purple = (hex: string) => {
    const [r, g, b] = channels(hex);
    expect(b, hex).toBeGreaterThan(Math.max(r, g) + 30);
    expect(Math.abs(r - g), hex).toBeLessThan(25);
  };

  it("the low block's face is the purple of shot 14, not a dull pink", () => {
    for (let h = F.bandAt + 1.6 * F.bandWidth; h <= capFoot; h += 0.02) {
      const hex = lowAtNight(h);
      for (const want of SHOT_14) expect(apart(hex, want), `${h} ${hex}`).toBeLessThan(10);
      purple(hex);
    }
    // Its soft band and the foot below it are purple too, the band a little deeper.
    purple(lowAtNight(F.bandAt, 0.5));
    purple(lowAtNight(0.12));
    expect(luma(lowAtNight(F.bandAt, 0.5))).toBeLessThan(luma(lowAtNight(0.5)));
    // The day's colours in the moonlight came out a dull pink: red the strongest.
    const [r, g, b] = channels(shown(lowColour(F, low, 0.55, 0), SOUTH, NIGHT));
    expect(r).toBeGreaterThan(Math.max(g, b));
  });

  it("a tall face keeps its stripes, top down, each a purple", () => {
    const at = (d: number, n: Dir = SOUTH) => shown(tallColour(F, nightTall, d), n, NIGHT);
    const d = {
      pink: (capUnder(C, land.leaves) / hs + F.roseAt) / 2,
      rose: F.roseAt + 0.1,
      mauve: F.lavenderAt - 0.06,
      lavender: (F.lavenderAt + F.purpleFrom) / 2,
      purple: (F.purpleTo + F.period) / 2,
    };
    const [pink, rose, mauve, lavender, deep] = Object.values(d).map((x) => at(x));
    for (const hex of [pink, rose, mauve, lavender, deep]) {
      const [r, g, b] = channels(hex);
      expect(b, hex).toBeGreaterThan(Math.max(r, g) + 60);
    }
    expect(luma(rose)).toBeLessThan(luma(pink) - 10);
    expect(luma(mauve)).toBeLessThan(luma(rose));
    expect(luma(lavender)).toBeGreaterThan(luma(mauve) + 10);
    expect(luma(deep)).toBeLessThan(luma(lavender) - 15);
  });

  it("is deeper in shadow and turned from the light, never near black", () => {
    const h = 0.55;
    const c = lowColour(F, nightLow, h, 0);
    const inMoon = shown(c, SOUTH, NIGHT);
    for (const [where, hex] of [
      ["the cap's shade", lowAtNight(h)],
      ["a shadow", shown(c, SOUTH, NIGHT, 0)],
      ["a face turned away", shown(c, NORTH, NIGHT)],
      ["the cap's shade and a shadow", lowAtNight(h, 0, SOUTH, 0)],
    ]) {
      expect(luma(hex), `${where} ${hex}`).toBeLessThan(luma(inMoon));
      expect(luma(hex), `${where} ${hex}`).toBeGreaterThan(25);
      purple(hex);
    }
  });
});

describe("the face shader", () => {
  it("takes the face's numbers and colours from the look", () => {
    const m = materials(look, { flat: false, layers: {} }, BASE).terrain;
    expect(m.uniforms?.uFace).toEqual(faceUniform(F));
    expect(m.uniforms?.uLandLow).toEqual(colours.low);
    expect(m.uniforms?.uLandTall).toEqual(colours.tall);
    expect(m.uniforms?.uLandHaze).toBe(colours.haze);
    expect(m.uniforms?.uFaceShade).toBe(F.shadeTint);
    expect(faceUniform(F)).not.toContain(undefined);
  });

  it("picks low or tall by the face's own height and draws with the same formulas as land.ts", () => {
    const m = materials(look, { flat: false, layers: {} }, BASE).terrain;
    const fragment = m.fragmentPatches?.map(([, code]) => code).join("\n") ?? "";
    expect(fragment).toContain("if (gladeFaceTall(vLevel - foot / hs)) {");
    expect(fragment).toContain(
      "c = gladeTallColour(gladeStripeDepth(y / hs - 1e-4, uBaseLevel) + wob);",
    );
    expect(fragment).toContain("c = gladeLowColour(vShore / hs + wob, smudge);");
    expect(fragment).toContain("return c * gladeFaceDay(n, uRefSunDir);");
    for (const line of [
      "bool gladeFaceTall(float levels) { return levels >= gladeFace_tallFrom; }",
      "if (y < base) return gladeFace_period;",
      "return gladeFace_period - mod(y - base, gladeFace_period);",
      "float k = (h - gladeFace_bandAt) / gladeFace_bandWidth;",
      "return mix(c, gladeToSRGB(uLandLow[1]), exp(-k * k) * (1.0 - gladeFace_bandBreaks * smudge));",
      "float k = (d - gladeFace_lavenderAt - 2.0 * e) / e;",
      "return (gladeFace_ambient + gladeFace_sun * lit) * mix(gladeFace_shade * tint, vec3(1.0), smoothstep(-0.45, 0.65, facing));",
    ]) {
      expect(FACE_PARS).toContain(line);
    }
  });

  it("the game's schema keeps the stripes in order", () => {
    const bad = mergeStyle(style, {
      shared: { terrain: { land: { face: { lavenderAt: 0.3 } } } },
    });
    const problems = styleProblems(bad as never, planet.style);
    expect(problems.some((p) => p.includes("stripes in order"))).toBe(true);
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });
});
