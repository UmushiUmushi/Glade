// The sky's rules as plain numbers (sky.ts), on a made-up sky: the gradient as written, the haze
// it takes low down by the hour, the four-pointed star, the round sun and its glow, the small flat
// cloud, and where the stars and clouds stand.

import { describe, expect, it } from "vitest";
import {
  chainAt,
  cloudEdge,
  cloudsAt,
  hexLight,
  lightHex,
  onScreen,
  skyAngle,
  skyAt,
  skyHash,
  skyHaze,
  starEdge,
  starEdgeAt,
  starIn,
  starsIn,
  styleProblems,
  sunAt,
  sunShows,
  type ChainStyle,
  type SkyClouds,
  type SkyStars,
  type SkyStyle,
  type SkySun,
  type Style,
} from "../src";

const sky: SkyStyle = {
  top: "#103060",
  mid: "#3080c0",
  midAt: 10,
  topAt: 40,
  horizon: "#c0e0f0",
  fog: { color: "#c0e0f0", near: 10, far: 100 },
};

const chain: ChainStyle = {
  sun: 2,
  fill: 1,
  tone: [1.3, 0.05, 0.5, 0.15],
  hours: [{ hour: 12, sun: "#ffffff", sky: "#8090a0", side: "#8090a0", below: "#404040" }],
  haze: {
    from: 40,
    thickens: 50,
    stops: [50, 70, 100],
    firstCover: 0.5,
    high: { height: 8, share: 0.5 },
    hours: [
      { hour: 12, colors: ["#002040", "#004080", "#2080ff"] },
      { hour: 18, colors: ["#802000", "#802000", "#ff4000"] },
    ],
  },
  dome: {
    reach: 10,
    hours: [
      { hour: 5, sun: 0, haze: 0 },
      { hour: 6, sun: 1, haze: 0 },
      { hour: 14, sun: 1, haze: 0 },
      { hour: 17, sun: 1, haze: 1 },
      { hour: 19, sun: 0, haze: 0 },
    ],
  },
};

const stars: SkyStars = { color: "#f0d080", amount: 1, cell: 6, share: 0.5, size: [0.3, 0.8] };
const sun: SkySun = {
  shape: "round",
  azimuth: 20,
  elevation: 8,
  size: 2,
  core: "#ffffff",
  rim: "#ffc080",
  glow: { color: "#fff0c0", strength: 0.5, reach: 3 },
};
const clouds: SkyClouds = {
  color: "#ffffff",
  amount: 0.6,
  count: 10,
  band: [6, 12],
  size: [1, 3],
  speed: 0.1,
};

const near = (a: string, b: string) =>
  Math.max(
    ...[1, 3, 5].map((i) =>
      Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)),
    ),
  );

describe("the sky's colour", () => {
  it("goes from the horizon through the middle stop to the top, as written", () => {
    expect(skyAt(sky, undefined, 0)).toBe(sky.horizon);
    expect(skyAt(sky, undefined, 10)).toBe(sky.mid);
    expect(skyAt(sky, undefined, 40)).toBe(sky.top);
    expect(skyAt(sky, undefined, 70)).toBe(sky.top);
  });

  it("shows as written under the chain, where the hour puts no haze on it", () => {
    const noon = chainAt(chain, 12);
    for (const [deg, hex] of [
      [0, sky.horizon],
      [10, "#3080c0"],
      [40, sky.top],
    ] as const) {
      expect(near(skyAt(sky, noon, deg), hex), `${deg}°`).toBeLessThanOrEqual(1);
    }
  });

  it("takes the haze's far colour at the horizon by the hour, fading out by its reach", () => {
    const dusk = chainAt(chain, 17);
    expect(skyHaze(dusk, 0)).toBe(1);
    expect(skyHaze(dusk, 5)).toBeCloseTo(0.5);
    expect(skyHaze(dusk, 10)).toBe(0);
    expect(skyHaze(chainAt(chain, 12), 0)).toBe(0);
    // Far land all in haze shows the haze's last colour, through the chain: the sky meets it.
    const land = onScreen(dusk, hexLight(dusk.haze!.colors[2]));
    expect(skyAt(sky, dusk, 0)).toBe(land);
    expect(near(skyAt(sky, dusk, 12), skyAt(sky, chainAt(chain, 12), 12))).toBeLessThanOrEqual(1);
  });

  it("takes no haze without a dome, or without a haze", () => {
    const { dome: _, ...plain } = chain;
    expect(skyHaze(chainAt(plain, 17.5), 0)).toBe(0);
    const { haze: __, ...clear } = chain;
    expect(skyHaze(chainAt(clear, 17.5), 0)).toBe(0);
  });
});

