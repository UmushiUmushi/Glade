// The land from the cliff sandbox: what the cushions, leaves, lawn
// and cliff faces share between the geometry builders (TS) and the shaders (GLSL).
//
// - hashI: an integer hash, bit for bit the same in both, so a stamp the CPU instances and the
//   one the lawn shader traces in the same cell are the same stamp.
// - The field: one tileable noise texture (four channels: patch, rim warp, shade, detail) that
//   the CPU samples (bilinear, as the GPU does at mip 0) to bake real leaves' tones, and the
//   shaders sample for the core and the lawn.
// - landTone / LAND_PARS fieldTone: the sandbox's tone, the same formula on both sides. The tone
//   is how much light grass gets from its shape (darker under a cushion), not its colour.
// - The lawn's two greens (land.lawn, greens.ts) mixed by a pattern fixed to the ground
//   (lawnPattern, GLSL gladePattern), times the tone's shade (grassShade): one colour for the
//   ground, its tufts and a cliff's cap (grassColor, GLSL gladeGrassColor).
// - LAND_PARS also holds the leaf stamp's shape and the land's colours lit by the light chain (the
//   host's glade_light_pars): written as they look in the noon sun, worked back to base colours
//   and lit by the hour's sun and fill.
// - The lawn's tufts and its near tint by the distance from the camera along the ground (tuftSize,
//   tuftColor, nearTint; GLSL TUFT_PARS), the same in TS and GLSL: tests check the TS.
// - A cliff's face: a low one salmon with a soft band, a tall one in stripes by height
//   (lowColour, tallColour, stripeDepth, faceDay; GLSL FACE_PARS), the same in TS and GLSL.

import type { V3 } from "@glade/render";
import { rgb, type LawnGreens, type Rgb } from "./greens";

export interface CushionLook {
  /** How far the cushion's outline stands past the face. */
  overhang: number;
  /** From the cushion's crest (coreInset above the lawn) down to its foot. */
  depth: number;
  /** Radius of the top rounding; the lawn's own stamps start this far in from the outline. */
  radius: number;
  /** Radius of the lower rounding, from the front back toward the face. */
  tuck: number;
  /** Radius of the outline's convex corners (capped so they cover the block's corner). */
  corner: number;
  /** The leaves' backing sits this far behind them; the lawn is this far below the crest. */
  coreInset: number;
  /** The backing's shade relative to its leaves, and how much it takes their underside dark. */
  coreShade: number;
  coreUnder: number;
  /** How far the backing reaches below the cushion's foot, behind its hanging leaves. */
  coreDrop: number;
  /**
   * The face under the cap: how much of the sun the cap holds off where its shadow falls (0..1;
   * leaves let some through), and how much of the fill it takes just under it, none `width` 3D
   * units down (a crease). None when left out.
   */
  shade?: { sun: number; fill: number; width: number };
}

export interface LeafPlace {
  /** A stamp's diameter on a cushion. */
  size: number;
  /**
   * A lawn leaf's diameter: the lawn's grid, and the rows of the ground's own leaves (at the foot
   * of faces, along paths, round items).
   */
  lawnSize: number;
  /** Between stamps along a row. */
  spacing: number;
  /** Between rows round the cushion's profile. */
  rowStep: number;
  /** The lawn's grid, and the spacing of the ground's own rows of leaves. */
  topSpacing: number;
  /** Random offset of each stamp in place and size (0..1). */
  jitter: number;
  /** How far a stamp stands off its surface, and how much further the lower rows do. */
  push: number;
  layer: number;
  /** How far a row wanders up and down along its length. */
  rowWave: number;
  /** The lawn's stamps within this distance of the outline are also real leaves. */
  edgeBand: number;
  /** Random tone spread of each stamp. */
  rand: number;
  /** Outline softness of a stamp, in pixels. */
  soft: number;
  /** The lawn's tufts by their distance from the camera (TuftLook). */
  tufts: TuftLook;
  /** Rows along the foot of a face with grass below: [out from the face, height]. */
  foot: [number, number][];
  /**
   * Rows along a path's grass sides: [how far over the path, height]. Below 0, so every tuft
   * stands on the grass and only its leaf reaches over the path's edge.
   */
  pathRows: [number, number][];
}

/**
 * The lawn's tufts: its own leaves, the ones the lawn shader draws and the real ones on the ground
 * (round the lawn's edges, at the foot of faces, along paths, round items). Where they stand
 * depends on their distance from the camera along the ground, in tiles, and on nothing else: not
 * on their size in the picture, so the zoom of Walk's lens changes nothing (docs/look/README.md,
 * Grass detail by distance). The leaves of a cliff's cap are the cap's own and always stand.
 */
export interface TuftLook {
  /**
   * [from, share], nearest first, shares falling to 0: past `from` tiles only `share` of the tufts
   * stand; before the first, all of them. At most TUFT_STEPS steps.
   */
  steps: [number, number][];
  /** A tuft a step takes away shrinks to nothing over this many tiles past the step: none pops. */
  shrink: number;
  /** A tuft is the lawn's colour where it stands, at most this much lighter or darker, by chance. */
  colour: number;
  /**
   * The lawn between the tufts is a crease: where they all stand its fill light is times this, so
   * it is a little darker than their tops in the sun and more so in shade, which gives the lawn
   * its depth close up (shot 2). Where fewer stand, less dimmed.
   */
  gap: number;
}

/**
 * Near the camera the lawn is deeper: the colour of grass (the lawn, its tufts, a cliff's cap) times
 * `tint` (sRGB, per channel) up to `full` tiles from the camera along the ground, fading to none
 * by `gone`.
 */
export interface NearLook {
  tint: string;
  full: number;
  gone: number;
}

export interface ToneLook {
  bias: number;
  byHeight: number;
  byNormal: number;
  normalPower: number;
  under: number;
  underWidth: number;
  rim: number;
  rimWidth: number;
  rimWarp: number;
  rimWarpSize: number;
  detail: number;
  detailSize: number;
  /**
   * The most the detail moves a tone from its surface's, either way. A leaf's own random offset
   * (leaves.rand) comes on top, so leaves next to each other mostly share a green. The lawn's
   * lighter and deeper areas are its two greens (LawnLook), not its tone; the brighter areas of
   * light on it are the gaps between the drifting cloud shadows (the light chain), which fall on
   * everything.
   */
  spread: number;
  shadePatch: number;
  shadeSize: number;
  /**
   * Added to the tone of grass at the land's default level. 0: the lawn on every level and the top
   * of every cliff are one green, with no seam between them.
   */
  ground: number;
  /**
   * A leaf takes the ramp's color at its tone rounded to one of `steps` steps per unit of tone,
   * so every leaf is one flat green and leaves next to each other differ by a whole step.
   */
  steps: number;
  /**
   * How much lighter grass is per unit of tone, from the open lawn's tone (grassShade): grass is
   * the lawn's green times 1 + gain (tone - the open lawn's tone). So the open lawn and a cliff's
   * top are the lawn's green itself, and a cushion's side and underside are darker.
   */
  gain: number;
  /**
   * How much of the rim the open ground gets (grass with the `ground` lift): on raised tops the
   * rim is their darker edge band; on the ground, already darker, it read as a dark ring round
   * every pond and drop.
   */
  groundRim: number;
}

