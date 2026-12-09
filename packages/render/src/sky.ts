// The sky as plain numbers (docs/look/README.md, The sky): its colour from the horizon up, the haze
// it takes low down by the hour, and the shapes on it: four-pointed stars, a round sun with its
// glow, small flat clouds, and where each one stands. Glade's own shapes, made by formulas, with
// no pictures. The host's sky shader (@glade/three, skyMaterial) is the same formulas in GLSL, line
// for line, so the tests can say what a view of the sky holds. Angles are degrees: up from the
// horizon the viewer sees, round it by the compass (0 north, 90 east), and across the sky. Pure,
// so the browser and the server both use it.

import { hexLight, lightHex, toneCurve, untone, type ChainLight, type Rgb } from "./light";
import type { SkyClouds, SkyStars, SkyStyle, SkySun } from "./style";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: Rgb, b: Rgb, t: number) => a.map((x, i) => x + (b[i] - x) * t) as Rgb;
const rad = (deg: number) => (deg * Math.PI) / 180;
const f32 = Math.fround;
const fract = (x: number) => f32(x - Math.floor(x));
/** Compass degrees into -180..180. */
const round180 = (az: number) => ((((az + 180) % 360) + 360) % 360) - 180;

/**
 * 0..1 from a point, by chance but always the same: where the stars and clouds stand. In the
 * shader too (gladeSkyHash), in 32-bit numbers, with no sine, so every graphics card agrees.
 */
export function skyHash(x: number, y: number): number {
  let a = fract(f32(x) * f32(0.1031));
  let b = fract(f32(y) * f32(0.1031));
  let c = a;
  const d = f32(f32(a * f32(b + 33.33)) + f32(b * f32(c + 33.33)) + f32(c * f32(a + 33.33)));
  [a, b, c] = [f32(a + d), f32(b + d), f32(c + d)];
  return fract(f32(f32(a + b) * c));
}

// ---- colour ----

/**
 * The sky's colour on screen at `deg` degrees above the horizon, as "#rrggbb". Its gradient goes
 * from `horizon` through `mid` to `top`, each shown as written. With a light chain, the sky takes
 * the haze's far colour low down, as much as the hour says (ChainDome), so far land in the haze and
 * the sky above it meet in one colour; the gradient is shown as written, the haze as the chain
 * shows it.
 */
export function skyAt(sky: SkyStyle, chain: ChainLight | undefined, deg: number): string {
  const shown = (hex: string): Rgb =>
    chain ? (hexLight(hex).map((x) => untone(chain.tone, x)) as Rgb) : hexLight(hex);
  const [top, horizon] = [shown(sky.top), shown(sky.horizon)];
  const midAt = sky.mid ? (sky.midAt ?? 10) : 0;
  const topAt = sky.topAt ?? 90;
  let col: Rgb;
  if (midAt > 0) {
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- midAt is above 0 only with a mid
    const mid = shown(sky.mid!);
    col =
      deg < midAt
        ? mix(horizon, mid, smoothstep(0, midAt, deg))
        : mix(mid, top, smoothstep(midAt, Math.max(topAt, midAt + 1), deg));
  } else {
    const t = topAt >= 90 ? Math.sin(rad(deg)) : clamp01(deg / topAt);
    col = mix(horizon, top, Math.pow(t, 0.55));
  }
  if (!chain) return lightHex(col);
  col = mix(col, skyHazeColor(chain), skyHaze(chain, deg));
  return lightHex(col.map((x) => toneCurve(chain.tone, x)) as Rgb);
}

/** How much of the haze's far colour the sky takes at `deg` degrees up (0..1), by the chain's hour. */
export function skyHaze(chain: ChainLight, deg: number): number {
  if (!chain.haze || !chain.dome) return 0;
  return chain.dome.haze * (1 - smoothstep(0, Math.max(chain.dome.reach, 1e-3), deg));
}

/** The haze's colour on the farthest land (its last stop), as light values: what the sky takes. */
export const skyHazeColor = (chain: ChainLight): Rgb =>
  chain.haze ? hexLight(chain.haze.colors[2]) : [0, 0, 0];

// ---- stars ----

/** A star's sides: below 1 they curve in between its four points; lower is thinner. */
export const STAR_POINTS = 0.65;

/**
 * A four-pointed star `size` degrees across, upright, at (x, y) degrees from its middle: how far
 * outside its edge the point is, in degrees (below 0 inside). Its points reach size / 2 up, down
 * and to the sides; between them its sides curve in, to about a third of that on the diagonals.
 */
export function starEdge(x: number, y: number, size: number): number {
  const r = size / 2;
  const f = Math.pow(Math.abs(x) / r, STAR_POINTS) + Math.pow(Math.abs(y) / r, STAR_POINTS);
  return (Math.pow(f, 1 / STAR_POINTS) - 1) * r;
}

/** A star on the sky: its middle (compass degrees, degrees up), size across, and turn (radians). */
export interface SkyStar {
  az: number;
  up: number;
  size: number;
  turn: number;
}

/**
 * The star in the patch of sky round (az, up), or null when the patch holds none. The sky is cut
 * into rows `cell` degrees tall, each into as many patches round as fit about `cell` wide; `share`
 * of the patches hold a star, at a chance place in its middle half, of a chance size (most small),
 * a little turned.
 */
