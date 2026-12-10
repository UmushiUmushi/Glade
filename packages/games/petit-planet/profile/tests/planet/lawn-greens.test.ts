// The lawn's two greens (docs/look/README.md, The lawn's two greens; docs/roadmap.md, Look 2.8):
// a light green and a deep green for every season, by the hour, blended evenly between the
// table's columns; handed to the land's shaders as they look in the noon sun, so the spring lawn
// is reference 15's green at noon; mixed by a soft pattern fixed to the ground, with no line and
// no repeat; one colour for the ground, its tufts and a cliff's cap. Snow keeps its white lawn.

import { resolveLook, resolveLookAt } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import {
  hex,
  lawnColours,
  lawnGreens,
  litInSun,
  rgb,
  type Rgb,
} from "../../src/maps/planet/render3d/greens";
import {
  grassColor,
  type Greens,
  LAND_PARS,
  lawnGreen,
  evenPattern,
  lawnPattern,
  lawnPatternSeen,
  lawnTone,
  leafGreen,
  openTone,
  PATTERN_LAYERS,
  patternShows,
  patternUniform,
  TILE,
  tuftColor,
} from "../../src/maps/planet/render3d/land";
import { materials } from "../../src/maps/planet/render3d/materials";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const noon = resolveLook(style, "midday", "spring") as Look;
const land = noon.terrain.land;
const P = land.lawn.pattern;
const T = land.tone;

/** The table of docs/look/README.md, each cell light / deep. */
const TABLE: Record<string, Record<"night" | "day" | "dusk", [string, string]>> = {
  spring: {
    night: ["#57c8a9", "#41a09a"],
    day: ["#88b943", "#67963c"],
    dusk: ["#57c8a9", "#41a09a"],
  },
  summer: {
    night: ["#5ba65b", "#358535"],
    day: ["#81b247", "#458c2d"],
    dusk: ["#69be5e", "#45983c"],
  },
  autumn: {
    night: ["#76a65b", "#528535"],
    day: ["#a8b247", "#678c2d"],
    dusk: ["#8cbe5e", "#66983c"],
  },
  winter: {
    night: ["#65a773", "#2f724d"],
    day: ["#6cb052", "#287a3a"],
    dusk: ["#66b86f", "#34834f"],
  },
};

const close = (a: Rgb, b: Rgb, eps = 1e-9) => a.every((x, i) => Math.abs(x - b[i]) <= eps);
const mixed = (a: string, b: string, t: number): Rgb =>
  rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t) as Rgb;