/**
 * A cliff's face (docs/look/README.md, What good terrain looks like, line 6). A low face, one level
 * tall, is salmon with a soft darker band near its foot (shots 10 and 13). A tall face, `tallFrom`
 * levels or more, shows stripes by absolute height (the same stripe at the same height on every
 * tall face): pink, rose deepening to mauve, lavender, purple, one set every `period` levels
 * (shot 3). The colours are the preset's (ColorStyle land), written as they look in the noon sun.
 * Heights are in levels; TS lowColour, tallColour, stripeDepth and GLSL FACE_PARS are the same.
 */
export interface FaceLook {
  /** A face at least this many levels tall is a tall cliff; a lower one a low cliff. */
  tallFrom: number;
  /**
   * A low face: the soft band's middle, `bandAt` levels above the face's foot, its half width
   * `bandWidth` (it fades out softly, no edge), and how far either side of it the salmon above
   * turns into the foot's colour below (`bandSoft`). `bandBreaks` 0..1: how much the band breaks
   * up along the face into soft smudges, `bandBreakSize` (3D units) how long they are.
   */
  bandAt: number;
  bandWidth: number;
  bandSoft: number;
  bandBreaks: number;
  bandBreakSize: number;
  /**
   * A tall face: one set of stripes every `period` levels, counted down from the levels base +
   * period, base + 2 period, ... (base: the land's default level), and below the base level's top
   * all purple. Down a set, in levels: pink, then from `roseAt` rose deepening to mauve, from
   * `lavenderAt` lavender, turning purple from `purpleFrom` to `purpleTo`. The edges at `roseAt`
   * and `lavenderAt` are clean: `edge` levels either side. `line` 0..1: a thin light line along the
   * lavender's top edge.
   */
  period: number;
  roseAt: number;
  lavenderAt: number;
  purpleFrom: number;
  purpleTo: number;
  edge: number;
  line: number;
  /** How far the bands and stripes wander up and down along a face (levels), and how fast. */
  wobble: number;
  wobbleScale: number;
  /** Faint texture: level streaks, soft blotches and vertical streaks, each 0..1 either way. */
  streaks: number;
  streakScale: number;
  blotch: number;
  blotchSize: number;
  vStreaks: number;
  /** The light pink haze under a cap's lowest leaves: how much, how tall, how wavy (3D units). */
  haze: number;
  hazeWidth: number;
  hazeWave: number;
  /**
   * The face's own light in the day: ambient + sun * lambert, `shade` times `shadeTint` (sRGB)
   * on faces turned away (the game's shaded faces are a cooler mauve).
   */
  ambient: number;
  sun: number;
  shade: number;
  shadeTint: string;
  /**
   * How much a preset's own sun direction shows on the faces, 0..1. The game keeps the day's
   * pattern (south faces lit, east faces in shade) through the day, so 0: a preset's sun lights
   * the faces from the day's direction, in its own color and strength.
   */
  follow: number;
  /** Convex corners' radius (3D units), at most cushion corner - overhang (concentric). */
  round: number;
  /** Dents in the face's shape (3D units), and their size. */
  dent: number;
  dentSize: number;
}

/**
 * The soft pattern on the ground that says, for every spot, how much of each of the lawn's two
 * greens shows (lawnPattern): large areas, with smaller wisps inside them. Sizes in tiles.
 */
export interface PatternLook {
  /** How large its areas are across. */
  size: number;
  /** How large the wisps inside them are across. */
  wisps: number;
  /** How much of the pattern the wisps are, 0..1. */
  share: number;
  /**
   * Where in the field (0..1, its middle 0.5) the deep green ends and the light green is whole;
   * between them the two blend softly.
   */
  from: number;
  to: number;
  /**
   * Far off the lawn is even: along the ground this many tiles from the camera (groundTiles) the
   * pattern fades, whole to the first and gone by the second, where the two greens are one even
   * blend (evenPattern). The whole island seen from above is then calm, not blotched.
   */
  far: [number, number];
}

/** The lawn's two greens by season and hour (greens.ts) and the pattern that mixes them. */
export interface LawnLook extends LawnGreens {
  pattern: PatternLook;
}

export interface LandLook {
  cushion: CushionLook;
  leaves: LeafPlace;
  tone: ToneLook;
  /** The lawn's two greens and the pattern that mixes them. */
  lawn: LawnLook;
  /** The lawn deeper near the camera. */
  near: NearLook;
  face: FaceLook;
}

// ---- the integer hash ----

/** 0..1, the same as GLSL hashI. */
export function hashI(i: number, j: number, k: number): number {
  let h =
    Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h & 0xffffff) / 16777216;
}

// ---- the noise field ----

/** Texture size and noise cells across it (it tiles every FIELD_CELLS noise cells). */
export const FIELD_SIZE = 512;
export const FIELD_CELLS = 64;

const smooth = (t: number) => t * t * (3 - 2 * t);
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** A lattice of hashI values that wraps every FIELD_CELLS cells. */
function lattice(seed: number): Float64Array {
  const P = FIELD_CELLS;
  const t = new Float64Array(P * P);
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) t[y * P + x] = hashI(x, y, seed);
  return t;
}

/** Value noise on a wrapping lattice. */
function vnoise(t: Float64Array, x: number, y: number): number {
  const P = FIELD_CELLS;
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [smooth(x - xi), smooth(y - yi)];
  const [x0, y0] = [mod(xi, P), mod(yi, P)];
  const [x1, y1] = [(x0 + 1) % P, (y0 + 1) % P];
  const top = t[y0 * P + x0] + (t[y0 * P + x1] - t[y0 * P + x0]) * fx;
  const bot = t[y1 * P + x0] + (t[y1 * P + x1] - t[y1 * P + x0]) * fx;
  return top + (bot - top) * fy;
}

/** Three octaves at whole-number frequencies, so the field still tiles. */
function fbm(seed: number): (x: number, y: number) => number {
  const [a, b, c] = [lattice(seed), lattice(seed + 1), lattice(seed + 2)];
  return (x, y) =>
    0.5 * vnoise(a, x, y) +
    0.3 * vnoise(b, 2 * x + 7, 2 * y + 7) +
    0.2 * vnoise(c, 4 * x + 3, 4 * y + 3);
}

let pixels: Uint8Array | null = null;

/** RGBA bytes: r patch, g rim warp, b shade, a detail; built once. */
export function fieldPixels(): Uint8Array {
  if (pixels) return pixels;
  const S = FIELD_SIZE;
  const out = new Uint8Array(S * S * 4);
  const k = FIELD_CELLS / S;
  const channels = [101, 211, 307, 401].map(fbm);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const [x, y] = [(px + 0.5) * k, (py + 0.5) * k];
      const o = (py * S + px) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = Math.round(channels[c](x, y) * 255);
    }
  }
  pixels = out;
  return out;
}

export const fieldTexture = () => ({
  texture: { key: "pp-land-field", width: FIELD_SIZE, height: FIELD_SIZE, data: fieldPixels() },
});

