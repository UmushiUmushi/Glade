// Water (docs/look/README.md, Water; line 9 of What good terrain looks like): green and
// see-through, with soft round lighter patches and no lines; darker seen from low down; what lies
// under the surface fades into the deep colour. The rules in water-look.ts as plain numbers, and
// the shaders' twins of them. The same water as drawn: packages/testkit/three/water.browser.test.ts.

import { resolveLook, styleProblems } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { materials } from "../../src/maps/planet/render3d/materials";
import {
  lowUniform,
  patchUniform,
  toBed,
  UNDER_PARS,
  underLight,
  underUniform,
  underWater,
  WATER_PARS,
  waterCover,
  waterLow,
  waterPatch,
} from "../../src/maps/planet/render3d/water-look";
import { planet } from "../../src";
import type { Look, Style } from "../../src/maps/planet/style";

const style = styleJson as unknown as Style;
const look = resolveLook(style, "midday", "spring") as Look;
const W = look.water;
const P = W.patches;

/** The patches over a square `n` units across from (x0, z0), every `step`. */
function field(x0: number, z0: number, n: number, step: number, t = 0, p = P): number[][] {
  const rows: number[][] = [];
  for (let j = 0; j * step <= n; j++) {
    const row: number[] = [];
    for (let i = 0; i * step <= n; i++) row.push(waterPatch(p, x0 + i * step, z0 + j * step, t));
    rows.push(row);
  }
  return rows;
}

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

describe("the patches on water", () => {
  const f = field(3, 7, 12, 0.02);
  const all = f.flat();

  it("lie here and there, at most a full patch", () => {
    expect(all.reduce((a, b) => Math.min(a, b))).toBe(0);
    expect(all.reduce((a, b) => Math.max(a, b))).toBeLessThanOrEqual(1);
    const covered = all.filter((v) => v > 0).length / all.length;
    expect(covered).toBeGreaterThan(0.1);
    expect(covered).toBeLessThan(0.7);
  });

  it("are soft: no edge is steeper than a rim `soft` of the smallest patch wide", () => {
    // A smoothstep is at most 1.5 times as steep as a straight ramp over its width.
    const most = 1.5 / (P.soft * P.radius[0]);
    let steepest = 0;
    for (let j = 1; j < f.length; j++) {
      for (let i = 1; i < f[j].length; i++) {
        steepest = Math.max(
          steepest,
          Math.abs(f[j][i] - f[j][i - 1]) / 0.02,
          Math.abs(f[j][i] - f[j - 1][i]) / 0.02,
        );
      }
    }
    expect(steepest).toBeGreaterThan(most / 3);
    expect(steepest).toBeLessThan(most * 1.05);
  });

  it("are round: the strongest one falls to half as far out every way", () => {
    let [bi, bj] = [0, 0];
    f.forEach((row, j) =>
      row.forEach((v, i) => {
        if (v > f[bj][bi]) [bi, bj] = [i, j];
      }),
    );
    // Its middle: the middle of where it is all but full (itself only: another patch as strong
    // may lie further off).
    const top = f[bj][bi];
    const reach = P.radius[1] / 0.02;
    const near: [number, number][] = [];
    f.forEach((row, j) =>
      row.forEach(
        (v, i) => v > top * 0.999 && Math.hypot(i - bi, j - bj) < reach && near.push([i, j]),
      ),
    );
    const cx = 3 + (near.reduce((s, [i]) => s + i, 0) / near.length) * 0.02;
    const cz = 7 + (near.reduce((s, [, j]) => s + j, 0) / near.length) * 0.02;
    const half = (a: number) => {
      let r = 0;
      while (waterPatch(P, cx + r * Math.cos(a), cz + r * Math.sin(a), 0) > top / 2) r += 0.002;
      return r;
    };
    const rs = Array.from({ length: 8 }, (_, k) => half((k * Math.PI) / 4));
    expect(Math.max(...rs) - Math.min(...rs)).toBeLessThan(0.03);
    expect(Math.min(...rs)).toBeGreaterThan(P.radius[0] * 0.3);
  });

  it("none where share is 0; still where drift is 0, drifting slowly otherwise", () => {
    expect(Math.max(...field(3, 7, 6, 0.1, 0, { ...P, share: 0 }).flat())).toBe(0);
    const still = { ...P, drift: 0 };
    expect(field(3, 7, 6, 0.1, 50, still)).toEqual(field(3, 7, 6, 0.1, 0, still));
    expect(field(3, 7, 6, 0.1, 50)).not.toEqual(field(3, 7, 6, 0.1, 0));
    expect(P.drift).toBeLessThan(0.1);
  });

  it("a patch is lighter: the water covers more of its darker bed there", () => {
    expect(waterCover(W, 0)).toBe(W.opacity);
    expect(waterCover(W, P.strength)).toBeCloseTo(W.opacity + (1 - W.opacity) * P.strength);
    expect(waterCover(W, 1)).toBe(1);
    for (const preset of Object.keys(style.presets)) {
      const c = (resolveLook(style, preset, "spring") as Look).colors;
      expect(luma(c.water), preset).toBeGreaterThan(luma(c.bed ?? c.water) * 1.1);
    }
  });
});