describe("the sun", () => {
  it("shows by day and not at night, by the hour", () => {
    expect(sunShows(chainAt(chain, 12))).toBe(1);
    expect(sunShows(chainAt(chain, 2))).toBe(0);
    expect(sunShows(chainAt(chain, 18))).toBeCloseTo(0.5);
    expect(sunShows(undefined)).toBe(1);
  });

  it("is round: a disc as wide as its size, from its core to its rim", () => {
    expect(sunAt(sun, 0).disc).toBe(1);
    expect(sunAt(sun, 0.99).disc).toBe(1);
    expect(sunAt(sun, 1.01).disc).toBe(0);
    expect(lightHex(sunAt(sun, 0).color)).toBe(sun.core);
    expect(lightHex(sunAt(sun, 1).color)).toBe(sun.rim);
  });

  it("glows round its rim, down to a twentieth of it at its reach", () => {
    expect(sunAt(sun, 0.5).glow).toBe(sun.glow.strength);
    expect(sunAt(sun, 1).glow).toBe(sun.glow.strength);
    expect(sunAt(sun, 1 + sun.glow.reach).glow / sun.glow.strength).toBeCloseTo(Math.exp(-3));
    expect(sunAt(sun, 2).glow).toBeGreaterThan(sunAt(sun, 3).glow);
  });

  it("measures across the sky", () => {
    expect(skyAngle(20, 8, 20, 8)).toBeCloseTo(0);
    expect(skyAngle(0, 0, 90, 0)).toBeCloseTo(90);
    expect(skyAngle(0, 0, 0, 30)).toBeCloseTo(30);
    expect(skyAngle(170, 0, -170, 0)).toBeCloseTo(20);
  });
});

