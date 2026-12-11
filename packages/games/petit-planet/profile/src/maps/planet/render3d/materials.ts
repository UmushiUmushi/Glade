// style.json -> material specs. Every color and value comes from the resolved Look; the host builds
// three.js materials from these specs, adds the shared curvature chunk, and updates uniforms in
// place when only values change, so style edits and preset switches need no page reload and no
// geometry rebuild.
//
// Everything is lit by the light chain (docs/look/README.md, The chain; the host's
// glade_light_pars): base colour × (sun × shadow + fill) + haze, the hour's light from the style's
// table. The look's and the catalog's colours are written as they look in the noon sun
// (chain.asLit), so the chain works each back to its base colour. Sand, riverbeds, paths and the
// sea are lit by the host as they are. Plants and items light their own colours by their colour
// strips (item-light.ts): the sun as the chain has it, their shade a deeper tone of their own
// colour, never the sky's colour on it. The land (lawn, cushions, leaves, cliff faces) is
// drawn as the cliff sandbox drew it, and lights its own colours (gladeLandLit): grass as a
// surface that faces up, whatever a leaf's own tilt; a cliff face by its own normal, with the
// day's pattern of light and shade.

import { hexLight, sunDirection, type MaterialSpec, type Rgb } from "@glade/render";
import type { Look } from "../style";
import { lawnColours } from "./greens";
import { ITEM_PARS, itemShadeUniform } from "./item-light";
import { lowUniform, patchUniform, UNDER_PARS, underUniform, WATER_PARS } from "./water-look";
import { SEA_PARS, SEA_PATCH_OFFSET, seaUniform } from "./sea-look";
import { profile } from "../data";
import {
  capUnder,
  capUniform,
  FACE_PARS,
  faceUniform,
  fieldTexture,
  HASH_PARS,
  LAND_PARS,
  nearUniform,
  patternUniform,
  TUFT_PARS,
  tuftUniform,
} from "./land";

interface Opts {
  flat: boolean;
  layers: Record<string, boolean>;
}

/**
 * Where the beach meets the sea: the map's width and height (3D units, from (0, 0); a 3D unit is a
 * minor cell) and 3D units to a tile. The island's own.
 */
export type Coast = [w: number, h: number, unit: number];
const unit = profile.minorPerMajor;
export const ISLAND_COAST: Coast = [profile.major.w * unit, profile.major.h * unit, unit];

/**
 * The light the look's colours are written in (chain.asLit): the noon sun's direction and its
 * light, and the noon fill's three. The land works its base colours back with them, normal by
 * normal. Zero where colours are base colours (the host's uAsLit says which).
 */
function refUniforms(look: Look) {
  const chain = look.light.chain;
  const ref = chain?.asLit;
  if (!chain || !ref) {
    const none = [0, 0, 0];
    return { uRefSunDir: [0, 1, 0], uRefSun: none, uRefSky: none, uRefSide: none, uRefBelow: none };
  }
  const times = (hex: string, k: number) => hexLight(hex).map((x) => x * k) as Rgb;
  return {
    uRefSunDir: sunDirection(ref.azimuth, ref.elevation),
    uRefSun: times(ref.sun, chain.sunStrength),
    uRefSky: times(ref.sky, chain.fillStrength),
    uRefSide: times(ref.side, chain.fillStrength),
    uRefBelow: times(ref.below, chain.fillStrength),
  };
}

/** Uniforms every land material reads (LAND_PARS and the face's and lawn's own). */
function landUniforms(look: Look, opts: Opts) {
  const land = look.terrain.land;
  const T = land.tone;
  const F = land.face;
  const C = land.cushion;
  const L = land.leaves;
  const sun = look.light.sun;
  return {
    uField: fieldTexture(),
    uTone: [
      T.bias,
      T.byHeight,
      T.byNormal,
      T.normalPower,
      T.under,
      T.underWidth,
      T.rim,
      T.rimWidth,
      T.rimWarp,
      T.rimWarpSize,
      T.detail,
      T.detailSize,
      T.spread,
      T.shadePatch,
      T.shadeSize,
      T.ground,
      T.groundRim,
      T.steps,
      T.gain,
    ],
    // The lawn's two greens for this season and hour, and the pattern on the ground that mixes
    // them: the ground, its tufts and a cliff's cap take one colour from them.
    uGreens: lawnColours(look),
    uPattern: patternUniform(land.lawn.pattern),
    // A cliff's face: the haze under a cap, a low face's colours and a tall face's stripes.
    uLandHaze: look.colors.land.haze,
    uLandLow: look.colors.land.low,
    uLandTall: look.colors.land.tall,
    uFace: faceUniform(F),
    uFaceShade: F.shadeTint,
    uFaceGain: look.colors.land.faceGain,
    uLawn: [
      L.topSpacing,
      L.jitter,
      L.lawnSize,
      C.coreInset + L.push,
      C.radius,
      L.rand,
      L.soft,
      C.coreShade,
    ],
    uTufts: tuftUniform(L.tufts),
    ...nearUniform(land.near),
    // The soft rim of a shadow on the lawn from afar: as wide as the sun's shadows' blur.
    uShadowSoft: sun.shadowBlur ?? 0.25,
    uCoreUnder: C.coreUnder,
    // The pink haze sits just below the cushion's lowest leaves and its backing, where the face
    // under the cap begins.
    uHazeDepth: capUnder(C, L),
    uCap: capUniform(C, L),
    ...refUniforms(look),
    uHeightScale: look.units.heightScale,
    uPlain: opts.layers.heights === false ? 1 : 0,
  };
}

// The sun's shadow on a point is recorded by the host as three's lights look it up (gladeShade, 0
// lit to 1): the land's own light takes that much of the sun away, and nothing else.

/**
 * The land's own colour in place of the host's: the written colour gladeDay, lit by the chain on a
 * surface with normal gladeN, the sun from gladeL, with the haze.
 */
const LAND_OUT: [string, string] = [
  "#include <opaque_fragment>",
  `if (gladeOwn) outgoingLight = gladeHazed(gladeLandLit(gladeDay, gladeN, gladeL, gladeCloud(vGladeWorld), max(gladeShade, gladeCapShade), gladeCrease), vGladeWorld);
#include <opaque_fragment>`,
];

/** The sandbox's fbm (its weights and octaves) on the shared noise. */
const SANDBOX_FBM = /* glsl */ `
float gladeSbFbm(vec2 p) {
  return 0.5 * gladeNoise(p) + 0.3 * gladeNoise(p * 2.03 + 7.1) + 0.2 * gladeNoise(p * 4.1 + 3.3);
}`;

// ---- terrain: cliff faces, sand, riverbeds ----

const TERRAIN_VERTEX: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
attribute float level;
attribute float face;
attribute float shore;
attribute vec3 edge;
varying float vLevel;
varying float vFace;
varying float vShore;
varying vec3 vEdge;
varying vec3 vWorld;
varying vec3 vWorldN;`,
  ],
  [
    "#include <begin_vertex>",
    `#include <begin_vertex>
vLevel = level; vFace = face; vShore = shore; vEdge = edge;
vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWorldN = normalize(mat3(modelMatrix) * objectNormal);`,
  ],
];

/**
 * No sun's shadow falls on a bed under water (docs/look/README.md, Water): the water spreads the
 * light, as its own surface takes none. Under see-through water a cliff's shadow, which stops a
 * little short of the wall's foot, would show a thin light line along the bank. The flat and
 * plain views keep three's. In for the host's wrap of getShadow (GLADE_OWN_SHADOW), recorded the
 * same way (gladeShadow).
 */
const BED_SHADOW = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#define GLADE_OWN_SHADOW
#define getShadow(m, sz, i, b, r, c) gladeShadow(vFace > 2.5 && uFlat < 0.5 && uPlain < 0.5 ? 1.0 : getShadow(m, sz, i, b, r, c), i, dot(geometryNormal, directLight.direction))
#endif
`;

