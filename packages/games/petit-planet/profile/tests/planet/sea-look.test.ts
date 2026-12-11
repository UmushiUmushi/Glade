// The sea round the island and its shore (docs/look/README.md, The sea and the shore): a soft
// band of wet sand, the water's edge in one colour on both sides of the map's edge, a thin wavy
// line of lacy foam out on the water, a light band of shallow water turning deeper blue further
// out, soft lighter patches close in, and in Iso the sea fading into the backdrop of the hour. The
// rules in sea-look.ts as plain numbers, and the shaders' twins of them. The same sea as drawn:
// packages/testkit/three/flat-iso.browser.test.ts ("Iso stands the island on a soft backdrop").

import { mergeStyle, resolveLook, styleProblems } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { ISLAND_COAST, materials } from "../../src/maps/planet/render3d/materials";
import {
  coastDistance,
  foam,
  foamLace,
  patchesShow,
  SEA_PARS,
  seaNoise,
  seaPatch,
  seaUniform,
  shoreShares,
  waterline,
  wetEdge,
} from "../../src/maps/planet/render3d/sea-look";
import { planet } from "../../src";
import { profile } from "../../src/maps/planet/data";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const look = resolveLook(style, "midday", "spring") as Look;
const S = look.sea;
const wetWidth = look.terrain.sand.wetWidth;
const [W, H, UNIT] = ISLAND_COAST;
const HOURS = ["morning", "midday", "afternoon", "night"] as const;
const SEASONS = ["spring", "winter"] as const;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luma = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hue = (hex: string) => {
  const [r, g, b] = rgb(hex);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  if (max === min) return 0;
  if (max === g) return 60 * ((b - r) / (max - min)) + 120;
  if (max === r) return (60 * ((g - b) / (max - min)) + 360) % 360;
  return 60 * ((r - g) / (max - min)) + 240;
};
const chroma = (hex: string) => Math.max(...rgb(hex)) - Math.min(...rgb(hex));

/** Points along the whole map's edge, every `step` 3D units, with the way out to sea. */
function aroundTheEdge(step: number): { x: number; z: number; out: [number, number] }[] {
  const at: { x: number; z: number; out: [number, number] }[] = [];
  for (let x = 0; x <= W; x += step) at.push({ x, z: 0, out: [0, -1] }, { x, z: H, out: [0, 1] });
  for (let z = 0; z <= H; z += step) at.push({ x: 0, z, out: [-1, 0] }, { x: W, z, out: [1, 0] });
  return at;
}

describe("the sea round the island", () => {
  it("has a light band of shallow water round the coast, deeper blue further out, at every hour", () => {
    for (const season of SEASONS)
      for (const hour of HOURS) {
        const c = (resolveLook(style, hour, season) as Look).colors;
        const deep = c.sea ?? c.water;
        // Light and clear by the coast, a deeper blue further out: never one flat colour.
        expect(luma(c.seaShallow) - luma(deep), `${hour} ${season}`).toBeGreaterThan(40);
        for (const h of [c.seaShallow, deep]) {
          expect(hue(h)).toBeGreaterThan(175);
          expect(hue(h)).toBeLessThan(215);
        }
      }
    // All shallow for the first tiles out, turning deep by shallow[1] and deep all the way past.
    expect(S.shallow[0]).toBeGreaterThanOrEqual(2);
    let last = 0;
    for (let d = 0; d <= 40; d += 0.25) {
      const deep = shoreShares(S, d, wetWidth, 0.5).deep;
      expect(deep).toBeGreaterThanOrEqual(last);
      if (d <= S.shallow[0]) expect(deep).toBe(0);
      if (d >= S.shallow[1]) expect(deep).toBe(1);
      last = deep;
    }
  });

  it("fades into the backdrop only past the deep water, never close to the coast", () => {
    expect(S.fade[0]).toBeGreaterThanOrEqual(S.shallow[1]);
    for (let d = -2; d <= 120; d += 0.5) {
      const { backdrop } = shoreShares(S, d, wetWidth, 0.5);
      if (d <= S.fade[0]) expect(backdrop).toBe(0);
      if (d >= S.fade[1]) expect(backdrop).toBe(1);
    }
    // The sea reaches past where it has faded whole (render3d seaPlane: twice the map's
    // diagonal from its middle), so its rim never shows.
    expect(Math.hypot(W, H) * 2 - Math.hypot(W, H) / 2).toBeGreaterThan(S.fade[1] * UNIT);
  });

  it("measures out from the map's edge in tiles: in on the beach, out at sea, round at the corners", () => {
    expect(coastDistance(W / 2, H / 2, W, H, UNIT)).toBeCloseTo(-H / 2 / UNIT, 9);
    expect(coastDistance(W / 2, 0, W, H, UNIT)).toBeCloseTo(0, 9);
    expect(coastDistance(W / 2, -10, W, H, UNIT)).toBeCloseTo(5, 9);
    expect(coastDistance(W + 6, H + 8, W, H, UNIT)).toBeCloseTo(5, 9);
    expect(coastDistance(W - 2, 4, W, H, UNIT)).toBeCloseTo(-1, 9);
  });
});

