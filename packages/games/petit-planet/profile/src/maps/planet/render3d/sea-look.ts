// How the sea round the island and its shore look (docs/look/README.md, The sea and the shore):
// from the dry sand, a soft band of wet sand, then the water's edge, where the sand shows through
// the shallowest water; a thin line of lacy foam out on a waterline that waves along the beach; a
// light band of shallow water, deeper blue further out, with soft lighter patches close in; and in
// the flat views (Iso) the sea fading into the backdrop of the hour. One ramp by the distance from
// the map's edge, in tiles, for the beach's sand and the sea alike, so the edge where one meets the
// other has the same colour on both sides and never shows as a straight line. The same rules in TS
// (tests/planet/sea-look.test.ts) and in GLSL: SEA_PARS, for the sea's material and the sand's.

import { hashI } from "./land";
import { waterPatch, type PatchLook } from "./water-look";

/** The sea's own numbers (style shared.sea), in tiles out from the map's edge. */
export interface SeaLook {
  /** Where the shallow water turns to the deep colour: from the first to the second. */
  shallow: [number, number];
  /** In a flat view (Iso): where the sea fades into the backdrop, from the first to the second. */
  fade: [number, number];
  /**
   * The water's edge, at the map's edge: the wet sand's colour with `share` of the shallow
   * water's, on the last `in` tiles of the beach and in the sea, turning to the water's own
   * colour over `reach` tiles out.
   */
  edge: { share: number; in: number; reach: number };
  /**
   * The foam: a line `width` tiles across, `at` tiles out, which waves in and out by up to
   * `wobble` tiles in waves about `size` tiles long; `lace` 0..1 how much it thins here and
   * there close in, where a tile spans many pixels.
   */
  foam: { at: number; width: number; wobble: number; size: number; lace: number };
  /**
   * The wet sand behind the water's edge: shared.terrain.sand.wetWidth tiles deep, more or less
   * by `wobble` of it along the beach, so its edge to the dry sand waves.
   */
  wet: { wobble: number };
  /**
   * Soft round lighter patches on the sea (water-look.ts PatchLook, 3D units), seen close in:
   * whole while a pixel spans `fine[0]` of a tile or less, gone by `fine[1]`. Under a full patch
   * the sea is `strength` of the way to the foam's colour.
   */
  patches: PatchLook & { fine: [number, number] };
}

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** hashI's third numbers for the waterline's waves, the wet sand's edge and the foam's lace. */
const SEED = { line: 41, wet: 42, lace: 43 } as const;
/** Cells added before hashing, so the sea far west and north of the map hashes numbers above 0. */
const OFFSET = 4096;
/** 3D units added before the sea's patches are found, for the same reason. */
export const SEA_PATCH_OFFSET = 8192;

/**
 * A soft noise on the ground, 0..1: the hash at each whole point, blended smoothly between them,
 * so it has no edge and no line. GLSL gladeSeaNoise, number for number.
 */
export function seaNoise(x: number, z: number, seed: number): number {
  const [ix, iz] = [Math.floor(x) + OFFSET, Math.floor(z) + OFFSET];
  const [fx, fz] = [sstep(0, 1, x - Math.floor(x)), sstep(0, 1, z - Math.floor(z))];
  const a = mix(hashI(ix, iz, seed), hashI(ix + 1, iz, seed), fx);
  const b = mix(hashI(ix, iz + 1, seed), hashI(ix + 1, iz + 1, seed), fx);
  return mix(a, b, fz);
}

/**
 * How far out from the map's edge a point of the ground lies, in tiles (below 0: in on the
 * beach), the map `w` by `h` 3D units from (0, 0), `unit` 3D units to a tile. Round its corners
 * out at sea, square on the beach. GLSL gladeCoast.
 */
export function coastDistance(x: number, z: number, w: number, h: number, unit: number): number {
  const qx = Math.abs(x - w / 2) - w / 2;
  const qz = Math.abs(z - h / 2) - h / 2;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0);
  return out / unit;
}

/**
 * Where the foam's line lies at a point of the ground (3D x, z), in tiles out from the map's
 * edge: `at`, waving in and out by up to `wobble`. GLSL gladeWaterline.
 */
