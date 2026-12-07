// The calm lawn (docs/look/README.md, Quality first; docs/roadmap.md, Look 2.5): what a machine can
// check of it. From Iso the open lawn is one even green with a few brighter areas, its brightness
// varying by about 6 % as in reference 15; close to the figure it shows soft leaf shapes. A shadow
// on grass is a deeper green, 20 to 33 % darker than the lawn beside it, soft at its rim from afar.
// The lawn and the top of a cliff are one green. Brightness is the luma of the sRGB color, as the
// pictures were measured.

import { resolveLook } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import {
  grassColor,
  groundLift,
  hashI,
  landTone,
  lawnRamp,
  lawnTone,
  leafGreen,
  leafShare,
  leafShows,
  oklab,
  type Rgb,
  shadedGreen,
} from "../../src/maps/planet/render3d/land";
import { materials, SOFT_SHADOW_TAPS, softShadow } from "../../src/maps/planet/render3d/materials";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const look = resolveLook(style, "midday", "spring") as Look;
const land = look.terrain.land;
const T = land.tone;
const L = land.leaves;
const { grass, shade } = look.colors.land;
/** The greens as drawn now: the ramp at the look's lightness. */
const ramp = lawnRamp(grass, land.lightness);

/** The planner's 3D view's field of view in Iso, degrees (@glade/three's stage). */
const ISO_FOV = 40;
/** How far Iso looks from with about as much of the island in view as reference 15. */
const ISO_DISTANCE = 45;
const walk = style.world.camera?.walk;

const luma = (c: Rgb) => 255 * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
const quantile = (sorted: number[], q: number) => sorted[Math.floor(q * (sorted.length - 1))];
const spread = (xs: number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length) / mean;
};

/**
 * The open lawn from Iso, 200 by 200 3D units every half unit: no leaf shows from there, so each
 * point is the lawn's even green at its tone.
 */
function isoLawn(greens: readonly [string, string, string]): number[] {
  const out: number[] = [];
  for (let i = 0; i < 400; i++)
    for (let j = 0; j < 400; j++)
      out.push(luma(grassColor(greens, lawnTone(T, i * 0.5, 0, j * 0.5, 9, T.ground))));
  return out;
}

describe("the lawn from Iso", () => {
  const lawn = isoLawn(ramp);
  const sorted = [...lawn].sort((a, b) => a - b);
  const median = quantile(sorted, 0.5);

  it("is one even green: its brightness varies by about 6 %, as reference 15's", () => {
    // Before Look 2.5 it varied by 9 to 10 % in Glade's pictures; reference 15's by about 6 %.
    expect(spread(lawn)).toBeGreaterThan(0.04);
    expect(spread(lawn)).toBeLessThan(0.08);
  });

  it("has no dark patches: hardly any of it is darker than its usual green", () => {
    expect(quantile(sorted, 0.01) / median).toBeGreaterThan(0.97);
  });

  it("has a few areas of slightly brighter light", () => {
    const brighter = lawn.filter((x) => x > median * 1.04).length / lawn.length;
    expect(brighter).toBeGreaterThan(0.1);
    expect(brighter).toBeLessThan(0.35);
    expect(quantile(sorted, 0.99) / median).toBeGreaterThan(1.08);
    expect(quantile(sorted, 0.99) / median).toBeLessThan(1.2);
  });

  it("shows none of the lawn's own leaves; they melt into its one green", () => {
    for (const depth of [ISO_DISTANCE * 0.8, ISO_DISTANCE, 90, 300]) {
      expect(leafShows(L, leafShare(L, depth, ISO_FOV)), `${depth}`).toBe(0);
    }
  });

  it("is as even at every lightness on the sheet", () => {
    for (const level of [0, 0.2, 0.41]) {
      const s = spread(isoLawn(lawnRamp(grass, level)));
      expect(s, `${level}`).toBeGreaterThan(0.04);
      expect(s, `${level}`).toBeLessThan(0.08);
    }
  });
});

describe("the lawn close to the figure", () => {
  it("shows its leaves where Walk stands the figure, as in reference shots 1 and 2", () => {
    if (!walk) throw new Error("Petit Planet has a walk camera");
    for (const fov of [walk.fov, walk.near?.fov ?? walk.fov]) {
      expect(leafShows(L, leafShare(L, walk.distance, fov)), `${fov}`).toBe(1);
    }
  });

  /** The green step of each leaf on a grid of the lawn's own spacing, 300 by 300 leaves. */
  const N = 300;
  const steps = Array.from({ length: N }, (_, i) =>
    Array.from({ length: N }, (_, j) => {
      const own = L.rand * (hashI(i, j, 5) - 0.5);
      return Math.floor(
        lawnTone(T, i * L.topSpacing, 0, j * L.topSpacing, 9, T.ground, own) * T.steps,
      );
    }),
  );

  it("its leaves are soft: a leaf is mostly one green lighter or darker than its neighbour", () => {
    let near = 0;
    let differ = 0;
    for (const row of steps)
      for (let j = 1; j < N; j++) {
        const d = Math.abs(row[j] - row[j - 1]);
        if (d <= 1) near++;
        if (d > 0) differ++;
      }
    expect(near / (N * (N - 1))).toBeGreaterThan(0.9);
    // Often of the same green, so the greens lie in areas, not a speckle; often not, so the
    // leaves' shapes show.
    expect(differ / (N * (N - 1))).toBeGreaterThan(0.25);
    expect(differ / (N * (N - 1))).toBeLessThan(0.6);
    // One green from the next is a few percent lighter.
    const all = [...new Set(steps.flat())].sort((a, b) => a - b);
    expect(all.length).toBeGreaterThanOrEqual(3);
    for (let k = 1; k < all.length; k++) {
      const [a, b] = [all[k - 1], all[k]].map((s) => luma(leafGreen(ramp, T.steps, s / T.steps)));
      expect(b / a - 1).toBeGreaterThan(0.03);
      expect(b / a - 1).toBeLessThan(0.1);
    }
  });

  it("the ramp as written has the game's leaf greens close up (reference shots 2 and 11)", () => {
    // Measured from the game at midday, darkest first. The lightness picked on the sheet makes them
    // lighter, keeping how they differ.
    const measured = [
      ["#38752a", "#428331", "#478b35", "#51973b"],
      ["#337129", "#3f812f", "#498f36", "#539b3a"],
    ].flat();
    const levels = (c: Rgb) => c.map((x) => Math.round(x * 255));
    const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const ours = [...new Set(steps.flat())].map((s) =>
      levels(leafGreen(grass, T.steps, s / T.steps)),
    );
    for (const hex of measured) {
      const off = Math.min(
        ...ours.map((c) => Math.max(...c.map((x, i) => Math.abs(x - parse(hex)[i])))),
      );
      expect(off, hex).toBeLessThanOrEqual(10);
    }
  });
});

