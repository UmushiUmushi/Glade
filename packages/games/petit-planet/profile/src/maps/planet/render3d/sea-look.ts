// How the sea round the island and its beach look (docs/look/README.md, The sea and the shore; The
// beach; The sea is the backdrop (Iso)). The sea's colour comes from its depth over a bed of wet
// sand: the bed as lit times what the water lets through, plus the water's own light of the hour
// times its cloudiness, then the sky mirrored in it by the angle the view meets it. So it is
// see-through at the edge, mint and turquoise over the shallows and the deep colour of the hour
// from 12 tiles out, with no band and no line. The beach is one peach sand, wet in a band along
// the waterline, shining where a wave has just been. Waves roll in, carry foam up the sand and
// leave a band of lace along the waterline; light patches lie on the bed in the shallows. Seen
// from far, foam and patches blend into an even tone, so nothing flickers.
//
// Distances are in tiles from the waterline (the map's edge): above 0 out at sea, below 0 in on
// the sand. The same rules in TS (tests/planet/sea-look.test.ts) and in GLSL: SEA_PARS, for the
// sea's material and the beach's sand, which meet at the waterline in one colour.

import { hexLight, lightHex, rowAt, type Rgb, type Surround } from "@glade/render";
import type { Look } from "../style";
import { hashI } from "./land";

/** One row of the water's light by the hour: its sun colour and its sky colour. */
export interface SeaHour {
  hour: number;
  sun: string;
  sky: string;
}

/** The sea's own numbers (style shared.sea). Distances and depths in tiles. */
export interface SeaLook {
  /** The beach's sand, a base colour (the light does the rest), at every hour and season. */
  sand: string;
  /** Where the sand is wet, in tiles in from the waterline: dry from the first, wet from the second. */
  wet: [number, number];
  /** The bed's depth `d` tiles out: `slope[0] × d + slope[1] × d²`, level from `out` tiles out. */
  bed: { slope: [number, number]; out: number };
  /** The way through the water, in tiles, is never more than this. */
  way: number;
  /** What the water lets through of the bed: the strip read at `1 − e^(−rate × way)`. */
  letThrough: { rate: number; strip: string[] };
  /** How much of the water's own light shows: the strip read at `1 − e^(−rate × way)`. */
  cloudiness: { rate: number; strip: string[] };
  /** The water's light: `sky ×` the water's sky colour `+ sun ×` its sun colour, of the hour. */
  light: { sky: number; sun: number };
  /** The water's sun and sky colours by the hour, blended evenly as light values. */
  hours: SeaHour[];
  /** The mirrored sky's share, by s the sine of the view's angle: `least + (1 − least)(1 − s)^power`. */
  mirror: { least: number; power: number };
  /** Water thinner than this (tiles) is see-through in proportion. */
  edge: number;
  /**
   * Waves roll in within `reach[1]` tiles of the waterline, whole within `reach[0]`: crests
   * `apart` tiles apart moving in at `speed` tiles a second, at most `height` tiles high, their
   * lines bent by up to `bend[0]` tiles over `bend[1]`. Each pushes the water's edge `up` tiles in
   * at most and lets it fall `back` out; the bed under a crest is up to `shadow` darker.
   */
  waves: {
    reach: [number, number];
    apart: number;
    speed: number;
    height: number;
    bend: [number, number];
    up: number;
    back: number;
    shadow: number;
  };
  /**
   * Foam: `color` lit as the ground, with `water ×` the water's light added. Within `reach` tiles
   * of the waterline: on the front `crest` share of each wave, carried up the sand by each wave,
   * and along the waterline thickest to `band[0]` tiles out and gone by `band[1]`. The bed under it
   * is up to `shadow` darker. Its lace has holes `holes[0]` to `holes[1]` tiles across.
   */
  foam: {
    color: string;
    water: number;
    reach: number;
    crest: number;
    band: [number, number];
    shadow: number;
    holes: [number, number];
  };
  /** Where the water's edge has just been the sand mirrors the sky, at least `least`, for `fade` seconds. */
  shine: { least: number; fade: number };
  /**
   * Light patches on the bed: where the water is `depth[0]` to `depth[3]` deep, whole from
   * `depth[1]` to `depth[2]`; a pattern `size` tiles across that changes fully every `shimmer`
   * seconds; at its brightest it adds `strength ×` the sun's light on the bed.
   */
  patches: {
    depth: [number, number, number, number];
    size: number;
    shimmer: number;
    strength: number;
  };
  /** A foam line or a patch thinner than this many pixels blends into an even, fainter tone. */
  far: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: Rgb, b: Rgb, t: number) => a.map((x, i) => mix(x, b[i], t)) as Rgb;