/**
 * The land's own out (LAND_OUT), and under water the water's light (docs/look/README.md, Water):
 * a face under the surface is lit as the bed is (three's lights through the chain: its colour
 * worked back to a base, the sun from above, no shadow), as much as gladeUnder says
 * (water-look.ts underLight). So where it takes the bed's colour at its foot it is the bed as
 * drawn, with no light line along the bank where a sunlit wall would be lighter than the bed.
 */
const TERRAIN_OUT: [string, string] = [
  "#include <opaque_fragment>",
  `if (gladeOwn) {
  vec3 gladeLitHere = gladeLandLit(gladeDay, gladeN, gladeL, gladeCloud(vGladeWorld), max(gladeShade, gladeCapShade), gladeCrease);
  vec3 gladeAsBed = gladeBaseOf(gladeToLinear(gladeDay)) * gladeLight(vec3(0.0, 1.0, 0.0), vGladeWorld, 0.0, 1.0);
  outgoingLight = gladeHazed(mix(gladeLitHere, gladeAsBed, gladeUnder), vGladeWorld);
}
if (gladeSkirt && uChain > 0.5) {
  outgoingLight = gladeLit(gladeBaseOf(diffuseColor.rgb), vec3(0.0, 1.0, 0.0), vGladeWorld, 0.0, 1.0);
}
#include <opaque_fragment>`,
];

