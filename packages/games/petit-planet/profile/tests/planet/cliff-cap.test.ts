// A cliff's cap (docs/look/README.md, Terrain, line 3): in Iso and Walk a raised block wears a
// thick, rounded cap of grass like a trimmed hedge. Its leaves hang over the top of the face, the
// face is in its shade under it (shot 13), and the lawn's leaves stand over the face's foot. From
// Iso its edge is a small leaf line: the cap keeps the lawn's green over its top and darkens only
// low down. Cap and lawn are one green (lawn-look.test.ts, "are one green").

import { resolveLook, sunDirection } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import {
  capCrease,
  capShade,
  capShadow,
  capUnder,
  capUniform,
  cushionProfile,
  grassShade,
  LAND_PARS,
  landTone,
} from "../../src/maps/planet/render3d/land";
import { materials } from "../../src/maps/planet/render3d/materials";
import { buildCushionChunk, geomLook } from "../../src/maps/planet/render3d/terrain";
import { gridSpec } from "../../src/maps/planet/profile";
import type { Look, Style } from "../../src/maps/planet/style";
import { blankMap, profile, stamp } from "./helpers";

const style = styleJson as unknown as Style;
const look = resolveLook(style, "midday", "spring") as Look;
const g = geomLook(look);
const hs = g.heightScale;
const land = look.terrain.land;
const C = land.cushion;
const L = land.leaves;
const T = land.tone;
const spec = gridSpec(profile);
const chunk = { cx: 2, cy: 2 }; // blocks 32..47

/** A one-level block at blocks 40, 40 (x and z 79..81) on the lawn. */
const one = buildCushionChunk(stamp(blankMap(), 40, 40, ["2"]), profile, g, spec, chunk);
const flat = buildCushionChunk(blankMap(), profile, g, spec, chunk);
/** The block's top and the lawn round it. */
const lawnY = hs;
const topY = 2 * hs;

/** A list's leaves as [x, y, z, r]. */
const leavesOf = (l: { matrices: number[] }) => {
  const out: number[][] = [];
  for (let k = 0; k < l.matrices.length; k += 16) {
    const m = l.matrices.slice(k, k + 16);
    out.push([m[12], m[13], m[14], m[0]]);
  }
  return out;
};
/** The cap's leaves along the block's south face (z = 81), clear of its corners. */
const south = leavesOf(one.leaves).filter(([x, , z]) => x > 79.6 && x < 80.4 && z > 80.5);

describe("a cliff's cap", () => {
  it("is thick: about as tall as the face left under it, as in shot 10", () => {
    // In shot 10 the cap is 134 pixels tall and the face under it 140 (brightness down a column).
    // A leaf's lobes reach about 0.85 of its quad.
    const top = Math.max(...south.map(([, y, , r]) => y + 0.85 * r));
    const low = Math.min(...south.map(([, y, , r]) => y - 0.85 * r));
    const ratio = (top - low) / (low - lawnY);
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.2);
    // The lowest leaves hang below the cushion's foot, about as far down as the shaders take the
    // cap to end (where the face's shade begins).
    expect(topY - low).toBeGreaterThan(C.depth - C.coreInset);
    expect(topY - low).toBeGreaterThan(capUnder(C, L) * 0.9);
    expect(topY - low).toBeLessThan(capUnder(C, L) * 1.05);
  });

  it("is round like a trimmed hedge: its top rounding and its tuck take its whole depth", () => {
    const crest = topY + C.coreInset;
    // The outline every centimetre.
    const { rows } = cushionProfile(C, crest - C.depth, crest, 0.01);
    // From the crest the outline turns from facing up to facing out, then under.
    const ups = rows.map((p) => p[3]);
    expect(Math.max(...ups)).toBeGreaterThan(0.99);
    expect(Math.min(...ups)).toBeLessThan(-0.9);
    // Each rounding is at most half the depth; together they leave almost no flat side.
    const flat = rows.filter((p) => p[2] > 0.999).map((p) => p[1]);
    expect(Math.max(...flat) - Math.min(...flat)).toBeLessThan(0.12 * C.depth);
    // It stands out past the face, so its leaves hang over the face's top.
    const out = Math.max(...south.map(([, , z, r]) => z + 0.85 * r)) - 81;
    expect(out).toBeGreaterThan(C.overhang);
  });

  it("keeps the lawn's green over its upper half and darkens only low down, so from Iso its edge is a small leaf line", () => {
    const p: [number, number, number] = [10, 2, 10];
    const crest = grassShade(T, landTone(T, [0, 1, 0], p, 1, 0, 1, 0));
    // The upper half: the rounding from facing up to facing out, as light as the crest.
    for (const [h, n] of [
      [1, [0, 1, 0]],
      [0.8, [0.6, 0.8, 0]],
      [0.6, [0.95, 0.3, 0]],
    ] as [number, [number, number, number]][]) {
      expect(grassShade(T, landTone(T, n, p, h, 0, 1, 0)), `${h}`).toBeGreaterThan(0.9 * crest);
    }
    // Low down, darker and darker to its foot, as in shot 10 (about 140 down to 85 in brightness).
    const side = (h: number) => grassShade(T, landTone(T, [1, 0, 0], p, h, 0, 1, 0));
    expect(side(0.3)).toBeLessThan(0.85 * crest);
    expect(side(0.3)).toBeGreaterThan(side(0.1));
    const foot = grassShade(T, landTone(T, [0.3, -0.95, 0], p, 0, 0, 1, 0));
    expect(foot / crest).toBeGreaterThan(0.45);
    expect(foot / crest).toBeLessThan(0.65);
  });
});