const add3 = (a: Rgb, b: Rgb) => a.map((x, i) => x + b[i]) as Rgb;
const mul3 = (a: Rgb, b: Rgb) => a.map((x, i) => x * b[i]) as Rgb;
const scale3 = (a: Rgb, k: number) => a.map((x) => x * k) as Rgb;

// ---- the sea's colour from its depth ----

/** The water's light at an hour, as light values: its sky part and its sun part (a shadow takes the sun part). */
export interface SeaLight {
  sky: Rgb;
  sun: Rgb;
}

/** The water's light at `hour`: the table's colours there, blended evenly as light values. */
export function seaLightAt(S: SeaLook, hour: number): SeaLight {
  const rows = S.hours.map((r) => ({
    hour: r.hour,
    sun: hexLight(r.sun) as number[],
    sky: hexLight(r.sky) as number[],
  }));
  const row = rowAt(rows, hour);
  return { sky: scale3(row.sky as Rgb, S.light.sky), sun: scale3(row.sun as Rgb, S.light.sun) };
}

/** The bed's depth `d` tiles out (0 on the waterline and in on the sand). GLSL gladeSeaBed. */
export function bedDepth(S: SeaLook, d: number): number {
  const x = Math.min(Math.max(d, 0), S.bed.out);
  return S.bed.slope[0] * x + S.bed.slope[1] * x * x;
}

/** The way through `depth` tiles of water, the view meeting it at `s` (the sine of its angle). */
export const wayThrough = (S: SeaLook, depth: number, s: number) =>
  Math.min(S.way, Math.max(depth, 0) * (1 + 1 / Math.max(s, 1e-3)));

/** A strip of evenly spaced colours read at `t` (0..1), blended as light values. GLSL gladeSeaStrip. */
export function strip(colours: readonly Rgb[], t: number): Rgb {
  const x = clamp01(t) * (colours.length - 1);
  const i = Math.min(colours.length - 2, Math.floor(x));
  return mix3(colours[i], colours[i + 1], x - i);
}

/** What the water lets through of the bed, along a way of `way` tiles. */
export const letThrough = (S: SeaLook, way: number) =>
  strip(S.letThrough.strip.map(hexLight), 1 - Math.exp(-S.letThrough.rate * way));

/** How much of the water's own light shows, along a way of `way` tiles. */
export const cloudiness = (S: SeaLook, way: number) =>
  strip(S.cloudiness.strip.map(hexLight), 1 - Math.exp(-S.cloudiness.rate * way));

/** The share of the mirrored sky, the view meeting the water at `s` (the sine of its angle). */
export const mirrorShare = (S: SeaLook, s: number) =>
  S.mirror.least + (1 - S.mirror.least) * Math.pow(1 - clamp01(s), S.mirror.power);

/** Wet sand from a sand colour (light values): deeper and richer, `c × (0.5 + 0.5 c)`. */
export const wetSand = (c: Rgb) => c.map((x) => x * (0.5 + 0.5 * x)) as Rgb;

/** How wet the sand is `d` tiles from the waterline (below 0 in on the sand), 0 dry to 1 wet. */
export const wetness = (S: SeaLook, d: number) => clamp01((d + S.wet[0]) / (S.wet[0] - S.wet[1]));

/**
 * The sea's own colour (light values): the bed as lit (`bedLit`, light values) seen through
 * `depth` tiles of water from a view meeting it at `s`, plus the water's light `water` (light
 * values) as cloudy as the way is long. Before the mirrored sky.
 */
