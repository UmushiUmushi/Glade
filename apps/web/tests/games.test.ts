// The game registry: the real games, and the made-up test game (packages/games/_fixture), which
// opens by its address with both its maps but which no list offers.

import { ruleTextGaps } from "@glade/planner";
import { viewsOf } from "@glade/viewport";
import { describe, expect, it } from "vitest";
import { gameChoices } from "../src/app/planner-page";
import { games, listed, plannerOf } from "../src/app/games";
import { parseRoute } from "../src/app/routes";

/** The game and the planner an address opens, as the app picks them. */
function open(path: string) {
  const route = parseRoute(path);
  if (route.page !== "planner") return null;
  const game = games.find((g) => g.id === route.game);
  return game ? plannerOf(game, route.map) : null;
}

describe("the game registry", () => {
  it("holds the real games and the test game, marked as such", () => {
    const ids = games.map((g) => g.id);
    expect(ids).toContain("petit-planet");
    expect(ids).toContain("_fixture");
    for (const g of games) expect(g.test ?? false, g.id).toBe(g.id.startsWith("_"));
    expect(games.find((g) => g.id === "_fixture")?.title).toBe("Test game");
  });

  it("lists only the real games for the home page and the game picker", () => {
    expect(listed(games).map((g) => g.id)).not.toContain("_fixture");
    expect(gameChoices(games, "petit-planet").map((g) => g.title)).not.toContain("Test game");
    // In the test game's own planner the picker names it, as the game that is open.
    expect(gameChoices(games, "_fixture").map((g) => g.title)).toContain("Test game");
  });
});

describe("the rules in plain words", () => {
  it("every map a planner opens has a title, explanation and fix tip for each of its rules", () => {
    const planners = games.flatMap((g) => [g.planner, ...Object.values(g.maps ?? {})]);
    for (const p of planners) {
      if (!p) continue;
      expect(ruleTextGaps(p.map.rulebook(), p.ruleText), `${p.map.game}/${p.map.id}`).toEqual([]);
    }
    expect(games[0].planner?.ruleText.I3.title).toBe("Items overlap");
  });
});

describe("opening the test game", () => {
  it("opens the board at /_fixture/planner, with the Plan and 3D", () => {
    const board = open("/_fixture/planner");
    expect(board?.map.id).toBe("board");
    expect(board && viewsOf(board.map)).toEqual(["2d", "3d"]);
    expect(board?.newDoc().name).toBe("Board");
    expect(open("/_fixture/planner?map=board")).toBe(board);
  });

  it("opens the sheet at /_fixture/planner?map=sheet, with the Plan only", () => {
    const sheet = open("/_fixture/planner?map=sheet");
    expect(sheet?.map.id).toBe("sheet");
    expect(sheet && viewsOf(sheet.map)).toEqual(["2d"]);
    expect(sheet?.newDoc().name).toBe("Sheet");
  });

  it("opens nothing for a map the game doesn't have", () => {
    expect(open("/_fixture/planner?map=nope")).toBeNull();
    expect(open("/_fixture/planner?map=toString")).toBeNull();
    expect(open("/petit-planet/planner?map=sheet")).toBeNull();
    expect(open("/petit-planet/planner")).toBe(games[0].planner);
  });
});
