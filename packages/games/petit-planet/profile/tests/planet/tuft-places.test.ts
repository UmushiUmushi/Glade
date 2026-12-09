// Where the lawn's real tufts stand (docs/look/README.md, Grass detail by distance): round the
// lawn's edges, at the foot of faces, beside paths and round the feet of things; never on a path, a
// road or water, and never under a thing standing on the ground. Checked on the calibration lawn
// (samples/lawn.ts: a slab, a road, a dirt path, a river, log posts) and on a small map with things
// pushed right up to a cliff's foot, a lawn's edge and a path.

import { resolveLook } from "@glade/render";
import { describe, expect, it } from "vitest";
import styleJson from "../../look/planet.json" with { type: "json" };
import { lawnCatalog, lawnMap } from "../../samples";
import type { Catalog } from "../../src/catalog";
import type { MapDoc } from "../../src/maps/planet/model";
import { itemsOf, pathAt } from "../../src/maps/planet/model";
import { gridSpec } from "../../src/maps/planet/profile";
import type { LeafList } from "../../src/maps/planet/render3d/land";
import { buildInstances, footingChunks, footings } from "../../src/maps/planet/render3d/objects";
import { buildPathChunk } from "../../src/maps/planet/render3d/paths";
import {
  allChunks,
  buildCushionChunk,
  geomLook,
  sampler,
} from "../../src/maps/planet/render3d/terrain";
import type { Look, Style } from "../../src/maps/planet/style";
import {
  addItems,
  addPlants,
  blankMap,
  catalog,
  fillTerrain,
  item,
  plant,
  profile,
} from "./helpers";

const style = styleJson as unknown as Style;
const look = resolveLook(style, "midday") as Look;
const g = geomLook(look);
const spec = gridSpec(profile);

/** Every real tuft of a map: the ground's round the lawn's edges, beside paths, round things. */
function tuftsOf(map: MapDoc, cat: Catalog, under = footings(map, cat, g.heightScale)) {
  const s = sampler(map, profile, g, spec);
  const lists: LeafList[] = [];
  for (const c of allChunks(spec)) {
    lists.push(buildCushionChunk(map, profile, g, spec, c, under).tufts);
    lists.push(buildPathChunk(map, profile, cat, g, spec, c, under).leaves);
  }
  const feet = { land: g.land, heightScale: g.heightScale, baseLevel: profile.land.defaultLevel };
  const inst = buildInstances(map, cat, s, g.heightScale, feet);
  lists.push(inst.plantLeaves, inst.itemLeaves, inst.buildingLeaves);
  const out: [number, number][] = [];
  for (const l of lists)
    for (let k = 0; k < l.matrices.length; k += 16)
      out.push([l.matrices[k + 12], l.matrices[k + 14]]);
  return out;
}

describe("the lawn's real tufts", () => {
  const map = lawnMap();
  const tufts = tuftsOf(map, lawnCatalog);
  const s = sampler(map, profile, g, spec);

  it("stand round its edges, at the faces' feet, beside its paths and round its posts", () => {
    expect(tufts.length).toBeGreaterThan(5000);
  });

  it("none on a path or a road: the slab, the dirt path and the asphalt", () => {
    // On a path cell, but for a rounded-off outer corner (no path on either side), which is grass.
    const R = g.pathCorner;
    const paved = (X: number, Y: number) => !!pathAt(map, X, Y);
    const on = tufts.filter(([x, z]) => {
      const [X, Y] = [Math.floor(x / 2), Math.floor(z / 2)];
      if (!paved(X, Y)) return false;
      for (const [sx, sy] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        if (paved(X + (sx ? 1 : -1), Y) || paved(X, Y + (sy ? 1 : -1))) continue;
        const [cx, cz] = [2 * (X + sx), 2 * (Y + sy)];
        const [u, v] = [Math.abs(x - cx), Math.abs(z - cz)];
        if (u < R && v < R && Math.hypot(u - R, v - R) > R) return false;
      }
      return true;
    });
    expect(on).toEqual([]);
  });

  it("none in water", () => {
    const wet = tufts.filter(([x, z]) => {
      const [tx, ty] = [Math.floor(x / 2 + 0.5), Math.floor(z / 2 + 0.5)];
      return !s.isLand(tx, ty) || s.isWater(tx, ty);
    });
    expect(wet).toEqual([]);
  });

  it("none under a log post, every post with tufts round its foot", () => {
    // The posts straight from the sample, not from footings: unturned rows along x.
    const posts = itemsOf(map)
      .filter((i) => i.rot === 0)
      .flatMap((i) => [1 / 6, 1 / 2, 5 / 6].map((x) => [i.mx + 2 * x, i.my + 0.5]));
    expect(posts.length).toBeGreaterThan(5);
    const radius = 2 * 0.14;
    for (const [px, pz] of posts) {
      const d = tufts.map(([x, z]) => Math.hypot(x - px, z - pz));
      expect(Math.min(...d)).toBeGreaterThanOrEqual(radius);
      expect(d.filter((x) => x < radius + 0.15).length).toBeGreaterThan(2);
    }
  });
});

describe("things standing on the ground", () => {
  // A raised block (level 2 on 1) with things right at its foot, on its rim and beside a path.
  const map = fillTerrain(blankMap(), 40, 40, 4, 4, 2);
  addPlants(map, plant("tree", 39, 41), plant("tree", 41, 40));
  addItems(map, item("rock", 78, 84), item("bench", 80, 78), item("fence", 86, 80, 90));
  const under = footings(map, catalog, g.heightScale);

  it("keep every tuft out from under them, the ground's own rows and rings alike", () => {
    const tufts = tuftsOf(map, catalog, under);
    expect(tufts.filter(([x, z]) => under(x, z))).toEqual([]);
    // Without them the cliff's foot rows and the lawn's edge would stand some there.
    const none = tuftsOf(map, catalog, () => false);
    expect(none.filter(([x, z]) => under(x, z)).length).toBeGreaterThan(0);
  });

  it("are the outlines of their parts on the ground: a trunk, not its crown", () => {
    // The tree at (41, 40): its trunk at the cell's middle, its crown well above the ground.
    expect(under(83, 81)).toBe(true);
    expect(under(82.2, 80.2)).toBe(false);
  });

  it("a moved thing rebuilds the ground's tufts where it stood and where it stands", () => {
    const moved = structuredClone(map);
    const rock = itemsOf(moved).find((i) => i.type === "rock");
    if (!rock) throw new Error("the rock is on the map");
    rock.mx = 160;
    // From blocks 39 to 41 (area 2) to 80 and 81 (area 5), and a block round each.
    expect([...footingChunks(spec, catalog, map, moved)].sort()).toEqual(["2,2", "4,2", "5,2"]);
    expect(footingChunks(spec, catalog, map, structuredClone(map)).size).toBe(0);
  });
});