describe("a shadow on grass", () => {
  /** Every green of the open lawn, as drawn now and at each level of the sheet. */
  const greens = [0, 0.2, 0.41, land.lightness].flatMap((level) => {
    const r = lawnRamp(grass, level);
    return [0.15, 0.25, 0.3, 0.35, 0.45].map((t) => grassColor(r, t));
  });

  it("is a deeper green, 20 to 33 % darker than the lawn beside it", () => {
    // Reference 15's are; before Look 2.5 Glade's were up to 43 % darker.
    for (const lit of greens) {
      const dark = shadedGreen(lit, shade);
      const darker = 1 - luma(dark) / luma(lit);
      expect(darker).toBeGreaterThan(0.2);
      expect(darker).toBeLessThan(0.33);
      // A green, not grey: as saturated as the lawn, its green well above its red and blue.
      const sat = (c: Rgb) => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
      expect(sat(dark)).toBeGreaterThan(sat(lit) * 0.9);
      expect(dark[1]).toBeGreaterThan(Math.max(dark[0], dark[2]) * 1.5);
    }
  });

  it("is soft at its rim from afar: it fades out over several pixels from Iso", () => {
    // The lawn's shadow from afar across a straight edge (in shadow where x < 0), as its shader
    // takes it: the share of SOFT_SHADOW_TAPS in shadow, round the sun's shadow blur.
    const r = look.light.sun.shadowBlur ?? 0;
    const at = (x: number) =>
      softShadow(
        SOFT_SHADOW_TAPS.filter(([tx]) => x + tx * r < 0).length / SOFT_SHADOW_TAPS.length,
      );
    const xs = Array.from({ length: 2001 }, (_, i) => -1 + i * 0.001);
    const from = xs.find((x) => at(x) < 0.9) ?? 0;
    const to = xs.find((x) => at(x) < 0.1) ?? 0;
    // A pixel of a picture 1000 pixels high, on the lawn in the middle of Iso's view.
    const pixel = (2 * ISO_DISTANCE * Math.tan((ISO_FOV * Math.PI) / 360)) / 1000;
    expect((to - from) / pixel).toBeGreaterThan(4);
    // And it is still a small shadow: the rim is narrower than a lawn leaf.
    expect(to - from).toBeLessThan(L.lawnSize);
    // The lawn's shader gets that blur, the look's greens and when its leaves show.
    const lawnMat = materials(look, { flat: false, layers: {} }, 1).lawn;
    expect(lawnMat.uniforms?.uShadowSoft).toBe(r);
    expect(lawnMat.uniforms?.uLandGrass).toEqual(ramp);
    expect((lawnMat.uniforms?.uLawn as number[]).slice(8, 10)).toEqual(L.show);
  });
});

describe("the lawn and the top of a cliff", () => {
  it("are one green: the lawn on every level, and a cushion's crest, take the lawn's tone", () => {
    const p: [number, number, number] = [10, 2, 10];
    // The open ground (the land's default level) and a raised top.
    const ground = lawnTone(T, ...p, 9, groundLift(land, 0, 1.65, 1));
    const raised = lawnTone(T, ...p, 9, groundLift(land, 1.65 * 3, 1.65, 1));
    expect(ground).toBe(raised);
    // A cushion's crest, at the outline and a little in, where its top's lawn begins.
    for (const inward of [0, 0.2, 0.5, 1]) {
      expect(landTone(T, [0, 1, 0], p, 1, inward), `${inward}`).toBeCloseTo(raised, 9);
    }
  });

  it("the sheet goes from the lawn's lightness before Look 2.5 to reference 15's", () => {
    // Reference 15's open lawn in light, measured: the mean of four areas of it.
    const ref = oklab([166 / 255, 203 / 255, 80 / 255])[0];
    // The open lawn's own tone, outside its brighter areas.
    const tone = T.bias + T.byHeight * 0.5 + T.byNormal * 0.5 + T.ground;
    const open = (level: number) => oklab(grassColor(lawnRamp(grass, level), tone))[0];
    expect(lawnRamp(grass, 0)).toEqual(grass);
    expect(Math.abs(open(0.41) - ref)).toBeLessThan(0.01);
    // The lawn is drawn between the two, until a person picks one.
    expect(land.lightness).toBeGreaterThan(0);
    expect(land.lightness).toBeLessThan(0.41);
    expect(open(land.lightness)).toBeGreaterThan(open(0));
  });
});
