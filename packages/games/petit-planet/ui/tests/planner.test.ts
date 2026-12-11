// What Petit Planet's planner shows for the island: every layer row has a drawn icon and hides
// real layer toggles of the island map, and the host's grid and area rows are there.

import { petitPlanet } from "@glade/petit-planet-profile";
import { describe, expect, it } from "vitest";
import {
  islandAreaLabel,
  islandAreaNames,
  islandCoords,
  islandLayers,
  islandModes,
  islandSnowSeason,
  islandTimeStops,
  petitPlanetIcons,
} from "../src";

describe("the island's layer rows", () => {
  const toggles = petitPlanet.maps.planet.ui.layerNames().map((l) => l.id);

  it("each have a hand-drawn icon", () => {
    for (const row of islandLayers) expect(petitPlanetIcons, row.id).toHaveProperty(row.icon);
  });

  it("hide only layer toggles the island map has", () => {
    for (const row of islandLayers) {
      for (const layer of row.layers) expect(toggles, row.id).toContain(layer);
    }
  });

  it("hide the houses with Buildings and every other item with Furniture", () => {
    const row = (id: string) => islandLayers.find((r) => r.id === id)?.layers;
    expect(row("buildings")).toEqual(["buildings"]);
    expect(row("furniture")).toEqual(["items"]);
  });

  it("end with the host's grid and area rows, which hide no map layer", () => {
    const hosts = islandLayers.filter((r) => "host" in r);
    expect(hosts.map((r) => r.id)).toEqual(["grid", "area"]);
    for (const r of hosts) expect(r.layers).toEqual([]);
    expect(new Set(islandLayers.map((r) => r.id)).size).toBe(islandLayers.length);
  });
});

describe("the island's time of day", () => {
  const style = petitPlanet.maps.planet.style.defaults;

  it("names every preset of the island's look, earliest first", () => {
    const presets = Object.entries(style.presets)
      .sort(([, a], [, b]) => (a as { hour: number }).hour - (b as { hour: number }).hour)
      .map(([name]) => name);
    expect(islandTimeStops.map((s) => s.preset)).toEqual(presets);
  });

  it("draws an icon for every stop", () => {
    for (const stop of islandTimeStops) expect(petitPlanetIcons).toHaveProperty(stop.icon);
  });

  it("turns on a season the look has", () => {
    expect(Object.keys(style.seasons ?? {})).toContain(islandSnowSeason);
  });
});

describe("the island's modes", () => {
  it("are Items, Paths, Cliffs and Water, each with a hand-drawn icon", () => {
    expect(islandModes.map((m) => m.label)).toEqual(["Items", "Paths", "Cliffs", "Water"]);
    for (const m of islandModes) expect(petitPlanetIcons).toHaveProperty(m.icon);
  });

  it("draw tiles in Items and Paths and terrain blocks in Cliffs and Water, grids of the map", () => {
    expect(islandModes.map((m) => m.grid)).toEqual(["major", "major", "terrain", "terrain"]);
    const map = petitPlanet.maps.planet;
    const snap = map.ui.grids().snap.map((g) => g.grid);
    for (const m of islandModes) expect(snap).toContain(m.grid);
  });

  it("select things in Items only: the map's entity layers of items, things on them, plants", () => {
    const selects = islandModes.map((m) => ("selects" in m ? m.selects : undefined));
    expect(selects).toEqual([["items", "onSurfaces", "plants"], undefined, undefined, undefined]);
    const doc = petitPlanet.maps.planet.newDoc("Test");
    for (const layer of selects[0] ?? []) expect(doc.layers[layer]?.kind).toBe("entities");
  });

  it("open Layers in Paths, Cliffs and Water, and Environment in Cliffs and Water", () => {
    const panels = islandModes.map((m) => ("panels" in m ? m.panels : []));
    expect(panels).toEqual([[], ["layers"], ["layers", "environment"], ["layers", "environment"]]);
  });
});

describe("the island's areas", () => {
  const doc = petitPlanet.maps.planet.newDoc("test");

  it("are named by a letter for the row and a number for the column", () => {
    expect(islandAreaLabel(0, 0)).toBe("Area A1");
    expect(islandAreaLabel(2, 2)).toBe("Area C3");
    // Column 4, row 1: the second row's letter, then the fifth column's number.
    expect(islandAreaLabel(4, 1)).toBe("Area B5");
  });

  it("give each row its letter and each column its number, for the names along the edges", () => {
    expect([0, 1, 8].map(islandAreaNames.row)).toEqual(["A", "B", "I"]);
    expect([0, 1, 9].map(islandAreaNames.column)).toEqual(["1", "2", "10"]);
    expect(islandAreaNames.area(4, 1)).toBe("Area B5");
  });

  it("read the same in the coordinates as on the map", () => {
    // Tile 70, 20: the fifth column (64 to 80) and the second row (16 to 32).
    expect(islandCoords("items", doc, { x: 70, y: 20 })).toBe("Tile 70, 20 · Area B5");
  });
});

describe("the coordinates readout", () => {
  const doc = petitPlanet.maps.planet.newDoc("test");

  it("gives tiles in half steps for Items and whole tiles for Paths, with the area", () => {
    expect(islandCoords("items", doc, { x: 34.7, y: 40.2 })).toBe("Tile 34.5, 40 · Area C3");
    expect(islandCoords("paths", doc, { x: 34.7, y: 40.2 })).toBe("Tile 34, 40 · Area C3");
  });

  it("gives the terrain block and its level for Cliffs and Water", () => {
    expect(islandCoords("cliffs", doc, { x: 34.7, y: 40.2 })).toMatch(
      /^Block 35, 40 · Level \d · Area C3$/,
    );
  });

  it("gives nothing off the island", () => {
    expect(islandCoords("items", doc, { x: -1, y: 5 })).toBeNull();
    expect(islandCoords("items", doc, { x: 5, y: 1e6 })).toBeNull();
  });
});