const TERRAIN_FRAGMENT: [string, string][] = [
  ["#include <shadowmap_pars_fragment>", `#include <shadowmap_pars_fragment>\n${BED_SHADOW}`],
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
${LAND_PARS}
${SANDBOX_FBM}
${SEA_PARS}
uniform vec3 uBed;
${FACE_PARS}
${UNDER_PARS}
uniform vec3 uLandHaze;
uniform float uFaceGain;
uniform float uHeightScale, uHazeDepth, uFlat, uPlain, uBaseLevel;
uniform float uCap[5];
varying float vLevel;
varying float vFace;
varying float vShore;
varying vec3 vEdge;
varying vec3 vWorld;
varying vec3 vWorldN;
// The face's day colour in sRGB (docs/look/README.md, line 6): a low face salmon with a soft band
// near its foot, a tall one in stripes by height (land.ts lowColour, tallColour), with the haze
// under a cap, faint texture and the face's own light.
vec3 gladeFaceColor(vec3 n) {
  float hs = uHeightScale;
  float y = vWorld.y;
  float u = vWorld.x + vWorld.z;
  float wob = (gladeSbFbm(vec2(u * gladeFace_wobbleScale, y * 3.0)) - 0.5) * 2.0 * gladeFace_wobble;
  // The face's foot (vShore: height above it) and its height in levels up to its high side's.
  float foot = y - vShore;
  vec3 c;
  if (gladeFaceTall(vLevel - foot / hs)) {
    c = gladeTallColour(gladeStripeDepth(y / hs - 1e-4, uBaseLevel) + wob);
  } else {
    float smudge = smoothstep(0.3, 0.7, gladeSbFbm(vec2(u / max(gladeFace_bandBreakSize, 1e-3), 3.7)));
    c = gladeLowColour(vShore / hs + wob, smudge);
  }
  // The haze under a cushion's lowest leaves, its lower edge scalloped.
  if (vEdge.x > 0.5) {
    float at = vLevel * hs - uHazeDepth;
    float yh = y + (gladeSbFbm(vec2(u * 4.0, 7.0)) - 0.5) * 2.0 * gladeFace_hazeWave;
    float w = gladeFace_hazeWidth;
    c = mix(c, gladeToSRGB(uLandHaze), gladeFace_haze * smoothstep(at - w, at - w * 0.4, yh));
  }
  // Faint level streaks, soft blotches, faint vertical streaks.
  c *= 1.0 + (gladeSbFbm(vec2(u * 0.8, y * gladeFace_streakScale)) - 0.5) * 2.0 * gladeFace_streaks;
  c *= 1.0 + (gladeSbFbm(vec2(u, y) / max(gladeFace_blotchSize, 1e-3)) - 0.5) * 2.0 * gladeFace_blotch;
  c *= 1.0 + (gladeSbFbm(vec2(u * 5.0, y * 0.6) + 9.0) - 0.5) * 2.0 * gladeFace_vStreaks;
  // The face's own light in the day; faces turned away a cooler mauve, easing in round corners.
  return c * gladeFaceDay(n, uRefSunDir);
}
// The beach's sand at a point of it (docs/look/README.md, The sea and the shore; sea-look.ts): dry,
// then wet behind the water's edge, its grain fading out there so it meets the sea's colour.
vec3 gladeSand(vec2 p) {
  float d = gladeCoast(p);
  float backdrop;
  vec3 c = gladeShore(d, p, backdrop);
  if (uFlat < 0.5) c *= 1.0 + (gladeNoise(p * 3.0) - 0.5) * 0.06 * smoothstep(0.0, uSea[10], -d);
  return c;
}`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `bool gladeOwn = false;
// The island's skirt at the map's edge, the strip of it over the sea: lit as the sand's top.
bool gladeSkirt = false;
vec3 gladeDay = vec3(1.0);
vec3 gladeN = vec3(0.0, 1.0, 0.0);
vec3 gladeL = uSunDir;
vec3 gladeBase = uBed;
float gladeUnder = 0.0;
if (uPlain > 0.5) {
  gladeBase = vFace > 1.5 && vFace < 2.5 ? uSand : vec3(0.78, 0.84, 0.72);
} else if (vFace < 1.5 && gladeCoast(vWorld.xz) > -0.01) {
  // The skirt over the sea, at the map's edge: the sand's last tile, under the foam.
  gladeSkirt = true;
  gladeBase = gladeSand(vWorld.xz);
} else if (vFace < 1.5) {
  if (uFlat > 0.5) gladeBase = uLandLow[0];
  else {
    gladeOwn = true;
    gladeN = normalize(vWorldN);
    gladeDay = gladeFaceColor(gladeN) * uFaceGain;
    // A face with water at its foot (vEdge.y), under the surface (vEdge.z): seen through the
    // water, it fades into the deep colour by its depth, and into the bed's toward its foot
    // (vShore: height above it), so it meets the bed softly (water-look.ts underWater, toBed);
    // and it is lit as the bed is, as much as those cover it (underLight, TERRAIN_OUT).
    if (vEdge.y > 0.5) {
      gladeDay = mix(gladeDay, gladeToSRGB(uWaterDeep), gladeUnderWater(vEdge.z - vWorld.y));
      gladeDay = mix(gladeDay, gladeToSRGB(uBed), gladeToBed(vShore));
      gladeUnder = gladeUnderLight(vEdge.z - vWorld.y, vShore);
    }
    // This hour's sun from the day's direction (face.follow 0), so the faces keep the day's
    // pattern of light and shade through the day, in this hour's color and strength.
    gladeL = normalize(mix(uRefSunDir, uSunDir, gladeFace_follow));
    // Under a cliff's cap the face is in its shade: the sun the cap holds off, its edge following
    // the leaves, and the fill of a crease.
    if (vEdge.x > 0.5) {
      float below = vLevel * uHeightScale - uCap[0] - vWorld.y;
      vec2 nh = normalize(gladeN.xz + vec2(1e-5, 0.0));
      float wave = gladeSbFbm(vec2((vWorld.x + vWorld.z) * 2.5, 5.0)) * 2.0 - 1.0;
      gladeCapShade = uCap[2] * gladeCapShadow(uCap[1], below, dot(gladeL.xz, nh), gladeL.y, wave);
      gladeCrease = gladeCapCrease(uCap[4], uCap[3], below);
    }
  }
} else if (vFace < 2.5) {
  gladeBase = gladeSand(vWorld.xz);
}
gladeOwnLight = gladeOwn;
vec4 diffuseColor = vec4( gladeBase, opacity );`,
  ],
  TERRAIN_OUT,
];

// ---- the lawn: grass tops, the sandbox's stamps traced in the shader ----

const LAWN_VERTEX = TERRAIN_VERTEX;

// The sun's shadow on a leaf, 0 (lit) to 1, from the light's coordinate c of its centre: one
// lookup for the whole leaf, so a leaf is in the shadow or out of it whole and the shadow's edge on
// grass is cut in leaf shapes. As three's own lookup (shadowmap_vertex, getShadow), with no blur.
// pixel: what to use when there is no such shadow map.
const LEAF_SHADOW = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
float gladeShadowRaw(vec4 c) {
  c.xyz /= c.w;
  c.z += directionalLightShadows[ 0 ].shadowBias;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 0.0;
  return 1.0 - texture(directionalShadowMap[ 0 ], c.xyz);
}
float gladeShadowAt(vec4 c, float pixel) {
  if (!receiveShadow) return 0.0;
  return smoothstep(0.35, 0.65, gladeShadowRaw(c)) * smoothstep(0.05, 0.3, uSunDir.y);
}
#else
float gladeShadowAt(vec4 c, float pixel) { return pixel; }
#endif
`;

/**
 * Where the lawn's soft shadow looks, round a point on the ground, radius 1: a fixed spiral (the
 * golden angle), so the rim is soft with no speckle.
 */
export const SOFT_SHADOW_TAPS: [number, number][] = Array.from({ length: 12 }, (_, i) => {
  const d = Math.sqrt((i + 0.5) / 12);
  return [Math.cos(i * 2.39996) * d, Math.sin(i * 2.39996) * d];
});

/** How the soft shadow turns the share of its lookups in shadow into its strength (GLSL too). */
export const softShadow = (share: number) => share * share * (3 - 2 * share);

// The sun's shadow on the ground at p, 0 (lit) to 1, soft at its rim: the lookups SOFT_SHADOW_TAPS
// times r round p, on the ground, so the rim fades over about 2 r. For the lawn seen from afar,
// where a shadow is a small soft patch under each thing. Needs LEAF_SHADOW and SHADOW_COORD; with
// no shadow map, pixel.
const SOFT_SHADOW = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
const vec2 gladeSoftTaps[${SOFT_SHADOW_TAPS.length}] = vec2[](
  ${SOFT_SHADOW_TAPS.map(([x, z]) => `vec2(${x.toFixed(6)}, ${z.toFixed(6)})`).join(",\n  ")}
);
float gladeSoftShadowAt(vec3 p, float r, float pixel) {
  if (!receiveShadow) return 0.0;
  float sum = 0.0;
  for (int i = 0; i < ${SOFT_SHADOW_TAPS.length}; i++) {
    vec2 t = gladeSoftTaps[i] * r;
    sum += gladeShadowRaw(GLADE_SHADOW_COORD(p + vec3(t.x, 0.0, t.y)));
  }
  return smoothstep(0.0, 1.0, sum / ${SOFT_SHADOW_TAPS.length}.0) * smoothstep(0.05, 0.3, uSunDir.y);
}
#else
float gladeSoftShadowAt(vec3 p, float r, float pixel) { return pixel; }
#endif
`;

/**
 * Grass in the game's own look takes the sun's shadow in one look-up at `at` (GLSL, a light
 * coordinate; a leaf's centre makes the whole leaf shaded or not) for three's softened one, which
 * is speckled at its edge (that shows on a dark green) and five look-ups. Needs LEAF_SHADOW, uFlat
 * and uPlain; the flat and plain views keep three's. It stands in for the host's own wrap of
 * getShadow (GLADE_OWN_SHADOW) and records the shadow the same way (gladeShadow).
 */
const ONE_SHADOW = (at: string) => /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0 && defined( SHADOWMAP_TYPE_PCF )
#define GLADE_OWN_SHADOW
#define getShadow(m, sz, i, b, r, c) gladeShadow(uFlat < 0.5 && uPlain < 0.5 ? 1.0 - gladeShadowAt(${at}, 0.0) * (i) : getShadow(m, sz, i, b, r, c), i, dot(geometryNormal, directLight.direction))
#endif
`;

/** The light's coordinate of a world point on grass (normal up), as shadowmap_vertex makes it. */
const SHADOW_COORD = /* glsl */ `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
#define GLADE_SHADOW_COORD(p) (directionalShadowMatrix[ 0 ] * vec4((p) + vec3(0.0, directionalLightShadows[ 0 ].shadowNormalBias, 0.0), 1.0))
#else
#define GLADE_SHADOW_COORD(p) vec4(0.0)
#endif
`;

const LAWN_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
#include <glade_curve_pars>
${LAND_PARS}
${TUFT_PARS}
uniform mat4 projectionMatrix;
uniform float uLawn[8];
uniform float uCoreUnder, uFlat, uPlain, uBaseLevel, uShadowSoft;
varying float vLevel;
varying float vFace;
varying float vShore;
varying vec3 vEdge;
varying vec3 vWorld;
varying vec3 vWorldN;
// What grass's written colour is multiplied by here (deeper near the camera), and what the clouds
// let through of the sun here: one of each for all the grass a pixel shows.
vec3 gladeNearK = vec3(1.0);
float gladeCloudK = 1.0;
// Grass by the chain (light values, no haze yet): its written colour c (sRGB), a surface that
// faces up, shade 0..1 of the sun taken away, the fill dimmed in a crease (below 1).
vec3 gladeGrass(vec3 c, float shade, float crease) {
  return gladeLandLit(c * gladeNearK, vec3(0.0, 1.0, 0.0), uSunDir, gladeCloudK, shade, crease);
}
// Is the lawn grid's cell c the lawn's to draw (in past the top rounding), and its tuft: xyz
// centre, w radius, at its size by its distance from the camera (gladeTuftSize; none when it has
// shrunk away). The tuft sits as the CPU places the real ones (terrain.ts), with their chance
// numbers: its rank by its place, rnd its colour's.
bool gladeLawnLeaf(ivec2 c, out vec4 L, out float seed, out float rnd, out float inward) {
  float g = uLawn[0], jit = uLawn[1];
  vec2 xz = (vec2(c) + (vec2(hashI(c.x, c.y, 1), hashI(c.x, c.y, 2)) - 0.5) * jit) * g;
  inward = vEdge.x + dot(xz - vWorld.xz, vEdge.yz);
  if (inward < uLawn[4]) return false;
  vec3 at = vec3(xz.x, vWorld.y, xz.y);
  float size = gladeTuftSize(gladeGroundTiles(at), gladeTuftChance(xz, 7));
  if (size <= 0.0) return false;
  float r = uLawn[2] * 0.5 * (1.0 + (hashI(c.x, c.y, 3) - 0.5) * jit) * size;
  L = vec4(xz.x, vWorld.y + uLawn[3] + hashI(c.x, c.y, 6) * 0.02, xz.y, r);
  seed = hashI(c.x, c.y, 4);
  rnd = gladeTuftChance(xz, 8);
  return true;
}`,
  ],
  [
    "#include <shadowmap_pars_fragment>",
    `#include <shadowmap_pars_fragment>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
${SHADOW_COORD}
${LEAF_SHADOW}
${SOFT_SHADOW}
${ONE_SHADOW("GLADE_SHADOW_COORD(vWorld)")}
// A tuft, lit: the lawn's colour at its centre p.xyz (p.w in from the outline), lighter or darker
// by its chance number rnd (gladeTuftColor), as the CPU bakes the real ones; in the sun's shadow
// there or not, whole, so a shadow's edge on the lawn is cut in leaf shapes.
vec3 gladeLawnLeafColor(vec4 p, float rnd, float pixel) {
  float t = fieldTone(vec3(0.0, 1.0, 0.0), p.xyz, 1.0, p.w, 1.0, true);
  vec3 c = gladeTuftColor(gladeGrassColor(t, p.xz, true), rnd);
  return gladeGrass(c, gladeShadowAt(GLADE_SHADOW_COORD(p.xyz), pixel), 1.0);
}
// The lawn as the sandbox drew it: the view ray against the
// stamps standing on the grid, from the camera's end back to here, stopping a step after the first
// solid one; a stamp's edge blends over the stamp behind it; far off, where a stamp is a pixel or
// two, the leaves' average. vV is this point in view space, shade the sun's shadow here (for what
// is not a leaf). Only the leaves that show are colored: the nearest solid one, the one behind it
// and a partial one over both. It writes no depth of its own, so whatever lies flat on the ground
// (paths, landmarks, the viewer's outlines) draws over it.
// Tufts stand by their distance from the camera along the ground (gladeTuftSize), and by nothing
// else: past the last step the lawn is one even green with a soft shadow, and no tufts are traced
// at all. cover: how much of the lawn the tufts cover here; the gaps' crease and the shadow's
// leaf-cut edge come with them. Each green is lit on its own (gladeGrass: its own shadow, the
// gaps' fill dimmed) and they are mixed as light values.
vec3 gladeLawn(vec3 vV, float shade) {
  float g = uLawn[0], coreOut = uLawn[3], soft = uLawn[6];
  vec3 up = vec3(0.0, 1.0, 0.0);
  bool ortho = projectionMatrix[3][3] > 0.5;
  // On a top (h 1) the underside's dark is nil, so the gaps and the leaves share one tone here.
  vec3 here = gladeGrassColor(fieldTone(up, vWorld + up * coreOut, 1.0, vEdge.x, 1.0, false), vWorld.xz, false);
  float cover = gladeTuftCover(gladeGroundTiles(vWorld));
  float evenShade = cover >= 1.0 ? shade : gladeSoftShadowAt(vWorld, uShadowSoft, shade);
  if (cover <= 0.0) return gladeGrass(here, evenShade, 1.0);
  float gapShade = mix(evenShade, shade, cover);
  // Between the tufts the lawn is a crease: less of the fill reaches it.
  vec3 gap = gladeGrass(here, gapShade, gladeTuftGap(cover));
  float fw = length(fwidth(vV.xy));
  float stampPx = uLawn[2] * 0.5 / max(fw, 1e-5);
  vec3 avg = mix(gap, gladeGrass(here, gapShade, 1.0), 0.85);
  float far = smoothstep(3.0, 1.2, stampPx) * 0.8;
  if (stampPx < 0.7) return avg;
  // Toward the camera along the ground: to its position, or (orthographic) back along the view.
  vec3 back = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 toCam = ortho ? back.xz : cameraPosition.xz - vWorld.xz;
  float run = max(length(toCam), 1e-4);
  vec2 dir = toCam / run;
  vec2 perp = vec2(-dir.y, dir.x);
  float rise = max(ortho ? back.y : cameraPosition.y - vWorld.y, 1e-3) / run;
  run = ortho ? 1e9 : run;
  float reach = min((coreOut + 0.02 + uLawn[2] * 0.6) / rise, min(run, 4.0));
  float solidZ = -1e9, backZ = -1e9, partZ = -1e9, partA = 0.0, solidA = 0.0;
  // Each leaf that shows: its centre and its tone's offset (xyz, w: inward from the outline).
  vec4 solidP = vec4(0.0), backP = vec4(0.0), partP = vec4(0.0);
  float solidR = 0.0, backR = 0.0, partR = 0.0;
  int after = -1;
  for (int k = 0; k <= 60; k++) {
    float s = reach - float(k) * g * 0.5;
    if (s < -g * 0.5 || after == 0) break;
    if (after > 0) after--;
    for (int m = -1; m <= 1; m++) {
      vec2 Q = vWorld.xz + dir * s + perp * float(m) * g;
      ivec2 c = ivec2(floor(Q / g + 0.5));
      vec4 L; float seed, rnd, inward;
      if (!gladeLawnLeaf(c, L, seed, rnd, inward)) continue;
      vec3 Cv = (viewMatrix * gladeCurve(vec4(L.xyz, 1.0))).xyz;
      if (Cv.z <= vV.z) continue;
      // Behind a whole solid leaf nothing shows.
      if (solidA >= 0.99 && Cv.z < solidZ) continue;
      vec3 H = ortho ? vec3(vV.xy, Cv.z) : vV * (Cv.z / vV.z);
      vec2 loc = (H.xy - Cv.xy) / L.w;
      if (dot(loc, loc) > 1.05) continue;
      float d = gladeLeafShape(loc, seed);
      float aa = max(fw * (ortho ? 1.0 : Cv.z / vV.z) / L.w, 1e-4) * soft;
      float a = smoothstep(aa, -aa, d);
      if (a < 0.02) continue;
      vec4 P = vec4(L.xyz, inward);
      if (a >= 0.5) {
        if (Cv.z > solidZ) {
          backZ = solidZ; backP = solidP; backR = solidR;
          solidZ = Cv.z; solidP = P; solidR = rnd; solidA = a;
        } else if (Cv.z > backZ) { backZ = Cv.z; backP = P; backR = rnd; }
        if (after < 0) after = 4;
      } else if (Cv.z > partZ) { partZ = Cv.z; partP = P; partR = rnd; partA = a; }
    }
  }
  vec3 c = gap;
  if (solidZ > -1e8) {
    vec3 backC = solidA < 0.99 && backZ > -1e8 ? gladeLawnLeafColor(backP, backR, shade) : gap;
    c = mix(backC, gladeLawnLeafColor(solidP, solidR, shade), solidA);
  }
  if (partZ > solidZ) c = mix(c, gladeLawnLeafColor(partP, partR, shade), partA);
  return mix(c, avg, far);
}`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `bool gladeOwn = false;
// The island's skirt at the map's edge, the strip of it over the sea: lit as the sand's top.
bool gladeSkirt = false;
vec3 gladeDay = vec3(1.0);
vec3 gladeN = vec3(0.0, 1.0, 0.0);
gladeLift = vLevel < uBaseLevel + 0.5 ? uTone[15] : 0.0;
vec3 gladeBase = uGreens[1];
if (uPlain > 0.5) gladeBase = vec3(0.78, 0.84, 0.72);
else if (uFlat < 0.5) gladeOwn = true;
gladeOwnLight = gladeOwn;
vec4 diffuseColor = vec4( gladeBase, opacity );`,
  ],
  [
    "#include <opaque_fragment>",
    // The lawn's colour once the sun's shadow here is known (the lights): every green it shows is
    // lit with its own shadow, then the haze goes over the whole.
    `if (gladeOwn) {
  // Deeper near the camera.
  gladeNearK = gladeNear(gladeGroundTiles(vWorld));
  gladeCloudK = gladeCloud(vGladeWorld);
  vec3 gladeLitGrass;
  // Under a path (shore 0): plain grass, no tufts, so the flat path shows over it.
  if (vShore < 0.5) {
    vec3 up = vec3(0.0, 1.0, 0.0);
    gladeLitGrass = gladeGrass(gladeGrassColor(fieldTone(up, vWorld + up * uLawn[3], 1.0, vEdge.x, 1.0, false), vWorld.xz, false), gladeShade, 1.0);
  } else gladeLitGrass = gladeLawn(-vViewPosition, gladeShade);
  outgoingLight = gladeHazed(gladeLitGrass, vGladeWorld);
}
#include <opaque_fragment>`,
  ],
];

