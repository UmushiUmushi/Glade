// The game registry is the real app's game list: the made-up test game (packages/games/_fixture)
// opens only in Storybook, never here.

import { describe, expect, it } from "vitest";
import { games } from "../src/app/games";

describe("the game registry", () => {
  it("lists real games only, never the test game", () => {
    const ids = games.map((g) => g.id);
    expect(ids).toContain("petit-planet");
    expect(ids).not.toContain("_fixture");
    for (const g of games) expect(g.id, g.id).not.toMatch(/^_/);
    expect(games.map((g) => g.title)).not.toContain("Test game");
  });
});
