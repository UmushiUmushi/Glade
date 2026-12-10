// What Petit Planet's Paths panel shows (docs/planner/screen.md, Paths mode): a swatch for each
// path type of the open map's catalog, in the order given, with its name and a picture that reads
// as the surface the island draws (render3d/materials.ts, the land's shader). A swatch shows two
// tiles by two. Cobble: rounded stones, two to a tile, each a little lighter or darker, with a light
// grout between them. Plain: the colour with a soft mottle.

import type { Bound, MapDefinition } from "@glade/core";
import { pathEntry, type Catalog, type PathEntry } from "@glade/petit-planet-profile";

/** A shape on a swatch's sheet (the planner's SwatchShape). */
export type IslandSwatchShape =
  | { rect: [number, number, number, number]; round?: number; color: string; opacity?: number }
  | { circle: [number, number, number]; color: string; opacity?: number };

/** A swatch in the palette: what the planner's Palette takes (Swatch). */
export interface IslandSwatch {
  id: string;
  name: string;
  picture: { color: string; size: number; shapes: IslandSwatchShape[] };
}

/** A path type as the catalog gives it: its entry (the profile's) and its name (Glade's). */
export interface PathSource {
  entry: { type: string };
  meta: { name: string };
}

/** Names the palette for screen readers. */
export const islandPaletteLabel = "Path patterns";

/** Cobbles across a swatch: two to a tile, two tiles. */
const SHEET = 4;

/** sRGB (0 to 1) to linear light and back, as the shader works in linear light. */
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** `hex` with each channel turned by `f` in linear light: `#rrggbb`. */
function shade(hex: string, f: (c: number) => number): string {
  const out = [1, 3, 5].map((i) => {
    const c = toLinear(parseInt(hex.slice(i, i + 2), 16) / 255);
    const v = Math.round(toSrgb(Math.min(1, Math.max(0, f(c)))) * 255);
    return v.toString(16).padStart(2, "0");
  });
  return `#${out.join("")}`;
}

/** A number from 0 to 1 for a cell, the same every time (the shader's hash, in spirit). */
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** How the island draws a path type, on a sheet two tiles across. */
export function pathSwatchPicture(entry: PathEntry): IslandSwatch["picture"] {
  const { color } = entry;
  const shapes: IslandSwatchShape[] = [];
  if ((entry.pattern ?? "cobble") === "cobble") {
    // The grout (the shader's pc * 0.8 + 0.12) under stones that each take 0.9 to 1.1 of the colour.
    for (let y = 0; y < SHEET; y++) {
      for (let x = 0; x < SHEET; x++) {
        const k = 0.9 + 0.2 * hash(x, y);
        shapes.push({
          rect: [x + 0.08, y + 0.08, 0.84, 0.84],
          round: 0.22,
          color: shade(color, (c) => c * k),
        });
      }
    }
    return { color: shade(color, (c) => c * 0.8 + 0.12), size: SHEET, shapes };
  }
  // Plain: a soft mottle, one faint patch to each half tile, a little lighter or darker (0.94 to
  // 1.06 of the colour), each inside its own square so none is cut at the sheet's edge.
  for (let y = 0; y < SHEET; y++) {
    for (let x = 0; x < SHEET; x++) {
      const r = 0.25 + 0.2 * hash(x, y + 7);
      const at = (v: number, k: number) => v + r + hash(x + k, y + 13) * (1 - 2 * r);
      shapes.push({
        circle: [at(x, 0), at(y, 5), r],
        color: shade(color, (c) => c * (hash(y, x + 3) < 0.5 ? 1.06 : 0.94)),
        opacity: 0.7,
      });
    }
  }
  return { color, size: SHEET, shapes };
}

/** The swatches for `map`'s palette: each of `paths` that is a path type in its catalog. */
export function islandPathSwatches(
  map: Bound<MapDefinition, Catalog>,
  paths: readonly PathSource[],
): IslandSwatch[] {
  const out: IslandSwatch[] = [];
  for (const { entry, meta } of paths) {
    const e = pathEntry(map.catalog, entry.type);
    if (e) out.push({ id: e.type, name: meta.name, picture: pathSwatchPicture(e) });
  }
  return out;
}