describe("the shore", () => {
  it("meets the beach in one colour at the map's edge, so no straight line shows where the sand ends", () => {
    for (const wet of [0, 0.3, 0.7, 1]) {
      const sand = shoreShares(S, -1e-9, wetWidth, wet);
      const sea = shoreShares(S, 0, wetWidth, wet);
      // On both sides all of the water's edge colour, and the sand under it wet.
      expect(sand.edge).toBeCloseTo(1, 6);
      expect(sea.edge).toBe(1);
      expect(sand.wet).toBe(1);
      // It is the beach's colour again `in` tiles in, and the water's `reach` tiles out.
      expect(shoreShares(S, -S.edge.in, wetWidth, wet).edge).toBe(0);
      expect(shoreShares(S, S.edge.reach, wetWidth, wet).edge).toBe(0);
    }
    // The water's edge is the wet sand with the shallow water's colour over it: between the two.
    expect(S.edge.share).toBeGreaterThan(0.3);
    expect(S.edge.share).toBeLessThan(0.9);
  });

  it("has a thin line of foam out on the water, which waves along the beach and never touches the sand", () => {
    expect(S.foam.width).toBeLessThanOrEqual(0.3);
    const lines = aroundTheEdge(0.25).map(({ x, z }) => waterline(S, x, z, UNIT));
    const [near, far] = [Math.min(...lines), Math.max(...lines)];
    expect(near - S.foam.width / 2).toBeGreaterThan(0);
    expect(far + S.foam.width / 2).toBeLessThan(S.edge.reach);
    // It waves: in and out by most of its wobble along the beach, not a ruled line.
    expect(far - near).toBeGreaterThan(S.foam.wobble);
    // Whole on its line close in where the lace holds; none a half width either side.
    expect(foam(S, 0.4, 0.4, 1, 0.005)).toBeCloseTo(1, 6);
    expect(foam(S, 0.4 + S.foam.width / 2, 0.4, 1, 0.005)).toBe(0);
    expect(foam(S, 0.4 - S.foam.width / 2, 0.4, 1, 0.005)).toBe(0);
  });

  it("breaks the foam into lace close in, and draws it as an even line at least a pixel across from far", () => {
    // Close in (a pixel a two-hundredth of a tile): a thread where the lace is low, whole where
    // it holds.
    const off = S.foam.width / 4;
    expect(foam(S, 0.4 + off, 0.4, 0, 0.005)).toBe(0);
    expect(foam(S, 0.4 + off, 0.4, 1, 0.005)).toBeGreaterThan(0.5);
    expect(foam(S, 0.4, 0.4, 0, 0.005)).toBeGreaterThan(0.5);
    // The lace varies along the beach, so the line has gaps here and there.
    const lace = aroundTheEdge(0.1).map(({ x, z }) => foamLace(S, x, z, UNIT));
    expect(Math.min(...lace)).toBeLessThan(0.2);
    expect(Math.max(...lace)).toBeGreaterThan(0.8);
    // From far (a pixel a fifth of a tile, Fit): the same faint line whatever the lace, and it
    // reaches three quarters of a pixel either side of its line, so it never flickers.
    const px = 0.2;
    expect(foam(S, 0.4, 0.4, 0, px)).toBeCloseTo(foam(S, 0.4, 0.4, 1, px), 9);
    expect(foam(S, 0.4, 0.4, 0, px)).toBeGreaterThan(0.1);
    expect(foam(S, 0.4 + 0.5 * px, 0.4, 0, px)).toBeGreaterThan(0);
  });

  it("has a soft band of wet sand behind the water's edge, its edge to the dry sand waving along the beach", () => {
    const depthAt = (x: number, z: number) => {
      const wet = wetEdge(S, x, z, UNIT);
      for (let d = 0; d > -10; d -= 0.01) if (shoreShares(S, d, wetWidth, wet).wet < 0.5) return -d;
      return Infinity;
    };
    const depths = aroundTheEdge(1).map(({ x, z }) => depthAt(x, z));
    // About wetWidth tiles deep, more here and less there.
    expect(Math.min(...depths)).toBeGreaterThan(0.2);
    expect(Math.max(...depths)).toBeLessThan(wetWidth * (1 + S.wet.wobble));
    expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.3);
    // Dry past the band, whatever its wobble.
    expect(shoreShares(S, -wetWidth * (1 + S.wet.wobble), wetWidth, 1).wet).toBe(0);
  });
});

