// The light chain in three.js (docs/look/README.md, The chain; the formulas are @glade/render's
// light.ts, here in GLSL): base colour × light (sun × shadow + fill) + haze, in light values, for
// every material of a look that has a chain. The glow and the tone curve come after, over the whole
// picture (post.ts). The chunk `glade_light_pars` holds it for fragment shaders; its uniforms are
// shared by every material and set once per look (setChain), so an hour's light, a cloud's drift and
// the haze are the same on everything a map draws. A look without a chain leaves uChain 0,
// and its materials keep three's own lights.

import {
  Color,
  DataTexture,
  LinearFilter,
  RedFormat,
  RepeatWrapping,
  ShaderChunk,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import {
  asLitLight,
  CLOUD_SIZE,
  cloudMean,
  cloudPattern,
  hexLight,
  lightHex,
  sunDirection,
  toneCurve,
  untone,
  type ChainLight,
  type LightStyle,
  type Look,
  type Rgb,
  type Surround,
  type ToneCurve,
} from "@glade/render";

let cloudMap: DataTexture | null = null;

/** The cloud pattern as a texture (it tiles), made on first use. */
function cloudTexture(): DataTexture {
  if (!cloudMap) {
    cloudMap = new DataTexture(cloudPattern(), CLOUD_SIZE, CLOUD_SIZE, RedFormat);
    cloudMap.wrapS = cloudMap.wrapT = RepeatWrapping;
    cloudMap.magFilter = cloudMap.minFilter = LinearFilter;
    cloudMap.needsUpdate = true;
  }
  return cloudMap;
}

/** The chain's uniforms, shared by every material. */
export const light = {
  /** 1 when the look is lit by the chain. */
  uChain: { value: 0 },
  /** To the sun (or the moon). */
  uSunDir: { value: new Vector3(0, 1, 0) },
  /** The sun's colour times its strength, and the fill's three times its strength: light values. */
  uSunLight: { value: new Vector3(1, 1, 1) },
  uFillSky: { value: new Vector3() },
  uFillSide: { value: new Vector3() },
  uFillBelow: { value: new Vector3() },
  /** The tone curve's a, b, c, d. */
  uToneCurve: { value: new Vector4(1, 0, 0, 1) },
  /**
   * The light colours are written in, on a surface that faces up (asLitLight); x below 0 when
   * colours are base colours.
   */
  uAsLit: { value: new Vector3(-1, -1, -1) },
  /** Cloud shadows: 1 / the pattern's size (3D units), strength, the pattern's mean, unused. */
  uCloud: { value: new Vector4(1, 0, 0.5, 0) },
  /** How far the clouds have drifted, in patterns. */
  uCloudDrift: { value: new Vector2() },
  uCloudMap: { value: null as DataTexture | null },
  /**
   * Haze: from, 1 / thickens (3D units), the most it covers up to its first stop, and how far its
   * distances slide back for a camera farther from what it looks at than the game's (setHazeSlide).
   */
  uHaze: { value: new Vector4(1e9, 0, 1, 0) },
  /** The haze's three stops (3D units), and its colours there (light values). */
  uHazeStops: { value: new Vector3(1, 2, 3) },
  uHazeColor: { value: [new Vector3(), new Vector3(), new Vector3()] },
  /** High ground: the height (3D units) where the haze is down to its share, and the share. */
  uHazeHigh: { value: new Vector2(1, 1) },
  /**
   * The sky's gradient, shown as written (light values, the tone curve undone; materials.ts
   * applySky sets them): its colour at the horizon, in the middle and at the top, and the degrees
   * up of the middle and the top (x 0: no middle). The sky dome draws it; a surface that mirrors
   * the sky reads it (gladeSkyGradient).
   */
  uSkyHorizon: { value: new Color() },
  uSkyMid: { value: new Color() },
  uSkyTop: { value: new Color() },
  uSkyAt: { value: new Vector2(0, 90) },
  /** The haze's far colour (light values), and how much of it the horizon takes, fading by `y` degrees up. */
  uSkyHaze: { value: new Color() },
  uSkyHazeAt: { value: new Vector2(0, 1) },
  /**
   * A flat view's surround (setSurround): what lies round the map out to the horizon, a level
   * surface that mirrors the sky. Its own colour where the sun is out (light values) and 1 while a
   * flat view shows it; the part of that colour the sun gives, which a cloud's shadow takes, and
   * the surface's height (3D units); how much of the sky it mirrors, at least and by what power of
   * how low the view meets it.
   */
  uSurround: { value: new Vector4(0, 0, 0, 0) },
  uSurroundSun: { value: new Vector4(0, 0, 0, 0) },
  uSurroundMirror: { value: new Vector2(0, 1) },
};

/** How fast the clouds drift, in patterns a second (x, z), for the look in use. */
const cloudSpeed = new Vector2();
/** The cloud shadows' strength at the look's hour, and the share of it the view shows (setCloudShare). */
let cloudStrength = 0;
let cloudShare = 1;

/**
 * The chain for fragment shaders. gladeLight is the light on a surface; gladeBaseOf a written
 * colour's base colour; gladeHazed adds the haze by a point's distance from the camera; gladeLit is
 * all of it for one point. gladeTone and gladeUntone are the tone curve and its undoing.
 */
const LIGHT_PARS = /* glsl */ `
uniform float uChain;
uniform vec3 uSunDir, uSunLight, uFillSky, uFillSide, uFillBelow, uAsLit;
uniform vec4 uToneCurve, uCloud, uHaze;
uniform vec2 uCloudDrift, uHazeHigh;
uniform sampler2D uCloudMap;
uniform vec3 uHazeStops;
uniform vec3 uHazeColor[3];
// How much of the sun's light a shadow takes away here, 0..1 (gladeShadow records it).
float gladeShade = 0.0;
// Set by a material that lights its own colour: the chain then leaves it alone.
bool gladeOwnLight = false;
vec3 gladeTone(vec3 x) {
  x = max(x, 0.0);
  return clamp((uToneCurve.x * x * x + uToneCurve.y * x) / (x * x + uToneCurve.z * x + uToneCurve.w), 0.0, 1.0);
}
// The light value the tone curve turns into y.
vec3 gladeUntone(vec3 y) {
  y = clamp(y, 0.0, 1.0);
  vec3 A = uToneCurve.x - y, B = uToneCurve.y - uToneCurve.z * y;
  return (-B + sqrt(B * B + 4.0 * A * uToneCurve.w * y)) / (2.0 * A);
}
// A colour to be shown as written (light values in, light values out): the tone curve undone.
vec3 gladeShown(vec3 c) { return uChain > 0.5 ? gladeUntone(c) : c; }
// A written colour's base colour (light values): itself, or worked back from the light colours
// are written in, where the look says they are written as they look.
vec3 gladeBaseOf(vec3 c) { return uAsLit.x > 0.0 ? gladeUntone(c) / uAsLit : c; }
// The fill on a surface with normal n: sky facing up, side upright, below facing down.
vec3 gladeFill(vec3 n) {
  float up = max(n.y, 0.0), down = max(-n.y, 0.0);
  up *= up; down *= down;
  return uFillSky * up + uFillSide * (1.0 - up - down) + uFillBelow * down;
}
// What the clouds let through of the sun at world point p: a little under 1 under a cloud, a
// little over between clouds. A cloud's shadow falls along the sun's light, on everything alike.
float gladeCloud(vec3 p) {
  if (uCloud.y <= 0.0) return 1.0;
  vec2 g = p.xz - uSunDir.xz * (p.y / max(uSunDir.y, 0.25));
  return 1.0 + uCloud.y * (uCloud.z - texture2D(uCloudMap, g * uCloud.x - uCloudDrift).r);
}
// The sun on a surface with normal n at p, shade 0..1 of it taken away by a shadow.
vec3 gladeSun(vec3 n, vec3 p, float shade) {
  return uSunLight * max(dot(n, uSunDir), 0.0) * (1.0 - clamp(shade, 0.0, 1.0)) * gladeCloud(p);
}
// The light on a surface: a shadow takes away the sun only, a crease (below 1) dims the fill only.
vec3 gladeLight(vec3 n, vec3 p, float shade, float crease) {
  return gladeSun(n, p, shade) + gladeFill(n) * crease;
}
// How much of what lies behind it the haze covers at world point p (xyz) and its distance from the
// camera along the ground (w). None in an orthographic view.
vec4 gladeHazeAt(vec3 p) {
  if (isOrthographic || uHaze.y <= 0.0) return vec4(0.0);
  float d = max(length(p.xz - cameraPosition.xz) - uHaze.w, 0.0);
  if (d <= uHaze.x) return vec4(0.0, 0.0, 0.0, d);
  float cover = 1.0 - exp(-(d - uHaze.x) * uHaze.y);
  float most = mix(uHaze.z, 1.0, smoothstep(uHazeStops.x, uHazeStops.y, d));
  float high = mix(1.0, uHazeHigh.y, smoothstep(0.0, uHazeHigh.x, p.y));
  return vec4(vec3(min(cover, most) * high), d);
}
// A lit colour with the haze over it.
vec3 gladeHazed(vec3 lit, vec3 p) {
  vec4 h = gladeHazeAt(p);
  if (h.x <= 0.0) return lit;
  vec3 c = h.w <= uHazeStops.y
    ? mix(uHazeColor[0], uHazeColor[1], clamp((h.w - uHazeStops.x) / max(uHazeStops.y - uHazeStops.x, 1e-4), 0.0, 1.0))
    : mix(uHazeColor[1], uHazeColor[2], clamp((h.w - uHazeStops.y) / max(uHazeStops.z - uHazeStops.y, 1e-4), 0.0, 1.0));
  return mix(lit, c, h.x);
}
// The chain for one point: a base colour, lit, with the haze.
vec3 gladeLit(vec3 base, vec3 n, vec3 p, float shade, float crease) {
  return gladeHazed(base * gladeLight(n, p, shade, crease), p);
}
uniform vec3 uSkyHorizon, uSkyMid, uSkyTop, uSkyHaze;
uniform vec2 uSkyAt, uSkyHazeAt;
uniform vec4 uSurround, uSurroundSun;
uniform vec2 uSurroundMirror;
// The sky's gradient deg degrees up, shown as written (sky.ts skyAt, before its haze).
vec3 gladeSkyGradient(float deg) {
  if (uSkyAt.x > 0.0) {
    return deg < uSkyAt.x
      ? mix(uSkyHorizon, uSkyMid, smoothstep(0.0, uSkyAt.x, deg))
      : mix(uSkyMid, uSkyTop, smoothstep(uSkyAt.x, max(uSkyAt.y, uSkyAt.x + 1.0), deg));
  }
  float t = clamp(uSkyAt.y >= 90.0 ? sin(radians(deg)) : deg / uSkyAt.y, 0.0, 1.0);
  return mix(uSkyHorizon, uSkyTop, pow(t, 0.55));
}
// A colour of the sky deg degrees up with the haze low down: its far colour at the horizon, as
// much as the hour says, fading out uSkyHazeAt.y degrees up (sky.ts skyHaze).
vec3 gladeSkyHazed(vec3 col, float deg) {
  return mix(col, uSkyHaze, uSkyHazeAt.x * (1.0 - smoothstep(0.0, max(uSkyHazeAt.y, 1e-3), deg)));
}
// How much of the sky a surface mirrors where the view meets it at s (the sine of its angle).
float gladeMirrorShare(float s) {
  return uSurroundMirror.x + (1.0 - uSurroundMirror.x) * pow(1.0 - clamp(s, 0.0, 1.0), uSurroundMirror.y);
}
// A flat view's surround seen along the view's direction d (below the horizon), light values: its
// own colour, the cloud's shadow where the view meets it, and the sky mirrored in it.
vec3 gladeSurroundAt(vec3 d) {
  float s = max(-d.y, 1e-4);
  vec3 p = cameraPosition + d * ((cameraPosition.y - uSurroundSun.w) / s);
  vec3 own = uSurround.rgb + uSurroundSun.rgb * (gladeCloud(p) - 1.0);
  float deg = degrees(asin(s));
  return mix(own, gladeSkyHazed(gladeSkyGradient(deg), deg), gladeMirrorShare(s));
}
`;

// Records how much of the sun a shadow takes away (gladeShade), from three's own lookup: s is
// what three lets through, 1 - intensity in full shadow. On a surface turned from the light (ndl its
// cosine) the lookup is noise, so a cast shadow there is faded out. A material may define its own
// getShadow after this to look up differently; it calls gladeShadow the same way.
const SHADOW_RECORD = /* glsl */ `
float gladeShadow(float s, float intensity, float ndl) {
  float a = clamp((1.0 - s) / max(intensity, 1e-4), 0.0, 1.0);
  a *= smoothstep(0.05, 0.3, ndl);
  gladeShade = max(gladeShade, a);
  return 1.0 - a * intensity;
}`;

const SHADOW_WRAP =
  "#define getShadow(m, sz, i, b, r, c) gladeShadow(getShadow(m, sz, i, b, r, c), i, dot(geometryNormal, directLight.direction))";

// The host's wrap stands unless a material's own patch, put right after three's
// <shadowmap_pars_fragment>, defines GLADE_OWN_SHADOW and its own getShadow.
const SHADOW_WRAP_UNLESS = `#ifndef GLADE_OWN_SHADOW\n${SHADOW_WRAP}\n#endif`;

/**
 * An unlit material (basic) under the chain: its colour is shown as written, so the tone curve is
 * undone for it.
 */
export function withShown(shader: Shader): void {
  withLightUniforms(shader);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <glade_light_pars>\n#include <common>")
    .replace(
      "#include <opaque_fragment>",
      "outgoingLight = gladeShown(outgoingLight);\n#include <opaque_fragment>",
    );
}

/**
 * A lit material's colour by the chain, in place of three's lights: its colour as the base (or
 * worked back from it), the sun less its shadow, the fill, the haze; what it gives off comes on
 * top, shown as written. A flat view and a look without a chain (uChain 0) keep three's lights.
 */
const CHAIN_OUT = /* glsl */ `
if (uChain > 0.5 && !gladeOwnLight) {
  vec3 gladeWN = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  outgoingLight = gladeLit(gladeBaseOf(diffuseColor.rgb), gladeWN, vGladeWorld, gladeShade, 1.0)
    + gladeUntone(totalEmissiveRadiance);
}
#include <opaque_fragment>`;

const chunks = ShaderChunk as unknown as Record<string, string>;
chunks.glade_light_pars = LIGHT_PARS;

interface Shader {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

/** Give a shader the chain's uniforms (a material whose own code includes glade_light_pars). */
export function withLightUniforms(shader: Shader): void {
  Object.assign(shader.uniforms, light);
}

/**
 * Light a built-in lit material (toon) by the chain where the look has one. Call before a
 * material's own patches, so they find three's markers as three wrote them; the material's world
 * position comes from the curvature chunk (vGladeWorld).
 */
export function withChain(shader: Shader): void {
  withLightUniforms(shader);
  shader.fragmentShader = shader.fragmentShader
    // Before three's own, so a material's own patches (after <common>) may call the chain.
    .replace(
      "#include <common>",
      "#include <glade_light_pars>\nvarying vec3 vGladeWorld;\n#include <common>",
    )
    .replace(
      "#include <shadowmap_pars_fragment>",
      `${SHADOW_RECORD}\n#include <shadowmap_pars_fragment>\n${SHADOW_WRAP_UNLESS}`,
    )
    .replace("#include <opaque_fragment>", CHAIN_OUT);
}

const set3 = (v: Vector3, c: readonly number[], k = 1) => v.set(c[0] * k, c[1] * k, c[2] * k);

/**
 * Set the chain for a look: its light at the look's hour, with the sun where the look has it.
 * `scale`: 3D units per world unit (the chain's distances are in world units). A look without a
 * chain, or a flat view, turns the chain off.
 */
export function setChain(look: LightStyle, flat: boolean, scale: number): void {
  const c: ChainLight | undefined = look.chain;
  light.uChain.value = c && !flat ? 1 : 0;
  if (!c) return;
  light.uSunDir.value.set(...sunDirection(look.sun.azimuth, look.sun.elevation));
  set3(light.uSunLight.value, hexLight(c.sun), c.sunStrength);
  set3(light.uFillSky.value, hexLight(c.sky), c.fillStrength);
  set3(light.uFillSide.value, hexLight(c.side), c.fillStrength);
  set3(light.uFillBelow.value, hexLight(c.below), c.fillStrength);
  light.uToneCurve.value.set(...c.tone);
  const ref = asLitLight(c);
  if (ref) set3(light.uAsLit.value, ref);
  else light.uAsLit.value.set(-1, -1, -1);
  const clouds = c.clouds;
  light.uCloudMap.value = cloudTexture();
  if (clouds && clouds.strength > 0) {
    const size = clouds.size * scale;
    cloudStrength = clouds.strength;
    light.uCloud.value.set(1 / size, cloudStrength * cloudShare, cloudMean(), 0);
    const a = (clouds.heading * Math.PI) / 180;
    cloudSpeed.set(Math.sin(a), -Math.cos(a)).multiplyScalar(clouds.speed / clouds.size);
  } else {
    cloudStrength = 0;
    light.uCloud.value.set(1, 0, 0.5, 0);
    cloudSpeed.set(0, 0);
  }
  const haze = c.haze;
  if (haze) {
    const slide = light.uHaze.value.w;
    light.uHaze.value.set(haze.from * scale, 1 / (haze.thickens * scale), haze.firstCover, slide);
    set3(light.uHazeStops.value, haze.stops, scale);
    haze.colors.forEach((hex, i) => set3(light.uHazeColor.value[i], hexLight(hex)));
    light.uHazeHigh.value.set(haze.high.height * scale, haze.high.share);
  } else light.uHaze.value.set(1e9, 0, 1, 0);
}

/** A flat view's surround (Render3D surround): none until a map gives one. */
let surroundOn = false;

/**
 * The surround for the look in use, or null for none: its colour and sun part (light values), its
 * height (3D units) and how it mirrors the sky.
 */
export function setSurround(s: Surround | null): void {
  surroundOn = !!s;
  if (!s) {
    light.uSurround.value.w = 0;
    return;
  }
  light.uSurround.value.set(...s.color, light.uSurround.value.w);
  light.uSurroundSun.value.set(...s.sun, s.level);
  light.uSurroundMirror.value.set(...s.mirror);
}

/** Show the surround (a flat view: Iso) or not. A look with none never shows one. */
export function showSurround(on: boolean): void {
  light.uSurround.value.w = on && surroundOn ? 1 : 0;
}

/** How a surround shows on screen far off ("#rrggbb"): its colour through the look's tone curve. */
export function surroundHex(s: Surround, look: Look): string {
  const tone = look.light.chain?.tone;
  return lightHex(s.color.map((x) => (tone ? toneCurve(tone, x) : x)) as Rgb);
}

/** Whether a flat view's surround shows now. */
export const surroundShows = () => light.uSurround.value.w > 0;

/** The clouds drift on by dt seconds. */
export function driftClouds(dt: number): void {
  const d = light.uCloudDrift.value;
  d.x = (d.x + cloudSpeed.x * dt) % 1;
  d.y = (d.y + cloudSpeed.y * dt) % 1;
}

/**
 * The haze's distances hold for the game's own camera. A camera farther from what it looks at
 * (Iso zoomed out) slides them back by `slide` 3D units, so what it looks at stays clear and only
 * the distance behind it fades.
 */
export function setHazeSlide(slide: number): void {
  light.uHaze.value.w = Math.max(0, slide);
}

/** Where the haze begins, in 3D units from the camera along the ground, before any slide. */
export function hazeFrom(): number {
  return light.uHaze.value.x;
}

/** How big the cloud shadows' pattern is, in 3D units; 0 when there are none. */
export function cloudSize(): number {
  return cloudStrength > 0 ? 1 / light.uCloud.value.x : 0;
}

/**
 * The cloud shadows at `share` of their strength (1: all of it), for how much of them the view
 * takes in (cloudShare in pick.ts).
 */
export function setCloudShare(share: number): void {
  cloudShare = share;
  light.uCloud.value.y = cloudStrength * share;
}

/** The colour (linear) that the tone curve turns into the linear colour `c`, in place. */
export function untoned(c: Color, tone: ToneCurve): Color {
  return c.setRGB(untone(tone, c.r), untone(tone, c.g), untone(tone, c.b));
}
