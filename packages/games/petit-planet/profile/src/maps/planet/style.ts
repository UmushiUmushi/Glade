// Petit Planet's parts of the style envelope: the palette each preset gives (`colors`) and the
// values shared by every preset (`shared`). The generic envelope, sky, light, seasons, the walk
// camera and the light chain (light by the hour, cloud shadows, haze, glow, the tone curve) are in
// @glade/render (style, light). Presets are the time of day (day, night); seasons (spring, winter)
// patch them: winter turns the grass to snow and caps objects with it.

import { z } from "zod";
import type { Look as CoreLook, Style as CoreStyle } from "@glade/render";
import { TUFT_STEPS, type LandLook } from "./render3d/land";
import type { ItemShadeLook } from "./render3d/item-light";
import type { PatchLook } from "./render3d/water-look";
import type { SeaLook } from "./render3d/sea-look";

export interface ColorStyle {
  /**
   * The land in this preset, as it looks in the noon sun (the style's chain.asLit; the light chain
   * works back to its base colours and lights them by the hour): a cliff's face (FaceLook). The
   * lawn's greens are the land's (shared.terrain.land.lawn), by season and hour.
   */
  land: {
    /**
     * Under snow: the lawn's two colours, light and deep, as they look in this preset, in place of
     * its greens (snow keeps its white lawn).
     */
    snow?: [string, string];
    /** The light pink haze on a face just under a cap's lowest leaves. */
    haze: string;
    /** A low face (one level): salmon, its soft band, and the salmon below the band. */
    low: [string, string, string];
    /** A tall face's stripes, top down: pink, rose, mauve (rose deepens to it), lavender, purple. */
    tall: [string, string, string, string, string];
    /**
     * The faces' exposure in this preset (1 = as lit). The game's faces stay as bright in the
     * morning as at noon while its lawn darkens ("morning wide shot"), beyond what a color can
     * say.
     */
    faceGain: number;
  };
  /** Grass in 2D and plain views: lip, lit ground, plateau top. */
  grassTop: string[];
  grassShade?: string;
  /** Cliff bands, top to bottom, about bandsPerLevel per level; repeats for taller faces. */
  strata: string[];
  /**
   * Cliff bands by height instead, bottom up from the land's default
   * level, bandsPerLevel per level; the last level's repeat above. Wins over `strata` when given.
   */
  strataUp?: string[];
  /** Earth under water. Defaults to the darkest stratum. */
  bed?: string;
  /** Water seen from high up, in the sun: its own green. */
  water: string;
  /**
   * Deep water: what lies under the surface fades to it by its depth, and the water turns to it
   * seen from low down.
   */
  deep: string;
  fall: string;
  foam: string;
  /** Snow on top of plants and items, where shared.objects.snow > 0. */
  snow?: string;
  /**
   * Light that glowing model parts (finish "glow") give, times their own color: black for none,
   * white for full. Lamps glow faintly by day and fully at night.
   */
  glow?: string;
}

