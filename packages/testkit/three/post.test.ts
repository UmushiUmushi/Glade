// Post-processing decisions for a look (grading, focus, the sky undone against the grade), and
// what a look lit by the light chain gets instead: its glow, its tone curve and nothing after it.
// Checked against Petit Planet's style, which has the chain, and the fixture's, which has none.

import { board } from "@glade/fixture-profile";
import type { Style } from "@glade/petit-planet-profile";
import styleJson from "@glade/petit-planet-profile/look/planet.json" with { type: "json" };
import {
  hexLight,
  mergeStyle,
  resolveLook,
  resolveLookAt,
  styleProblems as coreProblems,
  toneCurve,
  type LightStyle,
} from "@glade/render";
import { describe, expect, it } from "vitest";
import {
  focusing,
  grading,
  needsPost,
  postFor,
  postOf,
  shown,
  ungraded,
} from "../../three/src/post";

const style = styleJson as unknown as Style;

describe("post-processing", () => {
  it("a grade that changes nothing is no grade", async () => {
    expect(grading(undefined)).toBe(false);
    expect(grading({ gain: "#FFFFFF", lift: "#000000", tint: [1, 1, 1] })).toBe(false);
    expect(grading({ tint: [0.4, 0.8, 1.4] })).toBe(true);
    expect(needsPost({ glow: null, grade: null })).toBe(false);
    expect(needsPost({ glow: null, grade: { saturation: 1.1 } })).toBe(true);
  });

  it("a focus is checked; the fixture asks for none", async () => {
    expect(focusing({ blur: 0, start: 1, end: 2 })).toBe(false);
    expect(needsPost({ glow: null, grade: null, focus: { blur: 4, start: 1, end: 2 } })).toBe(true);
    for (const p of Object.values(board.style.defaults.presets)) {
      expect(p.light.focus).toBeUndefined();
    }
    const bad = mergeStyle(style, {
      presets: { midday: { light: { focus: { blur: -1, start: 1, end: 2 } } } },
    });
    expect(coreProblems(bad as never)).toEqual([
      "presets.midday.light.focus needs blur, start and end as numbers >= 0",
    ]);
    const badTint = mergeStyle(style, {
      presets: { night: { light: { grade: { tint: [1, 2] } } } },
    });
    expect(coreProblems(badTint as never)).toEqual([
      "presets.night.light.grade.tint needs three numbers >= 0",
    ]);
  });

  it("a look with a focus softens the distance in Walk only", async () => {
    const post = {
      glow: null,
      grade: { saturation: 1.1 },
      focus: { blur: 6, start: 1.5, end: 4 },
    };
    expect(postFor(post, true)).toEqual(post);
    expect(postFor(post, false).focus).toBeNull();
    expect(postFor(post, false).grade).toEqual(post.grade);
  });

  it("a look lit by the chain ends with its glow and its tone curve, at every hour", async () => {
    // docs/look/README.md, The chain: nothing changes colour after the tone curve, and nothing is
    // blurred by distance, in Iso or in Walk.
    for (const season of ["spring", "winter"]) {
      for (const hour of [0, 6, 7, 9.5, 12, 16.5, 18, 21]) {
        const look = resolveLookAt(style, hour, season);
        const post = postOf(look.light);
        expect(post.tone, `${season} ${hour}`).toEqual([1.3, 0.05, 0.5, 0.15]);
        expect(post.grade, `${season} ${hour}`).toBeNull();
        expect(post.focus, `${season} ${hour}`).toBeNull();
        expect(post.glow, `${season} ${hour}`).toEqual(look.light.chain?.glow);
        expect(needsPost(post)).toBe(true);
        // Walk or not, the same: there is no focus to keep.
        expect(postFor(post, true)).toEqual(post);
        expect(postFor(post, false)).toEqual(post);
      }
    }
  });

  it("whatever its stops say: a grade or a focus written beside a chain is not used", async () => {
    const light: LightStyle = {
      ...resolveLook(style, "midday").light,
      grade: { saturation: 1.3, tint: [0.4, 0.8, 1.4] },
      focus: { blur: 6, start: 1.5, end: 4 },
      glow: { strength: 2, radius: 1, threshold: 0 },
    };
    const post = postOf(light);
    expect(post.grade).toBeNull();
    expect(post.focus).toBeNull();
    expect(post.glow).toEqual(light.chain?.glow);
  });

  it("a look without a chain keeps its own post, and a flat view has none", async () => {
    const light = resolveLook(board.style.defaults).light;
    expect(light.chain).toBeUndefined();
    expect(postOf(light).tone).toBeNull();
    const graded: LightStyle = { ...light, grade: { saturation: 1.1 } };
    expect(postOf(graded).grade).toEqual({ saturation: 1.1 });
    expect(needsPost(postOf(resolveLook(style, "midday").light, true))).toBe(false);
  });

  it("the sky is undone against the tone curve, so it shows as written", async () => {
    const post = postOf(resolveLook(style, "midday").light);
    for (const hex of ["#1a6cae", "#b0d6d8", "#ffffff", "#000000", "#ffe080"]) {
      const c = shown(hex, post);
      const back = [c.r, c.g, c.b].map((x) => toneCurve(post.tone!, x));
      hexLight(hex).forEach((x, i) => expect(back[i], hex).toBeCloseTo(x, 5));
    }
    // With no post a colour is itself.
    expect(shown("#1a6cae", null).getHexString()).toBe("1a6cae");
    expect(shown("#404080", { glow: null, grade: { tint: [0.5, 1, 1] } }).getHexString()).toBe(
      "804080",
    );
  });

  it("the sky is undone against the grade, so it shows as written", async () => {
    expect(ungraded("#1a6cae", null).getHexString()).toBe("1a6cae");
    expect(ungraded("#1a6cae", { saturation: 1, contrast: 1 }).getHexString()).toBe("1a6cae");
    // lift and gain are display colors: black lifts to the lift, white scales to the gain.
    expect(ungraded("#141828", { lift: "#141828" }).getHexString()).toBe("000000");
    expect(ungraded("#e7e7e7", { gain: "#e7e7e7" }).getHexString()).toBe("ffffff");
    expect(ungraded("#808080", { contrast: 1.2 }).getHexString()).toBe("808080");
    // The tint is undone too: a sky written #404080 under a half-red tint is drawn #804080.
    expect(ungraded("#404080", { tint: [0.5, 1, 1] }).getHexString()).toBe("804080");
  });
});
