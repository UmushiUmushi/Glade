// The host's lines as data, on a made-up map: a grid's lines inside a box, the areas a box overlaps
// and the one under a point, area sides shared once, and lines laid on stepped ground in 3D (on a
// step's top, climbing beside its face, with points close enough for a curved world), laid again
// only when the ground's heights changed.

import type { Space } from "@glade/core";
import { describe, expect, it } from "vitest";
import {
  AREA_LOOK,
  areaAt,
  areaFade,
  areaSides,
  areasIn,
  DEFAULT_AREA_NAMES,
  edgeAspect,
  edgeFont,
  edgeInk,
  edgeLabelHeight,
  edgeLabels,
  labelledBox,
  placeEdgeLabels,
  rowLetters,
  drapeLine,
  drapeLines,
  gridLines,
  groundHeights,
  labelFont,
  labelSize,
  linesOf,
  rgbOf,
  sameHeights,
  segmentsOf,
  DEFAULT_AREA_LOOK,
  type DrapeOptions,
} from "../src";

/** 40 x 24 tiles: tiles, half tiles, blocks centred on tile corners, and areas of 16 x 16. */
const space: Space = {
  unit: "tile",
  bounds: { x: 0, y: 0, w: 40, h: 24 },
  grids: {
    tile: { cell: [1, 1], origin: [0, 0], size: [40, 24] },
    half: { cell: [0.5, 0.5], origin: [0, 0], size: [80, 48] },
    block: { cell: [1, 1], origin: [-0.5, -0.5], size: [41, 25] },
    area: { cell: [16, 16], origin: [0, 0], size: [3, 2] },
  },
};

describe("a grid's lines", () => {
  it("are every cell edge inside the box, both ends included", () => {
    const lines = gridLines(space, "tile", { x: 2.5, y: 3, w: 3, h: 2 });
    expect(lines.xs).toEqual([3, 4, 5]);
    expect(lines.ys).toEqual([3, 4, 5]);
    expect(lines.box).toEqual({ x: 2.5, y: 3, w: 3, h: 2 });
  });

  it("stay on the map", () => {
    const lines = gridLines(space, "tile", { x: -10, y: 20, w: 100, h: 100 });
    expect(lines.xs[0]).toBe(0);
    expect(lines.xs.at(-1)).toBe(40);
    expect(lines.ys).toEqual([20, 21, 22, 23, 24]);
    expect(lines.box).toEqual({ x: 0, y: 20, w: 40, h: 4 });
  });

  it("follow a grid that starts off the map: blocks' edges are half a tile off the tiles'", () => {
    const lines = gridLines(space, "block", space.bounds);
    expect(lines.xs.slice(0, 3)).toEqual([0.5, 1.5, 2.5]);
    expect(lines.xs.at(-1)).toBe(39.5);
    expect(lines.ys).toHaveLength(24);
  });

  it("are none off the map", () => {
    expect(gridLines(space, "tile", { x: 50, y: 0, w: 5, h: 5 })).toMatchObject({ xs: [], ys: [] });
  });

  it("become lines on the map, east–west then north–south", () => {
    const lines = linesOf(gridLines(space, "tile", { x: 0, y: 0, w: 2, h: 1 }));
    expect(lines).toEqual([
      { axis: "x", at: 0, from: 0, to: 2 },
      { axis: "x", at: 1, from: 0, to: 2 },
      { axis: "y", at: 0, from: 0, to: 1 },
      { axis: "y", at: 1, from: 0, to: 1 },
      { axis: "y", at: 2, from: 0, to: 1 },
    ]);
  });
});

describe("areas", () => {
  it("a box overlaps, row by row, the last ones clipped to the map", () => {
    const areas = areasIn(space, "area", space.bounds);
    expect(areas.map((a) => [a.column, a.row])).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ]);
    expect(areas[5].box).toEqual({ x: 32, y: 16, w: 8, h: 8 });
  });

  it("only those the box touches", () => {
    const areas = areasIn(space, "area", { x: 15, y: 15, w: 2, h: 0.5 });
    expect(areas.map((a) => [a.column, a.row])).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(areasIn(space, "area", { x: 50, y: 0, w: 1, h: 1 })).toEqual([]);
  });

  it("one under a point, and none off the map", () => {
    expect(areaAt(space, "area", { x: 20, y: 3 })).toMatchObject({ column: 1, row: 0 });
    expect(areaAt(space, "area", { x: 39.9, y: 23.9 })).toMatchObject({ column: 2, row: 1 });
    expect(areaAt(space, "area", { x: 40, y: 3 })).toBeNull();
    expect(areaAt(space, "area", { x: -1, y: 3 })).toBeNull();
  });

  it("share a side once", () => {
    const sides = areaSides(areasIn(space, "area", { x: 0, y: 0, w: 32, h: 16 }));
    // Two areas side by side: 7 sides, the middle one shared.
    expect(sides).toHaveLength(7);
    expect(sides.filter((s) => s.axis === "y" && s.at === 16)).toHaveLength(1);
  });
});