const luma = (c: Rgb) => 255 * (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
const levels = (h: string) => rgb(h).map((x) => Math.round(x * 255));

describe("the lawn's two greens by season and hour", () => {
  const L = land.lawn;

  it("are the table's, for the game's four seasons", () => {
    expect(L.greens).toEqual(TABLE);
  });

  it("are a column's own greens through its hours: night to 05:00, day 06:00 to 18:00, dusk at 19:00", () => {
    for (const [season, row] of Object.entries(TABLE)) {
      const at = (h: number) => lawnGreens(L, season, h).map(hex);
      for (let h = 0; h <= 5; h += 0.25) expect(at(h), `${season} ${h}`).toEqual(row.night);
      for (let h = 6; h <= 18; h += 0.25) expect(at(h), `${season} ${h}`).toEqual(row.day);
      expect(at(19), season).toEqual(row.dusk);
      expect(at(24), season).toEqual(row.night);
    }
  });

  it("blend evenly with the hour between columns: 05:00 to 06:00, 18:00 to 19:00, 19:00 to midnight", () => {
    const spans = [
      [5, 6, "night", "day"],
      [18, 19, "day", "dusk"],
      [19, 24, "dusk", "night"],
    ] as const;
    for (const [season, row] of Object.entries(TABLE)) {
      for (const [h0, h1, a, b] of spans) {
        for (let k = 0; k <= 20; k++) {
          const t = k / 20;
          const [light, deep] = lawnGreens(L, season, h0 + (h1 - h0) * t);
          const name = `${season} at ${h0 + (h1 - h0) * t}`;
          expect(close(light, mixed(row[a][0], row[b][0], t)), name).toBe(true);
          expect(close(deep, mixed(row[a][1], row[b][1], t)), name).toBe(true);
        }
      }
    }
  });

  it("go round the clock: 25:00 is 01:00, -1:00 is 23:00", () => {
    expect(lawnGreens(L, "summer", 25)).toEqual(lawnGreens(L, "summer", 1));
    expect(lawnGreens(L, "summer", -1)).toEqual(lawnGreens(L, "summer", 23));
  });

  it("the land's shaders get the greens for the look's season and hour", () => {
    for (const h of [0, 3, 5.5, 7, 12, 16.5, 18.5, 19, 21, 23.5]) {
      const look = resolveLookAt(style, h, "spring") as Look;
      const lit = lawnGreens(L, "spring", h).map((c) => hex(litInSun(c)));
      expect(lawnColours(look), `${h}`).toEqual(lit);
      for (const name of ["lawn", "tufts", "leaves", "fringe", "terrain"]) {
        const m = materials(look, { flat: false, layers: {} }, 1)[name];
        expect(m.uniforms?.uGreens, `${name} ${h}`).toEqual(lit);
      }
    }
  });
});

describe("in the noon sun", () => {
  it("a base colour comes out as the check values say (sun 45° and 60° up)", () => {
    // docs/look/README.md, Check values: a flat lawn at noon, no haze, no glow, no tint.
    const checks: [string, string, string][] = [
      ["#88b943", "#b5e150", "#bfe756"],
      ["#67963c", "#89c545", "#94ce4a"],
      ["#81b247", "#acdc57", "#b7e35c"],
      ["#458c2d", "#52bb2e", "#5bc432"],
    ];
    for (const [base, at45, at60] of checks) {
      expect(hex(litInSun(rgb(base), 45)), base).toBe(at45);
      expect(hex(litInSun(rgb(base), 60)), base).toBe(at60);
      expect(hex(litInSun(rgb(base))), base).toBe(at60);
    }
  });

  it("the spring lawn is reference 15's green: its open lawn near #b0d858", () => {
    const [light, deep] = lawnColours(noon).map(rgb) as [Rgb, Rgb];
    expect(lawnColours(noon)).toEqual(["#bfe756", "#94ce4a"]);
    // The open lawn far from the camera (no tufts, no tint): its two greens mixed by the pattern.
    const greens: Greens = [light, deep];
    const at: Rgb[] = [];
    for (let i = 0; i < 300; i++)
      for (let j = 0; j < 300; j++) {
        const [x, z] = [i * 1.3, j * 1.3];
        at.push(grassColor(greens, T, lawnTone(T, x, 0, z, 9, T.ground), lawnPattern(P, x, z)));
      }
    const mean = [0, 1, 2].map((k) => at.reduce((s, c) => s + c[k], 0) / at.length) as Rgb;
    const ref = levels("#b0d858");
    mean.forEach((x, k) => expect(Math.abs(x * 255 - ref[k]), `${hex(mean)}`).toBeLessThan(12));
    expect(Math.abs(luma(mean) - luma(rgb("#b0d858")))).toBeLessThan(4);
  });
});

describe("snow", () => {
  it("keeps its white lawn at every hour: the snow's two whites, not the greens", () => {
    for (const h of [0, 7, 12, 16.5, 19, 21]) {
      const look = resolveLookAt(style, h, "winter") as Look;
      const [light, deep] = lawnColours(look).map(rgb);
      for (const c of [light, deep]) {
        expect(Math.min(...c), `${h}`).toBeGreaterThan(0.8);
        expect(Math.max(...c) - Math.min(...c), `${h}`).toBeLessThan(0.06);
      }
      expect(luma(light)).toBeGreaterThan(luma(deep));
    }
  });
});

/** The pattern on a grid every `step` 3D units over `n` by `n` points, from (x0, z0). */
function grid(n: number, step: number, x0 = 0, z0 = 0): number[][] {
  return Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => lawnPattern(P, x0 + i * step, z0 + j * step)),
  );
}