// ---- the cushions' core: the leaves' backing ----

const CORE_VERTEX: [string, string][] = [
  [
    "#include <common>",
    "#include <common>\nattribute vec3 lip;\nattribute vec3 lipN;\nvarying vec3 vLip;\nvarying vec3 vLipN;\nvarying vec3 vWorld;",
  ],
  [
    "#include <begin_vertex>",
    "#include <begin_vertex>\nvLip = lip;\nvLipN = lipN;\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
  ],
];

const CORE_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
${LAND_PARS}
${TUFT_PARS}
uniform float uLawn[8];
uniform float uCoreUnder, uFlat, uPlain;
varying vec3 vLip;
varying vec3 vLipN;
varying vec3 vWorld;`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `bool gladeOwn = false;
// The island's skirt at the map's edge, the strip of it over the sea: lit as the sand's top.
bool gladeSkirt = false;
vec3 gladeDay = vec3(1.0);
vec3 gladeN = vec3(0.0, 1.0, 0.0);
vec3 gladeL = uSunDir;
vec3 gladeBase = uGreens[1];
if (uPlain > 0.5) gladeBase = vec3(0.78, 0.84, 0.72);
else if (uFlat < 0.5) {
  gladeOwn = true;
  vec3 n = normalize(vLipN);
  gladeLift = vLip.z;
  // The tone where the leaves sit (the core is inset behind them), so the gaps match them.
  gladeDay = gladeGrassColor(fieldTone(n, vWorld + n * uLawn[3], vLip.x, vLip.y, uCoreUnder, false), vWorld.xz, false) * uLawn[7];
  gladeDay *= gladeNear(gladeGroundTiles(vWorld));
}
gladeOwnLight = gladeOwn;
vec4 diffuseColor = vec4( gladeBase, opacity );`,
  ],
  LAND_OUT,
];

// ---- leaf stamps: instanced quads turned to the camera ----

// Each instance's quad is turned to the camera round its position, the diagonal of its matrix
// (radius, 1 + tone, 1 + seed) undone so instanceMatrix * position lands there. Its seed moves it
// a hair toward the camera: leaves of a row straight across the view are all at one depth, and
// overlapping there they would fight over which shows. Grass is deeper near the camera
// (gladeNear, vLeafNear). The lawn's tufts (GLADE_TUFTS) also stand by their distance from the
// camera (gladeTuftSize: shrunk to nothing, a quad has no area) and take its colour's chance
// number (vLeafRnd); a cliff cap's leaves always stand.
const leavesVertex = (tufts: boolean): [string, string][] => [
  [
    "#include <common>",
    `#include <common>