/** The field at q (noise cells), one channel 0..1: bilinear, wrapping, as the GPU's mip 0. */
export function fieldAt(qx: number, qy: number, ch: number): number {
  const S = FIELD_SIZE;
  const m = S - 1; // S is a power of two
  const p = pixels ?? fieldPixels();
  const u = (qx / FIELD_CELLS) * S - 0.5;
  const v = (qy / FIELD_CELLS) * S - 0.5;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  const [xa, xb, ya, yb] = [x0 & m, (x0 + 1) & m, (y0 & m) * S, ((y0 + 1) & m) * S];
  const a = p[(ya + xa) * 4 + ch];
  const b = p[(ya + xb) * 4 + ch];
  const c = p[(yb + xa) * 4 + ch];
  const d = p[(yb + xb) * 4 + ch];
  const top = a + (b - a) * fx;
  return (top + (c + (d - c) * fx - top) * fy) / 255;
}

// ---- tone ----

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * A grass point's tone: n its normal, p its position, h 0..1
 * up the cushion (1 on the lawn), inward its distance in from the cushion's outline, under how much
 * of the underside's dark it takes, lift tone.ground on the open ground, own a leaf's own random
 * offset. The detail strays at most tone.spread from the surface's tone; own comes on top. The
 * same as GLSL fieldTone.
 */
export function landTone(
  T: ToneLook,
  n: V3,
  p: V3,
  h: number,
  inward: number,
  under = 1,
  lift = 0,
  own = 0,
): number {
  const up = Math.sign(n[1]) * Math.pow(Math.abs(n[1]), T.normalPower);
  const detail =
    fieldAt((p[0] - p[1] * 0.6) / T.detailSize + 17, (p[2] + p[1] * 0.8) / T.detailSize + 17, 3) *
      2 -
    1;
  const warp = fieldAt(p[0] / T.rimWarpSize + 3.7, p[2] / T.rimWarpSize + 9.2, 1) * 2 - 1;
  const shade =
    T.shadePatch > 0
      ? sstep(0.42, 0.62, fieldAt(p[0] / T.shadeSize + 11.3, p[2] / T.shadeSize + 4.7, 2)) *
        sstep(0.3, 0.9, n[1])
      : 0;
  const hh = Math.min(1, Math.max(0, h));
  const rim =
    (lift !== 0 ? T.groundRim : 1) *
    T.byNormal *
    up *
    0.5 *
    T.rim *
    (1 - sstep(0, Math.max(T.rimWidth, 1e-3), inward + warp * T.rimWarp));
  const vary = Math.min(T.spread, Math.max(-T.spread, detail * T.detail)) + own;
  return (
    T.bias +
    T.byHeight * (hh - 0.5) +
    T.byNormal * up * 0.5 -
    under * T.under * (1 - sstep(0, Math.max(T.underWidth, 1e-3), hh)) +
    vary -
    T.shadePatch * shade -
    rim +
    lift
  );
}

/** The tone of the lawn at a point (facing up, far from any edge unless told). */
export const lawnTone = (
  T: ToneLook,
  x: number,
  y: number,
  z: number,
  inward = 9,
  lift = 0,
  own = 0,
) => landTone(T, [0, 1, 0], [x, y, z], 1, inward, 1, lift, own);

/** The tone lift of grass whose top is at world height y: tone.ground at the default level. */
export function groundLift(land: LandLook, y: number, heightScale: number, baseLevel: number) {
  return Math.round(y / heightScale) <= baseLevel ? land.tone.ground : 0;
}

// ---- the greens ----

export type { Rgb } from "./greens";

/** The open lawn's tone: a surface facing up, on a top (h 1), far from any edge, no detail. */
export const openTone = (T: ToneLook) => T.bias + T.byHeight * 0.5 + T.byNormal * 0.5;

/**
 * What grass's colour is multiplied by at tone t: 1 on the open lawn, less on a cushion's side
 * and underside, by tone.gain per unit of tone. GLSL gladeGrassShade.
 */
export const grassShade = (T: ToneLook, t: number) =>
  Math.max(0, 1 + T.gain * (Math.min(1.3, Math.max(0, t)) - openTone(T)));

/** The lawn's two greens as shown (sRGB): light, deep. */
export type Greens = readonly [Rgb, Rgb];

/** The lawn's green where the pattern is w (0 the deep green, 1 the light one). GLSL gladeGreen. */
export const lawnGreen = ([light, deep]: Greens, w: number): Rgb =>
  deep.map((x, i) => x + (light[i] - x) * w) as Rgb;

/**
 * Grass's colour (sRGB) at tone t where the pattern is w: the lawn's green there times its shade.
 * The ground, its tufts and a cliff's cap all take it. GLSL gladeGrassColor.
 */
export const grassColor = (greens: Greens, T: ToneLook, t: number, w: number): Rgb =>
  lawnGreen(greens, w).map((x) => x * grassShade(T, t)) as Rgb;

/** A leaf's flat green: grass's colour at its tone rounded to one of tone.steps steps. GLSL gladeLeafColor. */
export function leafGreen(greens: Greens, T: ToneLook, t: number, w: number): Rgb {
  const n = Math.max(T.steps, 1);
  return grassColor(greens, T, (Math.floor(t * n) + 0.5) / n, w);
}

// ---- the pattern that mixes the two greens ----

/**
 * The pattern's two layers, the areas and the wisps: each turned off the tiles' lines by its own
 * angle (radians) and moved to its own part of the field, so no edge of the pattern follows the
 * grid, and the layers' repeats (the field's, 64 of its cells) never meet.
 */
export const PATTERN_LAYERS = [
  { turn: 0.47, at: [5.3, 21.7] },
  { turn: -1.13, at: [37.1, 9.9] },
] as const;

/** (x, z) turned by a, then scaled by 1 / cell and moved to `at`: a place in the field. */
function patternAt(x: number, z: number, layer: number, cell: number): [number, number] {
  const { turn, at } = PATTERN_LAYERS[layer];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [(x * c - z * s) / cell + at[0], (x * s + z * c) / cell + at[1]];
}

/**
 * The pattern at (x, z), 3D units on the ground: how much of the light green shows there, 0..1
 * (0 the deep green). It depends on the place alone, so it stays put when the camera or the hour
 * moves: the field's areas (pattern.size tiles a cell) with its wisps (pattern.wisps tiles) inside
 * them, blended softly from pattern.from to pattern.to. GLSL gladePattern.
 */
export function lawnPattern(P: PatternLook, x: number, z: number): number {
  const big = fieldAt(...patternAt(x, z, 0, P.size * TILE), 0);
  const wisp = fieldAt(...patternAt(x, z, 1, P.wisps * TILE), 0);
  return sstep(P.from, P.to, big + (wisp - big) * P.share);
}

/**
 * How much of the pattern shows `d` tiles from the camera along the ground (groundTiles), 0..1:
 * all of it to pattern.far[0], none by pattern.far[1]. GLSL gladePatternShows.
 */
export const patternShows = (P: PatternLook, d: number) => 1 - sstep(P.far[0], P.far[1], d);

/**
 * The pattern far off, where it shows not at all: as in the middle of the field, so the lawn there
 * is one even blend of its two greens, about the pattern's average (0..1, 0 the deep green).
 */
export const evenPattern = (P: PatternLook) => sstep(P.from, P.to, 0.5);

/**
 * The pattern at (x, z), 3D units on the ground, as it shows `d` tiles from the camera along the
 * ground: lawnPattern there, fading to evenPattern far off (patternShows). GLSL gladeGreen.
 */