export function seaOwn(S: SeaLook, bedLit: Rgb, water: Rgb, depth: number, s: number): Rgb {
  const way = wayThrough(S, depth, s);
  return add3(mul3(bedLit, letThrough(S, way)), mul3(water, cloudiness(S, way)));
}

/**
 * The deep sea, far out: the bed gone and the cloudiness full, so one colour of the hour, the
 * water's light times the cloudiness's last grey. `lit` 0..1 of the sun part (a shadow, a cloud).
 */
export function deepSea(S: SeaLook, L: SeaLight, lit = 1): Rgb {
  const full = hexLight(S.cloudiness.strip[S.cloudiness.strip.length - 1]);
  return mul3(add3(L.sky, scale3(L.sun, lit)), full);
}

/** The hour a look shows, 0..24: its time, else its preset's hour, else noon. */
export const seaHour = (look: Look) => look.time ?? look.hour ?? 12;

/** The deep sea's colour as a written colour, for a view without the light chain. */
export const deepColour = (S: SeaLook, L: SeaLight) => lightHex(deepSea(S, L));

/**
 * The sea far out as the host draws it past the sea's rim, to the horizon (Render3D surround):
 * the deep sea of the look's hour, the part of it the sun gives (which a cloud's shadow takes), at
 * the sea's height `level` (3D units), mirroring the sky as the sea does. The sea's own colour
 * there is the same, since the bed is long gone (seaOwn with the longest way).
 */
export function seaSurround(S: SeaLook, hour: number, level: number): Surround {
  const L = seaLightAt(S, hour);
  const full = hexLight(S.cloudiness.strip[S.cloudiness.strip.length - 1]);
  return {
    color: deepSea(S, L),
    sun: mul3(L.sun, full),
    level,
    mirror: [S.mirror.least, S.mirror.power],
  };
}

// ---- waves ----

/** Cells added before hashing, so the sea far west and north of the map hashes numbers above 0. */
const OFFSET = 4096;
/** hashI's third numbers for the crests' bend, the waves' strength, the lace and the patches. */
const SEED = { bend: 51, strength: 52, lace: 53, lace2: 54, patch: 55 } as const;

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

/** How far the crest lines are bent at a point (3D x, z), in tiles. GLSL in gladeSeaWaves. */
export function waveBend(S: SeaLook, x: number, z: number, unit: number): number {
  const k = 1 / (S.waves.bend[1] * unit);
  return (2 * seaNoise(x * k, z * k, SEED.bend) - 1) * S.waves.bend[0];
}

/**
 * Where in its wave a point `d` tiles out is at `t` seconds, 0..1: 0 on a crest, rising seaward
 * behind it, so just inward of a crest it is a little under 1. Crests move in at `speed`.
 */
export const wavePhase = (S: SeaLook, d: number, bend: number, t: number) => {
  const p = (d - bend + S.waves.speed * t) / S.waves.apart;
  return p - Math.floor(p);
};

/** A wave's height at phase `phi`, 0..1 of its most: a steep front, a long gentle back. */
export const crestHeight = (phi: number) => Math.max(1 - sstep(0, 0.7, phi), sstep(0.88, 1, phi));

/** How strong the waves are `d` tiles out, 0..1: whole by the shore, none past their reach. */
export const waveStrength = (S: SeaLook, d: number) =>
  1 - sstep(S.waves.reach[0], S.waves.reach[1], d);

/**
 * How far the water's edge has run up the sand at phase `psi` of the wave at the waterline (its
 * phase there): out at `back` tiles while the wave comes, quickly in to `up × amp` tiles in as it
 * breaks, then slowly back. In tiles from the waterline, below 0 up the sand. GLSL gladeSeaEdge.
 */
export function waterEdge(S: SeaLook, psi: number, amp: number): number {
  const { up, back } = S.waves;
  const rise = psi < 0.25 ? sstep(0, 0.25, psi) : 1 - clamp01((psi - 0.25) / 0.65);
  return back - (back + up * amp) * rise;
}