/** How alike the pattern is with itself moved by (dx, dz): its correlation over a field of view. */
function alike(dx: number, dz: number): number {
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i < 60; i++)
    for (let j = 0; j < 60; j++) {
      const [x, z] = [i * 3.1, j * 3.1];
      a.push(lawnPattern(P, x, z));
      b.push(lawnPattern(P, x + dx, z + dz));
    }
  const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const [ma, mb] = [mean(a), mean(b)];
  let ab = 0;
  let aa = 0;
  let bb = 0;
  a.forEach((x, k) => {
    ab += (x - ma) * (b[k] - mb);
    aa += (x - ma) ** 2;
    bb += (b[k] - mb) ** 2;
  });
  return ab / Math.sqrt(aa * bb);
}

describe("the pattern that mixes the two greens", () => {
  it("shows both greens: lighter and deeper areas, mostly a blend", () => {
    const w = grid(200, 1.7).flat();
    const share = (f: (x: number) => boolean) => w.filter(f).length / w.length;
    expect(share((x) => x > 0.9)).toBeGreaterThan(0.05);
    expect(share((x) => x < 0.1)).toBeGreaterThan(0.02);
    expect(share((x) => x > 0.1 && x < 0.9)).toBeGreaterThan(0.5);
  });

  it("is soft: no hard step between the two greens", () => {
    // From one green to the other takes at least half a wisp: across a tenth of a wisp (a fifth
    // of a tile) it goes at most a fifth of the way.
    const step = (P.wisps * TILE) / 10;
    let most = 0;
    for (let i = 0; i < 2000; i++)
      for (let j = 0; j < 40; j++) {
        const [x, z] = [i * 0.97, j * 9.1];
        const w = lawnPattern(P, x, z);
        most = Math.max(
          most,
          Math.abs(w - lawnPattern(P, x + step, z)),
          Math.abs(w - lawnPattern(P, x, z + step)),
        );
      }
    expect(most).toBeLessThan(0.2);
  });

  it("has large areas, about pattern.size tiles across", () => {
    // Alike with itself a quarter of an area away, and not two areas away.
    const s = P.size * TILE;
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [0.7, 0.7],
    ]) {
      expect(alike(dx * s * 0.25, dz * s * 0.25)).toBeGreaterThan(0.5);
      expect(Math.abs(alike(dx * s * 2, dz * s * 2))).toBeLessThan(0.35);
    }
  });

  it("has no repeat: on the largest map it is not like itself anywhere more than two areas off", () => {
    // The island, Petit Planet's largest map, is 160 by 144 tiles: offsets up to its diagonal.
    const reach = Math.hypot(160, 144);
    let most = 0;
    for (let k = 0; k < 400; k++) {
      // Offsets spread over every direction and distance, from two areas to the diagonal.
      const a = k * 2.399963;
      const d = (2 * P.size + ((reach - 2 * P.size) * (k + 0.5)) / 400) * TILE;
      most = Math.max(most, alike(Math.cos(a) * d, Math.sin(a) * d));
    }
    expect(most).toBeLessThan(0.5);
    // Each layer of it repeats with the field, every 64 of its cells along its own turned axes:
    // the areas' layer farther than the map, the wisps' layer inside it, where the areas differ.
    expect(64 * P.size).toBeGreaterThan(reach);
    const { turn } = PATTERN_LAYERS[1];
    const d = 64 * P.wisps * TILE;
    expect(64 * P.wisps).toBeLessThan(reach);
    // The wisps' field moves by (64, 0) cells when the ground moves by d along their turned x.
    expect(alike(Math.cos(turn) * d, -Math.sin(turn) * d)).toBeLessThan(0.5);
  });

  it("has no line: its edges run every way alike, not along the tiles", () => {
    // How steeply it changes, by direction (12 bins over half a turn), over a large piece of lawn.
    const bins = new Array<number>(12).fill(0);
    const h = 0.05;
    for (let i = 0; i < 160; i++)
      for (let j = 0; j < 160; j++) {
        const [x, z] = [i * 2.3 + 0.37, j * 2.3 + 0.71];
        const gx = lawnPattern(P, x + h, z) - lawnPattern(P, x - h, z);
        const gz = lawnPattern(P, x, z + h) - lawnPattern(P, x, z - h);
        const m = Math.hypot(gx, gz);
        if (m < 1e-9) continue;
        const a = (Math.atan2(gz, gx) + Math.PI) % Math.PI;
        bins[Math.min(11, Math.floor((a / Math.PI) * 12))] += m;
      }
    const mean = bins.reduce((s, x) => s + x, 0) / bins.length;
    for (const b of bins) {
      expect(b / mean).toBeGreaterThan(0.7);
      expect(b / mean).toBeLessThan(1.3);
    }
  });

  it("stays put: it depends on the place alone, not on the camera or the hour", () => {
    const pattern = (h: number) =>
      materials(resolveLookAt(style, h, "spring") as Look, { flat: false, layers: {} }, 1).lawn
        .uniforms?.uPattern;
    for (const h of [0, 7, 12, 19, 21]) expect(pattern(h)).toEqual(patternUniform(P));
    // The shaders' pattern reads the place on the ground only: no camera, no time.
    const body = LAND_PARS.slice(LAND_PARS.indexOf("vec2 gladePatternAt0"));
    const fn = body.slice(0, body.indexOf("float gladePatternShows"));
    expect(fn).toContain("float gladePattern(vec2 xz, bool exact)");
    for (const word of ["cameraPosition", "viewMatrix", "uTime", "time"])
      expect(fn.includes(word), word).toBe(false);
    // And the TS twin: the same place, the same value, every time.
    expect(lawnPattern(P, 12.3, -45.6)).toBe(lawnPattern(P, 12.3, -45.6));
    // Its layers sample the field at their own turned places (the shaders' constants).
    for (const { turn, at } of PATTERN_LAYERS) {
      expect(LAND_PARS).toContain(Math.cos(turn).toFixed(9));
      expect(LAND_PARS).toContain(`vec2(${at[0].toFixed(4)}, ${at[1].toFixed(4)})`);
    }
  });
});

