// How plants and items take the light (docs/look/README.md, Items): each colour of a model has its
// own colour strip, from its shade to its colour in the sun. The sun lights an item as it lights
// everything (the chain: sun × shadow, cloud, the hour's colour). Where the sun does not reach, on
// the side away from it or under a shadow, the fill light shows the strip's deep end: a deeper
// tone of the item's own colour, never the sky's colour on it. So the shaded side of a wood post
// is a deeper brown, of a stone a deeper stone, of a leaf a deeper green, at every hour; the fill
// gives it only its brightness. The same rules in TS (tests/planet/item-light.test.ts) and in GLSL
// (ITEM_PARS), for the objects' materials.
//
// The deep end is the colour as written (how a top looks in the noon sun) made deeper in OKLab: its
// lightness times `lightness`, its chroma times `chroma`, its hue kept. With chroma falling less
// than lightness it is richer, not greyer. It is how the side away from the noon sun looks, and
// the fill lights it by the hour from there: at night, under the moon's weaker fill, it is darker,
// still its own colour. The sun's part is worked back so a top in the noon sun still shows the
// colour as written (the chain's asLit).

import {
  fillLight,
  sunLight,
  toneCurve,
  untone,
  hexLight,
  lightHex,
  sunDirection,
  type ChainLight,
  type Dir,
  type Rgb,
} from "@glade/render";

/** The deep end of an item colour's strip: OKLab lightness and chroma times these, hue kept. */
export interface ItemShadeLook {
  lightness: number;
  chroma: number;
}

/** Luminance of light values (Rec. 709): how bright a light is, whatever its colour. */
export const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Light values (linear sRGB) as OKLab: lightness, a, b. GLSL gladeOklab. */
export function toOklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab as light values (linear sRGB). GLSL gladeFromOklab. */
export function fromOklab([L, a, b]: Rgb): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/**
 * The deep end of a colour's strip (light values in, light values out): the colour with its OKLab
 * lightness times `lightness` and its chroma times `chroma`, its hue kept. GLSL gladeItemDeep.
 */
export function itemDeep(S: ItemShadeLook, c: Rgb): Rgb {
  const [L, a, b] = toOklab(c);
  return fromOklab([L * S.lightness, a * S.chroma, b * S.chroma]).map((x) => Math.max(0, x)) as Rgb;
}

/** The noon light colours are written in (chain.asLit), or null where they are base colours. */
function asLitLights(c: ChainLight) {
  const ref = c.asLit;
  if (!ref) return null;
  const sun = sunDirection(ref.azimuth, ref.elevation);
  return {
    /** The noon sun on a top: its colour times its strength, times how high it stands. */
    top: hexLight(ref.sun).map((x) => x * c.sunStrength * Math.max(sun[1], 0)) as Rgb,
    /** How bright the noon fill is on a top, and on a side. */
    sky: luma(hexLight(ref.sky)) * c.fillStrength,
    side: luma(hexLight(ref.side)) * c.fillStrength,
  };
}

/**
 * What the sun and the fill light on an item, for a colour as written (`hex`): the sun lights
 * `sun` (light values) and the fill's brightness lights `shade`. `shade` is the strip's deep end
 * as the noon fill on a side shows it; `sun` is what is left of the colour on a top in the noon
 * sun once the fill there has lit `shade`. Where colours are base colours (no asLit), the colour
 * itself and its deep end. GLSL in gladeItemLit.
 */
export function itemBases(c: ChainLight, S: ItemShadeLook, hex: string): { sun: Rgb; shade: Rgb } {
  const written = hexLight(hex);
  const deep = itemDeep(S, written);
  const ref = asLitLights(c);
  if (!ref) return { sun: written, shade: deep };
  const shade = deep.map((x) => untone(c.tone, x) / ref.side) as Rgb;
  const sun = written.map(
    (x, i) => Math.max(untone(c.tone, x) - shade[i] * ref.sky, 0) / Math.max(ref.top[i], 1e-4),
  ) as Rgb;
  return { sun, shade };
}

