// The one-layer op behind Brush and Eraser in Cliffs (docs/planner/behaviour.md, One-layer tools):
// brushLayer raises or lowers by one level the dry blocks of a stroke that lie at the stroke's
// level. Every other block is a border: a block at another level, and a water block, never
// change, so the op never makes terraces.
//
// Where a block may not change is for the island's rules, as with the path ops: the op changes
// the blocks, asks the rules about the area, and takes back each block where the change made a
// new problem (too steep by T3, the beach and the locked ring by T2, a landmark by T4, past 0 or 8
// by T1, under part of an item by I2, ...). The answer names them with their rule; the rest
// change.

import {
  convertRect,
  unionBox,
  validate,
  rectToBox,
  type Bound,
  type Violation,
} from "@glade/core";
import { plainDoc, type OpFn, type OpReport } from "@glade/edit";
import { err, gladeError, ok, type GladeError, type Result } from "@glade/errors";
import {
  setTerrain,
  terrainGrid,
  type MapDoc,
  type TerrainCell,
} from "@glade/petit-planet-profile";

/** A block of the terrain grid: [x, y]. */
export type Block = readonly [number, number];

/**
 * Raise (`dir` 1) or lower (`dir` -1) by one level each dry block of `cells` that stands at
 * `level`, the level of the block where the stroke began.
 */
export type BrushLayerOp = {
  op: "brushLayer";
  cells: readonly Block[];
  level: number;
  dir: 1 | -1;
};

/**
 * Rules about a block's own height (the range, and the step to its neighbours): a block they
 * still name after the change keeps a problem the change made no better, so it stays, even when
 * it had that problem before. For every other rule, a problem a block had already is no reason.
 */
const OWN_HEIGHT = new Set(["T1", "T3"]);

const key = (x: number, y: number) => `${x},${y}`;

/** Input the op can't use: the transaction stops, and nothing is kept. */
function refuse(reason: string): Result<never, GladeError> {
  return err(gladeError("GLD-CHECK-001", { detail: { op: "brushLayer", reason } }));
}

/** The blocks of the input, once each in the order given; a reason when they can't be used. */
function blocksOf(game: Bound, input: unknown): Block[] | string {
  if (!Array.isArray(input) || !input.length) return "no cells";
  const [w, h] = game.space.grids.terrain.size;
  const seen = new Set<string>();
  const out: Block[] = [];
  for (const c of input as unknown[]) {
    if (!Array.isArray(c) || c.length !== 2) return "a cell is not [x, y]";
    const [x, y] = c as unknown[];
    if (!Number.isInteger(x) || !Number.isInteger(y)) return "not a whole cell";
    const [bx, by] = [x as number, y as number];
    if (bx < 0 || by < 0 || bx >= w || by >= h) return "off the grid";
    if (seen.has(key(bx, by))) continue;
    seen.add(key(bx, by));
    out.push([bx, by]);
  }
  return out;
}

/** The blocks a problem names, whatever grid it names them on: "x,y" keys. */
function blocksNamed(game: Bound, v: Violation): string[] {
  const out = new Set<string>();
  for (const c of v.cells) {
    const r = convertRect(game.space, { grid: c.grid, x: c.x, y: c.y, w: 1, h: 1 }, "terrain");
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.add(key(x, y));
  }
  return [...out];
}

/** Each problem by rule and block: "rule|x,y". */
function problemsAt(game: Bound, found: readonly Violation[]): Set<string> {
  const out = new Set<string>();
  for (const v of found) for (const b of blocksNamed(game, v)) out.add(`${v.ruleId}|${b}`);
  return out;
}

/** The blocks 8-neighbour to any of `blocks`, among `among`. */
function besides(blocks: readonly string[], among: ReadonlySet<string>): string[] {
  const out = new Set<string>();
  for (const b of blocks) {
    const [x, y] = b.split(",").map(Number);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++)
        if (among.has(key(x + dx, y + dy))) out.add(key(x + dx, y + dy));
    }
  }
  return [...out];
}

