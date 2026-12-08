// The land from the cliff sandbox: what the cushions, leaves, lawn
// and cliff faces share between the geometry builders (TS) and the shaders (GLSL).
//
// - hashI: an integer hash, bit for bit the same in both, so a stamp the CPU instances and the
//   one the lawn shader traces in the same cell are the same stamp.
// - The field: one tileable noise texture (four channels: patch, rim warp, shade, detail) that
//   the CPU samples (bilinear, as the GPU does at mip 0) to bake real leaves' tones, and the
//   shaders sample for the core and the lawn.
// - landTone / LAND_PARS fieldTone: the sandbox's tone, the same formula on both sides.
// - LAND_PARS also holds the leaf stamp's shape, the color ramp, the day-relative light and the
//   grade's inverse.
// - lawnRamp: the ramp's greens made lighter (land.lightness).
// - The lawn's tufts and its near tint by the distance from the camera along the ground (tuftSize,
//   tuftColor, nearTint; GLSL TUFT_PARS), the same in TS and GLSL: tests check the TS.

import type { V3 } from "@glade/render";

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
   * The lawn between the tufts, where they all stand: its colour times this, a little darker than
   * their tops, which gives the lawn its depth close up (shot 2). Where fewer stand, less darker.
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
   * A few large areas of slightly brighter light across the lawn, and no darker ones: how much
   * brighter (tone) at their middle, their size, and where in the field (0..1, its middle 0.5)
   * they begin and are whole. A field value above 0.56 is a third of the lawn, above 0.68 a tenth.
   */
  patch: number;
  patchSize: number;
  patchFrom: number;
  patchTo: number;
  /**
   * The most the patches and the detail move a tone from its surface's, either way. A leaf's own
   * random offset (leaves.rand) comes on top, so leaves next to each other mostly share a green.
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
   * How much of the rim the open ground gets (grass with the `ground` lift): on raised tops the
   * rim is their darker edge band; on the ground, already darker, it read as a dark ring round
   * every pond and drop.
   */
  groundRim: number;
}

export interface FaceLook {
  topLine: number;
  bandAt: number;
  bandWidth: number;
  soft: number;
  wobble: number;
  wobbleScale: number;
  streaks: number;
  streakScale: number;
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
  /**
   * Levels above the base level carry one column of bands by absolute height (the game's
   * strata: the same band at the same height on every face), `period` levels deep, counted down
   * from the levels base + period, base + 2 period, ...; positions in levels down that column:
   * light salmon fading to salmon by `lightTo`, the seam at `seamDepth` (`seamSpread` wide, with
   * pebbles), lavender from `lavenderAt`, fading to pink from `pinkFrom` to `pinkTo`, then the
   * lower salmon from `lowAt`, a light line (`line`) on its top edge.
   */
  period: number;
  lightTo: number;
  seamDepth: number;
  seamSpread: number;
  lavenderAt: number;
  pinkFrom: number;
  pinkTo: number;
  lowAt: number;
  line: number;
  /** Levels under the base level's top over which a taller wall's column fades into the brick. */
  blend: number;
  /** Softness of the brick's band edges (fraction of a level). */
  bandSoft: number;
  dent: number;
  dentSize: number;
  blotch: number;
  blotchSize: number;
  vStreaks: number;
  topLight: number;
  seam: number;
  seamAt: number;
  seamWidth: number;
}

export interface DaylightLook {
  sun: { color: string; intensity: number; azimuth: number; elevation: number };
  ambient: { sky: string; ground: string; intensity: number };
  /** The grade the colors were sampled under; the land undoes it (absent: the look's own). */
  grade?: { saturation?: number; contrast?: number; lift?: string; gain?: string };
}