describe("seeing into water", () => {
  it("from above one sees in: from shot 8's height and from shot 4's", () => {
    const up = (pitch: number) => Math.sin((pitch * Math.PI) / 180);
    expect(waterLow(W, up(59))).toBe(0);
    expect(waterLow(W, up(38))).toBe(0);
    // From low down it is the deep colour, and no more see-through.
    expect(waterLow(W, 0)).toBe(1);
    expect(waterLow(W, up(5))).toBe(1);
    let last = 1;
    for (let u = 0; u <= 1; u += 0.05) {
      expect(waterLow(W, u)).toBeLessThanOrEqual(last);
      last = waterLow(W, u);
    }
  });

  it("what lies under the surface fades into the deep colour by its depth", () => {
    expect(underWater(W, -0.5)).toBe(0);
    expect(underWater(W, 0)).toBe(0);
    expect(underWater(W, W.clear)).toBeCloseTo(1 - Math.exp(-1));
    expect(underWater(W, 10 * W.clear)).toBeGreaterThan(0.99);
    expect(underWater(W, 0.1)).toBeLessThan(underWater(W, 0.2));
  });

  it("and a wall under water into the bed's colour toward its foot, so it meets the bed softly", () => {
    expect(toBed(W, 0)).toBe(1);
    expect(toBed(W, W.foot)).toBe(0);
    expect(toBed(W, W.foot / 2)).toBeCloseTo(0.5);
    // Not so far up that the dark under a pit's wall is gone (a level is 1.65 units).
    expect(W.foot).toBeLessThan(look.units.heightScale / 2);
  });

  it("a wall under water is lit as the bed is, the deeper the more, wholly at its foot", () => {
    // Above the surface: its own light. At its foot: the bed's, whatever its depth.
    expect(underLight(W, -0.2, 2)).toBe(0);
    expect(underLight(W, 0.3, 0)).toBe(1);
    expect(underLight(W, 0.05, 0)).toBe(1);
    // In between: as much as the deep colour covers it, so the light turns where the colour does.
    expect(underLight(W, W.clear, 1)).toBeCloseTo(underWater(W, W.clear));
    let last = 0;
    for (let d = 0; d <= 1; d += 0.05) {
      expect(underLight(W, d, 2)).toBeGreaterThanOrEqual(last);
      last = underLight(W, d, 2);
    }
  });
});

describe("the water's look as drawn needs little of its own colour", () => {
  // Colours add as light (linear values): the water's own colour over its deep colour, from above.
  const lin = (hex: string) =>
    rgb(hex).map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  const srgb = (l: number) => 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
  const over = (a: number) => {
    const [w, d] = [lin(look.colors.water), lin(look.colors.deep)];
    return w.map((v, k) => srgb(a * v + (1 - a) * d[k]));
  };

  it("so the band under a pit's face stays dark and slate, as in shot 8, not mid-green", () => {
    const [r, g, b] = over(W.opacity);
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeLessThan(80);
    expect(g - r).toBeLessThan(15);
    expect(b).toBeGreaterThan(r - 5);
    // A fifth of its own colour, as the water had before, turned it mid-green.
    const [r5, g5] = over(0.2);
    expect(g5 - r5).toBeGreaterThan(20);
  });
});

describe("the water's colours", () => {
  for (const preset of Object.keys(style.presets)) {
    it(`${preset}: water and bed green, the deep colour dark and not black`, () => {
      const c = (resolveLook(style, preset, "spring") as Look).colors;
      for (const k of [c.water, c.bed ?? c.water]) {
        expect(hue(k), k).toBeGreaterThan(90);
        expect(hue(k), k).toBeLessThan(130);
      }
      expect(luma(c.deep)).toBeLessThan(luma(c.bed ?? c.water) * 0.5);
      expect(luma(c.deep)).toBeGreaterThan(25);
    });
  }
});

