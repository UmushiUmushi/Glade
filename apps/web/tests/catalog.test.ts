// Petit Planet's base catalog in the planner (games.ts): its drawer shows the 20 items, each card
// with a picture, a plain name and a footprint, in one of the drawer's categories. Each card's
// item, placed on a new island by the shared place op on the editor's map (as a clicked card does
// in the worker), is on the map, and Undo takes it back. A new island is flat, so the bridge and
// the ramp, which need a gap and a cliff, are refused there by their rules (I4 and I6).

import { gridDef, type Doc, type EntityLayer } from "@glade/core";
import { createEditor, objectLayerFor } from "@glade/edit";
import { describe, expect, it } from "vitest";
import { editableMap } from "../src/app/game-edits";
import { games, type GamePlanner } from "../src/app/games";

const planner = games.find((g) => g.id === "petit-planet")?.planner as GamePlanner;
const cards = planner.drawer?.items ?? [];

/** Every thing on the map, of every layer that holds placed things, as `type`s. */
function things(doc: Doc): string[] {
  return Object.keys(planner.map.objects ?? {}).flatMap((layer) =>
    Object.values((doc.layers[layer] as EntityLayer).items).map((t) => t.type),
  );
}

describe("Petit Planet's drawer", () => {
  it("offers its 20 base items", () => {
    expect(cards).toHaveLength(20);
    const ids = new Set(planner.map.catalog.entries.map((e) => e.type));
    for (const card of cards) expect(ids.has(card.id), card.id).toBe(true);
  });

  it("gives each card a picture, a plain name and a footprint, in one of its categories", () => {
    const categories = new Set(planner.drawer?.categories.map((c) => c.id));
    for (const card of cards) {
      expect(card.name, card.id).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)*$/);
      expect(card.footprint, card.id).toMatch(/^[\d½]+ × [\d½]+ tiles?$/);
      expect(card.picture?.model.parts.length, card.id).toBeGreaterThan(0);
      expect(categories.has(card.category), card.id).toBe(true);
    }
    const house = cards.find((c) => c.name === "Small House");
    expect(house?.footprint).toBe("4 × 3 tiles");
    expect(cards.find((c) => c.name === "Teapot")?.footprint).toBe("1 × 1 tile");
    expect(cards.find((c) => c.name === "Chair")?.footprint).toBe("1 × 1 tile");
  });
});

describe("placing a card's item on a new island", () => {
  const found = editableMap(planner.map.game, planner.map.id);

  /** A new island's editor, and the place op for `type` at tile (40, 40) in its layer's grid. */
  function placeOn(type: string) {
    const editor = createEditor({
      game: planner.map,
      ops: found?.ops ?? {},
      doc: planner.newDoc(),
    });
    const layer = objectLayerFor(planner.map, type) ?? "";
    const grid = gridDef(planner.map.space, planner.map.objects?.[layer]?.grid ?? "");
    const [x, y] = [40 / grid.cell[0], 40 / grid.cell[1]];
    return { editor, result: editor.transact([{ op: "place", type, x, y }], "Place 1 item") };
  }

  it("puts it on the map, and Undo takes it back", () => {
    const crossings = new Set(["Wooden Bridge", "Ramp"]);
    for (const card of cards.filter((c) => !crossings.has(c.name))) {
      const { editor, result } = placeOn(card.id);
      const before = planner.newDoc();
      expect(result.ok && result.value.status, card.name).toBe("committed");
      expect(things(editor.doc()), card.name).toEqual([card.id]);
      expect(editor.undo()?.label).toBe("Place 1 item");
      expect(things(editor.doc()), card.name).toEqual([]);
      expect(editor.doc().layers).toEqual(before.layers);
    }
  });

  it("refuses the bridge and the ramp on flat ground, naming the rule", () => {
    for (const [name, rule] of [
      ["Wooden Bridge", "I4"],
      ["Ramp", "I6"],
    ]) {
      const card = cards.find((c) => c.name === name);
      const { editor, result } = placeOn(card?.id ?? "");
      expect(result.ok && result.value.status, name).toBe("rejected");
      expect(result.ok && result.value.added.map((v) => v.ruleId), name).toEqual([rule]);
      expect(things(editor.doc())).toEqual([]);
    }
  });
});