/** Ground two levels high (1.0) on blocks x >= 3, else 0, in 3D units. */
const stepped = (x: number) => (Math.floor(x + 0.5) >= 3 ? 1 : 0);
const opts: DrapeOptions = {
  scale: 2,
  fine: { origin: [0, 0], cell: [0.5, 0.5] },
  span: 2,
  lift: 0.01,
  standOff: 0.1,
};
/** The points of a drape as [x, y, z] triples. */
const triples = (p: number[]) =>
  Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3));

describe("lines on the ground", () => {
  it("lie on level ground, lifted a little, with points no further apart than the span", () => {
    const pts = triples(drapeLine({ axis: "x", at: 1, from: 0, to: 5 }, () => 0.5, opts));
    expect(pts[0]).toEqual([0, 0.52, 2]);
    expect(pts.at(-1)).toEqual([10, 0.52, 2]);
    for (let i = 1; i < pts.length; i++) expect(pts[i][0] - pts[i - 1][0]).toBeLessThanOrEqual(4);
    expect(pts.every((p) => p[1] === 0.52 && p[2] === 2)).toBe(true);
  });

  it("climb a step beside its face, on the low side", () => {
    const pts = triples(drapeLine({ axis: "x", at: 1, from: 0, to: 5 }, stepped, opts));
    // The step is at x 2.5 (block 3 starts there); going up, the climb stands off before it.
    const climb = pts.findIndex((p, i) => i > 0 && p[0] === pts[i - 1][0]);
    expect(pts[climb - 1]).toEqual([(2.5 - 0.1) * 2, 0.02, 2]);
    expect(pts[climb]).toEqual([(2.5 - 0.1) * 2, 1.02, 2]);
    expect(pts.at(-1)).toEqual([10, 1.02, 2]);
  });

  it("climb down beside the face too, on the low side", () => {
    const down = (x: number) => 1 - stepped(x);
    const pts = triples(drapeLine({ axis: "x", at: 1, from: 0, to: 5 }, down, opts));
    const climb = pts.findIndex((p, i) => i > 0 && p[0] === pts[i - 1][0]);
    expect(pts[climb - 1]).toEqual([(2.5 + 0.1) * 2, 1.02, 2]);
    expect(pts[climb]).toEqual([(2.5 + 0.1) * 2, 0.02, 2]);
  });

  it("lie on the top of a step whose edge they run along", () => {
    // A line along y at x 2.5: the step's edge. It takes the higher side.
    const pts = triples(drapeLine({ axis: "y", at: 2.5, from: 0, to: 3 }, stepped, opts));
    expect(pts.every((p) => p[1] === 1.02 && p[0] === 5)).toBe(true);
    expect(pts[0][2]).toBe(0);
    expect(pts.at(-1)?.[2]).toBe(6);
  });

  it("never stand off further than half a cell", () => {
    const wide = { ...opts, standOff: 5 };
    const pts = triples(drapeLine({ axis: "x", at: 1, from: 0, to: 5 }, stepped, wide));
    const climb = pts.findIndex((p, i) => i > 0 && p[0] === pts[i - 1][0]);
    expect(pts[climb][0]).toBe((2.5 - 0.25) * 2);
  });

  it("become separate segments for a line mesh", () => {
    expect(segmentsOf([0, 0, 0, 1, 0, 0, 2, 1, 0])).toEqual([0, 0, 0, 1, 0, 0, 1, 0, 0, 2, 1, 0]);
    const all = drapeLines(
      [
        { axis: "x", at: 0, from: 0, to: 1 },
        { axis: "y", at: 0, from: 0, to: 1 },
      ],
      () => 0,
      opts,
    );
    expect(all).toBeInstanceOf(Float32Array);
    expect(all.length).toBe(12);
  });
});