describe("the look's water numbers", () => {
  const parse = (water: object) =>
    styleProblems({ ...style, shared: { ...style.shared, water } } as never, planet.style)
      .length === 0;
  it("keep a patch in its cell and the low view's heights in order", () => {
    expect(parse(style.shared.water)).toBe(true);
    const w = style.shared.water;
    expect(parse({ ...w, patches: { ...w.patches, radius: [0.2, 0.9 * w.patches.size] } })).toBe(
      false,
    );
    expect(parse({ ...w, patches: { ...w.patches, radius: [0.5, 0.3] } })).toBe(false);
    expect(parse({ ...w, low: [0.6, 0.3] })).toBe(false);
    expect(parse({ ...w, opacity: 1.5 })).toBe(false);
  });
});

describe("the shaders", () => {
  const m = materials(look, { flat: false, layers: {} }, 1);

  it("the water's take the patches, the low view and the deep colour from the look", () => {
    expect(m.water.uniforms?.uPatch).toEqual(patchUniform(P));
    expect(m.water.uniforms?.uLow).toEqual(lowUniform(W));
    expect(m.water.uniforms?.uDeep).toBe(look.colors.deep);
    expect(patchUniform(P)).toHaveLength(7);
    expect(WATER_PARS).toContain("uniform float uPatch[7];");
  });

  it("the water's patches and low view are water-look.ts's", () => {
    for (const line of [
      "if (hashI(cx, cz, 35) >= uPatch[2]) continue;",
      "float r = (uPatch[3] + (uPatch[4] - uPatch[3]) * hashI(cx, cz, 33)) / uPatch[1];",
      "vec2 o = vec2(float(cx), float(cz)) + vec2(hashI(cx, cz, 31), hashI(cx, cz, 32));",
      "float k = (1.0 - smoothstep(1.0 - uPatch[5], 1.0, d)) * (0.4 + 0.6 * hashI(cx, cz, 34));",
      "return 1.0 - smoothstep(uLow[0], uLow[1], up);",
    ]) {
      expect(WATER_PARS).toContain(line);
    }
  });

  it("the water draws patches as cover and the deep colour from low down, and no lines", () => {
    const src = String(m.water.fragmentShader);
    for (const line of [
      "float lift = gladeWaterPatch(vWorld.xz, uTime) * uPatch[0];",
      "a = mix(a, 1.0, lift);",
      "col = mix(col, uDeep, low);",
      "a = mix(a, 1.0, low);",
    ]) {
      expect(src).toContain(line);
    }
    // The net of light lines and the glints are gone.
    for (const gone of ["uCaustics", "uStamp", "caustic", "glint"]) expect(src).not.toContain(gone);
  });

  it("the land's fades a face under water into the deep colour, then the bed's", () => {
    expect(m.terrain.uniforms?.uUnder).toEqual(underUniform(W));
    expect(m.terrain.uniforms?.uWaterDeep).toBe(look.colors.deep);
    for (const line of [
      "return depth <= 0.0 ? 0.0 : 1.0 - exp(-depth / max(uUnder[0], 1e-6));",
      "return 1.0 - smoothstep(0.0, uUnder[1], above);",
    ]) {
      expect(UNDER_PARS).toContain(line);
    }
  });

  it("the land's lights a face under water as the bed, as much as underLight says", () => {
    expect(UNDER_PARS).toContain(
      "float gladeUnderLight(float depth, float above) { return max(gladeUnderWater(depth), gladeToBed(above)); }",
    );
    const fragment = m.terrain.fragmentPatches?.map(([, code]) => code).join("\n") ?? "";
    for (const line of [
      "gladeUnder = gladeUnderLight(vEdge.z - vWorld.y, vShore);",
      "vec3 gladeAsBed = gladeBaseOf(gladeToLinear(gladeDay)) * gladeLight(vec3(0.0, 1.0, 0.0), vGladeWorld, 0.0, 1.0);",
      "outgoingLight = gladeHazed(mix(gladeLitHere, gladeAsBed, gladeUnder), vGladeWorld);",
    ]) {
      expect(fragment).toContain(line);
    }
  });
});
