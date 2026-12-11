// Petit Planet in 3D. 3D units: x = minor x, z = minor y, so the scale is 2 per world tile; y =
// level * heightScale. Chunks: one per area ("t:cx,cy": terrain faces, the lawn, the cushions and
// their leaves, the lawn's tufts round its edges, contact shading, paths, water), "objects"
// (instanced plants, items and buildings, each on its own layer toggle; one material per finish:
// matte, glow, glass), "sea", and "landmarks" (an overlay). The host turns the specs into meshes
// and materials.

import type { Entity } from "@glade/core";
import type { Finish, MeshArrays, V3 } from "@glade/render";
import type { InstancesSpec, MeshSpec, Render3D, RenderableMap } from "@glade/render";
import { QuadBuilder } from "@glade/render";
import type { MapDoc } from "../model";
import { profile, profileOf } from "../data";
import { gridSpec, type Planet } from "../profile";
import { toMinorRect } from "../space";
import type { Look } from "../style";
import { materials } from "./materials";
import { seaHour, seaSurround } from "./sea-look";
import { appModel } from "../../../items";
import { instanceSpecs, type LayerInstances } from "../../../items/instances";
import { buildInstances, footingChunks, footings, type Footings } from "./objects";
import { buildPathChunk } from "./paths";
import type { LeafList } from "./land";
import { hitToMinor } from "./pick";
import {
  allChunks,
  buildContactChunk,
  buildCushionChunk,
  buildTerrainChunk,
  chunkKey,
  dirtyChunks,
  geomLook,
  sampler,
} from "./terrain";
import { buildWaterChunk } from "./water";

const SCALE = 2;

const asLook = (l: unknown) => l as Look;
const T = (key: string) => `t:${key}`;

/** Where things stand on a map (objects.ts footings), worked out once per map, game and height. */
const footingMemo = new WeakMap<MapDoc, WeakMap<Planet, Map<number, Footings>>>();
function footingsOf(map: MapDoc, game: Planet, heightScale: number): Footings {
  let byGame = footingMemo.get(map);
  if (!byGame) footingMemo.set(map, (byGame = new WeakMap()));
  let byHeight = byGame.get(game);
  if (!byHeight) byGame.set(game, (byHeight = new Map()));
  let f = byHeight.get(heightScale);
  if (!f) {
    const modelOf = (thing: Entity) => appModel(game as Planet & RenderableMap, thing);
    f = footings(map, game.catalog, heightScale, modelOf);
    byHeight.set(heightScale, f);
  }
  return f;
}

/** The entity layers things stand in, as placing names them. */
const THING_LAYERS = ["items", "plants"];

/** `map` with no plants or items but `thing` in `layer`: what that thing alone builds. */
function alone(map: MapDoc, layer: string, thing: Entity): MapDoc {
  const only = { kind: "entities" as const, items: { [thing.id]: thing } };
  const none = { kind: "entities" as const, items: {} };
  const layers = { ...map.layers };
  for (const id of THING_LAYERS) layers[id] = id === layer ? only : none;
  return { ...map, layers };
}

/**
 * The sea: a disc around the island, centered on the map and reaching far past the beach, twice
 * the map's diagonal from its middle. In Iso, where the world is flat, the sky dome carries it on
 * past its rim to the horizon in the same colour (the surround), so its rim never shows; on a
 * curved world it bends away first. Its rings are close by the
 * island and wider far out, fine enough to bend with curvature where it shows. It starts `inset`
 * inside the map's edge, under the beach's sand: so it meets the island's skirt with no seam
 * between them, and it never lies under the land, where a river's see-through water would show
 * the sea a little under its surface instead of its own bed.
 */
function seaPlane(level: number, w: number, h: number, inset: number): MeshArrays {
  const b = new QuadBuilder({});
  const [cx, cz] = [w / 2, h / 2];
  const radius = Math.hypot(w, h) * 2;
  const rings = 40;
  const segs = 96;
  // Round the circle, with the inner edge's four corners among the angles, so each inner edge lies
  // on one side of it.
  const corner = Math.atan2(h - 2 * inset, w - 2 * inset);
  const angles = [
    ...Array.from({ length: segs }, (_, k) => (k / segs) * Math.PI * 2),
    corner,
    Math.PI - corner,
    Math.PI + corner,
    2 * Math.PI - corner,
  ].sort((p, q) => p - q);
  /** How far from the middle a ray at angle a reaches the sea's inner edge, `inset` in the map's. */
  const edge = (a: number) =>
    Math.min(
      Math.abs(Math.cos(a)) > 1e-9 ? (w / 2 - inset) / Math.abs(Math.cos(a)) : Infinity,
      Math.abs(Math.sin(a)) > 1e-9 ? (h / 2 - inset) / Math.abs(Math.sin(a)) : Infinity,
    );
  const at = (i: number, a: number): V3 => {
    const r = edge(a) + (radius - edge(a)) * (i / rings) ** 2;
    return [cx + Math.cos(a) * r, level, cz + Math.sin(a) * r];
  };
  for (let i = 0; i < rings; i++) {
    angles.forEach((a, k) => {
      const next = k + 1 < angles.length ? angles[k + 1] : angles[0] + Math.PI * 2;
      b.quad([at(i, a), at(i + 1, a), at(i + 1, next), at(i, next)], [0, 1, 0], {});
    });
  }
  return b.finish();
}