describe("close in and far off", () => {
  it("shows soft lighter patches on the sea close in, and none from far", () => {
    expect(patchesShow(S, S.patches.fine[0])).toBe(1);
    expect(patchesShow(S, S.patches.fine[1])).toBe(0);
    // A pixel at Fit spans a fifth of a tile or so: no patches there.
    expect(S.patches.fine[1]).toBeLessThan(0.15);
    const all: number[] = [];
    for (let x = -40; x < 40; x += 0.5)
      for (let z = -40; z < 0; z += 0.5) all.push(seaPatch(S, x, z, 0));
    expect(Math.max(...all)).toBeLessThanOrEqual(1);
    const lit = all.filter((v) => v > 0.05).length / all.length;
    expect(lit).toBeGreaterThan(0.05);
    expect(lit).toBeLessThan(0.6);
  });

  it("has no jumps: its noise is smooth, 0 to 1, west and north of the map too", () => {
    let worst = 0;
    for (let x = -30; x < 30; x += 0.01) {
      const [a, b] = [seaNoise(x, -12.3, 41), seaNoise(x + 0.01, -12.3, 41)];
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      worst = Math.max(worst, Math.abs(b - a));
    }
    expect(worst).toBeLessThan(0.02);
  });
});

describe("the hours", () => {
  it("gives every hour a soft backdrop: pale and calm by day, dark at night", () => {
    for (const hour of HOURS) {
      const b = resolveLook(style, hour).sky.backdrop;
      expect(b, hour).toMatch(/^#[0-9a-f]{6}$/);
      if (hour === "night") expect(luma(b!)).toBeLessThan(80);
      else {
        expect(luma(b!), hour).toBeGreaterThan(200);
        expect(chroma(b!), hour).toBeLessThan(50);
      }
    }
  });

  it("the game's schema keeps the foam out on the water and the shallow band before the deep", () => {
    const bad = mergeStyle(style, {
      shared: { sea: { foam: { at: 0.1 }, fade: [4, 70] } },
    });
    const problems = styleProblems(bad as never, planet.style);
    expect(problems.some((p) => p.includes("keeps its foam out on the water"))).toBe(true);
    expect(problems.some((p) => p.includes("is deep blue before it fades"))).toBe(true);
    expect(styleProblems(style as never, planet.style)).toEqual([]);
  });
});

describe("the shaders' twins", () => {
  it("take the sea's numbers in the order the GLSL reads them", () => {
    const u = seaUniform(S, wetWidth);
    expect(SEA_PARS).toContain(`uniform float uSea[${u.length}];`);
    expect(u.slice(0, 4)).toEqual([...S.shallow, ...S.fade]);
    expect(u.slice(4, 9)).toEqual([
      S.foam.at,
      S.foam.width,
      S.foam.wobble,
      S.foam.size,
      S.foam.lace,
    ]);
    expect(u.slice(9, 12)).toEqual([S.edge.share, S.edge.in, S.edge.reach]);
    expect(u.slice(12, 14)).toEqual([S.wet.wobble, wetWidth]);
    expect(u.slice(14)).toEqual(S.patches.fine);
    // The noises' seeds and the offset that keeps hashed cells above 0.
    for (const seed of [41, 42, 43]) expect(SEA_PARS).toContain(`, ${seed})`);
    expect(SEA_PARS).toContain("+ 4096");
  });

  it("give the sea and the beach's sand the same coast and the same numbers", () => {
    const m = materials(look, { flat: false, layers: {} }, 0);
    for (const key of ["terrain", "sea"]) {
      const u = m[key].uniforms!;
      expect(u.uSea, key).toEqual(seaUniform(S, wetWidth));
      expect(u.uCoast, key).toEqual(ISLAND_COAST);
      expect(u.uSeaShallow, key).toBe(look.colors.seaShallow);
    }
    // The coast is the island's own edge: its tiles, two 3D units each.
    expect(ISLAND_COAST).toEqual([profile.major.w * 2, profile.major.h * 2, 2]);
    for (const p of ["gladeShore", "gladeFoamAt", "gladeSeaPatches"])
      expect(m.sea.fragmentPatches!.flat().join("\n")).toContain(p);
  });
});