export function waterline(S: SeaLook, x: number, z: number, unit: number): number {
  const k = 1 / (S.foam.size * unit);
  return S.foam.at + (2 * seaNoise(x * k, z * k, SEED.line) - 1) * S.foam.wobble;
}

/** How deep the wet sand reaches at a point (3D x, z), 0..1 of its wobble. GLSL in gladeShore. */
export function wetEdge(S: SeaLook, x: number, z: number, unit: number): number {
  const k = 1 / (S.foam.size * unit);
  return seaNoise(x * k, z * k, SEED.wet);
}

/** The foam's lace at a point (3D x, z): 0..1, a finer noise. GLSL in gladeFoam. */
export function foamLace(S: SeaLook, x: number, z: number, unit: number): number {
  const k = 1 / (0.1 * S.foam.size * unit);
  return seaNoise(x * k, z * k, SEED.lace);
}

/**
 * How much foam covers a point `d` tiles out, where its line lies at `line`, 0..1: all of it on
 * the line, none `width / 2` either side, soft at both edges. Close in the line thins to a thread
 * where `lace` (foamLace) is low, tapering into it, so it reads as lace. Seen from far, where a
 * pixel spans `px` tiles, it is an even, fainter line at least a pixel and a half across instead,
 * so it never flickers. GLSL gladeFoam.
 */
export function foam(S: SeaLook, d: number, line: number, lace: number, px: number): number {
  const close = 1 - S.foam.lace * (1 - sstep(0.2, 0.7, lace));
  const half = (S.foam.width / 2) * mix(close, 1 - 0.5 * S.foam.lace, sstep(0.04, 0.12, px));
  const wide = Math.max(half, 0.75 * px);
  return (1 - sstep(0.45 * wide, wide, Math.abs(d - line))) * (half / wide);
}

/** The shares that make the shore's colour at a point `d` tiles out from the map's edge. */
export interface ShoreShares {
  /** On the beach: how wet the sand is, 0 dry to 1 wet. */
  wet: number;
  /** How much of the water's edge colour shows over the sand or the water beside it. */
  edge: number;
  /** In the sea: how much of the deep colour there is over the shallow one. */
  deep: number;
  /** In a flat view: how much of the backdrop there is. */
  backdrop: number;
}

/**
 * The shore's shares at `d` tiles out from the map's edge (below 0 on the beach). `wet` is how
 * deep the wet sand reaches there (wetEdge), `wetWidth` the band's depth in tiles. The water's
 * edge has one colour on both sides of the map's edge, so the beach and the sea meet without a
 * line. GLSL gladeShore.
 */
export function shoreShares(S: SeaLook, d: number, wetWidth: number, wet: number): ShoreShares {
  const width = wetWidth * (1 + (2 * wet - 1) * S.wet.wobble);
  return {
    wet: d >= 0 ? 1 : 1 - sstep(0.35 * width, width, -d),
    edge: d < 0 ? sstep(-S.edge.in, 0, d) : 1 - sstep(0, S.edge.reach, d),
    deep: sstep(S.shallow[0], S.shallow[1], d),
    backdrop: sstep(S.fade[0], S.fade[1], d),
  };
}

/** How much of the sea's patches shows where a pixel spans `px` tiles, 0..1. */
export const patchesShow = (S: SeaLook, px: number) =>
  1 - sstep(S.patches.fine[0], S.patches.fine[1], px);

/** The sea's patches at a point (3D x, z) at `t` seconds, 0..1: waterPatch, moved above 0. */
export const seaPatch = (S: SeaLook, x: number, z: number, t: number) =>
  waterPatch(S.patches, x + SEA_PATCH_OFFSET, z + SEA_PATCH_OFFSET, t);

/** The sea's numbers as the shaders take them (uSea), in this order; `wetWidth` in tiles. */
export function seaUniform(S: SeaLook, wetWidth: number): number[] {
  return [
    ...[S.shallow[0], S.shallow[1], S.fade[0], S.fade[1]],
    ...[S.foam.at, S.foam.width, S.foam.wobble, S.foam.size, S.foam.lace],
    ...[S.edge.share, S.edge.in, S.edge.reach],
    ...[S.wet.wobble, wetWidth],
    ...[S.patches.fine[0], S.patches.fine[1]],
  ];
}

