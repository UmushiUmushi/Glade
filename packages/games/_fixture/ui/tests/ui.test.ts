// What the test game's planner shows: layer rows that hide only layers both maps have, one time
// stop (a fixed look), no modes, and cell coordinates on the map only.

import { fixture } from "@glade/fixture-profile";
import { describe, expect, it } from "vitest";
import { cellCoords, cellLayers, cellModes, cellTimeStops, title } from "../src";

const maps = Object.values(fixture.maps);

describe("the test game's planner", () => {
  it("is called Test game", () => {
    expect(title).toBe("Test game");
  });

  it("has layer rows that hide only layer toggles each map has", () => {
    for (const map of maps) {
      const toggles = map.ui.layerNames().map((l) => l.id);
      for (const row of cellLayers) {
        for (const layer of row.layers) expect(toggles, `${map.id} ${row.id}`).toContain(layer);
      }
    }
  });

  it("ends with the host's grid row, which hides no map layer", () => {
    const hosts = cellLayers.filter((r) => "host" in r);
    expect(hosts.map((r) => r.id)).toEqual(["grid"]);
    expect(new Set(cellLayers.map((r) => r.id)).size).toBe(cellLayers.length);
  });

  it("names the look's only preset, so the look is fixed", () => {
    for (const map of maps) {
      expect(Object.keys(map.style.defaults.presets)).toEqual(cellTimeStops.map((s) => s.preset));
      expect(map.style.defaults.seasons).toBeUndefined();
    }
  });

  it("has no modes", () => {
    expect(cellModes).toEqual([]);
  });
});

describe("cellCoords", () => {
  const sheet = fixture.maps.sheet;
  const doc = sheet.newDoc("Sheet", {}, new Date(0));

  it("names the cell under a point", () => {
    expect(cellCoords("", doc, { x: 0.2, y: 0.9 })).toBe("Cell 0, 0");
    expect(cellCoords("", doc, { x: 3.5, y: 1.5 })).toBe("Cell 3, 1");
  });

  it("is null off the map", () => {
    for (const p of [
      { x: -0.1, y: 0 },
      { x: 4, y: 0 },
      { x: 0, y: 2 },
      { x: 0, y: -1 },
    ]) {
      expect(cellCoords("", doc, p), JSON.stringify(p)).toBeNull();
    }
  });
});