/** Landmark slabs, one quad per base cell so they bend with the ground under curvature. */
function landmarkSlabs(doc: MapDoc, game: Planet, look: Look): MeshArrays {
  const spec = gridSpec(profileOf(game));
  const s = sampler(doc, profileOf(game), geomLook(look), spec);
  const b = new QuadBuilder({});
  for (const lm of profileOf(game).landmarks) {
    const y =
      (lm.lockLevel !== undefined ? s.ground(lm.x + 1, lm.y + 1) : s.ground(lm.x, lm.y)) + 0.05;
    for (let Y = lm.y; Y < lm.y + lm.h; Y++) {
      for (let X = lm.x; X < lm.x + lm.w; X++) {
        const r = toMinorRect(spec, { grid: "major", x: X, y: Y, w: 1, h: 1 });
        if (!r.w || !r.h) continue;
        const [x0, x1, z0, z1] = [r.x, r.x + r.w, r.y, r.y + r.h];
        b.quad(
          [
            [x0, y, z0],
            [x1, y, z0],
            [x1, y, z1],
            [x0, y, z1],
          ],
          [0, 1, 0],
          {},
        );
      }
    }
  }
  return b.finish();
}

/**
 * Leaf stamps: they turn to the camera in their material, so they cast no shadow. "leaves" a
 * cliff cap's own, which always stand; "tufts" the lawn's, which stand by their distance from the
 * camera.
 */
function leafSpec(layer: string, l: LeafList, material: "leaves" | "tufts"): InstancesSpec[] {
  if (!l.colors.length) return [];
  return [
    {
      kind: "instances",
      layer,
      material,
      primitive: "quad",
      matrices: l.matrices,
      colors: l.colors,
      castShadow: false,
    },
  ];
}

/** The material each finish draws with. */
export const FINISH_MATERIAL: Record<Finish, string> = {
  matte: "objects",
  glow: "objects-glow",
  glass: "objects-glass",
};

const instances = (layer: string, inst: LayerInstances) =>
  instanceSpecs(layer, inst, (f) => FINISH_MATERIAL[f]);