/**
 * The rules above in GLSL, for the sea's material and the beach's sand. Needs HASH_PARS (land.ts
 * hashI) before it. uSea: seaUniform; uCoast: the map's width and height (3D units) and 3D units
 * to a tile; the colours as written for the noon sun, in linear values.
 */
export const SEA_PARS = /* glsl */ `
uniform float uSea[16];
uniform vec3 uCoast;
uniform vec3 uSand, uSandWet, uSeaShallow, uSeaDeep, uSeaFoam;
float gladeSeaNoise(vec2 p, int seed) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  int ix = int(i.x) + ${OFFSET}, iz = int(i.y) + ${OFFSET};
  float a = mix(hashI(ix, iz, seed), hashI(ix + 1, iz, seed), f.x);
  float b = mix(hashI(ix, iz + 1, seed), hashI(ix + 1, iz + 1, seed), f.x);
  return mix(a, b, f.y);
}
float gladeCoast(vec2 p) {
  vec2 q = abs(p - 0.5 * uCoast.xy) - 0.5 * uCoast.xy;
  return (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)) / uCoast.z;
}
float gladeWaterline(vec2 p) {
  return uSea[4] + (2.0 * gladeSeaNoise(p / (uSea[7] * uCoast.z), ${SEED.line}) - 1.0) * uSea[6];
}
float gladeFoam(float d, float line, vec2 p, float px) {
  if (abs(d - line) > max(0.5 * uSea[5], 0.75 * px)) return 0.0;
  float lace = gladeSeaNoise(p / (0.1 * uSea[7] * uCoast.z), ${SEED.lace});
  float close = 1.0 - uSea[8] * (1.0 - smoothstep(0.2, 0.7, lace));
  float hw = 0.5 * uSea[5] * mix(close, 1.0 - 0.5 * uSea[8], smoothstep(0.04, 0.12, px));
  float wide = max(hw, 0.75 * px);
  return (1.0 - smoothstep(0.45 * wide, wide, abs(d - line))) * (hw / wide);
}
// The foam at a point d tiles out (gladeFoam on its waterline), where a pixel spans px tiles; the
// waterline's noise only where the foam can reach.
float gladeFoamAt(float d, vec2 p, float px) {
  if (d > uSea[4] + uSea[6] + max(0.5 * uSea[5], 0.75 * px)) return 0.0;
  return gladeFoam(d, gladeWaterline(p), p, px);
}
// The shore's colour at a point d tiles out from the map's edge (below 0 on the beach), before
// the foam: the sand, wet behind the water's edge; the water's edge, one colour on both sides of
// the map's edge; the shallow water turning deep. backdrop: its share in a flat view.
vec3 gladeShore(float d, vec2 p, out float backdrop) {
  backdrop = smoothstep(uSea[2], uSea[3], d);
  vec3 edge = mix(uSandWet, uSeaShallow, uSea[9]);
  if (d >= 0.0) {
    vec3 water = mix(uSeaShallow, uSeaDeep, smoothstep(uSea[0], uSea[1], d));
    return mix(water, edge, 1.0 - smoothstep(0.0, uSea[11], d));
  }
  // The wet band's noise only where the band can reach.
  if (-d >= max(uSea[13] * (1.0 + uSea[12]), uSea[10])) return uSand;
  float wet = gladeSeaNoise(p / (uSea[7] * uCoast.z), ${SEED.wet});
  float width = uSea[13] * (1.0 + (2.0 * wet - 1.0) * uSea[12]);
  vec3 sand = mix(uSand, uSandWet, 1.0 - smoothstep(0.35 * width, width, -d));
  return mix(sand, edge, smoothstep(-uSea[10], 0.0, d));
}
// How much of the sea's patches shows where a pixel spans px tiles.
float gladeSeaPatches(float px) { return 1.0 - smoothstep(uSea[14], uSea[15], px); }
`;
