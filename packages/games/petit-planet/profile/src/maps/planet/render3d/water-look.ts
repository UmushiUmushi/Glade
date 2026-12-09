// How water looks (docs/look/README.md, Water; line 9 of What good terrain looks like), as in
// reference shots 4 and 8: green and see-through, with soft round lighter patches and no lines;
// deeper and darker seen from low down (shots 5 and 7); and what lies under the surface fades into
// the water's deep colour by its depth, so a pit's wall under its water is a dark band below the
// face that shows above it (shot 8), turning to the bed's colour toward its foot. The same rules in
// TS (tests/planet/water-look.test.ts) and in GLSL: WATER_PARS for the water's own material,
// UNDER_PARS for the land under it.

import { hashI } from "./land";

/**
 * The soft round lighter patches on water: in `share` of the square cells `size` across (3D
 * units), one round patch at a chance place in it, `radius` [smallest, largest] from its middle
 * to its rim, soft over the outer `soft` of it, each a chance 0.4 to 1 of `strength`. Under a
 * full patch the water covers `strength` more of what lies under it (waterCover): its own colour
 * is lighter than its bed's, so a patch is lighter, and most where the water is over something
 * dark (a pit's wall under it, as in shot 8). They drift `drift` 3D units a second, one way.
 */
export interface PatchLook {
  strength: number;
  size: number;
  share: number;
  radius: [number, number];
  soft: number;
  drift: number;
}

/** The water's own numbers (style shared.water) these rules read. */
export interface WaterLook {
  /** How much the water's own colour covers what lies under it, seen from straight above. */
  opacity: number;
  /**
   * How far one sees into water (3D units): what lies `clear` under the surface shows about two
   * thirds of the deep colour, twice as deep almost all of it.
   */
  clear: number;
  /**
   * How far up from the bed (3D units) a wall under water turns from the bed's colour to the
   * deep colour, so the dark under a wall meets the bed softly.
   */
  foot: number;
  /**
   * Seen from low down: below this view height (the sine of the angle the view meets the water
   * at) the water is all its deep colour and hides what is under it; above the second, none.
   */
  low: [number, number];
  patches: PatchLook;
}

/** The way patches drift: a little north of east, as the cloud shadows do. */
const DRIFT: [number, number] = [Math.cos(0.35), -Math.sin(0.35)];
/** hashI's third numbers for a patch's place (x, z), size, strength, and whether there is one. */
const SEED = [31, 32, 33, 34, 35] as const;

const sstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How much of a lighter patch covers the water at (x, z) at `t` seconds, 0..1: the strongest of
 * the patches round it. Round and soft: it falls off by the distance from a patch's middle alone,
 * from its full strength inside to none at its rim, with no line and no hard edge. GLSL
 * gladeWaterPatch.
 */
export function waterPatch(P: PatchLook, x: number, z: number, t: number): number {
  const px = (x - t * P.drift * DRIFT[0]) / P.size;
  const pz = (z - t * P.drift * DRIFT[1]) / P.size;
  const [ix, iz] = [Math.floor(px), Math.floor(pz)];
  let best = 0;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const [cx, cz] = [ix + dx, iz + dz];
      if (hashI(cx, cz, SEED[4]) >= P.share) continue;
      const r = (P.radius[0] + (P.radius[1] - P.radius[0]) * hashI(cx, cz, SEED[2])) / P.size;
      const ox = cx + hashI(cx, cz, SEED[0]);
      const oz = cz + hashI(cx, cz, SEED[1]);
      const d = Math.hypot(px - ox, pz - oz) / r;
      const k = (1 - sstep(1 - P.soft, 1, d)) * (0.4 + 0.6 * hashI(cx, cz, SEED[3]));
      best = Math.max(best, k);
    }
  }
  return best;
}

/**
 * How much of the water's deep colour shows, 0..1, for a view that meets the water at height
 * `up` (the sine of its angle): all of it from low down, none from high up. GLSL gladeWaterLow.
 */
export const waterLow = (W: WaterLook, up: number) => 1 - sstep(W.low[0], W.low[1], up);

