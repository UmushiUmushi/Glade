// The light chain: how a look that asks for it makes its picture (docs/look/README.md, The chain).
//
//   base colour × light (sun × shadow + fill) + haze + glow → tone curve = the colour on screen
//
// Every step works in light values (linear); a colour written "#rrggbb" is a screen value and is
// turned into a light value first. The sun's and the fill's colours come from a table by the hour,
// blended evenly between its rows. This file is the chain as plain numbers: the host's shaders
// (@glade/three) are the same formulas in GLSL, and the tests check these. Pure, so the browser and
// the server both use it.

/** A colour as light values (linear), 0..1 and above. */
export type Rgb = [number, number, number];

/** One row of the light table: the colours at an hour of the day (0..24). */
export interface HourLight {
  hour: number;
  /** The sun, or the moon at night. */
  sun: string;
  /** The fill light on a surface that faces up, stands upright, and faces down. */
  sky: string;
  side: string;
  below: string;
}

/** One row of the haze table: the haze's colour at its three distances, at an hour. */
export interface HourHaze {
  hour: number;
  colors: [string, string, string];
}

/**
 * Haze: far things lose contrast and take on the haze's colour; nothing is blurred. Distances are in
 * world units along the ground from the camera.
 */
export interface HazeStyle {
  /** No haze up to here. */
  from: number;
  /** Past `from` the haze covers 1 - exp(-distance / thickens) of what lies behind it. */
  thickens: number;
  /** Where the three colours of a row are reached; between two the colour blends. */
  stops: [number, number, number];
  /** The most the haze covers up to the first stop (0..1); from there to the second, up to all. */
  firstCover: number;
  /**
   * High ground takes less haze than low ground: at `height` world units above the level of 0 and
   * higher, `share` (0..1) of it.
   */
  high: { height: number; share: number };
  hours: HourHaze[];
}

/**
 * Cloud shadows: large soft shadows that drift over everything. Under one the sunlight is a little
 * weaker, between them a little stronger; the fill light is not touched.
 */
export interface CloudStyle {
  /** One pattern is this many world units across; then it repeats. */
  size: number;
  /** How fast they drift, in world units a second, and which way (compass degrees, 0 north). */
  speed: number;
  heading: number;
  /** How much the sunlight changes, 0..1: weaker by up to this under a cloud's middle. */
  strength: number;
  /** How much of the strength shows at an hour (0..1): weakest at dawn and at dusk. */
  hours: { hour: number; share: number }[];
}

/**
 * The sky dome by the hour: how much of the sun shows (0..1: none at night), and how much of the
 * haze's far colour the sky takes at the horizon (0..1), fading out by `reach` degrees up. So at
 * dusk the sky low down is the haze's orange, and far land meets it in one colour.
 */
export interface ChainDome {
  reach: number;
  hours: { hour: number; sun: number; haze: number }[];
}

/** The tone curve: a light value x becomes (a·x² + b·x) / (x² + c·x + d), for red, green and blue alike. */
export type ToneCurve = [a: number, b: number, c: number, d: number];

/**
 * Glow: parts brighter than `threshold` (a light value) spread a soft glow, before the tone curve.
 * A part glows whole from `rise` above the threshold, and in part below that, so the glow grows
 * with the brightness and has no edge of its own.
 */
export interface ChainGlow {
  strength: number;
  radius: number;
  threshold: number;
  rise?: number;
}

/**
 * Colours written as they look, not as base colours: every colour of the look and of the catalog
 * is how a surface that faces up looks in the sun at `hour`, with the sun `elevation` degrees up.
 * The chain works back from it to the base colour. Left out, colours are base colours.
 */
export interface AsLit {
  hour: number;
  /** Degrees clockwise from north, and above the horizon. */
  azimuth: number;
  elevation: number;
}

/** A style's light chain (Style.chain). A style without one is lit by its presets' sun and ambient. */
export interface ChainStyle {
  /** A surface that faces the sun takes the sun's colour times this, at every hour. */
  sun: number;
  /** Every surface takes the fill's colour times this. */
  fill: number;
  /** The light table, earliest hour first. */
  hours: HourLight[];
  tone: ToneCurve;
  glow?: ChainGlow;
  clouds?: CloudStyle;
  haze?: HazeStyle;
  dome?: ChainDome;
  asLit?: AsLit;
}

