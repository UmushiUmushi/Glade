// The land a new island starts with: three terraced hills and three ponds inside the beach, on a
// lawn that stays mostly flat. Glade's own, made up (the game's own coast waits on pictures,
// docs/roadmap.md, Rethink 4); the same land every time, with no items, plants or paths.
//
// A hill is a few tiers, from its foot up, each a level higher than the one under it. A tier is the
// blocks inside any of its ovals that also lie at least TERRACE blocks inside the tier under it,
// with any notch narrower than three blocks filled and any part thinner than three blocks (an
// oval's tip) left out. So every terrace is at least TERRACE wide, and neighbors never differ by
// more than one level (T3), which a ramp climbs (I6).
// A pond is water at the level of its ground, only where no block around it is lower: it never
// falls off an edge (W2) or leaks at a corner (W4). Nothing changes on locked terrain: the beach,
// the ring of land next to it and the town center stay as they are (T2, T4, W1).

import { cellsInRect } from "./space";
import { newMap, setTerrain, terrainAt, terrainSize, type MapDoc, type TerrainCell } from "./model";
import { isTerrainLocked, type Profile } from "./profile";

/** A squarish oval of terrain blocks (SQUARENESS): its middle and its half widths. */
export interface Oval {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

/** A terraced hill: its tiers from the foot up, each one level higher. */
export interface Hill {
  name: string;
  tiers: readonly (readonly Oval[])[];
}

/** A pond: water at its ground's level, where none of the blocks around it is lower. */
export interface Pond {
  name: string;
  ovals: readonly Oval[];
}

/** Narrowest terrace, in blocks: a tier keeps this far inside the one under it. */
export const TERRACE = 2;

export const HILLS: readonly Hill[] = [
  {
    name: "west hill",
    tiers: [
      [
        { x: 42, y: 98, rx: 19, ry: 19 },
        { x: 29, y: 84, rx: 9, ry: 11 },
        { x: 57, y: 109, rx: 12, ry: 11 },
        { x: 34, y: 115, rx: 13, ry: 7 },
      ],
      [
        { x: 42, y: 100, rx: 14, ry: 14 },
        { x: 53, y: 109, rx: 9, ry: 8 },
        { x: 30, y: 91, rx: 6, ry: 8 },
      ],
      [
        { x: 44, y: 102, rx: 10, ry: 9 },
        { x: 36, y: 96, rx: 6, ry: 5 },
      ],
    ],
  },
  {
    name: "north-east hill",
    tiers: [
      [
        { x: 122, y: 40, rx: 16, ry: 17 },
        { x: 132, y: 27, rx: 8, ry: 6 },
        { x: 109, y: 33, rx: 8, ry: 9 },
        { x: 127, y: 56, rx: 10, ry: 6 },
      ],
      [
        { x: 123, y: 40, rx: 12, ry: 13 },
        { x: 113, y: 35, rx: 5, ry: 7 },
      ],
      [{ x: 125, y: 38, rx: 9, ry: 9 }],
      [{ x: 127, y: 35, rx: 5, ry: 5 }],
    ],
  },
  {
    name: "south-east hill",
    tiers: [
      [
        { x: 124, y: 112, rx: 14, ry: 9 },
        { x: 113, y: 116, rx: 7, ry: 6 },
      ],
      [{ x: 126, y: 112, rx: 9, ry: 6 }],
    ],
  },
];

export const PONDS: readonly Pond[] = [
  {
    name: "north pond",
    ovals: [
      { x: 88, y: 36, rx: 9, ry: 6 },
      { x: 96, y: 40, rx: 5, ry: 4 },
    ],
  },
  {
    name: "east pond",
    ovals: [
      { x: 118, y: 78, rx: 7, ry: 5 },
      { x: 124, y: 83, rx: 5, ry: 4 },
    ],
  },
  { name: "hilltop pond", ovals: [{ x: 46, y: 103, rx: 4, ry: 3 }] },
];

/**
 * How square an oval is: 2 is an ellipse, with a corner at every block of its edge but at its four
 * ends; 3 stays round but runs straight for many blocks along each side. A ramp's top rests on such
 * a straight edge (I6) and a waterfall fits in one (W2); and the 3D view builds a cliff's corner
 * from many more triangles than a straight run, so the hills cost a fifth fewer triangles.
 */
export const SQUARENESS = 3;

function inOval(b: Oval, tx: number, ty: number): boolean {
  const p = SQUARENESS;
  return Math.abs((tx - b.x) / b.rx) ** p + Math.abs((ty - b.y) / b.ry) ** p <= 1;
}

const inAny = (ovals: readonly Oval[], tx: number, ty: number) =>
  ovals.some((b) => inOval(b, tx, ty));

/** Blocks of `inside` whose every block within `reach` (corners too) is in it as well. */
function shrink(inside: Set<number>, w: number, reach: number): Set<number> {
  const out = new Set<number>();
  for (const k of inside) {
    const [tx, ty] = [k % w, Math.floor(k / w)];
    let all = true;
    for (let dy = -reach; dy <= reach && all; dy++)
      for (let dx = -reach; dx <= reach && all; dx++)
        all = inside.has((ty + dy) * w + (tx + dx)) && tx + dx >= 0 && tx + dx < w;
    if (all) out.add(k);
  }
  return out;
}

/** Blocks within `reach` of `inside` (corners too). */
function grow(inside: Set<number>, w: number, reach: number): Set<number> {
  const out = new Set<number>();
  for (const k of inside) {
    const [tx, ty] = [k % w, Math.floor(k / w)];
    for (let dy = -reach; dy <= reach; dy++)
      for (let dx = -reach; dx <= reach; dx++)
        if (tx + dx >= 0 && tx + dx < w && ty + dy >= 0) out.add((ty + dy) * w + (tx + dx));
  }
  return out;
}

/** `inside` without its parts thinner than 3 blocks: no lone spikes at an oval's tip. */
function smooth(inside: Set<number>, w: number): Set<number> {
  const kept = grow(shrink(inside, w, 1), w, 1);
  return new Set([...inside].filter((k) => kept.has(k)));
}

/** `inside` with its notches narrower than 3 blocks filled, where two ovals meet. */
function fill(inside: Set<number>, w: number): Set<number> {
  return shrink(grow(inside, w, 1), w, 1);
}

/** Raise the hills and fill the ponds on a map with flat land (newMap's). */
export function shapeLand(map: MapDoc, profile: Profile): void {
  const { w, h } = terrainSize(map);
  const all = { grid: "terrain" as const, x: 0, y: 0, w, h };
  const free = new Set<number>();
  for (const c of cellsInRect(all))
    if (!isTerrainLocked(profile, c.x, c.y)) free.add(c.y * w + c.x);

  for (const hill of HILLS) {
    // The first tier keeps one block off locked ground, so the step onto it stays on free land.
    let under = shrink(free, w, 1);
    hill.tiers.forEach((tier, i) => {
      const raw = new Set<number>();
      for (const k of under) if (inAny(tier, k % w, Math.floor(k / w))) raw.add(k);
      const here = smooth(new Set([...fill(raw, w)].filter((k) => under.has(k))), w);
      for (const k of here) {
        const [tx, ty] = [k % w, Math.floor(k / w)];
        setTerrain(map, tx, ty, { h: profile.land.defaultLevel + i + 1, water: false });
      }
      under = shrink(here, w, TERRACE);
    });
  }

  for (const pond of PONDS) {
    const wet = new Set<number>();
    for (const c of cellsInRect(all)) {
      if (!free.has(c.y * w + c.x) || !inAny(pond.ovals, c.x, c.y)) continue;
      const level = terrainAt(map, c.x, c.y)?.h ?? 0;
      let banked = true;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          banked &&= (terrainAt(map, c.x + dx, c.y + dy)?.h ?? -1) >= level;
      if (banked) wet.add(c.y * w + c.x);
    }
    for (const k of smooth(wet, w)) {
      const [tx, ty] = [k % w, Math.floor(k / w)];
      setTerrain(map, tx, ty, { h: terrainAt(map, tx, ty)?.h ?? 0, water: true });
    }
  }
}

/** A block the hills and ponds change: where it is and what it becomes. */
type Shaped = readonly [tx: number, ty: number, cell: TerrainCell];

/**
 * The blocks the hills and ponds change, worked out once per profile. The land is the same every
 * time, and shaping it takes ten times as long as making a flat map: a test that makes many new
 * islands would spend most of its time on it.
 */
const shapedLand = new WeakMap<Profile, readonly Shaped[]>();

function shapedBlocks(profile: Profile): readonly Shaped[] {
  const known = shapedLand.get(profile);
  if (known) return known;
  const flat = newMap(profile, "");
  const map = newMap(profile, "");
  shapeLand(map, profile);
  const { w, h } = terrainSize(map);
  const out: Shaped[] = [];
  for (let ty = 0; ty < h; ty++)
    for (let tx = 0; tx < w; tx++) {
      const [before, after] = [terrainAt(flat, tx, ty), terrainAt(map, tx, ty)];
      if (after && (after.h !== before?.h || after.water !== before.water))
        out.push([tx, ty, after]);
    }
  shapedLand.set(profile, out);
  return out;
}

/** A new island: the beach, the town center and a lawn with the hills and ponds above. */
export function newIsland(profile: Profile, name: string, now = new Date()): MapDoc {
  const map = newMap(profile, name, now);
  // A copy of each block, so a change to one map never reaches the next.
  for (const [tx, ty, cell] of shapedBlocks(profile)) setTerrain(map, tx, ty, { ...cell });
  return map;
}
