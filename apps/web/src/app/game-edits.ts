// The registry's half for the editor worker: each game's maps and the ops that change them, and
// nothing of a game's look, because the worker has no screen (games.ts joins a game's look to its
// planner, for the screens). Only these two files in the app list games; tests/games.test.ts
// checks that every map a planner opens can be edited here.

import type { GameProfile } from "@glade/core";
import type { EditableMap, OpTable } from "@glade/edit";
import { fixture } from "@glade/fixture-profile";
import { petitPlanet } from "@glade/petit-planet-profile";

export interface GameEdits {
  profile: GameProfile;
  /** The ops for one of the game's maps: the shared ones it uses, and its own. */
  ops(map: string): OpTable;
}

/** No game has ops yet: the editing tools of Phase 2 bring them with their edit packages. */
const noOps = (): OpTable => ({});

export const gameEdits: readonly GameEdits[] = [
  { profile: petitPlanet, ops: noOps },
  { profile: fixture, ops: noOps },
];

/** A game's map type and its ops, by their ids; undefined for one Glade doesn't have. */
export function editableMap(
  game: string,
  map: string,
  games: readonly GameEdits[] = gameEdits,
): EditableMap | undefined {
  const edits = games.find((g) => g.profile.id === game);
  if (!edits || !Object.hasOwn(edits.profile.maps, map)) return undefined;
  return { map: edits.profile.maps[map], ops: edits.ops(map) };
}
