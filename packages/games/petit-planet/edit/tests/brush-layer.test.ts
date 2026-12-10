// The island's terrain op on a new island: the input it refuses (the transaction stops, nothing is
// kept), and the ops the game adds to its maps. Its rules at work on the real-size island are in
// packages/testkit/edit/terrain.test.ts.

import { bind, type Doc } from "@glade/core";
import { freezeDoc, runTransaction, type Op } from "@glade/edit";
import { petitPlanet, terrainAt } from "@glade/petit-planet-profile";
import { islandCatalog } from "@glade/petit-planet-profile/samples";
import { describe, expect, it } from "vitest";
import { brushLayer, ownOps, terrainOps } from "../src";

const island = bind(petitPlanet.maps.planet, islandCatalog);
const fresh = (): Doc => freezeDoc(island.newDoc("test"));

function run(op: Record<string, unknown>) {
  return runTransaction(fresh(), [{ op: "brushLayer", ...op } as Op], {
    game: island,
    ops: terrainOps,
  });
}

describe("brushLayer", () => {
  it("is the island's own op, and no home's", () => {
    expect(ownOps.planet).toEqual({ brushLayer });
    expect(Object.keys(ownOps)).toEqual(["planet"]);
  });

  it("raises and lowers the blocks at its level on a new island", () => {
    const up = run({ cells: [[40, 40]], level: 1, dir: 1 });
    expect(up.ok && terrainAt(up.value.doc, 40, 40)).toEqual({ h: 2, water: false });
    const down = run({ cells: [[40, 40]], level: 1, dir: -1 });
    expect(down.ok && terrainAt(down.value.doc, 40, 40)).toEqual({ h: 0, water: false });
  });

  it.each([
    [{ cells: [], level: 1, dir: 1 }, "no cells"],
    [{ cells: "40,40", level: 1, dir: 1 }, "no cells"],
    [{ cells: [[40]], level: 1, dir: 1 }, "a cell is not [x, y]"],
    [{ cells: [[40.5, 40]], level: 1, dir: 1 }, "not a whole cell"],
    [{ cells: [[-1, 40]], level: 1, dir: 1 }, "off the grid"],
    [{ cells: [[40, 145]], level: 1, dir: 1 }, "off the grid"],
    [{ cells: [[40, 40]], dir: 1 }, "no level"],
    [{ cells: [[40, 40]], level: 1.5, dir: 1 }, "no level"],
    [{ cells: [[40, 40]], level: 1, dir: 2 }, "dir is not 1 or -1"],
    [{ cells: [[40, 40]], level: 1 }, "dir is not 1 or -1"],
  ])("refuses %j: %s", (op, reason) => {
    expect(run(op)).toMatchObject({
      ok: false,
      error: { code: "GLD-CHECK-001", detail: { op: "brushLayer", reason } },
    });
  });
});