/**
 * The blocks a problem found after the change shows the change may not make, among `kept`: those
 * it names that it didn't name before for its rule (or names at all, for a rule about a block's
 * own height). A new problem that names none of them (a waterfall whose cliff the change cut
 * short) is laid on the kept blocks beside the blocks it names.
 */
function refused(game: Bound, v: Violation, kept: ReadonlySet<string>, had: ReadonlySet<string>) {
  const own = OWN_HEIGHT.has(v.ruleId);
  const fresh = blocksNamed(game, v).filter(
    (b) => (own && kept.has(b)) || !had.has(`${v.ruleId}|${b}`),
  );
  if (!fresh.length) return [];
  const named = fresh.filter((b) => kept.has(b));
  return named.length ? named : besides(fresh, kept);
}

/** The cells of a list of blocks, as a problem names them. */
const cellsOf = (blocks: readonly string[]) =>
  blocks.map((b) => {
    const [x, y] = b.split(",").map(Number);
    return { grid: "terrain", x, y };
  });

/**
 * Move every block of `changing` by `dir`, leaving out each block where the change makes a
 * problem, named with the rule that refused it.
 */
function stroke(doc: MapDoc, game: Bound, changing: Block[], dir: number): OpReport | void {
  const old = new Map<string, TerrainCell>();
  for (const [x, y] of changing) old.set(key(x, y), terrainGrid(doc)[y][x]);
  const boxes = changing.flatMap(([x, y]) => game.locate(game, doc, "terrain", [x, y]));
  const area = unionBox(boxes.map((r) => rectToBox(game.space, r)));
  if (!area) return;
  // Every rule, around the change: the transaction checks them all, waterfalls (W2) among them.
  const check = { region: area };
  /** Move the blocks `kept`, and put the rest back as they were. */
  const write = (kept: ReadonlySet<string>) => {
    for (const [x, y] of changing) {
      const was = old.get(key(x, y)) as TerrainCell;
      setTerrain(doc, x, y, kept.has(key(x, y)) ? { ...was, h: was.h + dir } : was);
    }
  };
  /** The problems the map had before the stroke, by rule and block; asked for only when needed. */
  let had: Set<string> | null = null;

  const kept = new Set(changing.map(([x, y]) => key(x, y)));
  const leftOut: Violation[] = [];
  while (kept.size) {
    write(kept);
    const found = validate(plainDoc(doc), game, check);
    if (!found.length) break;
    if (!had) {
      write(new Set());
      had = problemsAt(game, validate(plainDoc(doc), game, check));
      write(kept);
    }
    /** The blocks left out this round, by rule: a block is named once for each rule. */
    const out = new Map<string, Set<string>>();
    for (const v of found) {
      const mine = out.get(v.ruleId) ?? new Set<string>();
      const blocks = refused(game, v, kept, had).filter((b) => !mine.has(b));
      if (!blocks.length) continue;
      for (const b of blocks) mine.add(b);
      out.set(v.ruleId, mine);
      leftOut.push({ ...v, cells: cellsOf(blocks) });
    }
    if (!out.size) break;
    for (const blocks of out.values()) for (const b of blocks) kept.delete(b);
  }
  write(kept);
  return leftOut.length ? { leftOut } : undefined;
}

/** brushLayer: see BrushLayerOp. */
export const brushLayer: OpFn = (doc, op, game) => {
  const { level, dir } = op;
  if (!Number.isInteger(level)) return refuse("no level");
  if (dir !== 1 && dir !== -1) return refuse("dir is not 1 or -1");
  const blocks = blocksOf(game, op.cells);
  if (typeof blocks === "string") return refuse(blocks);
  const grid = terrainGrid(doc);
  // Only dry blocks at the stroke's level: every other block is a border.
  const changing = blocks.filter(([x, y]) => grid[y][x].h === level && !grid[y][x].water);
  if (!changing.length) return ok(undefined);
  return ok(stroke(doc, game, changing, dir));
};