/**
 * How much of the water's deep colour covers something `depth` 3D units under the surface, 0..1:
 * none at the surface, more the deeper it lies. GLSL gladeUnderWater.
 */
export const underWater = (W: WaterLook, depth: number) =>
  depth <= 0 ? 0 : 1 - Math.exp(-depth / Math.max(W.clear, 1e-6));

/**
 * How much the water's own colour covers what lies under it, seen from above, under a patch of
 * `lift` (waterPatch times strength): the rest of the way to all of it. GLSL: a = mix(a, 1.0, lift).
 */
export const waterCover = (W: WaterLook, lift: number) => W.opacity + (1 - W.opacity) * lift;

/** The patches' numbers for the shaders (uPatch), in this order. */
export const patchUniform = (P: PatchLook) => [
  P.strength,
  P.size,
  P.share,
  P.radius[0],
  P.radius[1],
  P.soft,
  P.drift,
];

/** The view heights of `low` for the shaders (uLow). */
export const lowUniform = (W: WaterLook) => [W.low[0], W.low[1]];

/** The water's patches and its look from low down in GLSL (after HASH_PARS). */
export const WATER_PARS = /* glsl */ `
uniform float uPatch[7];
uniform float uLow[2];
float gladeWaterPatch(vec2 xz, float t) {
  vec2 p = (xz - t * uPatch[6] * vec2(${DRIFT[0].toFixed(9)}, ${DRIFT[1].toFixed(9)})) / uPatch[1];
  vec2 i = floor(p);
  float best = 0.0;
  for (int dz = -1; dz <= 1; dz++) {
    for (int dx = -1; dx <= 1; dx++) {
      int cx = int(i.x) + dx, cz = int(i.y) + dz;
      if (hashI(cx, cz, ${SEED[4]}) >= uPatch[2]) continue;
      float r = (uPatch[3] + (uPatch[4] - uPatch[3]) * hashI(cx, cz, ${SEED[2]})) / uPatch[1];
      vec2 o = vec2(float(cx), float(cz)) + vec2(hashI(cx, cz, ${SEED[0]}), hashI(cx, cz, ${SEED[1]}));
      float d = length(p - o) / r;
      float k = (1.0 - smoothstep(1.0 - uPatch[5], 1.0, d)) * (0.4 + 0.6 * hashI(cx, cz, ${SEED[3]}));
      best = max(best, k);
    }
  }
  return best;
}
float gladeWaterLow(float up) { return 1.0 - smoothstep(uLow[0], uLow[1], up); }`;

/**
 * How much of the bed's colour a wall under water takes `above` 3D units over its foot, 0..1:
 * all of it at the foot, none from `foot` up. GLSL gladeToBed.
 */
export const toBed = (W: WaterLook, above: number) => 1 - sstep(0, W.foot, above);

/**
 * How much a wall `depth` under the surface and `above` its foot is lit as the bed is, 0..1: the
 * water spreads the light, so from above and with no sun's shadow, as much as the deep colour or
 * the bed's covers it. All of it at its foot, so there it is the bed's colour as the bed is drawn
 * and no light line runs along the bank. GLSL gladeUnderLight.
 */
export const underLight = (W: WaterLook, depth: number, above: number) =>
  Math.max(underWater(W, depth), toBed(W, above));

/** What lies under the water, for the land's shader (uUnder): clear, foot. */
export const underUniform = (W: WaterLook) => [W.clear, W.foot];

/**
 * What lies under the water in GLSL: how much of the deep colour covers it (underWater), of the
 * bed's toward a wall's foot (toBed), and how much it is lit as the bed is (underLight).
 */
export const UNDER_PARS = /* glsl */ `
uniform float uUnder[2];
uniform vec3 uWaterDeep;
float gladeUnderWater(float depth) { return depth <= 0.0 ? 0.0 : 1.0 - exp(-depth / max(uUnder[0], 1e-6)); }
float gladeToBed(float above) { return 1.0 - smoothstep(0.0, uUnder[1], above); }
float gladeUnderLight(float depth, float above) { return max(gladeUnderWater(depth), gladeToBed(above)); }`;