export interface LandLook {
  cushion: CushionLook;
  leaves: LeafPlace;
  tone: ToneLook;
  /**
   * How light the lawn is: each green of the grass ramp has its lightness (OKLab L) times 1 + this,
   * keeping its hue and staying as vivid (lawnRamp). 0 is the greens as written, as light as the
   * open lawn before Look 2.5; 0.41 is as light as reference 15's lawn.
   */
  lightness: number;
  /** The lawn deeper near the camera. */
  near: NearLook;
  face: FaceLook;
  /** The midday light and grade, the ones the colors were tuned in. */
  daylight: DaylightLook;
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
 * offset. The brighter patches and the detail stray at most tone.spread from the surface's tone;
 * own comes on top. The same as GLSL fieldTone.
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
  const patch =
    T.patch *
    sstep(
      T.patchFrom,
      T.patchTo,
      fieldAt((p[0] + p[1] * 0.7) / T.patchSize, (p[2] - p[1] * 0.4) / T.patchSize, 0),
    );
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
  const vary = Math.min(T.spread, Math.max(-T.spread, patch + detail * T.detail)) + own;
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

/** An sRGB color as 0..1 channels. */
export type Rgb = [number, number, number];

const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

/** The ramp's color at tone t (sRGB): dark .. mid .. light, a little past light. GLSL gladeGrassColor. */
export function grassColor(grass: readonly [string, string, string], t: number): Rgb {
  const [d, m, l] = grass.map(rgb);
  const u = Math.min(1.3, Math.max(0, t));
  const [a, b, k] = u < 0.5 ? [d, m, u * 2] : [m, l, u * 2 - 1];
  return a.map((x, i) => x + (b[i] - x) * k) as Rgb;
}

/** A leaf's flat green: the ramp at its tone rounded to one of `steps` steps. GLSL gladeLeafColor. */
export function leafGreen(grass: readonly [string, string, string], steps: number, t: number): Rgb {
  const n = Math.max(steps, 1);
  return grassColor(grass, (Math.floor(t * n) + 0.5) / n);
}

/** Grass wholly in the sun's shadow: its day color times the shade's. GLSL gladeShaded. */
export const shadedGreen = (c: Rgb, shade: string): Rgb => {
  const s = rgb(shade);
  return c.map((x, i) => x * s[i]) as Rgb;
};

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number) => {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
};