${tufts ? "#define GLADE_TUFTS" : ""}
${HASH_PARS}
${TUFT_PARS}
varying vec2 vLeafUv;
flat varying float vLeafTone;
flat varying float vLeafSeed;
flat varying vec4 vLeafShadow;
flat varying vec3 vLeafNear;
flat varying float vLeafRnd;
flat varying vec2 vLeafAt;`,
  ],
  [
    "#include <beginnormal_vertex>",
    "#include <beginnormal_vertex>\nobjectNormal = vec3(0.0, 1.0, 0.0);",
  ],
  [
    "#include <begin_vertex>",
    `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 gladeDiag = vec3(instanceMatrix[0][0], instanceMatrix[1][1], instanceMatrix[2][2]);
vec3 gladeRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
vec3 gladeUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
vec3 gladeBack = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
vec3 gladeAt = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
float gladeTiles = gladeGroundTiles(gladeAt);
float gladeSize = 1.0;
#ifdef GLADE_TUFTS
gladeSize = gladeTuftSize(gladeTiles, gladeTuftChance(gladeAt.xz, 7));
vLeafRnd = gladeTuftChance(gladeAt.xz, 8);
#else
vLeafRnd = 0.5;
#endif
vLeafNear = gladeNear(gladeTiles);
vLeafAt = gladeAt.xz;
vLeafTone = gladeDiag.y - 1.0;
vLeafSeed = gladeDiag.z - 1.0;
transformed = ((gladeRight * position.x + gladeUp * position.y) * gladeDiag.x * gladeSize + gladeBack * vLeafSeed * 0.03) / gladeDiag;
#else
vLeafNear = vec3(1.0);
vLeafRnd = 0.5;
vLeafAt = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
#endif
vLeafUv = position.xy;`,
  ],
  [
    "#include <shadowmap_vertex>",
    // The sun's shadow is looked up once per leaf, at its centre (LEAF_SHADOW).
    `#include <shadowmap_vertex>
${SHADOW_COORD}
#ifdef USE_INSTANCING
vLeafShadow = GLADE_SHADOW_COORD((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz);
#else
vLeafShadow = GLADE_SHADOW_COORD((modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
#endif`,
  ],
];

const leavesFragment = (tufts: boolean): [string, string][] => [
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
${LAND_PARS}
${TUFT_PARS}
uniform float uLawn[8];
uniform float uFlat, uPlain;
varying vec2 vLeafUv;
flat varying float vLeafTone;
flat varying float vLeafSeed;
flat varying vec4 vLeafShadow;
flat varying vec3 vLeafNear;
flat varying float vLeafRnd;
flat varying vec2 vLeafAt;`,
  ],
  [
    "#include <shadowmap_pars_fragment>",
    `#include <shadowmap_pars_fragment>\n${LEAF_SHADOW}\n${ONE_SHADOW("vLeafShadow")}`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `float gladeD = gladeLeafShape(vLeafUv, vLeafSeed);
float gladeAa = max(fwidth(gladeD), 1e-4) * max(uLawn[6], 0.5);
float gladeA = smoothstep(gladeAa, -gladeAa, gladeD);
if (gladeA < 0.02) discard;
bool gladeOwn = uFlat < 0.5 && uPlain < 0.5;
vec3 gladeDay = ${tufts ? "gladeTuftColor(gladeGrassColor(vLeafTone, vLeafAt, true), vLeafRnd)" : "gladeLeafColor(vLeafTone, vLeafAt)"} * vLeafNear;
vec3 gladeN = vec3(0.0, 1.0, 0.0);
vec3 gladeL = uSunDir;
vec3 gladeBase = uPlain > 0.5 ? vec3(0.78, 0.84, 0.72) : uGreens[1];
gladeOwnLight = gladeOwn;
vec4 diffuseColor = vec4( gladeBase, gladeA );`,
  ],
  LAND_OUT,
];

/**
 * The crease at a cliff's foot: a strip over the ground that multiplies what is drawn there. Less
 * of the fill light reaches the ground by the wall (uContact of it gone at the wall, none at the
 * strip's far edge); the sunlight is untouched. So the strip is the light there with the fill
 * dimmed over the light there whole: near 1 in the sun, where the crease stays bright, and deeper
 * in a shadow, which is fill only.
 */
const CONTACT_VERTEX: [string, string][] = [
  ["#include <common>", "#include <common>\nattribute float fade;\nvarying float vFade;"],
  ["#include <begin_vertex>", "#include <begin_vertex>\nvFade = fade;"],
];

const CONTACT_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
uniform float uContact;
varying float vFade;`,
  ],
  [
    "#include <opaque_fragment>",
    `gladeOwnLight = true;
outgoingLight = vec3(1.0);
if (uChain > 0.5) {
  float k = 1.0 - vFade;
  vec3 up = vec3(0.0, 1.0, 0.0);
  vec3 sun = gladeSun(up, vGladeWorld, gladeShade);
  vec3 fill = gladeFill(up);
  vec3 crease = (sun + fill * (1.0 - uContact * k * k)) / max(sun + fill, vec3(1e-4));
  // The haze over the ground is not the ground's light: leave it be.
  outgoingLight = mix(crease, vec3(1.0), gladeHazeAt(vGladeWorld).x);
}
#include <opaque_fragment>`,
  ],
];