/** The chain at one hour, as a look carries it (look.light.chain). */
export interface ChainLight {
  /** The sun's colour and strength, and the fill's three colours and strength, at this hour. */
  sun: string;
  sunStrength: number;
  sky: string;
  side: string;
  below: string;
  fillStrength: number;
  tone: ToneCurve;
  glow?: ChainGlow;
  /** Cloud shadows at this hour: `strength` is the style's times the hour's share. */
  clouds?: { size: number; speed: number; heading: number; strength: number };
  /** The haze at this hour, with its three colours. */
  haze?: Omit<HazeStyle, "hours"> & { colors: [string, string, string] };
  /** The sky dome at this hour: how much of the sun shows, and the haze it takes at the horizon. */
  dome?: { sun: number; haze: number; reach: number };
  /** The light colours are written in (AsLit), with the table's colours at its hour. */
  asLit?: AsLit & { sun: string; sky: string; side: string; below: string };
}

// ---- screen values and light values ----

/** A screen value (0..1) as a light value. */
export const toLight = (c: number) =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

/** A light value as a screen value (0..1). */
export function toScreen(c: number): number {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

/** "#rrggbb" as light values. */
export const hexLight = (hex: string): Rgb =>
  [1, 3, 5].map((i) => toLight(parseInt(hex.slice(i, i + 2), 16) / 255)) as Rgb;

/** Light values as "#rrggbb". */
export const lightHex = (c: Rgb): string =>
  "#" +
  c
    .map((x) =>
      Math.round(toScreen(x) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

// ---- the tone curve ----

/** The tone curve on one light value: what goes to the screen, still a light value (0..1). */
export function toneCurve([a, b, c, d]: ToneCurve, x: number): number {
  const v = Math.max(0, x);
  return Math.min(1, (a * v * v + b * v) / (v * v + c * v + d));
}

/** The light value the tone curve turns into `y` (0..1): the curve undone. */
export function untone([a, b, c, d]: ToneCurve, y: number): number {
  const v = Math.min(1, Math.max(0, y));
  // (a - y) x² + (b - c y) x - d y = 0, its root above 0.
  const A = a - v;
  const B = b - c * v;
  return (-B + Math.sqrt(B * B + 4 * A * d * v)) / (2 * A);
}

// ---- the tables ----

const HEX = /^#[0-9a-fA-F]{6}$/;

function mixHex(a: string, b: string, t: number): string {
  const c = (s: string, i: number) => parseInt(s.slice(1 + 2 * i, 3 + 2 * i), 16);
  const hex = (v: number) => Math.round(v).toString(16).padStart(2, "0");
  return `#${[0, 1, 2].map((i) => hex(c(a, i) + (c(b, i) - c(a, i)) * t)).join("")}`;
}

interface Row {
  hour: number;
}

function mixValue(a: unknown, b: unknown, t: number): unknown {
  if (typeof a === "number" && typeof b === "number") return a + (b - a) * t;
  if (typeof a === "string" && typeof b === "string" && HEX.test(a) && HEX.test(b)) {
    return mixHex(a, b, t);
  }
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.map((x, i) => mixValue(x, b[i], t));
  }
  return t < 0.5 ? a : b;
}

/**
 * A table's row at an hour: the two rows whose hours bracket it, going round the clock, blended
 * evenly (numbers, colours as screen values, lists of them). At a row's own hour it is that row; a
 * stretch between two equal rows (19:00 to 05:00) is that row all along.
 */
export function rowAt<T extends Row>(rows: readonly T[], hour: number): T {
  if (!rows.length) throw new Error("a table by the hour needs a row");
  const sorted = [...rows].sort((a, b) => a.hour - b.hour);
  const h = ((hour % 24) + 24) % 24;
  let i = sorted.length - 1;
  while (i > 0 && sorted[i].hour > h) i--;
  if (sorted[i].hour > h) i = sorted.length - 1; // before the first: after the last, yesterday
  const a = sorted[i];
  const b = sorted[(i + 1) % sorted.length];
  const span = (b.hour - a.hour + 24) % 24 || 24;
  const t = sorted.length === 1 ? 0 : ((h - a.hour + 24) % 24) / span;
  if (t === 0) return { ...a, hour: h };
  const [from, to] = [a, b] as unknown as Record<string, unknown>[];
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(from)) out[k] = mixValue(from[k], to[k], t);
  return { ...(out as unknown as T), hour: h };
}

/** The chain at an hour: the tables' rows there, and what does not change with the hour. */
export function chainAt(chain: ChainStyle, hour: number): ChainLight {
  const row = rowAt(chain.hours, hour);
  const out: ChainLight = {
    sun: row.sun,
    sunStrength: chain.sun,
    sky: row.sky,
    side: row.side,
    below: row.below,
    fillStrength: chain.fill,
    tone: chain.tone,
  };
  if (chain.glow) out.glow = chain.glow;
  if (chain.clouds) {
    const { hours, ...clouds } = chain.clouds;
    const share = hours.length ? rowAt(hours, hour).share : 1;
    out.clouds = { ...clouds, strength: clouds.strength * share };
  }
  if (chain.haze) {
    const { hours, ...haze } = chain.haze;
    out.haze = { ...haze, colors: rowAt(hours, hour).colors };
  }
  if (chain.dome) {
    const { sun, haze } = rowAt(chain.dome.hours, hour);
    out.dome = { sun, haze, reach: chain.dome.reach };
  }
  if (chain.asLit) {
    const ref = rowAt(chain.hours, chain.asLit.hour);
    out.asLit = { ...chain.asLit, sun: ref.sun, sky: ref.sky, side: ref.side, below: ref.below };
  }
  return out;
}

// ---- light ----

/** A direction (x east, y up, z south), unit length. */
export type Dir = [number, number, number];

/** Where the sun stands: its azimuth (degrees clockwise from north) and elevation, as a direction to it. */
export function sunDirection(azimuth: number, elevation: number): Dir {
  const [az, el] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
}

/**
 * The fill light on a surface with normal n: the sky's colour when it faces up, the side colour
 * when it stands upright, the colour from below when it faces down, a smooth blend between. Times
 * the fill's strength.
 */
export function fillLight(c: ChainLight, n: Dir): Rgb {
  const up = Math.max(n[1], 0) ** 2;
  const down = Math.max(-n[1], 0) ** 2;
  const [sky, side, below] = [hexLight(c.sky), hexLight(c.side), hexLight(c.below)];
  return [0, 1, 2].map(
    (i) => c.fillStrength * (sky[i] * up + side[i] * (1 - up - down) + below[i] * down),
  ) as Rgb;
}

/**
 * The sunlight on a surface with normal n, the sun at `sun`: its colour times its strength, in
 * proportion to how far the surface is turned to it, and none when it faces away. `lit` 0..1 is
 * what shadows (and clouds, which may pass 1) let through.
 */
export function sunLight(c: ChainLight, n: Dir, sun: Dir, lit = 1): Rgb {
  const facing = Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]);
  return hexLight(c.sun).map((x) => x * c.sunStrength * facing * lit) as Rgb;
}