describe("the ground's heights", () => {
  const step = (x: number) => (x >= 10.5 ? 1 : 0);

  it("are read in the middle of each cell of the finest grid, row by row", () => {
    const h = groundHeights(space, "half", (x, y) => step(x) + (y > 23.5 ? 10 : 0));
    expect(h).toHaveLength(80 * 48);
    expect([h[19], h[20], h[21]]).toEqual([0, 0, 1]);
    expect(h[47 * 80]).toBe(10);
  });

  it("tell whether the lines need laying again", () => {
    const a = groundHeights(space, "half", (x) => step(x));
    expect(
      sameHeights(
        a,
        groundHeights(space, "half", (x) => step(x)),
      ),
    ).toBe(true);
    expect(
      sameHeights(
        a,
        groundHeights(space, "half", (x) => step(x - 1)),
      ),
    ).toBe(false);
    expect(
      sameHeights(
        a,
        groundHeights(space, "tile", (x) => step(x)),
      ),
    ).toBe(false);
    expect(sameHeights(a, null)).toBe(false);
  });
});

describe("how areas look", () => {
  it("turns #rrggbb into r,g,b", () => {
    expect(rgbOf("#f9e260")).toBe("249,226,96");
    expect(rgbOf(" #3D3632 ")).toBe("61,54,50");
    expect(rgbOf("blue")).toBe("");
  });

  it("sizes the label's pill by its text, at the interface's size", () => {
    const ctx = { font: "", measureText: (t: string) => ({ width: t.length * 6 }) as TextMetrics };
    const look = { ...DEFAULT_AREA_LOOK, unit: 0.8, font: "Nunito" };
    expect(labelSize(ctx, "Area C3", look)).toEqual({ w: Math.ceil(42 + 16), h: 22 * 0.8 });
    expect(ctx.font).toBe("900 9.6px Nunito");
    expect(labelFont(DEFAULT_AREA_LOOK)).toBe("900 12px system-ui, sans-serif");
  });
});

describe("the areas' names", () => {
  it("are letters for rows and numbers for columns, unless the game names them", () => {
    expect(DEFAULT_AREA_NAMES.area(2, 2)).toBe("Area C3");
    expect(DEFAULT_AREA_NAMES.area(4, 1)).toBe("Area B5");
    expect([0, 25, 26, 27].map(rowLetters)).toEqual(["A", "Z", "AA", "AB"]);
    expect(DEFAULT_AREA_NAMES.column(9)).toBe("10");
  });
});