/** Snow on the upward faces of plants and items (winter). */
const OBJECT_VERTEX: [string, string][] = [
  ["#include <common>", "#include <common>\nvarying float vUp;\nvarying vec3 vObjWorld;"],
  [
    "#include <begin_vertex>",
    `#include <begin_vertex>
vec3 gladeN = normal;
vec4 gladeP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  gladeN = inverse(transpose(mat3(instanceMatrix))) * normal;
  gladeP = instanceMatrix * gladeP;
#endif
vUp = normalize(mat3(modelMatrix) * gladeN).y;
vObjWorld = (modelMatrix * gladeP).xyz;`,
  ],
];

const OBJECT_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
uniform vec3 uSnow;
uniform float uSnowCover, uFlat;
varying float vUp;
varying vec3 vObjWorld;`,
  ],
  [
    "#include <color_fragment>",
    `#include <color_fragment>
if (uSnowCover > 0.0 && uFlat < 0.5) {
  float n = gladeNoise(vObjWorld.xz * 3.0 + vObjWorld.y * 2.0);
  float m = smoothstep(0.5, 0.75, vUp + (n - 0.5) * 0.35 + (uSnowCover - 0.5) * 0.6);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSnow, m);
}`,
  ],
];

/** Glowing parts (lamps): their own color added as light, as strong as the preset's glow. */
const GLOW_FRAGMENT: [string, string][] = [
  ["#include <common>", "#include <common>\nuniform vec3 uGlow;\nuniform float uFlat;"],
  [
    "#include <emissivemap_fragment>",
    `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * uGlow * (1.0 - uFlat);`,
  ],
];

/**
 * Plants and items by their colour strips (item-light.ts, docs/look/README.md, Items), in place
 * of the chain's light where there is one: their colour as written (after the snow) lit by
 * gladeItemLit, with the haze, and what they give off on top. A flat view keeps three's lights.
 */
const ITEM_FRAGMENT: [string, string][] = [
  ["#include <common>", `#include <common>\n${ITEM_PARS}`],
  ["#include <color_fragment>", "#include <color_fragment>\ngladeOwnLight = uChain > 0.5;"],
  [
    "#include <opaque_fragment>",
    `if (uChain > 0.5) {
  vec3 gladeWN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  outgoingLight = gladeHazed(gladeItemLit(diffuseColor.rgb, gladeWN, vGladeWorld, gladeShade), vGladeWorld)
    + gladeUntone(totalEmissiveRadiance);
}
#include <opaque_fragment>`,
  ],
];

const PATH_VERTEX: [string, string][] = [
  [
    "#include <common>",
    "#include <common>\nattribute vec3 pcolor;\nattribute float pattern;\nattribute vec4 open;\nattribute vec4 corner;\nvarying vec3 vColor;\nvarying float vPattern;\nvarying vec4 vOpen;\nvarying vec4 vCorner;\nvarying vec3 vWorld;",
  ],
  [
    "#include <begin_vertex>",
    "#include <begin_vertex>\nvColor = pcolor;\nvPattern = pattern;\nvOpen = open;\nvCorner = corner;\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;",
  ],
];