describe("far off the lawn is even", () => {
  /** The pattern as it shows `d` tiles from the camera, on a grid every 1.3 3D units. */
  const seen = (d: number) => {
    const out: number[] = [];
    for (let i = 0; i < 120; i++)
      for (let j = 0; j < 120; j++) out.push(lawnPatternSeen(P, i * 1.3, j * 1.3, d));
    return out;
  };
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const spread = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));

  it("shows the whole pattern near the camera and none past pattern.far, in Walk's range and Iso's", () => {
    // Whole as far as the lawn's tufts reach, gone well before Iso shows the whole island (its
    // nearest point is 78 tiles from the camera then: flat-iso.browser.test.ts).
    const tufts = land.leaves.tufts.steps;
    expect(P.far[0]).toBeGreaterThanOrEqual(tufts[tufts.length - 1][0]);
    expect(P.far[1]).toBeLessThan(78);
    expect(patternShows(P, 0)).toBe(1);
    expect(patternShows(P, P.far[0])).toBe(1);
    expect(patternShows(P, (P.far[0] + P.far[1]) / 2)).toBeCloseTo(0.5, 6);
    expect(patternShows(P, P.far[1])).toBe(0);
    expect(patternShows(P, 1000)).toBe(0);
    // Near: the pattern itself, every light and deep area of it.
    for (const [x, z] of [
      [1.3, 2.6],
      [40, -12],
      [-77.7, 5],
    ])
      expect(lawnPatternSeen(P, x, z, 10)).toBeCloseTo(lawnPattern(P, x, z), 12);
    expect(spread(seen(P.far[0]))).toBeGreaterThan(0.25);
  });

  it("far off is one even blend of the two greens, about the pattern's average: no blotches, no shift", () => {
    const far = seen(P.far[1]);
    expect(spread(far)).toBe(0);
    expect(far[0]).toBe(evenPattern(P));
    // The lawn far off is as light on average as near: only its areas are gone.
    expect(Math.abs(evenPattern(P) - mean(seen(0)))).toBeLessThan(0.03);
    // Halfway, the areas show at half their strength.
    expect(spread(seen((P.far[0] + P.far[1]) / 2)) / spread(seen(0))).toBeCloseTo(0.5, 2);
  });

  it("the shaders fade it the same way, by the distance along the ground, and every grass takes it", () => {
    expect(patternUniform(P).slice(5)).toEqual(P.far);
    const shows = LAND_PARS.slice(LAND_PARS.indexOf("float gladePatternShows(vec2 xz)"));
    const fn = shows.slice(0, shows.indexOf("// What grass's colour"));
    // An orthographic view is far from everything (gladeGroundTiles).
    expect(fn).toContain("if (isOrthographic) return 0.0;");
    expect(fn).toContain(`length(xz - cameraPosition.xz) / ${TILE.toFixed(1)}`);
    expect(fn).toContain("1.0 - smoothstep(uPattern[5], uPattern[6], d)");
    // The even blend is the pattern's at the middle of the field (evenPattern).
    expect(fn).toContain("smoothstep(uPattern[3], uPattern[4], 0.5)");
    expect(fn).toContain("mix(even, gladePattern(xz, exact), gladePatternShows(xz))");
  });
});