export const render3d: Render3D = {
  scale: SCALE,
  capabilities: { curvature: true },

  chunks(_doc, g) {
    const spec = gridSpec(profileOf(g as Planet));
    return [...allChunks(spec).map((c) => T(chunkKey(c.cx, c.cy))), "objects", "sea", "landmarks"];
  },

  chunksTouched(prev, next, g) {
    if (!prev) return this.chunks(next, g);
    const spec = gridSpec(profileOf(g as Planet));
    const [a, b] = [prev as MapDoc, next as MapDoc];
    // Plants and items keep the ground's tufts out from under them (footings).
    const dirty = new Set([
      ...dirtyChunks(spec, a, b),
      ...footingChunks(spec, (g as Planet).catalog, a, b),
    ]);
    return [...dirty].map(T).concat("objects");
  },

  geometryKey(look) {
    const l = asLook(look);
    return JSON.stringify([geomLook(l), l.world.sea ?? null, l.units.heightScale]);
  },

  buildChunk(doc, g, look, chunk) {
    const game = g as Planet;
    const map = doc as MapDoc;
    const l = asLook(look);
    const spec = gridSpec(profileOf(game));
    const geom = geomLook(l);
    if (chunk === "objects") {
      const catalog = game.catalog;
      const inst = buildInstances(
        map,
        catalog,
        sampler(map, profileOf(game), geom, spec),
        geom.heightScale,
        {
          land: geom.land,
          heightScale: geom.heightScale,
          baseLevel: profileOf(game).land.defaultLevel,
        },
        (thing) => appModel(game as Planet & RenderableMap, thing),
        footingsOf(map, game, geom.heightScale),
      );
      return [
        ...instances("plants", inst.plants),
        ...instances("items", inst.items),
        ...instances("buildings", inst.buildings),
        ...leafSpec("plants", inst.plantLeaves, "tufts"),
        ...leafSpec("items", inst.itemLeaves, "tufts"),
        ...leafSpec("buildings", inst.buildingLeaves, "tufts"),
      ];
    }
    if (chunk === "sea") {
      const sea = l.world.sea;
      if (!sea?.enabled) return [];
      // Half the beach's width in (a block is 2 units): under its sand, short of the land.
      const arrays = seaPlane(
        (sea.level ?? -0.35) * l.units.heightScale,
        spec.majorW * 2,
        spec.majorH * 2,
        profileOf(game).beach.width,
      );
      return [{ kind: "mesh", layer: "", material: "sea", arrays, receiveShadow: true }];
    }
    if (chunk === "landmarks") {
      const arrays = landmarkSlabs(map, game, l);
      return [
        {
          kind: "mesh",
          layer: "landmarks",
          material: "landmark",
          arrays,
          overlay: true,
          renderOrder: 4,
        },
      ];
    }
    const [cx, cy] = chunk.slice(2).split(",").map(Number);
    const c = { cx, cy };
    const mesh = (m: Omit<MeshSpec, "kind">): MeshSpec => ({ kind: "mesh", ...m });
    const under = footingsOf(map, game, geom.heightScale);
    const cushion = buildCushionChunk(map, profileOf(game), geom, spec, c, under);
    const paths = buildPathChunk(map, profileOf(game), game.catalog, geom, spec, c, under);
    const terrain = buildTerrainChunk(map, profileOf(game), geom, spec, c);
    return [
      mesh({
        layer: "",
        material: "terrain",
        arrays: terrain,
        castShadow: true,
        receiveShadow: true,
        outline: true,
        pickable: true,
      }),
      mesh({
        layer: "",
        material: "lawn",
        arrays: terrain.lawn,
        castShadow: true,
        receiveShadow: true,
        pickable: true,
      }),
      mesh({ layer: "", material: "fringe", arrays: cushion, receiveShadow: true }),
      ...leafSpec("", cushion.leaves, "leaves"),
      ...leafSpec("", cushion.tufts, "tufts"),
      ...leafSpec("paths", paths.leaves, "tufts"),
      mesh({
        layer: "",
        material: "contact",
        arrays: buildContactChunk(map, profileOf(game), geom, spec, c),
        renderOrder: 1,
      }),
      mesh({
        layer: "paths",
        material: "paths",
        arrays: paths,
        receiveShadow: true,
      }),
      mesh({
        layer: "water",
        material: "water",
        arrays: buildWaterChunk(map, profileOf(game), geom, spec, c),
        receiveShadow: true,
        renderOrder: 2,
      }),
    ];
  },

  /**
   * One thing alone, standing on the map's ground: as the objects chunk builds it, without the
   * grass round its feet or the links to its neighbours (a fence piece stands as one piece).
   */
  buildThing(doc, g, look, layer, thing) {
    if (!THING_LAYERS.includes(layer)) return [];
    const game = g as Planet;
    const map = doc as MapDoc;
    const geom = geomLook(asLook(look));
    const spec = gridSpec(profileOf(game));
    const inst = buildInstances(
      alone(map, layer, thing),
      game.catalog,
      sampler(map, profileOf(game), geom, spec),
      geom.heightScale,
      null,
      (t) => appModel(game as Planet & RenderableMap, t),
    );
    return [
      ...instances("plants", inst.plants),
      ...instances("items", inst.items),
      ...instances("buildings", inst.buildings),
    ];
  },

  materials(look, opts) {
    return materials(asLook(look), opts, profile.land.defaultLevel);
  },

  surround(look) {
    // The sea to the horizon round the island in Iso, at the sea plane's height (seaPlane).
    const l = asLook(look);
    const sea = l.world.sea;
    if (!sea?.enabled || !l.light.chain) return null;
    return seaSurround(l.sea, seaHour(l), (sea.level ?? -0.35) * l.units.heightScale);
  },

  pick(hit, g) {
    const p = hitToMinor(hit.point as V3, hit.normal as V3, gridSpec(profileOf(g as Planet)));
    return { x: p.x / SCALE, y: p.y / SCALE };
  },

  ground(doc, g, look) {
    const game = g as Planet;
    const s = sampler(
      doc as MapDoc,
      profileOf(game),
      geomLook(asLook(look)),
      gridSpec(profileOf(game)),
    );
    // The terrain block under a world point: block t covers world t - 0.5 .. t + 0.5.
    return (x, y) => s.ground(Math.floor(x + 0.5), Math.floor(y + 0.5));
  },

  bounds(_doc, g) {
    const p = profileOf(g as Planet);
    return { x0: 0, x1: p.major.w * SCALE, z0: 0, z1: p.major.h * SCALE, y0: 0, y1: p.maxHeight };
  },
};