describe("the names along the map's edges", () => {
  /** Every text a box as wide as tall, but "10" half as wide again. */
  const aspect = (t: string) => (t.length > 1 ? 1.5 : 1);
  const labels = edgeLabels(space, "area", DEFAULT_AREA_NAMES, aspect);

  it("are each row's down the west side and each column's along the south side, once", () => {
    expect(labels.map((l) => `${l.edge} ${l.text} ${l.along}`)).toEqual([
      // Rows of 16 tiles; the map is 24 tall, so the second row is cut to 8.
      "west A 8",
      "west B 20",
      "south 1 8",
      "south 2 24",
      "south 3 36",
    ]);
  });

  it("lie outside the map, clear of its edge by a gap however they turn", () => {
    const h = 4;
    const placed = placeEdgeLabels(space, labels, h);
    for (const p of placed) {
      const reach = Math.hypot(p.w, p.h) / 2;
      if (p.edge === "west") expect(p.x + reach).toBeLessThanOrEqual(-AREA_LOOK.edge.gap * h);
      else expect(p.y - reach).toBeGreaterThanOrEqual(24 + AREA_LOOK.edge.gap * h - 1e-9);
    }
    // All along one edge line up: the widest sets how far out they lie.
    expect(new Set(placed.filter((p) => p.edge === "west").map((p) => p.x)).size).toBe(1);
  });

  it("never meet, however big the view would have them: each keeps to its own row or column", () => {
    for (const perPx of [0.01, 0.1, 1, 10]) {
      const h = edgeLabelHeight(space, "area", labels, perPx, 1);
      const placed = placeEdgeLabels(space, labels, h);
      for (const a of placed) {
        for (const b of placed) {
          if (a === b) continue;
          // Discs round each, as far as it reaches turned any way: apart.
          const reach = (p: typeof a) => Math.hypot(p.w, p.h) / 2;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(reach(a) + reach(b));
        }
      }
    }
  });

  it("are about the same size on screen at every zoom, between a least and a most of an area", () => {
    const E = AREA_LOOK.edge;
    // 0.15 world units a px: 22 px is 3.3 units.
    expect(edgeLabelHeight(space, "area", labels, 0.15, 1)).toBeCloseTo(E.px * 0.15);
    // At half as big again an interface, half as tall again.
    expect(edgeLabelHeight(space, "area", labels, 0.15, 1.5)).toBeCloseTo(E.px * 0.225);
    expect(edgeLabelHeight(space, "area", labels, 0.001, 1)).toBeCloseTo(E.min * 16);
    expect(edgeLabelHeight(space, "area", labels, 10, 1)).toBeCloseTo(E.max * 16);
  });

  it("make a box round the map and themselves, for Fit", () => {
    const box = labelledBox(space, labels, 4);
    expect(box.x).toBeLessThan(0);
    expect(box.y).toBe(0);
    expect(box.x + box.w).toBe(40);
    expect(box.y + box.h).toBeGreaterThan(24);
    expect(labelledBox(space, [], 4)).toEqual(space.bounds);
  });

  it("are white, but a soft dark slate on light ground round the map, whichever reads better on it", () => {
    const E = AREA_LOOK.edge;
    const white = { color: E.color, alpha: E.alpha };
    // No ground given (the Plan draws them on the map's own dark surround), or not a colour.
    expect(edgeInk(null)).toEqual(white);
    expect(edgeInk(undefined)).toEqual(white);
    expect(edgeInk("blue")).toEqual(white);
    // Light ground, and dark: what lies round the map in Iso by the hour (teal by day, a dark
    // grey at dusk, a dark teal at night) takes white.
    const light = ["#d9eef4", "#f2e4e2", "#f5dccb", "#a3e2ea", "#ffffff"];
    const dark = ["#0089ae", "#2e4a54", "#005162", "#22375c", "#000000"];
    for (const b of light) expect(edgeInk(b)).toEqual(E.onLight);
    for (const b of dark) expect(edgeInk(b)).toEqual(white);
    // The ink chosen stands out from the ground more than the other would, and clearly.
    for (const b of [...light, ...dark]) {
      const ink = edgeInk(b);
      const other = ink.color === E.color ? E.onLight : white;
      const chosen = contrastOn(ink, b);
      expect(chosen, b).toBeGreaterThan(contrastOn(other, b));
      expect(chosen, b).toBeGreaterThan(3);
    }
  });

  it("measure their text in the look's font", () => {
    const ctx = { font: "", measureText: (t: string) => ({ width: t.length * 60 }) as TextMetrics };
    expect(edgeAspect(ctx, "10", DEFAULT_AREA_LOOK)).toBeCloseTo((120 + 20) / 100);
    expect(ctx.font).toBe(edgeFont(DEFAULT_AREA_LOOK, 100));
    expect(edgeFont(DEFAULT_AREA_LOOK, 100)).toBe("900 80px system-ui, sans-serif");
  });
});

describe("the faint lines and edge names", () => {
  it("show whole zoomed out, fade as the view closes in to a few areas, and are gone closer", () => {
    const { full, gone } = AREA_LOOK.fade;
    expect(areaFade(20)).toBe(1);
    expect(areaFade(full)).toBe(1);
    expect(areaFade((full + gone) / 2)).toBeCloseTo(0.5);
    expect(areaFade(gone)).toBe(0);
    expect(areaFade(1)).toBe(0);
  });

  it("show whole on a map narrower than that when it all shows, and fade closer in", () => {
    // A map 2.5 areas wide, seen whole: a view 2.7 areas wide.
    expect(areaFade(2.7, 2.5)).toBe(1);
    expect(areaFade(1, 2.5)).toBe(0);
    expect(areaFade(2.7, 10)).toBe(0);
  });
});

/** "#rrggbb" or "r,g,b" as 0..255 numbers. */
function rgb(c: string): number[] {
  return c.startsWith("#")
    ? [0, 1, 2].map((i) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16))
    : c.split(",").map(Number);
}

/** Relative luminance of 0..255 numbers, as for contrast. */
function luminanceOf([r, g, b]: number[]): number {
  const lin = (v: number) =>
    v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** The contrast between a backdrop and an ink laid over it at its alpha (1 to 21). */
function contrastOn(ink: { color: string; alpha: number }, backdrop: string): number {
  const under = rgb(backdrop);
  const over = rgb(ink.color).map((v, i) => v * ink.alpha + under[i] * (1 - ink.alpha));
  const [a, b] = [luminanceOf(under), luminanceOf(over)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