/**
 * The light on a surface: sun × lit + fill × crease. A shadow takes away the sun and nothing else
 * (`lit` 0); a crease dims the fill and nothing else (`crease` below 1).
 */
export function lightOn(c: ChainLight, n: Dir, sun: Dir, lit = 1, crease = 1): Rgb {
  const s = sunLight(c, n, sun, lit);
  const f = fillLight(c, n);
  return [0, 1, 2].map((i) => s[i] + f[i] * crease) as Rgb;
}

/**
 * The light that colours are written in (chain.asLit), on a surface with normal n (one that faces
 * up, unless given): what a written colour is divided by to find its base colour. Null when
 * colours are base colours.
 */
export function asLitLight(c: ChainLight, n: Dir = [0, 1, 0]): Rgb | null {
  if (!c.asLit) return null;
  const { sun, sky, side, below, azimuth, elevation } = c.asLit;
  return lightOn({ ...c, sun, sky, side, below }, n, sunDirection(azimuth, elevation));
}

/**
 * A written colour's base colour, as light values: the colour itself, or, when colours are written
 * as they look (chain.asLit), the base colour that the chain turns into it in that light.
 */
export function baseOf(c: ChainLight, hex: string): Rgb {
  const ref = asLitLight(c);
  const lin = hexLight(hex);
  if (!ref) return lin;
  return lin.map((x, i) => untone(c.tone, x) / ref[i]) as Rgb;
}

/** How much of what lies behind it the haze covers, `distance` world units off along the ground, `height` up. */
export function hazeCover(
  haze: NonNullable<ChainLight["haze"]>,
  distance: number,
  height = 0,
): number {
  if (distance <= haze.from) return 0;
  const [s0, s1] = haze.stops;
  const cover = 1 - Math.exp(-(distance - haze.from) / haze.thickens);
  const t = Math.min(1, Math.max(0, (distance - s0) / Math.max(s1 - s0, 1e-6)));
  const most = haze.firstCover + (1 - haze.firstCover) * t * t * (3 - 2 * t);
  const h = Math.min(1, Math.max(0, height / Math.max(haze.high.height, 1e-6)));
  const high = 1 + (haze.high.share - 1) * h * h * (3 - 2 * h);
  return Math.min(cover, most) * high;
}