describe("a star", () => {
  const r = 1;

  it("has four points, up, down and to the sides, and sides that curve in", () => {
    for (const [x, y] of [
      [0, r],
      [0, -r],
      [r, 0],
      [-r, 0],
    ]) {
      expect(starEdge(x, y, 2 * r)).toBeCloseTo(0);
    }
    expect(starEdge(0, 0.9 * r, 2 * r)).toBeLessThan(0);
    // On the diagonals the edge comes in to about a third of the points' reach.
    const d = 0.34 * r;
    expect(starEdge(d * 0.95, d * 0.95, 2 * r)).toBeLessThan(0);
    expect(starEdge(d * 1.05, d * 1.05, 2 * r)).toBeGreaterThan(0);
    expect(starEdge(0.5 * r, 0.5 * r, 2 * r)).toBeGreaterThan(0);
  });

  it("looks the same turned a quarter round", () => {
    for (const [x, y] of [
      [0.2, 0.5],
      [0.7, 0.1],
      [0.3, 0.3],
    ]) {
      expect(starEdge(x, y, 2)).toBeCloseTo(starEdge(-y, x, 2));
    }
  });

  it("stands in a share of the patches, in its own patch, of a size in range", () => {
    const found = starsIn(stars, -180, 180, 0, 60);
    // Rows of 6 degrees up to 60, patches about 6 wide: half of them hold a star.
    let patches = 0;
    for (let row = 0; row < 10; row++) {
      patches += Math.floor((360 * Math.cos(((row + 0.5) * 6 * Math.PI) / 180)) / 6);
    }
    expect(found.length / patches).toBeGreaterThan(0.4);
    expect(found.length / patches).toBeLessThan(0.6);
    for (const s of found) {
      expect(s.size).toBeGreaterThanOrEqual(0.3);
      expect(s.size).toBeLessThanOrEqual(0.8);
      expect(starIn(stars, s.az, s.up)).toEqual(s);
      expect(starEdgeAt(stars, s.az, s.up)).toBeLessThan(0);
    }
    // Most are small.
    const small = found.filter((s) => s.size < 0.55).length;
    expect(small / found.length).toBeGreaterThan(0.6);
  });

  it("is placed by a chance number that is always the same", () => {
    expect(skyHash(3, 4)).toBe(skyHash(3, 4));
    expect(skyHash(3, 4)).not.toBe(skyHash(4, 3));
    const many = Array.from({ length: 2000 }, (_, i) => skyHash(i % 50, Math.floor(i / 50)));
    for (const h of many) {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
    const mean = many.reduce((a, b) => a + b, 0) / many.length;
    expect(mean).toBeGreaterThan(0.45);
    expect(mean).toBeLessThan(0.55);
  });
});

describe("a cloud", () => {
  /** Width and height of the cloud's inside, and its lowest edge across its middle. */
  function box(width: number) {
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    const step = width / 200;
    for (let x = -width; x <= width; x += step) {
      for (let y = -width; y <= width; y += step) {
        if (cloudEdge(x, y, width) >= 0) continue;
        [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      }
    }
    return { wide: x1 - x0, tall: y1 - y0, bottom: y0 };
  }

  it("is as wide as its size and about a third as tall: small and flat", () => {
    const { wide, tall } = box(2);
    expect(wide).toBeGreaterThan(1.85);
    expect(wide).toBeLessThan(2.05);
    expect(tall / wide).toBeGreaterThan(0.28);
    expect(tall / wide).toBeLessThan(0.4);
  });

  it("is flat underneath and puffed up on top", () => {
    const { bottom } = box(2);
    // Across its middle half the underside is one straight line.
    for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) {
      expect(cloudEdge(x, bottom + 0.01, 2)).toBeLessThan(0);
      expect(cloudEdge(x, bottom - 0.01, 2)).toBeGreaterThan(0);
    }
    // The left puff stands higher than the base's ends.
    expect(cloudEdge(-0.24, 0.4, 2)).toBeLessThan(0);
    expect(cloudEdge(-0.9, 0.22, 2)).toBeGreaterThan(0);
  });

  it("stands one to a slice round the sky, in its band, and drifts round", () => {
    const now = cloudsAt(clouds);
    expect(now).toHaveLength(10);
    now.forEach((c, k) => {
      expect(c.up).toBeGreaterThanOrEqual(6);
      expect(c.up).toBeLessThanOrEqual(12);
      expect(c.width).toBeGreaterThanOrEqual(1);
      expect(c.width).toBeLessThanOrEqual(3);
      // In the middle half of its slice of 36 degrees.
      const slice = k * 36 - 180;
      expect(c.az).toBeGreaterThanOrEqual(slice + 9);
      expect(c.az).toBeLessThanOrEqual(slice + 27);
    });
    const later = cloudsAt(clouds, 100);
    later.forEach((c, k) => expect(((c.az - now[k].az + 540) % 360) - 180).toBeCloseTo(10));
  });
});

describe("a style's sky", () => {
  const style = (patch: Partial<SkyStyle>, dome?: ChainStyle["dome"]) =>
    ({
      units: { heightScale: 1 },
      world: {},
      shared: {},
      presets: {
        day: {
          sky: { ...sky, ...patch },
          light: {
            sun: { color: "#ffffff", intensity: 1, azimuth: 180, elevation: 40 },
            ambient: { sky: "#ffffff", ground: "#000000", intensity: 0.5 },
          },
          colors: {},
        },
      },
      ...(dome ? { chain: { ...chain, dome } } : {}),
    }) as unknown as Style;

  it("is fine with stars, a round sun and clouds", () => {
    expect(styleProblems(style({ stars, sun, clouds }, chain.dome))).toEqual([]);
  });

  it("names a sun shape it does not know, and settings out of range", () => {
    const problems = styleProblems(
      style({
        sun: { ...sun, shape: "paw" as never },
        stars: { ...stars, share: 2 },
        clouds: { ...clouds, band: [12, 6] },
      }),
    );
    expect(problems).toContain('presets.day.sky.sun.shape: "paw" is not one of round');
    expect(problems).toContain("presets.day.sky.stars.share must be in 0..1");
    expect(problems).toContain("presets.day.sky.clouds.band must be [lowest, highest]");
  });

  it("names a dome hour out of range", () => {
    const problems = styleProblems(style({}, { reach: 10, hours: [{ hour: 5, sun: 2, haze: 0 }] }));
    expect(problems).toContain("chain.dome.hours[0].sun must be in 0..1");
  });
});