export function starIn(stars: SkyStars, az: number, up: number): SkyStar | null {
  const { cell } = stars;
  const row = Math.floor(up / cell);
  const rowUp = (row + 0.5) * cell;
  const n = Math.max(1, Math.floor((360 * Math.cos(rad(Math.min(rowUp, 89)))) / cell));
  const w = 360 / n;
  const k = Math.floor((az + 180) / w);
  const h = (o: number) => skyHash(k + o, row + o);
  if (h(0.37) >= stars.share) return null;
  return {
    az: (k + 0.5 + 0.5 * (h(5.1) - 0.5)) * w - 180,
    up: rowUp + 0.5 * (h(8.3) - 0.5) * cell,
    size: stars.size[0] + (stars.size[1] - stars.size[0]) * h(2.9) ** 2,
    turn: (h(4.4) - 0.5) * 0.4,
  };
}

/**
 * How far outside a star's edge the point (az, up) is, in degrees (below 0 on a star); Infinity
 * where its patch holds none. Across the sky a degree round is cos(up) degrees.
 */
export function starEdgeAt(stars: SkyStars, az: number, up: number): number {
  const s = starIn(stars, az, up);
  if (!s) return Infinity;
  const x = (az - s.az) * Math.cos(rad(up));
  const y = up - s.up;
  const [c, si] = [Math.cos(s.turn), Math.sin(s.turn)];
  return starEdge(x * c - y * si, x * si + y * c, s.size);
}

/**
 * Every star whose middle lies in a stretch of sky: compass degrees from `az0` round to `az1`
 * (east of it), and `up0` to `up1` degrees up.
 */
export function starsIn(
  stars: SkyStars,
  az0: number,
  az1: number,
  up0: number,
  up1: number,
): SkyStar[] {
  const out = new Map<string, SkyStar>();
  const span = az1 - az0 >= 360 ? 360 : (((az1 - az0) % 360) + 360) % 360;
  const step = stars.cell / 4;
  for (let up = Math.max(0, up0 - stars.cell); up <= up1 + stars.cell; up += step) {
    for (let a = -stars.cell; a <= span + stars.cell; a += step) {
      const s = starIn(stars, round180(az0 + a), up);
      if (!s) continue;
      const along = (((s.az - az0) % 360) + 360) % 360;
      if (along <= span && s.up >= up0 && s.up <= up1) out.set(`${s.az},${s.up}`, s);
    }
  }
  return [...out.values()];
}

// ---- the sun ----

/** The angle between two points of the sky (compass degrees, degrees up), in degrees. */
export function skyAngle(az0: number, up0: number, az1: number, up1: number): number {
  const v = (az: number, up: number) => [
    Math.cos(rad(up)) * Math.sin(rad(az)),
    Math.sin(rad(up)),
    -Math.cos(rad(up)) * Math.cos(rad(az)),
  ];
  const [a, b] = [v(az0, up0), v(az1, up1)];
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return (2 * Math.asin(Math.min(1, d / 2)) * 180) / Math.PI;
}

/** How much of the sun shows at the chain's hour (0..1), or all of it without a chain. */
export const sunShows = (chain: ChainLight | undefined): number => chain?.dome?.sun ?? 1;

/**
 * The sun `a` degrees from its middle: how much of its disc covers the point (0 or 1), its colour
 * there as light values (from its core to its rim), and how much of its glow's colour the sky
 * takes there, on top of its own (0..1): `glow.strength` at the rim and inside, a twentieth of it
 * `glow.reach` past the rim. One shape now: round.
 */
export function sunAt(sun: SkySun, a: number): { disc: number; color: Rgb; glow: number } {
  const r = sun.size / 2;
  const color = mix(hexLight(sun.core), hexLight(sun.rim), smoothstep(0.35, 1, a / r));
  const glow =
    sun.glow.strength * Math.exp((-3 * Math.max(a - r, 0)) / Math.max(sun.glow.reach, 1e-3));
  return { disc: a <= r ? 1 : 0, color, glow };
}

// ---- clouds ----

const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/**
 * A small flat cloud `width` degrees across, at (x, y) degrees from its middle: how far outside
 * its edge the point is, in degrees (below 0 inside). A long rounded base with two puffs on top,
 * blended into one, and flat underneath: about a third as tall as it is wide.
 */
export function cloudEdge(x: number, y: number, width: number): number {
  const [u, v] = [x / width, y / width];
  const base = Math.hypot(Math.max(Math.abs(u) - 0.36, 0), v) - 0.12;
  const puffs = Math.min(
    Math.hypot(u + 0.12, v - 0.07) - 0.17,
    Math.hypot(u - 0.15, v - 0.04) - 0.13,
  );
  return Math.max(smin(base, puffs, 0.08), -v - 0.1) * width;
}

/** A cloud on the sky: its middle (compass degrees, degrees up), width, and whether it is turned round. */
export interface SkyCloud {
  az: number;
  up: number;
  width: number;
  flipped: boolean;
}

/**
 * Every cloud, `time` seconds on: one in each of `count` equal slices round the sky, at a chance
 * place in the middle half of its slice, a chance height in `band` and a chance width in `size`;
 * all drift round the sky `speed` degrees a second.
 */
export function cloudsAt(clouds: SkyClouds, time = 0): SkyCloud[] {
  const n = Math.max(1, Math.round(clouds.count));
  const w = 360 / n;
  return Array.from({ length: n }, (_, k) => {
    const h = (o: number) => skyHash(k + o, 17 + o);
    return {
      az: round180((k + 0.5 + 0.5 * (h(1.3) - 0.5)) * w - 180 + clouds.speed * time),
      up: clouds.band[0] + (clouds.band[1] - clouds.band[0]) * h(2.7),
      width: clouds.size[0] + (clouds.size[1] - clouds.size[0]) * h(3.9),
      flipped: h(6.1) < 0.5,
    };
  });
}