describe("one colour for the ground, its tufts and a cliff's cap", () => {
  const greens: Greens = lawnColours(noon).map(rgb) as unknown as Greens;

  it("the open lawn is the lawn's green itself where the pattern is w", () => {
    for (const w of [0, 0.3, 0.5, 1]) {
      expect(close(grassColor(greens, T, openTone(T), w), lawnGreen(greens, w))).toBe(true);
    }
  });

  it("a tuft is the lawn's colour where it stands, lighter or darker by its chance only", () => {
    for (let k = 0; k < 200; k++) {
      const [x, z] = [k * 0.77, k * 1.31];
      const w = lawnPattern(P, x, z);
      const lawn = grassColor(greens, T, lawnTone(T, x, 0, z, 9, T.ground), w);
      const tuft = tuftColor(land.leaves.tufts, lawn, 0.5);
      expect(close(tuft, lawn)).toBe(true);
    }
  });

  it("a cap's leaf on top is the lawn's green there, within one step of its shade", () => {
    for (const w of [0, 0.5, 1]) {
      const leaf = leafGreen(greens, T, openTone(T), w);
      const ratio = luma(leaf) / luma(lawnGreen(greens, w));
      expect(Math.abs(ratio - 1)).toBeLessThanOrEqual(T.gain / T.steps / 2 + 1e-9);
      // The same green, lighter or darker: one factor for all three channels.
      const k = leaf.map((x, i) => x / lawnGreen(greens, w)[i]);
      expect(Math.max(...k) - Math.min(...k)).toBeLessThan(1e-9);
    }
  });

  it("every grass material takes the same greens, pattern and shade", () => {
    const m = materials(noon, { flat: false, layers: {} }, 1);
    for (const name of ["lawn", "tufts", "leaves", "fringe"]) {
      expect(m[name].uniforms?.uGreens, name).toEqual(m.lawn.uniforms?.uGreens);
      expect(m[name].uniforms?.uPattern, name).toEqual(m.lawn.uniforms?.uPattern);
      expect(m[name].uniforms?.uTone, name).toEqual(m.lawn.uniforms?.uTone);
    }
  });

  it("the lightness level is gone", () => {
    expect("lightness" in land).toBe(false);
    expect("grass" in noon.colors.land).toBe(false);
  });
});