export interface SharedStyle {
  toon: { steps: number; outline: { enabled: boolean; color: string; width: number } };
  terrain: {
    /** Cushions, leaf stamps, the lawn, tone and cliff faces. */
    land: LandLook;
    /**
     * `grassBorder`: a strip of grass at beach level, one minor cell wide, between the beach and
     * the land: the half of the outermost buildable tiles that lies on beach terrain.
     */
    sand: { grassBorder?: boolean };
    /**
     * The crease at the foot of every cliff: up to `width` (3D units) from the wall the fill light
     * on the ground is dimmed, by `strength` (0..1) at the wall. The sunlight is not, so a crease
     * in the sun stays bright and one in shade goes darker.
     */
    contact?: { width: number; strength: number };
  };
  water: {
    /** Surface below the block's top, in levels. 0 = flush with the banks. */
    inset: number;
    /** Riverbed below the surface, in levels. */
    bed?: number;
    /**
     * The water's look (render3d/water-look.ts, docs/look/README.md, Water): `opacity` how much
     * its own colour covers what lies under it from straight above, `clear` how far one sees into
     * it, `foot` how far up a wall under it turns from the bed's colour, `low` the view heights
     * from which it turns to its deep colour, `patches` its soft round lighter patches.
     */
    opacity: number;
    clear: number;
    foot: number;
    low: [number, number];
    patches: PatchLook;
    /**
     * The face that shows between a cliff's cap and water below it (3D units): over water a cap's
     * hanging leaves end at least this far above the surface.
     */
    face: number;
    /** 0..1 lighter tint in the two blocks next to the shore. */
    shallow?: number;
    /** 0..1 foam ring strength right at the shore. */
    shoreFoam?: number;
    /** 0..1 darker toward the banks (their shade on the water). */
    edgeDark?: number;
    waves: { amplitude: number; speed: number; scale: number };
    /**
     * `streaks`: broad bands across the sheet; `white` 0..1 thin white streaks; `edge` 0..1
     * light at the fall's two ends; `lip`: radius (3D units) of the rounded edge where the
     * surface tips over into the fall (0 = a sharp edge).
     */
    fall: {
      streaks: number;
      speed: number;
      white?: number;
      edge?: number;
      lip?: number;
      foam: { height: number; spread: number };
    };
  };
  /**
   * The sea round the island and its beach (render3d/sea-look.ts; docs/look/README.md, The sea and
   * the shore): its colour by its depth over a bed of sand, the water's light by the hour, the
   * mirrored sky, the waves, the foam, the beach's one sand. In tiles from the waterline.
   */
  sea: SeaLook;
  /**
   * `shade`: the deep end of each item colour's strip, the colour of an item's side away from the
   * sun (render3d/item-light.ts): its OKLab lightness and chroma times these, its hue kept.
   * `snow` 0..1: how much of the upward faces of plants and items is snow-covered. `glass` 0..1:
   * how solid see-through model parts (finish "glass") look.
   */
  objects: { toonSteps: number; shade: ItemShadeLook; snow?: number; glass?: number };
  /**
   * How every path is drawn (each path's color and pattern are its catalog entry's). `gap`: how far
   * (tiles) a path stops short of a different path type beside it; different types never merge.
   * `fringe`: how far (3D units) the grass's lobes reach over a path's edge where it borders
   * grass. `corner`: the radius (3D units; a tile is 2) that rounds a path's outer corners, where
   * neither side has a path beside it.
   */
  paths?: {
    gap?: number;
    fringe?: number;
    corner?: number;
  };
}

export interface WorldExtras {
  /** The sea plane around the island. */
  sea?: { enabled: boolean; level: number };
}

export type Style = CoreStyle<SharedStyle, ColorStyle> & { world: WorldExtras };

/** Everything the renderer needs for one preset. */
export type Look = CoreLook<SharedStyle, ColorStyle> & { world: WorldExtras };

const num = z.number();
const color = z.string();
/** The lawn's greens by season and hour (greens.ts) and the pattern that mixes them (land.ts). */
const lawn = z
  .object({
    hours: z
      .array(z.tuple([num.min(0).max(24), z.string()]))
      .min(2)
      .refine((h) => h[0][0] === 0 && h[h.length - 1][0] === 24, "go from 0 to 24")
      .refine((h) => h.every(([t], i) => i === 0 || t >= h[i - 1][0]), "go in order"),
    greens: z.record(z.string(), z.record(z.string(), z.tuple([color, color]))),
    pattern: z
      .object({
        size: num.positive(),
        wisps: num.positive(),
        share: num.min(0).max(1),
        from: num.min(0).max(1),
        to: num.min(0).max(1),
        far: z.tuple([num.min(0), num.min(0)]),
      })
      .refine((p) => p.to > p.from, "blends from `from` up to `to`")
      .refine((p) => p.far[1] > p.far[0], "fades from `far[0]` out to `far[1]`"),
  })
  .refine(
    (l) => Object.values(l.greens).every((row) => l.hours.every(([, column]) => column in row)),
    "has every column of the hours in every season",
  );
