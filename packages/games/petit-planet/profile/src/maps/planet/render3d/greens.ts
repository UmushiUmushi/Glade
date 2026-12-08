// The lawn's two greens (docs/look/README.md, The lawn's two greens): a light green and a deep
// green for every season, in three columns of the day (night, day, dusk), blended evenly with the
// hour between them (lawnGreens). They are base colours, the colours before any light.
//
// The land's shaders take a colour as it looks in the noon sun (the light chain's asLit) and the
// chain works it back to its base colour with the same noon light. The lawn's two greens are
// handed over that way: each worked through the chain for a flat lawn in the noon sun
// (litInSun), so the spring lawn's light green `#88b943` shows as `#bfe756` at noon, as the check
// values say, and the table's greens are what the chain lights at every hour. Where the chain
// takes colours as base colours (no asLit: the flat test lawn), they go in as they are.

import type { Look } from "../style";

/** An sRGB color as 0..1 channels. */
export type Rgb = [number, number, number];

export const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb;

export const hex = (c: Rgb) =>
  "#" +
  c
    .map((x) =>
      Math.round(Math.min(1, Math.max(0, x)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const toSrgb = (c: number) => {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
};

/** The lawn's two greens by season and hour. */
export interface LawnGreens {
  /**
   * The columns through the day, [hour, column], from 0 to 24 in order: at each hour the column's
   * greens, and between two stops an even blend of theirs. Petit Planet: night to 05:00, day from
   * 06:00 to 18:00, dusk at 19:00, night again by midnight.
   */
  hours: [number, string][];
  /** For each season, for each column: [light green, deep green], base colours. */
  greens: Record<string, Record<string, [string, string]>>;
}

/**
 * The lawn's two base greens (sRGB) in `season` at `hour` (0..24): the table's, blended evenly
 * between its columns.
 */
export function lawnGreens(L: LawnGreens, season: string, hour: number): [Rgb, Rgb] {
  const row = L.greens[season];
  if (!row) throw new Error(`the lawn has no greens for ${season}`);
  const h = ((hour % 24) + 24) % 24;
  const stops = L.hours;
  let i = 0;
  while (i < stops.length - 2 && stops[i + 1][0] <= h) i++;
  const [[h0, a], [h1, b]] = [stops[i], stops[i + 1]];
  const t = h1 > h0 ? Math.min(1, Math.max(0, (h - h0) / (h1 - h0))) : 0;
  const mix = (x: string, y: string): Rgb => {
    const [p, q] = [rgb(x), rgb(y)];
    return p.map((v, k) => v + (q[k] - v) * t) as Rgb;
  };
  return [mix(row[a][0], row[b][0]), mix(row[a][1], row[b][1])];
}

/**
 * The light of the noon sun, as the chain of docs/look/README.md has it (Light by hour, 10:00 to
 * 14:00): the sun's colour times its strength, how high it stands (degrees), the fill from the sky
 * times its strength: the chain's light at its asLit hour (look/planet.json; light.test.ts checks
 * they agree). This is the one hour the lawn is handed over in.
 */
export const NOON = { sun: "#e6dab8", sunStrength: 2.23, elevation: 60, sky: "#a1bee6", fill: 1.2 };

/** The chain's tone curve, from a light value to the value on screen (still a light value). */
export const toneCurve = (x: number) => (1.3 * x * x + 0.05 * x) / (x * x + 0.5 * x + 0.15);

/**
 * A base colour on a flat lawn in the noon sun, `elevation` degrees up, with no haze, glow or
 * tint, as the chain shows it (sRGB): the base colour times the sun and the sky's fill, through the
 * tone curve. `#88b943` comes out `#bfe756` (60°) and `#b5e150` (45°).
 */
export function litInSun(base: Rgb, elevation = NOON.elevation): Rgb {
  const sun = rgb(NOON.sun).map(toLin);
  const sky = rgb(NOON.sky).map(toLin);
  const up = Math.sin((elevation * Math.PI) / 180);
  return base.map((c, i) =>
    toSrgb(toneCurve(toLin(c) * (sun[i] * NOON.sunStrength * up + sky[i] * NOON.fill))),
  ) as Rgb;
}

/**
 * The lawn's two colours for a look, light then deep, as the land's shaders take them (as they
 * look in the noon sun): the table's greens for the look's season and hour, lit as litInSun has
 * them, or as they are where the chain takes base colours (no chain.asLit). Under snow
 * (colors.land.snow) the snow's two whites instead, as written: snow keeps its white lawn.
 */
export function lawnColours(look: Look): [string, string] {
  const snow = look.colors.land.snow;
  if (snow) return [snow[0], snow[1]];
  const hour = look.time ?? look.hour ?? 12;
  const [light, deep] = lawnGreens(look.terrain.land.lawn, look.season, hour);
  const chain = look.light.chain;
  if (chain && !chain.asLit) return [hex(light), hex(deep)];
  return [hex(litInSun(light)), hex(litInSun(deep))];
}