/** sRGB (0..1) to OKLab, and back (clamped to sRGB). */
export function oklab([r, g, b]: Rgb): Rgb {
  const [lr, lg, lb] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const hex = (c: Rgb) =>
  "#" +
  c
    .map((x) =>
      Math.round(Math.min(1, Math.max(0, x)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

/**
 * The grass ramp's greens made lighter (land.lightness): each one's lightness (OKLab L) times
 * 1 + `lightness`, so a brighter area stays as much brighter than the lawn round it; its hue kept,
 * and its chroma grown with the square root of its lightness, so a lighter green stays as vivid.
 * 0 returns them as written.
 */
export function lawnRamp(
  grass: readonly [string, string, string],
  lightness: number,
): [string, string, string] {
  if (lightness === 0) return [...grass];
  return grass.map((g) => {
    const [L, a, b] = oklab(rgb(g));
    const lighter = Math.min(1, L * (1 + lightness));
    const k = Math.sqrt(lighter / Math.max(L, 1e-3));
    return hex(fromOklab([lighter, a * k, b * k]));
  }) as [string, string, string];
}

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

/** What the lawn between the tufts is multiplied by where they cover `cover` of it. GLSL gladeTuftGap. */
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
// The lawn between the tufts where they cover cover of it: a little darker (land.ts tuftGap).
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

/** sRGB <-> linear, and the land's own color pipeline. Needs glade_noise. */
export const LAND_PARS = /* glsl */ `
uniform sampler2D uField;
uniform float uTone[22];
uniform vec3 uLandGrass[3];
uniform vec3 uGrassShade;
uniform vec3 uSunDir, uSunCol, uSky, uGround;
uniform vec3 uRefSunDir, uRefSunCol, uRefSky, uRefGround;
uniform vec3 uGradeLift, uGradeGain;
uniform vec2 uGrade;
uniform vec3 uShadowTint;
float gladeSunShadow = 1.0;
// tone.ground on grass at the land's default level, set before the tone is read.
float gladeLift = 0.0;
float gladeShade = 0.0;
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
  float patchK = uTone[12], patchSize = uTone[13], spread = uTone[14];
  float patchFrom = uTone[20], patchTo = uTone[21];
  float shadeK = uTone[15], shadeSize = uTone[16];
  vec2 qp = vec2(p.x + p.y * 0.7, p.z - p.y * 0.4) / patchSize;
  vec2 qd = vec2(p.x - p.y * 0.6, p.z + p.y * 0.8) / detailSize + 17.0;
  vec2 qw = p.xz / rimWarpSize + vec2(3.7, 9.2);
  vec2 qs = p.xz / shadeSize + vec2(11.3, 4.7);
  float patchN, detailN, warpN, shadeN;
  if (exact) {
    patchN = gladeField0(qp).r; detailN = gladeField0(qd).a; warpN = gladeField0(qw).g; shadeN = gladeField0(qs).b;
  } else {
    patchN = gladeField(qp).r; detailN = gladeField(qd).a; warpN = gladeField(qw).g; shadeN = gladeField(qs).b;
  }
  float up = sign(n.y) * pow(abs(n.y), normalPower);
  float hh = clamp(h, 0.0, 1.0);
  float shade = smoothstep(0.42, 0.62, shadeN) * smoothstep(0.3, 0.9, n.y);
  float rim = (gladeLift != 0.0 ? uTone[18] : 1.0) * byNormal * up * 0.5 * rimK
    * (1.0 - smoothstep(0.0, max(rimWidth, 1e-3), inward + (warpN * 2.0 - 1.0) * rimWarp));
  float bright = patchK * smoothstep(patchFrom, patchTo, patchN);
  float vary = clamp(bright + (detailN * 2.0 - 1.0) * detailK, -spread, spread) + own;
  return bias + byHeight * (hh - 0.5) + byNormal * up * 0.5
    - under * tUnder * (1.0 - smoothstep(0.0, max(underWidth, 1e-3), hh))
    + vary - shadeK * shade - rim + gladeLift;
}
float fieldTone(vec3 n, vec3 p, float h, float inward, float under, bool exact) {
  return fieldTone(n, p, h, inward, under, exact, 0.0);
}
// The ramp, in sRGB: dark .. mid .. light, running a little past light for light patches.
vec3 gladeGrassColor(float t) {
  t = clamp(t, 0.0, 1.3);
  vec3 d = gladeToSRGB(uLandGrass[0]), m = gladeToSRGB(uLandGrass[1]), l = gladeToSRGB(uLandGrass[2]);
  return t < 0.5 ? mix(d, m, t * 2.0) : mix(m, l, t * 2.0 - 1.0);
}
// A leaf's flat green: the ramp at its tone, rounded to a step (land.ts leafGreen).
vec3 gladeLeafColor(float t) {
  float n = max(uTone[19], 1.0);
  return gladeGrassColor((floor(t * n) + 0.5) / n);
}
// Grass in the sun's shadow (shade 0..1): its day color times the shade's (sRGB), a dark green.
vec3 gladeShaded(vec3 c, float shade) {
  return c * mix(vec3(1.0), gladeToSRGB(uGrassShade), clamp(shade, 0.0, 1.0));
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
vec3 gladeIrradiance(vec3 n, vec3 L, vec3 sun, vec3 sky, vec3 gnd, float shadow) {
  return mix(gnd, sky, 0.5 + 0.5 * n.y) + sun * max(dot(n, L), 0.0) * shadow;
}
// The color shown: the day color (sRGB) times this light over the day's at normal n (with the
// sun's shadow and the shade's tint), then the grade undone, so the grade pass lands on it.
// Returns linear light for three's output. L is the direction this light's sun is taken from
// (its own, or the day's for faces that keep the day's pattern, ).
vec3 gladeLand(vec3 dayColor, vec3 n, vec3 L) {
  vec3 now = gladeIrradiance(n, L, uSunCol, uSky, uGround, gladeSunShadow);
  vec3 ref = gladeIrradiance(n, uRefSunDir, uRefSunCol, uRefSky, uRefGround, 1.0);
  vec3 lin = gladeToLinear(dayColor) * now / max(ref, vec3(1e-4));
  lin *= mix(vec3(1.0), uShadowTint, gladeShade);
  vec3 t = clamp(gladeToSRGB(lin), 0.0, 1.0);
  float l = dot(t, vec3(0.2126, 0.7152, 0.0722));
  vec3 c = l + (t - l) / max(uGrade.y, 1e-3);
  c = (c - 0.5) / max(uGrade.x, 1e-3) + 0.5;
  vec3 lift = gladeToSRGB(uGradeLift), gain = gladeToSRGB(uGradeGain);
  c = (c - lift) / max(gain - lift, vec3(1e-3));
  return gladeToLinear(clamp(c, 0.0, 1.0));
}
vec3 gladeLand(vec3 dayColor, vec3 n) {
  return gladeLand(dayColor, n, uSunDir);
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
  /** The outline as points at most `res` apart along it. */
  const outline = (res: number): ProfilePoint[] => {
    const out: ProfilePoint[] = [];
    const arc = (cd: number, cy: number, r: number, q0: number, q1: number) => {
      const n = Math.max(2, Math.ceil((Math.abs(q1 - q0) * r) / res));
      for (let i = out.length ? 1 : 0; i <= n; i++) {
        const q = q0 + ((q1 - q0) * i) / n;
        out.push([cd + r * Math.cos(q), cy + r * Math.sin(q), Math.cos(q), Math.sin(q)]);
      }
    };
    arc(-rb, bottom + rb, rb, -Math.PI / 2, 0);
    const side = crest - rt - (bottom + rb);
    const ns = Math.max(1, Math.ceil(side / res));
    for (let i = 1; i < ns && side > 0; i++) out.push([0, bottom + rb + (side * i) / ns, 1, 0]);
    arc(-rt, crest - rt, rt, 0, Math.PI / 2);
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