/** The haze's colour at a distance, as light values: its three colours at their stops, blended between. */
export function hazeColor(haze: NonNullable<ChainLight["haze"]>, distance: number): Rgb {
  const [c0, c1, c2] = haze.colors.map(hexLight);
  const [s0, s1, s2] = haze.stops;
  const mix = (a: Rgb, b: Rgb, t: number) => a.map((x, i) => x + (b[i] - x) * t) as Rgb;
  const t = (lo: number, hi: number) =>
    Math.min(1, Math.max(0, (distance - lo) / Math.max(hi - lo, 1e-6)));
  return distance <= s1 ? mix(c0, c1, t(s0, s1)) : mix(c1, c2, t(s1, s2));
}

/** What goes to the screen for a light value per channel: the tone curve, then the screen value. */
export const onScreen = (c: ChainLight, lit: Rgb): string =>
  lightHex(lit.map((x) => toneCurve(c.tone, x)) as Rgb);

/**
 * The whole chain for one point with no haze and no glow: a base colour (light values), lit, on
 * the screen as "#rrggbb".
 */
export function chainColor(
  c: ChainLight,
  base: Rgb,
  n: Dir,
  sun: Dir,
  lit = 1,
  crease = 1,
): string {
  const light = lightOn(c, n, sun, lit, crease);
  return onScreen(c, base.map((x, i) => x * light[i]) as Rgb);
}

// ---- cloud shadows ----

/** The cloud pattern's size in texels (it tiles), and its noise cells across. */
export const CLOUD_SIZE = 128;
const CLOUD_CELLS = 4;

/** 0..1 from three whole numbers, for the cloud pattern's lattice. */
function hash3(i: number, j: number, k: number): number {
  let h =
    Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(k | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return (h & 0xffffff) / 16777216;
}

let cloudBytes: Uint8Array | null = null;

/**
 * The cloud pattern, one byte a texel, CLOUD_SIZE across, tiling: 0 open sky to 255 under a cloud's
 * middle. Soft-edged, like clouds seen from above: a few large areas with smaller wisps inside.
 * Built once.
 */
export function cloudPattern(): Uint8Array {
  if (cloudBytes) return cloudBytes;
  const S = CLOUD_SIZE;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, cells: number, seed: number) => {
    const [xi, yi] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(x - xi), smooth(y - yi)];
    const at = (i: number, j: number) =>
      hash3(((i % cells) + cells) % cells, ((j % cells) + cells) % cells, seed);
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * fx;
    const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * fx;
    return top + (bot - top) * fy;
  };
  const out = new Uint8Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const [u, v] = [((x + 0.5) / S) * CLOUD_CELLS, ((y + 0.5) / S) * CLOUD_CELLS];
      const n =
        0.62 * noise(u, v, CLOUD_CELLS, 11) +
        0.28 * noise(u * 2 + 3.1, v * 2 + 7.7, CLOUD_CELLS * 2, 23) +
        0.1 * noise(u * 4 + 1.3, v * 4 + 5.2, CLOUD_CELLS * 4, 37);
      out[y * S + x] = Math.round(255 * smooth(Math.min(1, Math.max(0, (n - 0.3) / 0.42))));
    }
  }
  cloudBytes = out;
  return out;
}

let cloudAverage: number | null = null;

/** The cloud pattern's average, 0..1: the sunlight is unchanged on average. */
export function cloudMean(): number {
  if (cloudAverage === null) {
    const p = cloudPattern();
    cloudAverage = p.reduce((a, b) => a + b, 0) / p.length / 255;
  }
  return cloudAverage;
}

/** The cloud pattern at (u, v) in patterns (it repeats every 1), 0..1: bilinear, as the GPU reads it. */
export function cloudAt(u: number, v: number): number {
  const p = cloudPattern();
  const S = CLOUD_SIZE;
  const m = S - 1; // S is a power of two
  const [x, y] = [u * S - 0.5, v * S - 0.5];
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - x0, y - y0];
  const at = (i: number, j: number) => p[(j & m) * S + (i & m)];
  const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * fx;
  const bot = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * fx;
  return (top + (bot - top) * fy) / 255;
}

/**
 * What the clouds let through of the sun at a point on the ground (world units, x east, y south),
 * `seconds` into their drift: a little under 1 under a cloud, a little over 1 between clouds, 1 on
 * average.
 */
export function cloudLight(
  clouds: NonNullable<ChainLight["clouds"]>,
  x: number,
  y: number,
  seconds = 0,
): number {
  const a = (clouds.heading * Math.PI) / 180;
  const drift = clouds.speed * seconds;
  const u = (x - Math.sin(a) * drift) / clouds.size;
  const v = (y + Math.cos(a) * drift) / clouds.size;
  return 1 + clouds.strength * (cloudMean() - cloudAt(u, v));
}