describe("the face under a cliff's cap", () => {
  const sun = sunDirection(200, 60);
  // The south face (facing +z) at noon, the sun in front of it.
  const facing = sun[2];
  const up = sun[1];

  it("is in the cap's shade just under it: part of the sun gone, and some of the fill", () => {
    const S = C.shade!;
    expect(S).toBeDefined();
    const [sunK, fillK] = capShade(C, 0.02, facing, up);
    expect(sunK).toBeCloseTo(1 - S.sun, 1);
    expect(fillK).toBeLessThan(1 - 0.8 * S.fill);
    // Leaves let light through: some sun reaches the face even there (shot 13 keeps its salmon).
    expect(sunK).toBeGreaterThan(0.3);
    // Further down the face is in the open: all its sun and its fill.
    expect(capShade(C, 1.2, facing, up)).toEqual([1, 1]);
  });

  it("the cap's shadow reaches as far down as the sun is high over its overhang, softly", () => {
    const reach = (C.overhang * up) / facing;
    expect(capShadow(C.overhang, reach * 0.5, facing, up)).toBeGreaterThan(0.9);
    expect(capShadow(C.overhang, reach * 2, facing, up)).toBeLessThan(0.1);
    // A low sun casts a short shadow, a high one a long one.
    const low = sunDirection(200, 20);
    expect(capShadow(C.overhang, reach, low[2], low[1])).toBeLessThan(
      capShadow(C.overhang, reach, facing, up),
    );
    // A sun behind the face casts none on it, and above the cap's lowest leaves it is all shade.
    expect(capShadow(C.overhang, 0.1, -0.3, up)).toBe(0);
    expect(capShadow(C.overhang, -0.1, facing, up)).toBe(1);
    // The crease is deepest at the top and gone `width` down.
    expect(capCrease(1, 0.3, 0)).toBeCloseTo(0.7);
    expect(capCrease(1, 0.3, 1)).toBe(1);
  });

  it("the face shader takes the cap from the look, with the same shadow and crease", () => {
    const m = materials(look, { flat: false, layers: {} }, 1).terrain;
    expect(m.uniforms?.uCap).toEqual(capUniform(C, L));
    expect(m.uniforms?.uHazeDepth).toBe(capUnder(C, L));
    for (const line of [
      "float reach = over * up / facing;",
      "float soft = 0.04 + 0.2 * reach;",
      "return 1.0 - smoothstep(-soft, soft, below - reach * (1.0 + 0.25 * wave));",
      "return 1.0 - strength * k * k;",
    ]) {
      expect(LAND_PARS).toContain(line);
    }
  });
});

describe("the lawn's leaves at a cliff's foot", () => {
  /** The tufts just off the block's south face (z = 81), clear of its corners. */
  const foot = (f: typeof one) =>
    leavesOf(f.tufts).filter(
      ([x, y, z]) => x > 79.3 && x < 80.7 && z > 81 && z < 81.7 && y < lawnY + 0.5,
    );

  it("stand over the face's foot from Walk and from Iso: no straight line where face meets lawn", () => {
    const rows = foot(one).length - foot(flat).length;
    expect(rows).toBeGreaterThan(L.foot.length * Math.floor(1.4 / L.topSpacing) - 3);
    // How far up the face a row's leaves reach on screen, as a share of a lawn leaf: a leaf faces
    // the camera, leaning back by the camera's pitch, its lobes about 0.75 of its quad.
    for (const pitch of [style.world.camera!.walk!.pitch, 35]) {
      const p = (pitch * Math.PI) / 180;
      const r = 0.75 * (L.lawnSize / 2);
      const over = L.foot.map(([out, dy]) => {
        const back = out - r * Math.sin(p);
        // Behind the face the leaf is hidden: what shows reaches up to where it meets the face.
        return back >= 0 ? dy * Math.cos(p) + r - out * Math.sin(p) : dy + out / Math.tan(p);
      });
      // The row nearest the face reaches well up it, the next ones less, none below the line.
      expect(Math.max(...over), `${pitch}`).toBeGreaterThan(0.3);
      expect(Math.min(...over), `${pitch}`).toBeGreaterThan(0);
    }
  });

  it("vary in height along the foot, so the line they draw is broken", () => {
    const tops = foot(one).map(([, y, , r]) => y + r);
    const spread = Math.max(...tops) - Math.min(...tops);
    expect(spread).toBeGreaterThan(0.1);
  });
});