/**
 * Seconds since the water's edge last left a point `d` tiles from the waterline (below 0 on the
 * sand), at phase `psi` of a wave of `amp`, a wave every `period` seconds: Infinity where it did
 * not reach this time or still covers it. GLSL in gladeSeaShine.
 */
export function sinceWet(S: SeaLook, d: number, psi: number, amp: number, period: number): number {
  const { up, back } = S.waves;
  const top = back - (back + up * amp);
  if (psi < 0.25 || d < top) return Infinity;
  // Falling back: the edge passed d when (psi − 0.25) / 0.65 = 1 − (back − d) / (back + up × amp).
  const at = 0.25 + 0.65 * (1 - (back - d) / (back + up * amp));
  return psi >= at ? (psi - at) * period : Infinity;
}

/** How deep the water is `d` tiles out with the water's edge at `edge` (tiles). */
export function waterDepth(S: SeaLook, d: number, edge: number, crest: number): number {
  // The bed carried on up the sand at the slope it leaves the waterline with, so the water's edge
  // runs up a gentle slope; the lift fades out within a few tiles.
  const ext = (x: number) => (x < 0 ? S.bed.slope[0] * x : bedDepth(S, x));
  const lift = -ext(edge) * (1 - sstep(0, 3, d));
  return ext(d) + lift + crest;
}

// ---- the shaders' twins ----

/** The sea's numbers as the shaders take them (uSea), in this order. */
export function seaUniform(S: SeaLook): number[] {
  return [
    ...S.wet,
    ...S.bed.slope,
    S.bed.out,
    S.way,
    S.letThrough.rate,
    S.cloudiness.rate,
    S.mirror.least,
    S.mirror.power,
    S.edge,
    ...S.waves.reach,
    S.waves.apart,
    S.waves.speed,
    S.waves.height,
    ...S.waves.bend,
    S.waves.up,
    S.waves.back,
    S.waves.shadow,
    S.foam.water,
    S.foam.reach,
    S.foam.crest,
    ...S.foam.band,
    S.foam.shadow,
    ...S.foam.holes,
    S.shine.least,
    S.shine.fade,
    ...S.patches.depth,
    S.patches.size,
    S.patches.shimmer,
    S.patches.strength,
    S.far,
  ];
}

/** Where each of the sea's numbers sits in uSea. */
const U = {
  wet: 0,
  slope: 2,
  out: 4,
  way: 5,
  ltRate: 6,
  clRate: 7,
  least: 8,
  power: 9,
  edge: 10,
  reach: 11,
  apart: 13,
  speed: 14,
  height: 15,
  bend: 16,
  up: 18,
  back: 19,
  crestShadow: 20,
  foamWater: 21,
  foamReach: 22,
  crest: 23,
  band: 24,
  foamShadow: 26,
  holes: 27,
  shine: 29,
  shineFade: 30,
  patchDepth: 31,
  patchSize: 35,
  shimmer: 36,
  patchStrength: 37,
  far: 38,
} as const;
const N = 39;

const u = (k: keyof typeof U, i = 0) => `uSea[${U[k] + i}]`;

/**
 * The rules above in GLSL, for the sea's material and the beach's sand. Needs HASH_PARS (land.ts
 * hashI) and the light chain (glade_light_pars) before it. uSea: seaUniform; uCoast: the map's
 * width and height (3D units) and 3D units to a tile; uSeaLet, uSeaCloud: the two strips (light
 * values); uSeaSand, uSeaFoam: the sand and the foam (light values); uSeaSky, uSeaSun: the water's
 * light of the hour, its sky part and its sun part (light values).
 *
 * gladeSeaShore(p, world, shade, px, s, t) is the whole colour of a point of the beach or the sea
 * (light values, lit, the sky mirrored, before the haze): `p` its 3D x and z, `world` the point,
 * `shade` 0..1 of the sun a shadow takes, `px` tiles to a pixel there, `s` the sine of the angle
 * the view meets it at (gladeSeaS), `t` seconds.
 */