export function lawnPatternSeen(P: PatternLook, x: number, z: number, d: number): number {
  const even = evenPattern(P);
  return even + (lawnPattern(P, x, z) - even) * patternShows(P, d);
}

/** The pattern for the shaders (uPattern): size, wisps (3D units), share, from, to, far (tiles). */
export const patternUniform = (P: PatternLook) => [
  P.size * TILE,
  P.wisps * TILE,
  P.share,
  P.from,
  P.to,
  P.far[0],
  P.far[1],
];

// ---- by the distance from the camera ----

/** 3D units in a tile (a world unit; render3d's scale). */
export const TILE = 2;

/** The most steps a TuftLook has (the shaders' arrays). */
export const TUFT_STEPS = 5;

/**
 * How far a point on the ground is from the camera along the ground, in tiles: from the camera's
 * place (x, z), 3D units. GLSL gladeGroundTiles; an orthographic view (the 3D view from straight
 * above) is far from everything.
 */
export const groundTiles = (camera: [number, number], x: number, z: number) =>
  Math.hypot(x - camera[0], z - camera[1]) / TILE;

/**
 * A tuft's size, 0..1 of its whole size, `d` tiles from the camera; `rank` 0..1 is its own chance
 * number, which says at which step it goes. Whole while its step keeps it; then it shrinks to
 * nothing over `shrink` tiles. GLSL gladeTuftSize.
 */
export function tuftSize(T: TuftLook, d: number, rank: number): number {
  const step = T.steps.find(([, share]) => rank >= share);
  if (!step) return 1;
  const k = (d - step[0]) / Math.max(T.shrink, 1e-6);
  return 1 - sstep(0, 1, k);
}

/**
 * A tuft's own chance numbers, 0..1, by its place on the ground (3D units, to a twentieth): `k` 7
 * its rank (tuftSize), 8 its colour (tuftColor). A real tuft and the lawn shader's at one place
 * agree. GLSL gladeTuftChance.
 */
export const tuftChance = (x: number, z: number, k: number) =>
  hashI(Math.floor(x * 20), Math.floor(z * 20), k);

/** The share of the tufts that stand `d` tiles from the camera, the shrinking ones too. */
export function tuftShare(T: TuftLook, d: number): number {
  let share = 1;
  for (const [from, s] of T.steps) if (d > from) share = s;
  return share;
}

/**
 * How much of the lawn the tufts cover `d` tiles from the camera, 0..1 of where they all stand
 * whole: each step's tufts by their size. GLSL gladeTuftCover: the gaps' shade and a far tuft's
 * average follow it.
 */
export function tuftCover(T: TuftLook, d: number): number {
  let above = 1;
  let cover = 0;
  for (const [from, share] of T.steps) {
    cover += (above - share) * (1 - sstep(0, 1, (d - from) / Math.max(T.shrink, 1e-6)));
    above = share;
  }
  return cover + above;
}

/**
 * What the fill light on the lawn between the tufts is multiplied by where they cover `cover` of
 * it: the gaps are creases. GLSL gladeTuftGap.
 */
export const tuftGap = (T: TuftLook, cover: number) => 1 + (T.gap - 1) * cover;

/**
 * A tuft's colour: the lawn's colour where it stands (sRGB), lighter or darker by its own chance
 * number `rnd` 0..1, by at most `colour`. GLSL gladeTuftColor.
 */
export const tuftColor = (T: TuftLook, lawn: Rgb, rnd: number): Rgb =>
  lawn.map((x) => x * (1 + (2 * rnd - 1) * T.colour)) as Rgb;

/**
 * What grass's colour is multiplied by `d` tiles from the camera (sRGB, per channel): the near
 * tint up to `full`, fading to none by `gone`. GLSL gladeNear.
 */
export function nearTint(N: NearLook, d: number): Rgb {
  const k = sstep(N.full, N.gone, d);
  return rgb(N.tint).map((t) => t + (1 - t) * k) as Rgb;
}

/**
 * The tufts for the shaders: TUFT_STEPS distances, then their shares (unused ones far), shrink,
 * colour, gap.
 */
export function tuftUniform(T: TuftLook): number[] {
  if (T.steps.length > TUFT_STEPS) throw new Error(`at most ${TUFT_STEPS} tuft steps`);
  const pad = Array.from({ length: TUFT_STEPS - T.steps.length }, () => [1e9, 0]);
  const steps = [...T.steps, ...pad];
  return [...steps.map(([from]) => from), ...steps.map(([, s]) => s), T.shrink, T.colour, T.gap];
}

/** The near tint for the shaders: the tint (sRGB numbers, not a colour three would make linear), full, gone. */
export const nearUniform = (N: NearLook) => ({ uNearTint: rgb(N.tint), uNear: [N.full, N.gone] });

/**
 * The tufts and the near tint in GLSL, for vertex and fragment shaders alike: uTufts
 * (tuftUniform), uNearTint and uNear (nearUniform). Needs HASH_PARS.
 */
export const TUFT_PARS = /* glsl */ `
uniform float uTufts[${2 * TUFT_STEPS + 3}];
uniform vec3 uNearTint;
uniform vec2 uNear;
// A tuft's chance numbers by its place (land.ts tuftChance).
float gladeTuftChance(vec2 xz, int k) {
  return hashI(int(floor(xz.x * 20.0)), int(floor(xz.y * 20.0)), k);
}
// Tiles from the camera along the ground (land.ts groundTiles); an orthographic view is far.
float gladeGroundTiles(vec3 p) {
  if (isOrthographic) return 1e6;
  return length(p.xz - cameraPosition.xz) / ${TILE.toFixed(1)};
}
// A tuft's size at d tiles, rank its own chance number (land.ts tuftSize).
float gladeTuftSize(float d, float rank) {
  for (int i = 0; i < ${TUFT_STEPS}; i++) {
    if (rank >= uTufts[${TUFT_STEPS} + i]) {
      return 1.0 - smoothstep(0.0, 1.0, (d - uTufts[i]) / max(uTufts[${2 * TUFT_STEPS}], 1e-6));
    }
  }
  return 1.0;
}
// How much of the lawn the tufts cover at d tiles (land.ts tuftCover).
float gladeTuftCover(float d) {
  float above = 1.0, cover = 0.0;
  for (int i = 0; i < ${TUFT_STEPS}; i++) {
    float share = uTufts[${TUFT_STEPS} + i];
    cover += (above - share)
      * (1.0 - smoothstep(0.0, 1.0, (d - uTufts[i]) / max(uTufts[${2 * TUFT_STEPS}], 1e-6)));
    above = share;
  }
  return cover + above;
}
// The fill on the lawn between the tufts where they cover cover of it: a crease (land.ts tuftGap).
float gladeTuftGap(float cover) {
  return mix(1.0, uTufts[${2 * TUFT_STEPS + 2}], cover);
}
// A tuft's colour: the lawn's there, lighter or darker by its chance number (land.ts tuftColor).
vec3 gladeTuftColor(vec3 lawn, float rnd) {
  return lawn * (1.0 + (2.0 * rnd - 1.0) * uTufts[${2 * TUFT_STEPS + 1}]);
}
// What grass's colour is multiplied by at d tiles (land.ts nearTint).
vec3 gladeNear(float d) {
  return mix(uNearTint, vec3(1.0), smoothstep(uNear.x, uNear.y, d));
}`;