const PATH_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
#include <glade_noise>
uniform float uFlat, uPathFringe, uPathCorner;
varying vec3 vColor;
varying float vPattern;
varying vec4 vOpen;
varying vec4 vCorner;
// Outside a corner of radius r whose two sides are q away (both under r): past the arc.
bool gladePastCorner(vec2 q, float r) {
  vec2 d = r - q;
  return d.x > 0.0 && d.y > 0.0 && length(d) > r;
}
varying vec3 vWorld;
// Lobed grass edge along a side: how far (world units) the grass reaches over the path at a.
float gladeLobe(float a, float seed) {
  float p = a / 0.42;
  float k = floor(p);
  float x = fract(p) * 2.0 - 1.0;
  float r = sqrt(max(0.0, 1.0 - x * x)) * (0.55 + 0.45 * gladeHash(vec2(k, seed)));
  float p2 = (a + 0.21) / 0.33;
  float x2 = fract(p2) * 2.0 - 1.0;
  float r2 = sqrt(max(0.0, 1.0 - x2 * x2)) * (0.4 + 0.4 * gladeHash(vec2(floor(p2), seed + 9.0)));
  return max(r, r2);
}`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `if (uPathCorner > 0.0) {
  // Corners with no path on either side are rounded a little (the cell's own corner only).
  vec2 c = vWorld.xz - 2.0 * floor(vWorld.xz / 2.0);
  vec2 o = 2.0 - c;
  if ((vCorner.x > 0.5 && gladePastCorner(c, uPathCorner)) ||
      (vCorner.y > 0.5 && gladePastCorner(vec2(o.x, c.y), uPathCorner)) ||
      (vCorner.z > 0.5 && gladePastCorner(o, uPathCorner)) ||
      (vCorner.w > 0.5 && gladePastCorner(vec2(c.x, o.y), uPathCorner))) discard;
}
vec3 pc = vColor;
float pattern = vPattern;
if (uFlat < 0.5 && uPathFringe > 0.0) {
  // Grass lobes over the sides that border grass, and their soft shade on the path.
  vec2 l = vWorld.xz - 2.0 * floor(vWorld.xz / 2.0);
  float gap = 9.0;
  if (vOpen.x > 0.5) gap = min(gap, l.y - uPathFringe * gladeLobe(vWorld.x, 1.0));
  if (vOpen.y > 0.5) gap = min(gap, 2.0 - l.x - uPathFringe * gladeLobe(vWorld.z, 2.0));
  if (vOpen.z > 0.5) gap = min(gap, 2.0 - l.y - uPathFringe * gladeLobe(vWorld.x, 3.0));
  if (vOpen.w > 0.5) gap = min(gap, l.x - uPathFringe * gladeLobe(vWorld.z, 4.0));
  if (gap < 0.0) discard;
  pc *= 0.82 + 0.18 * smoothstep(0.0, 0.14, gap);
}
if (uFlat < 0.5) {
  // Rounded cobbles, two per tile, with a light grout; plain types just get a soft mottle.
  vec2 cell = vWorld.xz;
  vec2 f = abs(fract(cell) - 0.5);
  float d = length(max(f - 0.28, 0.0));
  float grout = smoothstep(0.1, 0.2, d) * pattern;
  float n = gladeNoise(vWorld.xz * 2.3);
  pc *= mix(0.94 + 0.12 * n, 0.9 + 0.2 * gladeHash(floor(cell)), pattern);
  pc = mix(pc, pc * 0.8 + 0.12, grout);
}
vec4 diffuseColor = vec4( pc, opacity );`,
  ],
];

const WATER_VERTEX = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <glade_curve_pars>
attribute float kind;
attribute float shore;
attribute vec2 run;
uniform float uTime, uWaveAmp, uWaveSpeed, uWaveScale;
varying float vKind;
varying float vShore;
varying vec2 vUv;
varying vec2 vRun;
varying vec3 vWorld;
void main() {
  vec3 p = position;
  if (kind < 0.5) {
    p.y += (sin(p.x * uWaveScale + uTime * uWaveSpeed * 6.0) + cos(p.z * uWaveScale * 0.8 - uTime * uWaveSpeed * 5.0)) * uWaveAmp;
  }
  vec4 world = modelMatrix * vec4(p, 1.0);
  vWorld = world.xyz;
  vKind = kind; vShore = shore; vUv = uv; vRun = run;
  vec4 mvPosition = viewMatrix * gladeCurve(world);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

// Surface (docs/look/README.md, Water; water-look.ts): the water's green, see-through, lighter
// under its soft round patches, and its deep colour, solid, seen from low down; no lines. What
// lies under it fades into the deep colour by its depth in the land's own shader. Fall: a dark
// translucent sheet, darkest at the lip, with bands sliding down, thin white streaks, light edges
// at the run's ends and mist toward the landing. Foam: a bubbly white mound whose outer edge breaks
// into lobes.
const WATER_FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <glade_noise>
#include <glade_light_pars>
${HASH_PARS}
${WATER_PARS}
uniform vec3 uWater, uDeep, uFall, uFoam;
uniform float uTime, uOpacity, uShallow, uShoreFoam, uStreaks, uFallSpeed, uWaveScale, uLight, uFlat;
uniform float uEdgeDark, uFallStreaks, uFallEdge;
varying float vKind;
varying float vShore;
varying vec2 vUv;
varying vec2 vRun;
varying vec3 vWorld;
// Distance to the nearest and second-nearest jittered point (2D cells), for the foam's bubbles.
vec2 gladeCells(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 9.0;
  float d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(float(x), float(y));
    vec2 h = vec2(gladeHash(i + c), gladeHash(i + c + 17.3));
    vec2 o = c + 0.5 + 0.4 * sin(uTime * 0.6 + 6.2831 * h) - f;
    float l = dot(o, o);
    if (l < d1) { d2 = d1; d1 = l; } else if (l < d2) d2 = l;
  }
  return sqrt(vec2(d1, d2));
}
void main() {
  vec3 col;
  float a = uOpacity;
  if (vKind < 0.5) {
    col = mix(uWater, mix(uWater, vec3(1.0), 0.35), (1.0 - vShore) * uShallow);
    if (uFlat < 0.5) {
      col *= 1.0 - uEdgeDark * (1.0 - smoothstep(0.0, 0.7, vShore));
      // Soft round lighter patches, drifting slowly: the water there covers more of what is
      // under it (water-look.ts waterPatch, waterCover).
      float lift = gladeWaterPatch(vWorld.xz, uTime) * uPatch[0];
      a = mix(a, 1.0, lift);
      // From low down the water is its deep colour and hides what is under it (waterLow).
      vec3 v = normalize(cameraPosition - vWorld);
      float low = gladeWaterLow(clamp(v.y, 0.0, 1.0));
      col = mix(col, uDeep, low);
      a = mix(a, 1.0, low);
      float ring = (1.0 - smoothstep(0.0, 0.18, vShore)) * uShoreFoam;
      col = mix(col, uFoam, ring);
    }
  } else if (vKind < 1.5) {
    float u = vUv.x;
    float down = vUv.y;
    if (uFlat > 0.5) {
      col = uFall;
    } else {
      float t = uTime * uFallSpeed;
      // Darkest at the lip, lighter as it falls.
      col = uFall * mix(0.72, 1.0, smoothstep(0.0, 1.6, down));
      // Darker bands sliding down, level across with wavy, dripping lower edges.
      float wave = 0.12 * sin(u * 5.0 + gladeNoise(vec2(u * 3.0, 0.0)) * 4.0) + 0.1 * gladeNoise(vec2(u * 9.0, 5.0));
      float phase = (down + wave) * uStreaks * 0.4 - t * 0.9;
      float band = smoothstep(0.35, 0.5, fract(phase)) * (1.0 - smoothstep(0.85, 1.0, fract(phase)));
      col *= 1.08 - 0.26 * band;
      // Thin white streaks.
      float n = gladeNoise(vec2(u * 11.0, down * 0.35 - t * 0.9));
      float streak = smoothstep(0.76, 0.9, n) * (0.5 + 0.5 * gladeNoise(vec2(u * 3.0, down * 2.0 - t * 2.0)));
      col = mix(col, uFoam, streak * uFallStreaks);
      // Light edges where the run ends.
      float edge = 1.0 - smoothstep(0.03, 0.35, min(u, vRun.x - u));
      col = mix(col, uFoam, edge * uFallEdge);
      // Mist toward the landing.
      col = mix(col, uFoam, smoothstep(0.7, 1.0, down / max(vRun.y, 0.01)) * 0.25);
    }
    a = mix(uOpacity, 1.0, 0.85);
  } else {
    float n = gladeNoise(vec2(vUv.x * 6.0, vUv.y * 3.0 - uTime * 0.8));
    vec2 cc = gladeCells(vec2(vUv.x * 3.5, vUv.y * 2.5 - uTime * 0.3));
    float bubbles = smoothstep(0.35, 0.55, cc.x);
    col = uFoam * (0.93 + 0.07 * n) * (1.0 - 0.08 * (1.0 - bubbles));
    // The outer edge breaks into lobes rather than a straight line.
    float reach = 0.7 + 0.3 * n - 0.25 * (1.0 - bubbles);
    a = (1.0 - smoothstep(reach - 0.15, reach, vUv.y)) * 0.97;
    if (uFlat > 0.5) a = 0.9;
  }
  // By the chain the water is lit as a surface that faces up, its colours written as they look
  // in the noon sun; a flat view keeps its own plain light.
  if (uChain > 0.5) col = gladeLit(gladeBaseOf(col), vec3(0.0, 1.0, 0.0), vWorld, 0.0, 1.0);
  else col *= uLight;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// ---- the sea round the island ----

/** The sea's place on the picture (clip x, y and w), for the view's edges (gladeToBackdrop). */
const SEA_VERTEX: [string, string][] = [
  ["#include <common>", "#include <common>\nvarying vec3 vSeaClip;"],
  ["#include <fog_vertex>", "#include <fog_vertex>\nvSeaClip = gl_Position.xyw;"],
];

/**
 * The sea (docs/look/README.md, The sea and the shore; sea-look.ts): by its distance out from the
 * map's edge, the foam on the waterline, the sand through the shallowest water, the shallow colour
 * turning deep further out. Lit by the chain as the ground is, facing up; outside the flat views
 * it takes the haze, and in them (Iso) it fades into the backdrop instead, far out and toward the
 * view's edges.
 */
const SEA_FRAGMENT: [string, string][] = [
  [
    "#include <common>",
    `#include <common>
${HASH_PARS}
${SEA_PARS}
${WATER_PARS}
uniform float uTime;
varying vec3 vSeaClip;`,
  ],
  [
    "vec4 diffuseColor = vec4( diffuse, opacity );",
    `vec2 seaP = vGladeWorld.xz;
float seaD = gladeCoast(seaP);
// How many tiles a pixel spans here: the foam and the patches as fine as the picture shows them.
float seaPx = max(fwidth(seaD), 1e-4);
float seaBackdrop;
vec3 seaColour = gladeShore(seaD, seaP, seaBackdrop);
float seaShow = gladeSeaPatches(seaPx);
if (seaShow > 0.0) {
  float lift = gladeWaterPatch(seaP + ${SEA_PATCH_OFFSET.toFixed(1)}, uTime) * uPatch[0] * seaShow;
  seaColour = mix(seaColour, uSeaFoam, lift);
}
seaColour = mix(seaColour, uSeaFoam, gladeFoamAt(seaD, seaP, seaPx));
gladeOwnLight = true;
vec4 diffuseColor = vec4( seaColour, opacity );`,
  ],
  [
    "#include <opaque_fragment>",
    `if (uChain > 0.5) {
  vec3 seaLit = gladeBaseOf(diffuseColor.rgb) * gladeLight(vec3(0.0, 1.0, 0.0), vGladeWorld, gladeShade, 1.0);
  outgoingLight = uBackdrop.w > 0.5 ? seaLit : gladeHazed(seaLit, vGladeWorld);
}
outgoingLight = gladeToBackdrop(outgoingLight, seaBackdrop, vSeaClip, vGladeWorld);
#include <opaque_fragment>`,
  ],
];

