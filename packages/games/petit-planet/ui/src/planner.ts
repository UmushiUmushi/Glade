// What Petit Planet's planner shows for the island, as data: the rows of the side panel's Layers
// section, each with the map's layer toggles it hides, and the time of day's stops (a name and a
// sky colour for each preset of the look; the hours come from the look). Buildings hides the houses
// (the map's `buildings` toggle) and Furniture every other item (`items`). Also the modes,
// each with the grid it works on (tiles, or terrain blocks), the coordinates readout in each mode's
// words, and the areas' names. Items mode's toolbox holds the item drawer (drawer.ts), and there the
// Pointer selects the items, the things on them and the plants. Paths mode's first panel holds the
// palette of path types (palette.ts), and its rail Brush and Eraser, which paint paths (and paint
// nothing while the Paths row is hidden). In Cliffs the rail's Brush and Eraser raise and lower one
// layer of land, at the level where the press began.

import type { Doc } from "@glade/core";
import {
  gridSpec,
  ON_SURFACES,
  profile,
  terrainAtPoint,
  terrainGrid,
  type MapDoc,
} from "@glade/petit-planet-profile";

export const islandLayers = [
  { id: "buildings", label: "Buildings", icon: "layer-buildings", layers: ["buildings"] },
  { id: "furniture", label: "Furniture", icon: "layer-furniture", layers: ["items"] },
  { id: "plants", label: "Plants", icon: "layer-plants", layers: ["plants"] },
  { id: "paths", label: "Paths", icon: "layer-paths", layers: ["paths"] },
  { id: "grid", label: "Grid", icon: "layer-grid", layers: [], host: "grid" },
  { id: "area", label: "Area", icon: "layer-area", layers: [], host: "area" },
] as const;

/** The slider's stops: the design's sky colours for dawn, day, dusk and night. */
export const islandTimeStops = [
  { preset: "morning", label: "Dawn", sky: "#e39aac", icon: "time-dawn" },
  { preset: "midday", label: "Day", sky: "#69d2ff", icon: "time-day" },
  { preset: "afternoon", label: "Dusk", sky: "#efc05a", icon: "time-dusk" },
  { preset: "night", label: "Night", sky: "#10283b", icon: "time-night" },
] as const;

/** The look's season that Snow turns on. */
export const islandSnowSeason = "winter";

/** The island's viewport modes, in key order (1 to 4), with their hand-drawn icons. */
export const islandModes = [
  {
    id: "items",
    label: "Items",
    icon: "mode-items",
    tip: "Items mode: place and move items",
    grid: "major",
    drawer: true,
    selects: ["items", ON_SURFACES, "plants"],
  },
  {
    id: "paths",
    label: "Paths",
    icon: "mode-paths",
    tip: "Paths mode: items turn see-through",
    grid: "major",
    palette: true,
    panels: ["layers"],
    paint: { tools: ["brush", "eraser"], what: "paths", layer: "paths" },
  },
  {
    id: "cliffs",
    label: "Cliffs",
    icon: "mode-cliffs",
    tip: "Cliffs mode: shape the land (terrain grid)",
    grid: "terrain",
    panels: ["layers", "environment"],
    paint: { tools: ["brush", "eraser"], what: "land", raises: true },
  },
  {
    id: "water",
    label: "Water",
    icon: "mode-water",
    tip: "Water mode: ponds and waterfalls (terrain grid)",
    grid: "terrain",
    panels: ["layers", "environment"],
  },
] as const;

const spec = gridSpec(profile);

/** A row of areas' name, from 0: a letter, as the island's builders name them ("C"). */
const rowName = (row: number) => String.fromCharCode(65 + row);

/** A column of areas' name, from 0: a number ("3"). */
const columnName = (column: number) => String(column + 1);

/**
 * An area's name from its column and row (from 0): its row's letter, then its column's number,
 * "Area C3", as the island's builders name them: letters down the island's west side, numbers
 * along its south side.
 */
export function islandAreaLabel(column: number, row: number): string {
  return `Area ${rowName(row)}${columnName(column)}`;
}

/** How the island's areas are named: each row, each column, and each area ("Area C3"). */
export const islandAreaNames = {
  column: columnName,
  row: rowName,
  area: islandAreaLabel,
} as const;

/** The name of the area a point is in. */
function areaName(x: number, y: number): string {
  return islandAreaLabel(Math.floor(x / spec.areaSize), Math.floor(y / spec.areaSize));
}

/**
 * Where a point of the island is, in the mode's words (docs/planner/screen.md, FPS and
 * coordinates): tiles in half steps for Items, whole tiles for Paths, the terrain block and its
 * level for Cliffs and Water, then the area. Off the island: null.
 */
export function islandCoords(mode: string, doc: Doc, p: { x: number; y: number }): string | null {
  if (p.x < 0 || p.y < 0 || p.x >= spec.majorW || p.y >= spec.majorH) return null;
  const area = areaName(p.x, p.y);
  if (mode === "cliffs" || mode === "water") {
    const block = terrainAtPoint({ x: p.x * 2, y: p.y * 2 });
    const cell = terrainGrid(doc as MapDoc)[block.y]?.[block.x];
    return `Block ${block.x}, ${block.y} · Level ${cell?.h ?? "?"} · ${area}`;
  }
  const step = mode === "paths" ? 1 : 0.5;
  const at = (v: number) => Math.floor(v / step) * step;
  return `Tile ${at(p.x)}, ${at(p.y)} · ${area}`;
}