export const SEA_PARS = /* glsl */ `
uniform float uSea[${N}];
uniform vec3 uCoast;
uniform vec3 uSeaLet[9], uSeaCloud[9];
uniform vec3 uSeaSand, uSeaFoam, uSeaSky, uSeaSun;
uniform float uTime, uCurve;
uniform vec2 uCurveCenter;
// The sine of the angle at which the view meets the level ground at world (the point before the
// world's bend): where the world bends (Walk) the ground there is drawn tilted away from the
// camera, so the view meets it lower.
float gladeSeaS(vec3 world) {
  vec2 dd = world.xz - uCurveCenter;
  vec3 bent = vec3(world.x, world.y - dot(dd, dd) * uCurve, world.z);
  vec3 n = normalize(vec3(2.0 * uCurve * dd.x, 1.0, 2.0 * uCurve * dd.y));
  return max(dot(normalize(cameraPosition - bent), n), 1e-3);
}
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
vec3 gladeSeaStrip(vec3 c[9], float t) {
  float x = clamp(t, 0.0, 1.0) * 8.0;
  int i = int(min(7.0, floor(x)));
  return mix(c[i], c[i + 1], x - float(i));
}
float gladeSeaBed(float d) {
  float x = clamp(d, 0.0, ${u("out")});
  return ${u("slope")} * x + ${u("slope", 1)} * x * x;
}
float gladeSeaBedUp(float d) { return d < 0.0 ? ${u("slope")} * d : gladeSeaBed(d); }
float gladeSeaMirror(float s) {
  return ${u("least")} + (1.0 - ${u("least")}) * pow(1.0 - clamp(s, 0.0, 1.0), ${u("power")});
}
// How much of a pattern width tiles across shows where a pixel spans px tiles: all of it close
// in, none where it is thinner than the far number of pixels (it blends into an even tone).
float gladeSeaFine(float width, float px) {
  float w = width / ${u("far")};
  return 1.0 - smoothstep(0.5 * w, w, px);
}
// Foam's lace at p (3D x, z), moved by o tiles: threads of foam round holes of two sizes, each
// thread where the lace's noise is within w of its middle; 0..1. Seen from far, where a thread is
// thinner than the far number of pixels, the even tone the threads make on average.
float gladeSeaLace(vec2 p, vec2 o, float w, float px) {
  vec2 q = p / uCoast.z + o;
  float n = 0.6 * gladeSeaNoise(q / ${u("holes", 1)}, ${SEED.lace}) + 0.4 * gladeSeaNoise(q / ${u("holes")}, ${SEED.lace2});
  float thread = 1.0 - smoothstep(w, w + 0.04, abs(n - 0.5));
  // A thread is about 2.5 × (w + 0.02) tiles across; on average the threads cover 3.2 × w + 0.06.
  return mix(min(1.0, 3.2 * w + 0.06), thread, gladeSeaFine(2.5 * (w + 0.02), px));
}
// Light patches on the bed at p and t seconds, 0..1: round soft patches in cells the patches' size
// across, one chance pattern turning into the next every shimmer seconds.
float gladeSeaPatchAt(vec2 q, float k) {
  vec2 o = vec2(hashI(int(k), 3, ${SEED.patch}), hashI(int(k), 7, ${SEED.patch})) * 97.0;
  vec2 c = q + o;
  vec2 i = floor(c);
  // A patch's middle lies 0.2 to 0.8 across its cell and reaches 0.35 at most, so no more than
  // 0.15 into the next cell: only the cell and its three neighbours on the near side can reach.
  ivec2 side = ivec2(step(0.5, c - i)) * 2 - 1;
  float best = 0.0;
  for (int jz = 0; jz <= 1; jz++) {
    for (int jx = 0; jx <= 1; jx++) {
      int cx = int(i.x) + jx * side.x + ${OFFSET}, cz = int(i.y) + jz * side.y + ${OFFSET};
      if (hashI(cx, cz, ${SEED.patch + 1}) > 0.7) continue;
      vec2 m = vec2(float(cx - ${OFFSET}), float(cz - ${OFFSET})) + 0.2 + 0.6 * vec2(hashI(cx, cz, ${SEED.patch + 2}), hashI(cx, cz, ${SEED.patch + 3}));
      float r = 0.2 + 0.15 * hashI(cx, cz, ${SEED.patch + 4});
      float dd = length(c - m) / r;
      best = max(best, (1.0 - smoothstep(0.3, 1.0, dd)) * (0.5 + 0.5 * hashI(cx, cz, ${SEED.patch + 5})));
    }
  }
  return best;
}
float gladeSeaPatches(vec2 p, float t) {
  vec2 q = p / (uCoast.z * ${u("patchSize")});
  float k = t / ${u("shimmer")};
  float f = fract(k);
  float a = gladeSeaPatchAt(q, floor(k));
  float b = gladeSeaPatchAt(q, floor(k) + 1.0);
  return mix(a, b, f * f * (3.0 - 2.0 * f));
}
// The mirrored sky where the view meets the water at s (the sine of its angle).
vec3 gladeSeaSky(float s) {
  float deg = degrees(asin(clamp(s, 0.0, 1.0)));
  return gladeSkyHazed(gladeSkyGradient(deg), deg);
}
vec3 gladeSeaShore(vec2 p, vec3 world, float shade, float px, float s, float t) {
  float d = gladeCoast(p);
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 sun = gladeSun(up, world, shade);
  vec3 fill = gladeFill(up);
  float cloudLit = (1.0 - clamp(shade, 0.0, 1.0)) * gladeCloud(world);
  vec3 water = uSeaSky + uSeaSun * cloudLit;
  vec3 wetSand = uSeaSand * (0.5 + 0.5 * uSeaSand);
  // Waves: crests moving in, the water's edge running up the sand and back.
  float crest = 0.0, crestFoam = 0.0, edge = 0.0, since = 1e9, runUp = 0.0;
  float strong = 1.0 - smoothstep(${u("reach")}, ${u("reach", 1)}, d);
  float period = ${u("apart")} / ${u("speed")};
  if (strong > 0.0) {
    float bend = (2.0 * gladeSeaNoise(p / (${u("bend", 1)} * uCoast.z), ${SEED.bend}) - 1.0) * ${u("bend")};
    float ph = (d - bend + ${u("speed")} * t) / ${u("apart")};
    float phi = fract(ph);
    float waveFine = gladeSeaFine(${u("apart")}, px);
    float h = max(1.0 - smoothstep(0.0, 0.7, phi), smoothstep(0.88, 1.0, phi));
    crest = mix(0.35, h, waveFine) * strong * ${u("height")} * step(0.0, d);
    float front = smoothstep(1.0 - ${u("crest")}, 1.0 - 0.6 * ${u("crest")}, phi) * (1.0 - smoothstep(0.985, 1.0, phi));
    float crestW = ${u("crest")} * ${u("apart")};
    crestFoam = mix(0.6 * ${u("crest")}, front, gladeSeaFine(crestW, px)) * strong;
    // At the waterline: this wave's phase and strength.
    float ps = (-bend + ${u("speed")} * t) / ${u("apart")};
    float psi = fract(ps);
    // Each wave a little stronger here and weaker there: a soft noise along the beach, a new one
    // for each wave (it changes where the edge is out, so it never jumps).
    float amp = 0.6 + 0.4 * gladeSeaNoise(p / (24.0 * uCoast.z) + vec2(floor(ps) * 7.31, 0.0), ${SEED.strength});
    float rise = psi < 0.25 ? smoothstep(0.0, 0.25, psi) : 1.0 - clamp((psi - 0.25) / 0.65, 0.0, 1.0);
    float span = ${u("back")} + ${u("up")} * amp;
    edge = ${u("back")} - span * rise;
    // The sand's shine: seconds since the edge left here, on its way back.
    float top = ${u("back")} - span;
    if (psi >= 0.25 && d >= top) {
      float at = 0.25 + 0.65 * (1.0 - (${u("back")} - d) / span);
      if (psi >= at) since = (psi - at) * period;
    }
    // The run-up's sheet of foam, at the water's edge while it climbs, thinner the higher it goes.
    runUp = (1.0 - smoothstep(0.0, 0.9, d - edge)) * (1.0 - smoothstep(0.35, 0.7, psi)) * (1.0 - 0.6 * clamp(-edge / ${u("up")}, 0.0, 1.0));
  }
  float depth = gladeSeaBedUp(d) - gladeSeaBedUp(edge) * (1.0 - smoothstep(0.0, 3.0, d)) + crest;
  vec3 sky = gladeSeaSky(s);
  float covered = clamp(depth / ${u("edge")}, 0.0, 1.0);
  // The sand where no water lies (only worked out where it shows): dry, then evenly wetter toward
  // the waterline, its grain fading over the wet band; lit, shining where the water's edge has
  // just been.
  vec3 dry = vec3(0.0);
  if (covered < 1.0) {
    float wet = clamp((d + uSea[0]) / (uSea[0] - uSea[1]), 0.0, 1.0);
    float grain = 1.0 + (gladeNoise(p * 3.0) - 0.5) * 0.06 * (1.0 - wet) * gladeSeaFine(0.5, px);
    dry = mix(uSeaSand, wetSand, wet) * grain * (sun + fill);
    float shine = (1.0 - smoothstep(0.0, ${u("shineFade")}, since)) * (${u("shine")} - ${u("least")} + gladeSeaMirror(s));
    dry = mix(dry, sky, shine);
  }
  if (depth <= 0.0) return dry;
  // The foam: on the crests, the run-up, and a band of lace along the waterline.
  float foam = 0.0;
  if (d < ${u("foamReach")} + 1.0) {
    // Along the waterline: thick threads by it, thinning out to none.
    float band = 1.0 - smoothstep(${u("band")}, ${u("band", 1)}, d);
    float laceBand = band > 0.0 ? gladeSeaLace(p, vec2(0.0), 0.06 * band * band, px) : 0.0;
    // Carried up the sand: a sheet that breaks into lace as it climbs; on the crests a broken line.
    float sheet = runUp > 0.0 ? gladeSeaLace(p, vec2(3.7, 1.3) * floor(t / period), 0.2 * runUp, px) : 0.0;
    float onCrest = crestFoam > 0.0 ? crestFoam * gladeSeaLace(p, vec2(7.1, 2.9), 0.16, px) : 0.0;
    float near = 1.0 - smoothstep(${u("foamReach")} - 2.0, ${u("foamReach")}, d);
    foam = max(max(onCrest, sheet), laceBand) * near;
    foam *= covered;
  }
  // The bed: wet sand, lit, darker under a crest and under foam, with light patches.
  vec3 bedLight = sun + fill;
  float patchOn = smoothstep(${u("patchDepth")}, ${u("patchDepth", 1)}, depth) * (1.0 - smoothstep(${u("patchDepth", 2)}, ${u("patchDepth", 3)}, depth));
  if (patchOn > 0.0) {
    float pat = mix(0.18, gladeSeaPatches(p, t), gladeSeaFine(${u("patchSize")} * 0.4, px));
    bedLight += ${u("patchStrength")} * sun * pat * patchOn;
  }
  bedLight *= 1.0 - ${u("crestShadow")} * crest / max(${u("height")}, 1e-4) * smoothstep(0.35, 0.65, depth);
  bedLight *= 1.0 - ${u("foamShadow")} * foam;
  vec3 bed = wetSand * bedLight;
  // Through the water: what it lets through of the bed, and its own light.
  float way = min(${u("way")}, depth * (1.0 + 1.0 / s));
  vec3 own = bed * gladeSeaStrip(uSeaLet, 1.0 - exp(-${u("ltRate")} * way))
    + water * gladeSeaStrip(uSeaCloud, 1.0 - exp(-${u("clRate")} * way));
  own = mix(own, sky, gladeSeaMirror(s));
  vec3 foamLit = uSeaFoam * (sun + fill) + ${u("foamWater")} * water;
  own = mix(own, foamLit, foam);
  // The water's edge is soft: thinner than uSea edge, it is see-through in proportion.
  return covered < 1.0 ? mix(dry, own, covered) : own;
}
`;