// ---- the face under a cliff's cap ----

/**
 * Where a cliff's cap ends below the lawn on top, 3D units: its lowest leaves, which hang past the
 * cushion's foot (or its backing, if that reaches lower). The face is in the cap's shade from here
 * down. GLSL uCapUnder.x.
 */
export const capUnder = (C: CushionLook, L: LeafPlace) =>
  C.depth - C.coreInset + Math.max(L.size * 0.5 + L.layer + L.push, C.coreDrop);

/**
 * How much of the sun the cap takes from the face below it, 0..1, `below` 3D units under the cap's
 * lowest leaves: the cap stands `over` (its overhang) out from the face, so its shadow reaches
 * over · up / facing down the face, for a sun `up` high (the sun's direction's y) and `facing` the
 * face (its direction's part along the face's normal). A sun behind the face casts none on it: the
 * face has no sun there anyway. Its rim is soft, the softer the farther it reaches, and `wave`
 * (-1..1) moves it up or down a little, so it follows the leaves. GLSL gladeCapShadow.
 */
export function capShadow(over: number, below: number, facing: number, up: number, wave = 0) {
  if (below < 0) return 1;
  if (facing <= 1e-3 || up <= 0) return 0;
  const reach = (over * up) / facing;
  const soft = 0.04 + 0.2 * reach;
  return 1 - sstep(-soft, soft, below - reach * (1 + 0.25 * wave));
}

/**
 * The face under the cap is a crease (docs/look/README.md, Shadows, cloud shadows and creases):
 * what its fill light is multiplied by `below` 3D units under the cap's lowest leaves, `strength`
 * of it gone there and none `width` down, falling off as at a cliff's foot (terrain.contact).
 * GLSL gladeCapCrease.
 */
export function capCrease(width: number, strength: number, below: number) {
  const k = Math.min(1, Math.max(0, 1 - Math.max(below, 0) / Math.max(width, 1e-6)));
  return 1 - strength * k * k;
}

/**
 * The face under a cliff's cap for the shaders (uCap): where the cap ends, its overhang, and its
 * shade (CushionLook.shade).
 */
export const capUniform = (C: CushionLook, L: LeafPlace) => [
  capUnder(C, L),
  C.overhang,
  C.shade?.sun ?? 0,
  C.shade?.fill ?? 0,
  C.shade?.width ?? 1,
];

/**
 * What the face under a cliff's cap keeps of the sun and of the fill, `below` 3D units under the
 * cap's lowest leaves, for a sun `up` high and `facing` the face: [sun, fill], each 0..1. The
 * light chain multiplies them in (sun × (1 − shadow) + fill × crease).
 */
export function capShade(C: CushionLook, below: number, facing: number, up: number, wave = 0) {
  const S = C.shade;
  if (!S) return [1, 1];
  return [
    1 - S.sun * capShadow(C.overhang, below, facing, up, wave),
    capCrease(S.width, S.fill, below),
  ];
}

// ---- a cliff's face ----

/** The face's numbers for the shaders (uFace), in this order; GLSL reads each as gladeFace_<key>. */
const FACE_KEYS = [
  "tallFrom",
  "bandAt",
  "bandWidth",
  "bandSoft",
  "bandBreaks",
  "bandBreakSize",
  "period",
  "roseAt",
  "lavenderAt",
  "purpleFrom",
  "purpleTo",
  "edge",
  "line",
  "wobble",
  "wobbleScale",
  "streaks",
  "streakScale",
  "blotch",
  "blotchSize",
  "vStreaks",
  "haze",
  "hazeWidth",
  "hazeWave",
  "ambient",
  "sun",
  "shade",
  "follow",
] as const satisfies readonly (keyof FaceLook)[];

/** The face's numbers for the shaders (uFace). */
export const faceUniform = (F: FaceLook) => FACE_KEYS.map((k) => F[k]);

const mix3 = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Whether a face `levels` tall is a tall cliff. GLSL gladeFaceTall. */
export const faceTall = (F: FaceLook, levels: number) => levels >= F.tallFrom;

/**
 * How far down its set of stripes a point of a tall face is, in levels (0 the set's top, `period`
 * its foot), `y` levels up, the land's default level `base`. Below the base level's top it is a
 * set's foot: purple. GLSL gladeStripeDepth.
 */
export function stripeDepth(F: FaceLook, y: number, base: number): number {
  if (y < base) return F.period;
  return F.period - mod(y - base, F.period);
}

/**
 * A tall face's colour (sRGB) `d` levels down its set of stripes (stripeDepth); `c` is pink, rose,
 * mauve, lavender, purple. GLSL gladeTallColour.
 */
export function tallColour(F: FaceLook, c: readonly Rgb[], d: number): Rgb {
  const e = F.edge;
  const rose = mix3(c[1], c[2], sstep(F.roseAt, F.lavenderAt, d));
  let out = mix3(c[0], rose, sstep(F.roseAt - e, F.roseAt + e, d));
  out = mix3(out, c[3], sstep(F.lavenderAt - e, F.lavenderAt + e, d));
  out = mix3(out, c[4], sstep(F.purpleFrom, F.purpleTo, d));
  const k = (d - F.lavenderAt - 2 * e) / e;
  return mix3(out, [1, 1, 1], F.line * Math.exp(-k * k));
}

/**
 * A low face's colour (sRGB) `h` levels above its foot; `c` is salmon, band, foot. `smudge` 0..1:
 * how much the band breaks up there (soft noise along the face). GLSL gladeLowColour.
 */
export function lowColour(F: FaceLook, c: readonly Rgb[], h: number, smudge: number): Rgb {
  const out = mix3(c[2], c[0], sstep(F.bandAt - F.bandSoft, F.bandAt + F.bandSoft, h));
  const k = (h - F.bandAt) / F.bandWidth;
  return mix3(out, c[1], Math.exp(-k * k) * (1 - F.bandBreaks * smudge));
}

/**
 * The face's own light in the day (an sRGB factor per channel) on a face with normal `n`, the
 * day's sun from `sun`: ambient + sun × lambert, `shade` × `shadeTint` where the face is turned
 * away, easing in round a corner by the sun's bearing. GLSL gladeFaceDay.
 */
export function faceDay(F: FaceLook, n: V3, sun: V3): Rgb {
  const lit = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]);
  const flat = (v: V3) => {
    const l = Math.hypot(v[0] + 1e-5, v[2]);
    return [(v[0] + 1e-5) / l, v[2] / l];
  };
  const [nx, nz] = flat(n);
  const [sx, sz] = flat(sun);
  const k = sstep(-0.45, 0.65, nx * sx + nz * sz);
  return rgb(F.shadeTint).map(
    (t) => (F.ambient + F.sun * lit) * (F.shade * t + (1 - F.shade * t) * k),
  ) as Rgb;
}

/**
 * A cliff's face in GLSL (lowColour, tallColour, stripeDepth, faceDay), after LAND_PARS. Colours
 * are the preset's land colours (uniforms, light values; mixed as sRGB, as the TS does).
 */