/**
 * An item's colour as written (`hex`), lit by the chain at its hour on a surface with normal n, the
 * sun at `sun`, `lit` 0..1 of it let through by shadows: light values, before the haze, the glow
 * and the tone curve. The sun's colour lights its sun part; the fill's brightness alone lights its
 * own deep end. GLSL gladeItemLit.
 */
export function itemLight(
  c: ChainLight,
  S: ItemShadeLook,
  hex: string,
  n: Dir,
  sun: Dir,
  lit = 1,
): Rgb {
  const bases = itemBases(c, S, hex);
  const s = sunLight(c, n, sun, lit);
  const f = luma(fillLight(c, n));
  return [0, 1, 2].map((i) => bases.sun[i] * s[i] + bases.shade[i] * f) as Rgb;
}

/** itemLight through the tone curve, as "#rrggbb" on the screen: no haze, no glow. */
export function itemColor(
  c: ChainLight,
  S: ItemShadeLook,
  hex: string,
  n: Dir,
  sun: Dir,
  lit = 1,
): string {
  return lightHex(itemLight(c, S, hex, n, sun, lit).map((x) => toneCurve(c.tone, x)) as Rgb);
}

/** The strip's numbers as the objects' materials take them: [lightness, chroma]. */
export const itemShadeUniform = (S: ItemShadeLook): [number, number] => [S.lightness, S.chroma];

/**
 * The same in GLSL, after glade_light_pars (the chain) and with the land's asLit uniforms
 * (uRefSunDir, uRefSun, uRefSky, uRefSide: zero where colours are base colours).
 */
export const ITEM_PARS = /* glsl */ `
uniform vec2 uItemShade;
uniform vec3 uRefSunDir, uRefSun, uRefSky, uRefSide;
float gladeLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 gladeOklab(vec3 c) {
  vec3 lms = vec3(
    dot(c, vec3(0.4122214708, 0.5363325363, 0.0514459929)),
    dot(c, vec3(0.2119034982, 0.6806995451, 0.1073969566)),
    dot(c, vec3(0.0883024619, 0.2817188376, 0.6299787005)));
  lms = pow(max(lms, 0.0), vec3(1.0 / 3.0));
  return vec3(
    dot(lms, vec3(0.2104542553, 0.793617785, -0.0040720468)),
    dot(lms, vec3(1.9779984951, -2.428592205, 0.4505937099)),
    dot(lms, vec3(0.0259040371, 0.7827717662, -0.808675766)));
}
vec3 gladeFromOklab(vec3 lab) {
  vec3 lms = vec3(
    dot(lab, vec3(1.0, 0.3963377774, 0.2158037573)),
    dot(lab, vec3(1.0, -0.1055613458, -0.0638541728)),
    dot(lab, vec3(1.0, -0.0894841775, -1.291485548)));
  lms = lms * lms * lms;
  return vec3(
    dot(lms, vec3(4.0767416621, -3.3077115913, 0.2309699292)),
    dot(lms, vec3(-1.2684380046, 2.6097574011, -0.3413193965)),
    dot(lms, vec3(-0.0041960863, -0.7034186147, 1.707614701)));
}
vec3 gladeItemDeep(vec3 c) {
  vec3 lab = gladeOklab(c);
  return max(gladeFromOklab(vec3(lab.x * uItemShade.x, lab.yz * uItemShade.y)), 0.0);
}
// A colour as written (light values) lit at p with normal n, shade 0..1 of the sun taken away.
vec3 gladeItemLit(vec3 c, vec3 n, vec3 p, float shade) {
  vec3 sunBase = c;
  vec3 shadeBase = gladeItemDeep(c);
  if (uAsLit.x > 0.0) {
    shadeBase = gladeUntone(shadeBase) / max(gladeLuma(uRefSide), 1e-4);
    sunBase = max(gladeUntone(c) - shadeBase * gladeLuma(uRefSky), 0.0)
      / max(uRefSun * max(uRefSunDir.y, 0.0), vec3(1e-4));
  }
  return sunBase * gladeSun(n, p, shade) + shadeBase * gladeLuma(gladeFill(n));
}
`;