/** Landmark slabs: translucent violet with diagonal hatching, drawn as an overlay. */
const LANDMARK_VERTEX = /* glsl */ `
#include <glade_curve_pars>
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * gladeCurve(world);
}`;

const LANDMARK_FRAGMENT = /* glsl */ `
#include <glade_light_pars>
varying vec3 vWorld;
void main() {
  float d = fract((vWorld.x - vWorld.z) / 1.5);
  float line = step(d, 0.094);
  vec4 bg = vec4(120.0, 90.0, 160.0, 0.18 * 255.0) / 255.0;
  vec4 fg = vec4(90.0, 60.0, 120.0, 0.55 * 255.0) / 255.0;
  gl_FragColor = mix(bg, fg, line);
  // Shown as written under the chain's tone curve.
  gl_FragColor.rgb = gladeShown(gl_FragColor.rgb);
  #include <colorspace_fragment>
}`;

/** Every material the Petit Planet meshes use, for one look. */
export function materials(
  look: Look,
  opts: Opts,
  baseLevel: number,
  coast: Coast = ISLAND_COAST,
): Record<string, MaterialSpec> {
  const c = look.colors;
  const sea = {
    uSea: seaUniform(look.sea, look.terrain.sand.wetWidth),
    uCoast: coast,
    uSand: c.sand,
    uSandWet: c.sandWet,
    uSeaShallow: c.seaShallow,
    uSeaDeep: c.sea ?? c.water,
    uSeaFoam: c.seaFoam,
  };
  const land = { ...landUniforms(look, opts), uBaseLevel: baseLevel };
  // Plants and items: their colour strips' deep end, and the light colours are written in.
  const item = { uItemShade: itemShadeUniform(look.objects.shade), ...refUniforms(look) };
  const steps = look.toon.steps;
  const toon = (key: string, extra: Partial<MaterialSpec>): MaterialSpec => ({
    key,
    base: "toon",
    color: "#ffffff",
    gradientSteps: steps,
    ...extra,
  });
  const out: Record<string, MaterialSpec> = {
    terrain: toon("pp-terrain", {
      uniforms: {
        ...land,
        ...sea,
        uBed: c.bed ?? c.strata[c.strata.length - 1],
        uWaterDeep: c.deep,
        uUnder: underUniform(look.water),
      },
      vertexPatches: TERRAIN_VERTEX,
      fragmentPatches: TERRAIN_FRAGMENT,
    }),
    lawn: toon("pp-lawn", {
      uniforms: land,
      vertexPatches: LAWN_VERTEX,
      fragmentPatches: LAWN_FRAGMENT,
    }),
    fringe: toon("pp-cushion", {
      side: "double",
      uniforms: land,
      vertexPatches: CORE_VERTEX,
      fragmentPatches: CORE_FRAGMENT,
    }),
    leaves: toon("pp-leaves", {
      side: "double",
      alphaToCoverage: true,
      uniforms: land,
      vertexPatches: leavesVertex(false),
      fragmentPatches: leavesFragment(false),
    }),
    tufts: toon("pp-tufts", {
      side: "double",
      alphaToCoverage: true,
      uniforms: land,
      vertexPatches: leavesVertex(true),
      fragmentPatches: leavesFragment(true),
    }),
    paths: {
      key: "pp-paths",
      base: "toon",
      color: "#ffffff",
      polygonOffset: [-1, -2],
      gradientSteps: steps,
      uniforms: {
        uPathFringe: look.paths?.fringe ?? 0,
        uPathCorner: look.paths?.corner ?? 0,
      },
      vertexPatches: PATH_VERTEX,
      fragmentPatches: PATH_FRAGMENT,
    },
    contact: {
      key: "pp-contact",
      base: "toon",
      color: "#ffffff",
      transparent: true,
      blend: "multiply",
      depthWrite: false,
      polygonOffset: [-2, -4],
      fog: false,
      uniforms: { uContact: look.terrain.contact?.strength ?? 0 },
      vertexPatches: CONTACT_VERTEX,
      fragmentPatches: CONTACT_FRAGMENT,
    },
    objects: {
      key: "pp-objects",
      base: "toon",
      color: "#ffffff",
      gradientSteps: look.objects.toonSteps,
      uniforms: { ...item, uSnow: c.snow ?? "#ffffff", uSnowCover: look.objects.snow ?? 0 },
      vertexPatches: OBJECT_VERTEX,
      fragmentPatches: [...OBJECT_FRAGMENT, ...ITEM_FRAGMENT],
    },
    "objects-glow": {
      key: "pp-objects-glow",
      base: "toon",
      color: "#ffffff",
      gradientSteps: look.objects.toonSteps,
      uniforms: { ...item, uGlow: c.glow ?? "#000000" },
      fragmentPatches: [...GLOW_FRAGMENT, ...ITEM_FRAGMENT],
    },
    "objects-glass": {
      key: "pp-objects-glass",
      base: "toon",
      color: "#ffffff",
      gradientSteps: look.objects.toonSteps,
      transparent: true,
      depthWrite: false,
      opacity: look.objects.glass ?? 0.45,
      uniforms: item,
      fragmentPatches: ITEM_FRAGMENT,
    },
    sea: toon("pp-sea", {
      uniforms: {
        ...sea,
        uPatch: patchUniform(look.sea.patches),
        uLow: lowUniform(look.water),
      },
      vertexPatches: SEA_VERTEX,
      fragmentPatches: SEA_FRAGMENT,
    }),
    water: {
      key: "pp-water",
      base: "shader",
      transparent: true,
      depthWrite: false,
      fog: true,
      side: "double",
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      uniforms: {
        uWater: c.water,
        uDeep: c.deep,
        uFall: c.fall,
        uFoam: c.foam,
        uOpacity: look.water.opacity,
        uPatch: patchUniform(look.water.patches),
        uLow: lowUniform(look.water),
        uShallow: look.water.shallow ?? 0,
        uShoreFoam: look.water.shoreFoam ?? 0,
        uWaveAmp: look.water.waves.amplitude,
        uWaveSpeed: look.water.waves.speed,
        uWaveScale: look.water.waves.scale,
        uStreaks: look.water.fall.streaks,
        uFallStreaks: look.water.fall.white ?? 0,
        uFallEdge: look.water.fall.edge ?? 0,
        uEdgeDark: look.water.edgeDark ?? 0,
        uFallSpeed: look.water.fall.speed,
        uLight: Math.min(
          1,
          0.55 + (0.45 * (look.light.ambient.intensity + look.light.sun.intensity)) / 1.8,
        ),
      },
    },
    landmark: {
      key: "pp-landmark",
      base: "shader",
      transparent: true,
      depthWrite: false,
      polygonOffset: [-1, -2],
      vertexShader: LANDMARK_VERTEX,
      fragmentShader: LANDMARK_FRAGMENT,
    },
  };
  if (look.toon.outline.enabled) {
    // Inverted hull: back faces pushed out along their normals.
    out.outline = {
      key: "pp-outline",
      base: "basic",
      color: look.toon.outline.color,
      side: "back",
      uniforms: { uOutlineWidth: 0.04 * look.toon.outline.width },
      vertexPatches: [
        ["#include <common>", "#include <common>\nuniform float uOutlineWidth;"],
        [
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntransformed += normalize(normal) * uOutlineWidth;",
        ],
      ],
    };
  }
  return out;
}