const shared = z.object({
  toon: z.object({
    steps: num,
    outline: z.object({ enabled: z.boolean(), color, width: num }),
  }),
  terrain: z.object({
    land: z.object({
      cushion: z.object({
        overhang: num.min(0),
        depth: num.positive(),
        radius: num.positive(),
        tuck: num.min(0),
        corner: num.min(0),
        coreInset: num.min(0),
        coreShade: num.min(0),
        coreUnder: num.min(0).max(1),
        coreDrop: num.min(0),
        shade: z
          .object({ sun: num.min(0).max(1), fill: num.min(0).max(1), width: num.positive() })
          .optional(),
      }),
      leaves: z.object({
        size: num.positive(),
        lawnSize: num.positive(),
        spacing: num.positive(),
        rowStep: num.positive(),
        topSpacing: num.min(0.05),
        jitter: num.min(0).max(1),
        push: num,
        layer: num,
        rowWave: num.min(0),
        edgeBand: num.min(0),
        rand: num.min(0),
        soft: num.min(0),
        tufts: z.object({
          steps: z
            .array(z.tuple([num.min(0), num.min(0).max(1)]))
            .min(1)
            .max(TUFT_STEPS)
            .refine(
              (s) =>
                s.every(([d, share], i) => i === 0 || (d > s[i - 1][0] && share < s[i - 1][1])),
              "go farther and fewer, step by step",
            )
            .refine((s) => s[s.length - 1][1] === 0, "end with none"),
          shrink: num.positive(),
          colour: num.min(0).max(0.2),
          gap: num.min(0).max(1),
        }),
        foot: z.array(z.tuple([num, num])),
        pathRows: z.array(z.tuple([num, num])),
      }),
      tone: z.object({
        bias: num,
        byHeight: num,
        byNormal: num,
        normalPower: num.positive(),
        under: num,
        underWidth: num.min(0),
        rim: num,
        rimWidth: num.min(0),
        rimWarp: num.min(0),
        rimWarpSize: num.positive(),
        detail: num.min(0),
        detailSize: num.positive(),
        spread: num.min(0),
        shadePatch: num.min(0),
        shadeSize: num.positive(),
        ground: num,
        steps: num.positive(),
        groundRim: num.min(0).max(1),
        gain: num.min(0),
      }),
      lawn: lawn,
      near: z
        .object({ tint: color, full: num.min(0), gone: num.min(0) })
        .refine((n) => n.gone > n.full, "fades out farther than it is full"),
      face: z
        .object({
          tallFrom: num.positive(),
          bandAt: num,
          bandWidth: num.positive(),
          bandSoft: num.positive(),
          bandBreaks: num.min(0).max(1),
          bandBreakSize: num.positive(),
          period: num.positive(),
          roseAt: num.min(0),
          lavenderAt: num.min(0),
          purpleFrom: num.min(0),
          purpleTo: num.min(0),
          edge: num.positive(),
          line: num.min(0).max(1),
          wobble: num.min(0),
          wobbleScale: num.positive(),
          streaks: num.min(0),
          streakScale: num.positive(),
          blotch: num.min(0),
          blotchSize: num.positive(),
          vStreaks: num.min(0),
          haze: num.min(0).max(1),
          hazeWidth: num.min(0),
          hazeWave: num.min(0),
          ambient: num.min(0),
          sun: num.min(0),
          shade: num.min(0),
          shadeTint: color,
          follow: num.min(0).max(1),
          round: num.min(0),
          dent: num.min(0),
          dentSize: num.positive(),
        })
        .refine(
          (f) => f.roseAt < f.lavenderAt && f.lavenderAt <= f.purpleFrom,
          "has its stripes in order: pink, rose, lavender, purple",
        )
        .refine(
          (f) => f.purpleTo > f.purpleFrom && f.purpleTo <= f.period,
          "turns purple within a set",
        ),
    }),
    sand: z.object({ grassBorder: z.boolean().optional() }),
    contact: z.object({ width: num, strength: num }).optional(),
  }),
  water: z.object({
    inset: num,
    bed: num.optional(),
    opacity: num.min(0).max(1),
    clear: num.positive(),
    foot: num.positive(),
    low: z
      .tuple([num.min(0).max(1), num.min(0).max(1)])
      .refine(([a, b]) => b > a, "low ends above where it starts"),
    patches: z
      .object({
        strength: num.min(0).max(1),
        size: num.positive(),
        share: num.min(0).max(1),
        radius: z.tuple([num.positive(), num.positive()]),
        soft: num.min(0).max(1),
        drift: num.min(0),
      })
      .refine(
        (p) => p.radius[0] <= p.radius[1] && p.radius[1] <= 0.5 * p.size,
        "a patch reaches no further than the cells next to its own: radius small to large, at most half a cell",
      ),
    face: num.min(0),
    shallow: num.optional(),
    shoreFoam: num.optional(),
    edgeDark: num.min(0).max(1).optional(),
    waves: z.object({ amplitude: num, speed: num, scale: num }),
    fall: z.object({
      streaks: num,
      speed: num,
      white: num.min(0).max(1).optional(),
      edge: num.min(0).max(1).optional(),
      lip: num.min(0).max(1).optional(),
      foam: z.object({ height: num, spread: num }),
    }),
  }),
  sea: z
    .object({
      sand: color,
      wet: z.tuple([num.positive(), num.min(0)]),
      bed: z.object({ slope: z.tuple([num.min(0), num.min(0)]), out: num.positive() }),
      way: num.positive(),
      letThrough: z.object({ rate: num.positive(), strip: z.array(color).length(9) }),
      cloudiness: z.object({ rate: num.positive(), strip: z.array(color).length(9) }),
      light: z.object({ sky: num.min(0), sun: num.min(0) }),
      hours: z
        .array(z.object({ hour: num.min(0).max(24), sun: color, sky: color }))
        .min(1, "is empty"),
      mirror: z.object({ least: num.min(0).max(1), power: num.positive() }),
      edge: num.positive(),
      waves: z.object({
        reach: z.tuple([num.min(0), num.positive()]),
        apart: num.positive(),
        speed: num.positive(),
        height: num.min(0),
        bend: z.tuple([num.min(0), num.positive()]),
        up: num.min(0),
        back: num.min(0),
        shadow: num.min(0).max(1),
      }),
      foam: z.object({
        color,
        water: num.min(0),
        reach: num.positive(),
        crest: num.positive().max(1),
        band: z.tuple([num.min(0), num.positive()]),
        shadow: num.min(0).max(1),
        holes: z.tuple([num.positive(), num.positive()]),
      }),
      shine: z.object({ least: num.min(0).max(1), fade: num.positive() }),
      patches: z.object({
        depth: z.tuple([num.min(0), num.min(0), num.min(0), num.min(0)]),
        size: num.positive(),
        shimmer: num.positive(),
        strength: num.min(0),
      }),
      far: num.positive(),
    })
    .refine((s) => s.wet[0] > s.wet[1], "is dry further in than it is wet")
    .refine(
      (s) => s.waves.reach[1] > s.waves.reach[0],
      "has its waves die out past where they are whole",
    )
    .refine(
      (s) => s.foam.band[1] > s.foam.band[0],
      "thins its band of foam out to where it is gone",
    )
    .refine(
      (s) => s.patches.depth.every((d, i) => i === 0 || d >= s.patches.depth[i - 1]),
      "has its patches' depths in order",
    ),
  objects: z.object({
    toonSteps: num,
    shade: z.object({ lightness: num.min(0).max(1), chroma: num.min(0).max(1.5) }),
    snow: num.min(0).max(1).optional(),
    glass: num.min(0).max(1).optional(),
  }),
  paths: z
    .object({
      gap: num.min(0).max(0.4).optional(),
      fringe: num.min(0).max(1).optional(),
      corner: num.min(0).max(1).optional(),
    })
    .optional(),
});
const colors = z.object({
  land: z.object({
    snow: z.tuple([color, color]).optional(),
    haze: color,
    low: z.tuple([color, color, color]),
    tall: z.tuple([color, color, color, color, color]),
    faceGain: num.positive(),
  }),
  grassTop: z.array(color).min(1, "is empty"),
  grassShade: color.optional(),
  strata: z.array(color).min(1, "is empty"),
  strataUp: z.array(color).optional(),
  bed: color.optional(),
  water: color,
  deep: color,
  fall: color,
  foam: color,
  snow: color.optional(),
  glow: color.optional(),
});
const world = z
  .object({ sea: z.object({ enabled: z.boolean(), level: num }).optional() })
  .passthrough();

/** Petit Planet's parts of a style (checked once per preset by the core). */
export const styleSchema = z.object({ shared, colors, world });
