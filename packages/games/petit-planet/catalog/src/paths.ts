// Petit Planet's base path types: the first 8 that Glade ships, each a catalog entry (a colour and
// a pattern the island draws: cobble, rounded stones with a light grout, or plain, a soft mottle)
// and its name for the Paths panel's palette. Colours and names are Glade's own. Some take plants
// (rule L4): a mossy stone path and the soft ground of a dirt track or a sandy trail.

import type { PathEntry } from "@glade/petit-planet-profile";
import { TYPE_PREFIX } from "./items";

/** What the palette shows of a path type: its name. */
export interface PathMeta {
  name: string;
}

/** One base path type: its catalog entry (the profile reads it) and its meta (the palette's). */
export interface BasePath {
  entry: PathEntry;
  meta: PathMeta;
}

function path(
  id: string,
  glyph: string,
  name: string,
  color: string,
  pattern: "cobble" | "plain",
  allowsPlants = false,
): BasePath {
  return {
    entry: {
      type: TYPE_PREFIX + id,
      kind: "path",
      glyph,
      allowsPlants,
      color,
      pattern,
      description: name.toLowerCase(),
    },
    meta: { name },
  };
}

/** The base path types, in the palette's order. Glyphs are symbols: they never clash with items. */
export const paths: BasePath[] = [
  path("cream-stone", "=", "Cream Stone", "#ebe1c6", "cobble"),
  path("red-brick", "%", "Red Brick", "#c4664f", "cobble"),
  path("rose-tile", "&", "Rose Tile", "#e3a1a7", "cobble"),
  path("slate", "#", "Slate", "#7e8898", "cobble"),
  path("mossy-stone", ";", "Mossy Stone", "#9fb07e", "cobble", true),
  path("dirt-track", ":", "Dirt Track", "#b27e52", "plain", true),
  path("sandy-trail", ",", "Sandy Trail", "#e6cd90", "plain", true),
  path("dark-road", "_", "Dark Road", "#5c5d62", "plain"),
];