export const FACE_PARS = /* glsl */ `
uniform float uFace[${FACE_KEYS.length}];
uniform vec3 uLandLow[3];
uniform vec3 uLandTall[5];
uniform vec3 uFaceShade;
${FACE_KEYS.map((k, i) => `#define gladeFace_${k} uFace[${i}]`).join("\n")}
bool gladeFaceTall(float levels) { return levels >= gladeFace_tallFrom; }
float gladeStripeDepth(float y, float base) {
  if (y < base) return gladeFace_period;
  return gladeFace_period - mod(y - base, gladeFace_period);
}
vec3 gladeTallColour(float d) {
  float e = gladeFace_edge;
  vec3 rose = mix(gladeToSRGB(uLandTall[1]), gladeToSRGB(uLandTall[2]), smoothstep(gladeFace_roseAt, gladeFace_lavenderAt, d));
  vec3 c = mix(gladeToSRGB(uLandTall[0]), rose, smoothstep(gladeFace_roseAt - e, gladeFace_roseAt + e, d));
  c = mix(c, gladeToSRGB(uLandTall[3]), smoothstep(gladeFace_lavenderAt - e, gladeFace_lavenderAt + e, d));
  c = mix(c, gladeToSRGB(uLandTall[4]), smoothstep(gladeFace_purpleFrom, gladeFace_purpleTo, d));
  float k = (d - gladeFace_lavenderAt - 2.0 * e) / e;
  return mix(c, vec3(1.0), gladeFace_line * exp(-k * k));
}
vec3 gladeLowColour(float h, float smudge) {
  vec3 c = mix(gladeToSRGB(uLandLow[2]), gladeToSRGB(uLandLow[0]), smoothstep(gladeFace_bandAt - gladeFace_bandSoft, gladeFace_bandAt + gladeFace_bandSoft, h));
  float k = (h - gladeFace_bandAt) / gladeFace_bandWidth;
  return mix(c, gladeToSRGB(uLandLow[1]), exp(-k * k) * (1.0 - gladeFace_bandBreaks * smudge));
}
vec3 gladeFaceDay(vec3 n, vec3 sun) {
  float lit = max(dot(n, sun), 0.0);
  float facing = dot(normalize(n.xz + vec2(1e-5, 0.0)), normalize(sun.xz + vec2(1e-5, 0.0)));
  vec3 tint = gladeToSRGB(uFaceShade);
  return (gladeFace_ambient + gladeFace_sun * lit) * mix(gladeFace_shade * tint, vec3(1.0), smoothstep(-0.45, 0.65, facing));
}`;

// ---- real leaves ----

export interface LeafList {
  matrices: number[];
  colors: string[];
}

/**
 * One stamp at (x, y, z), radius r. The material turns the quad to the camera and reads its
 * diagonal: x the radius, y 1 + tone, z 1 + seed (0..1, its shape).
 */
export function pushLeaf(
  out: LeafList,
  x: number,
  y: number,
  z: number,
  r: number,
  tone: number,
  seed: number,
) {
  out.matrices.push(r, 0, 0, 0, 0, 1 + tone, 0, 0, 0, 0, 1 + seed * 0.999, 0, x, y, z, 1);
  out.colors.push("#ffffff");
}

/**
 * Tufts along a ground line from p0 to p1 (x, z) at height y, out toward n, on the world
 * lattice of `topSpacing` along the line's direction (so two pieces of one line agree), each
 * jittered and toned as the lawn there (its own chance colour is the shader's). `key` tells rows
 * apart; `keep` says where the ground is lawn.
 */
export function pushLine(
  out: LeafList,
  land: LandLook,
  p0: [number, number],
  p1: [number, number],
  y: number,
  key: number,
  lift: number,
  keep: (x: number, z: number) => boolean = () => true,
) {
  const L = land.leaves;
  const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (len < 1e-6) return;
  const t: [number, number] = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
  const n: [number, number] = [t[1], -t[0]];
  const u0 = p0[0] * t[0] + p0[1] * t[1];
  const line =
    Math.round((p0[0] * n[0] + p0[1] * n[1]) * 64) * 31 + Math.round(Math.atan2(t[1], t[0]) * 100);
  const phase = hashI(line, key, 1);
  for (let k = Math.ceil(u0 / L.topSpacing - phase); (k + phase) * L.topSpacing < u0 + len; k++) {
    const u = (k + phase) * L.topSpacing - u0;
    if (u < 0) continue;
    const [h1, h2, h3, h4] = [
      hashI(k, line, key * 8 + 1),
      hashI(k, line, key * 8 + 2),
      hashI(k, line, key * 8 + 3),
      hashI(k, line, key * 8 + 4),
    ];
    const along = u + (h1 - 0.5) * L.jitter * L.topSpacing;
    const across = (h2 - 0.5) * L.jitter * L.topSpacing * 0.5;
    const x = p0[0] + t[0] * along + n[0] * across;
    const z = p0[1] + t[1] * along + n[1] * across;
    if (!keep(x, z)) continue;
    const r = (L.lawnSize / 2) * (1 + (h3 - 0.5) * L.jitter);
    pushLeaf(
      out,
      x,
      y + (h2 - 0.5) * L.jitter * 0.04,
      z,
      r,
      lawnTone(land.tone, x, y, z, 9, lift),
      h4,
    );
  }
}

/** A ring of tufts round (cx, cz), radius `rad`, at height y, toned as the lawn there. */
export function pushRing(
  out: LeafList,
  land: LandLook,
  cx: number,
  cz: number,
  rad: number,
  y: number,
  lift: number,
  keep: (x: number, z: number) => boolean,
) {
  const L = land.leaves;
  const count = Math.max(5, Math.round((2 * Math.PI * rad) / L.topSpacing));
  const key = Math.round(cx * 64) * 4099 + Math.round(cz * 64);
  for (let k = 0; k < count; k++) {
    const [h1, h2, h3, h4] = [
      hashI(key, k, 1),
      hashI(key, k, 2),
      hashI(key, k, 3),
      hashI(key, k, 4),
    ];
    const a = (k / count) * 2 * Math.PI + h1 * 0.3;
    const rr = rad + (h2 - 0.5) * L.jitter * 0.3;
    const [x, z] = [cx + Math.cos(a) * rr, cz + Math.sin(a) * rr];
    if (!keep(x, z)) continue;
    const r = (L.lawnSize / 2) * (1 + (h3 - 0.5) * L.jitter);
    pushLeaf(out, x, y, z, r, lawnTone(land.tone, x, y, z, 9, lift), h4);
  }
}

// ---- GLSL ----

/** hashI in GLSL (land.ts hashI), bit for bit. */
export const HASH_PARS = /* glsl */ `
float hashI(int i, int j, int k) {
  uint h = (uint(i) * 0x27d4eb2du) ^ (uint(j) * 0x165667b1u) ^ (uint(k) * 0x9e3779b1u);
  h = (h ^ (h >> 15u)) * 0x85ebca6bu;
  h ^= h >> 13u;
  return float(h & 0xFFFFFFu) / 16777216.0;
}`;

/**
 * sRGB <-> linear, and the land's own color pipeline. Needs glade_noise and the host's light chain
 * (glade_light_pars, which a lit material has before this).
 */
export const LAND_PARS = /* glsl */ `
uniform sampler2D uField;
uniform float uTone[19];
uniform vec3 uGreens[2];
uniform float uPattern[7];
uniform vec3 uRefSunDir, uRefSun, uRefSky, uRefSide, uRefBelow;
// tone.ground on grass at the land's default level, set before the tone is read.
float gladeLift = 0.0;
// The face under a cliff's cap: how much of the sun the cap takes away there, and what its fill
// is multiplied by (gladeCapShadow, gladeCapCrease); none and 1 elsewhere.
float gladeCapShade = 0.0;
float gladeCrease = 1.0;
// How much of the sun the cap takes from the face below it (land.ts capShadow).
float gladeCapShadow(float over, float below, float facing, float up, float wave) {
  if (below < 0.0) return 1.0;
  if (facing <= 1e-3 || up <= 0.0) return 0.0;
  float reach = over * up / facing;
  float soft = 0.04 + 0.2 * reach;
  return 1.0 - smoothstep(-soft, soft, below - reach * (1.0 + 0.25 * wave));
}
// What the fill on the face under the cap is multiplied by: a crease (land.ts capCrease).
float gladeCapCrease(float width, float strength, float below) {
  float k = clamp(1.0 - max(below, 0.0) / max(width, 1e-6), 0.0, 1.0);
  return 1.0 - strength * k * k;
}
vec3 gladeToLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 gladeToSRGB(vec3 c) {
  c = max(c, 0.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
${HASH_PARS}
// The field at q (noise cells): lod 0 where a stamp's tone must match the CPU's bake.
vec4 gladeField(vec2 q) { return texture2D(uField, q / ${FIELD_CELLS.toFixed(1)}); }
vec4 gladeField0(vec2 q) { return textureLod(uField, q / ${FIELD_CELLS.toFixed(1)}, 0.0); }
// The sandbox's tone (land.ts landTone); exact selects the lod-0 lookups, own is a leaf's own
// random offset.
float fieldTone(vec3 n, vec3 p, float h, float inward, float under, bool exact, float own) {
  float bias = uTone[0], byHeight = uTone[1], byNormal = uTone[2], normalPower = uTone[3];
  float tUnder = uTone[4], underWidth = uTone[5], rimK = uTone[6], rimWidth = uTone[7];
  float rimWarp = uTone[8], rimWarpSize = uTone[9], detailK = uTone[10], detailSize = uTone[11];
  float spread = uTone[12];
  float shadeK = uTone[13], shadeSize = uTone[14];
  vec2 qd = vec2(p.x - p.y * 0.6, p.z + p.y * 0.8) / detailSize + 17.0;
  vec2 qw = p.xz / rimWarpSize + vec2(3.7, 9.2);
  vec2 qs = p.xz / shadeSize + vec2(11.3, 4.7);
  float detailN, warpN, shadeN;
  if (exact) {
    detailN = gladeField0(qd).a; warpN = gladeField0(qw).g; shadeN = gladeField0(qs).b;
  } else {
    detailN = gladeField(qd).a; warpN = gladeField(qw).g; shadeN = gladeField(qs).b;
  }
  float up = sign(n.y) * pow(abs(n.y), normalPower);
  float hh = clamp(h, 0.0, 1.0);
  float shade = smoothstep(0.42, 0.62, shadeN) * smoothstep(0.3, 0.9, n.y);
  float rim = (gladeLift != 0.0 ? uTone[16] : 1.0) * byNormal * up * 0.5 * rimK
    * (1.0 - smoothstep(0.0, max(rimWidth, 1e-3), inward + (warpN * 2.0 - 1.0) * rimWarp));
  float vary = clamp((detailN * 2.0 - 1.0) * detailK, -spread, spread) + own;
  return bias + byHeight * (hh - 0.5) + byNormal * up * 0.5
    - under * tUnder * (1.0 - smoothstep(0.0, max(underWidth, 1e-3), hh))
    + vary - shadeK * shade - rim + gladeLift;
}
float fieldTone(vec3 n, vec3 p, float h, float inward, float under, bool exact) {
  return fieldTone(n, p, h, inward, under, exact, 0.0);
}
${PATTERN_LAYERS.map(
  (
    { turn, at },
    i,
  ) => `// The pattern's layer ${i} at xz, a cell \`cell\` 3D units: a place in the field (land.ts patternAt).
vec2 gladePatternAt${i}(vec2 xz, float cell) {
  const float c = ${Math.cos(turn).toFixed(9)}, s = ${Math.sin(turn).toFixed(9)};
  return vec2(xz.x * c - xz.y * s, xz.x * s + xz.y * c) / cell + vec2(${at[0].toFixed(4)}, ${at[1].toFixed(4)});
}`,
).join("\n")}
// How much of the light green shows at xz on the ground, 0..1 (land.ts lawnPattern): by the place
// alone. exact: the lod-0 lookups, where a tuft takes the lawn's colour at its centre.
float gladePattern(vec2 xz, bool exact) {
  vec2 qa = gladePatternAt0(xz, uPattern[0]), qb = gladePatternAt1(xz, uPattern[1]);
  float big = exact ? gladeField0(qa).r : gladeField(qa).r;
  float wisp = exact ? gladeField0(qb).r : gladeField(qb).r;
  return smoothstep(uPattern[3], uPattern[4], mix(big, wisp, uPattern[2]));
}
// How much of the pattern shows at xz, by its distance from the camera along the ground
// (land.ts patternShows): all of it near, none far off. An orthographic view is far.
float gladePatternShows(vec2 xz) {
  if (isOrthographic) return 0.0;
  float d = length(xz - cameraPosition.xz) / ${TILE.toFixed(1)};
  return 1.0 - smoothstep(uPattern[5], uPattern[6], d);
}
// The lawn's green at xz, sRGB: its deep green and its light green mixed by the pattern, which
// fades far off to one even blend of the two (land.ts lawnGreen, lawnPatternSeen).
vec3 gladeGreen(vec2 xz, bool exact) {
  float even = smoothstep(uPattern[3], uPattern[4], 0.5);
  float w = mix(even, gladePattern(xz, exact), gladePatternShows(xz));
  return mix(gladeToSRGB(uGreens[1]), gladeToSRGB(uGreens[0]), w);
}
// What grass's colour is multiplied by at tone t: 1 on the open lawn (land.ts grassShade).
float gladeGrassShade(float t) {
  float openTone = uTone[0] + uTone[1] * 0.5 + uTone[2] * 0.5;
  return max(0.0, 1.0 + uTone[18] * (clamp(t, 0.0, 1.3) - openTone));
}
// Grass's colour at tone t, at xz on the ground, sRGB: the lawn's green there times its shade
// (land.ts grassColor). The ground, its tufts and a cliff's cap all take it.
vec3 gladeGrassColor(float t, vec2 xz, bool exact) {
  return gladeGreen(xz, exact) * gladeGrassShade(t);
}
// A leaf's flat green: grass's colour at its tone rounded to a step, at its centre xz
// (land.ts leafGreen).
vec3 gladeLeafColor(float t, vec2 xz) {
  float n = max(uTone[17], 1.0);
  return gladeGrassColor((floor(t * n) + 0.5) / n, xz, true);
}
// A leaf stamp's signed distance (negative inside) at p in stamp units (radius 1): a small middle
// and six to eight rounded fingers. seed 0..1 picks the leaf; the integer hash keeps it cheap.
float gladeLeafShape(vec2 p, float seed) {
  int s = int(seed * 1048576.0);
  float n = 6.0 + floor(hashI(s, 1, 17) * 3.0);
  float a0 = hashI(s, 2, 17) * 6.2831853;
  float k0 = floor((atan(p.y, p.x) - a0) * n / 6.2831853 + 0.5);
  float d = length(p) - 0.28;
  for (int j = -1; j <= 1; j++) {
    float k = k0 + float(j);
    int kk = int(mod(k, n));
    float axis = a0 + (k + (hashI(s, kk, 18) - 0.5) * 0.45) * 6.2831853 / n;
    vec2 dir = vec2(cos(axis), sin(axis));
    float len = 0.56 + 0.22 * hashI(s, kk, 19);
    float w = 0.16 + 0.05 * hashI(s, kk, 20);
    float t = clamp(dot(p, dir), 0.0, len);
    d = min(d, length(p - dir * t) - w);
  }
  return d;
}
// The light the land's colours are written in (the style's chain.asLit) on a surface with normal
// n: the noon sun from its own direction, and the noon fill.
vec3 gladeRefLight(vec3 n) {
  float up = max(n.y, 0.0), down = max(-n.y, 0.0);
  up *= up; down *= down;
  return uRefSun * max(dot(n, uRefSunDir), 0.0)
    + uRefSky * up + uRefSide * (1.0 - up - down) + uRefBelow * down;
}
// A land colour's base colour (light values): the colour is written (sRGB) as it looks in the
// noon light on a surface with normal n; where the look's colours are base colours, itself.
vec3 gladeLandBase(vec3 written, vec3 n) {
  vec3 lin = gladeToLinear(written);
  return uAsLit.x > 0.0 ? gladeUntone(lin) / max(gladeRefLight(n), vec3(1e-4)) : lin;
}
// The land's colour by the light chain, as light values, without the haze: its base colour times
// the hour's sun from L (its own direction, or the day's for faces that keep the day's pattern),
// less the shadow (shade 0..1) and what the clouds hold back (cloud, gladeCloud there), and the
// fill, dimmed in a crease (below 1). A look without a chain shows the colour as written.
vec3 gladeLandLit(vec3 written, vec3 n, vec3 L, float cloud, float shade, float crease) {
  if (uChain < 0.5) return gladeToLinear(written);
  vec3 light = uSunLight * max(dot(n, L), 0.0) * (1.0 - clamp(shade, 0.0, 1.0)) * cloud
    + gladeFill(n) * crease;
  return gladeLandBase(written, n) * light;
}`;

// ---- the cushion's shape ----

/** A profile point: d out from the outline (<= 0), y, and its normal (nd out, ny up). */
export type ProfilePoint = [number, number, number, number];

/**
 * The cushion's profile from its foot up to where its top rounding ends: `rows` resampled every `step` of arc (the leaf rows), `all` the outline's points
 * (the swept core).
 */
export function cushionProfile(
  C: CushionLook,
  bottom: number,
  crest: number,
  step: number,
): { rows: ProfilePoint[]; all: ProfilePoint[] } {
  const span = Math.max(crest - bottom, 1e-3);
  const rb = Math.max(1e-3, Math.min(C.tuck, span / 2));
  const rt = Math.max(1e-3, Math.min(C.radius, span / 2));
  // The top rounding reaches back at least to the face's top (overhang in from the outline), so
  // on a cap cut short over water, whose rounding is low, no gap opens between it and the lawn.
  const rtx = Math.max(rt, C.overhang);
  /** The outline as points at most `res` apart along it. */
  const outline = (res: number): ProfilePoint[] => {
    const out: ProfilePoint[] = [];
    /** A quarter of an ellipse round (cd, cy), rx across and ry up. */
    const arc = (cd: number, cy: number, rx: number, ry: number, q0: number, q1: number) => {
      const n = Math.max(2, Math.ceil((Math.abs(q1 - q0) * Math.max(rx, ry)) / res));
      for (let i = out.length ? 1 : 0; i <= n; i++) {
        const q = q0 + ((q1 - q0) * i) / n;
        const [nd, ny] = [ry * Math.cos(q), rx * Math.sin(q)];
        const l = Math.hypot(nd, ny);
        out.push([cd + rx * Math.cos(q), cy + ry * Math.sin(q), nd / l, ny / l]);
      }
    };
    arc(-rb, bottom + rb, rb, rb, -Math.PI / 2, 0);
    const side = crest - rt - (bottom + rb);
    const ns = Math.max(1, Math.ceil(side / res));
    for (let i = 1; i < ns && side > 0; i++) out.push([0, bottom + rb + (side * i) / ns, 1, 0]);
    arc(-rtx, crest - rt, rtx, rt, 0, Math.PI / 2);
    return out;
  };
  // Rows from a fine outline; the core (under the leaves) needs far fewer points.
  const pts = outline(step / 4);
  const rows: ProfilePoint[] = [];
  let acc = 0;
  let next = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    while (next <= acc + l) {
      const f = l ? (next - acc) / l : 0;
      const m = p.map((v, k) => v + (q[k] - v) * f) as ProfilePoint;
      const nl = Math.hypot(m[2], m[3]) || 1;
      rows.push([m[0], m[1], m[2] / nl, m[3] / nl]);
      next += step;
    }
    acc += l;
  }
  return { rows, all: outline(0.12) };
}

/**
 * The radius of the cushion's rounded convex corner at offset s from the face (turn theta, the
 * two edges' lengths): the style's `corner` at the outline (s = overhang), less further in,
 * capped so the rounding still covers the block's corner and fits its edges.
 */
export function cornerRadius(
  C: CushionLook,
  s: number,
  theta: number,
  lenA: number,
  lenB: number,
): number {
  if (theta <= 1e-6) return 0;
  const interior = Math.PI - theta;
  // About covering the block's corner (r (1 - sin(interior / 2)) <= s, give or take 0.06, as
  // in the sandbox); where the corner still pokes through, the plug (terrain.ts) shows green.
  const cover = (s + 0.06) / Math.max(1e-3, 1 - Math.sin(interior / 2));
  const fit = s + Math.min(lenA, lenB) / 2 / Math.max(Math.tan(theta / 2), 1e-6);
  return Math.max(0, Math.min(C.corner + s - C.overhang, cover, fit));
}

/** Smooth 3D value noise 0..1 (hashI), for denting the faces. */
export function noise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = smooth(x - xi);
  const fy = smooth(y - yi);
  const fz = smooth(z - zi);
  const sx = xi + seed * 7919;
  const sz = zi + seed * 104729;
  const c000 = hashI(sx, yi, sz);
  const c100 = hashI(sx + 1, yi, sz);
  const c010 = hashI(sx, yi + 1, sz);
  const c110 = hashI(sx + 1, yi + 1, sz);
  const c001 = hashI(sx, yi, sz + 1);
  const c101 = hashI(sx + 1, yi, sz + 1);
  const c011 = hashI(sx, yi + 1, sz + 1);
  const c111 = hashI(sx + 1, yi + 1, sz + 1);
  const a0 = c000 + (c100 - c000) * fx;
  const a1 = c010 + (c110 - c010) * fx;
  const b0 = c001 + (c101 - c001) * fx;
  const b1 = c011 + (c111 - c011) * fx;
  const a = a0 + (a1 - a0) * fy;
  return a + (b0 + (b1 - b0) * fy - a) * fz;
}
