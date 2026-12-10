// The registry's half for the editor worker: each game's maps and the ops that change them, and
// nothing of a game's look, because the worker has no screen (games.ts joins a game's look to its
// planner, for the screens). Only these two files in the app list games; tests/games.test.ts
// checks that every map a planner opens can be edited here.

import type { GameProfile } from "@glade/core";
import { objectOps, pathOps, type EditableMap, type OpTable } from "@glade/edit";
import { ok } from "@glade/errors";
import { readMapFile } from "@glade/formats";
import { fixture } from "@glade/fixture-profile";
import { petitPlanet } from "@glade/petit-planet-profile";

export interface GameEdits {
  profile: GameProfile;
  /** The ops for one of the game's maps: the shared ones it uses, and its own. */
  ops(map: string): OpTable;
}

/**
 * The shared ops a game's map uses: placing, moving, turning and removing things, on a map whose
 * profile describes its `objects`, and painting and erasing paths, on a map that describes its
 * `paths`. A game's own ops join these with its edit package.
 */
const sharedOps =
  (profile: GameProfile) =>
  (map: string): OpTable => {
    if (!Object.hasOwn(profile.maps, map)) return {};
    const { objects, paths } = profile.maps[map];
    return { ...(objects ? objectOps : {}), ...(paths ? pathOps : {}) };
  };

export const gameEdits: readonly GameEdits[] = [
  { profile: petitPlanet, ops: sharedOps(petitPlanet) },
  { profile: fixture, ops: sharedOps(fixture) },
];

/**
 * A game's map type, its ops and how a map file of it is read (the map kept on this device), by
 * their ids; undefined for one Glade doesn't have.
 */
export function editableMap(
  game: string,
  map: string,
  games: readonly GameEdits[] = gameEdits,
): EditableMap | undefined {
  const edits = games.find((g) => g.profile.id === game);
  if (!edits || !Object.hasOwn(edits.profile.maps, map)) return undefined;
  const { profile } = edits;
  return {
    map: profile.maps[map],
    ops: edits.ops(map),
    read(text) {
      const loaded = readMapFile(text, profile);
      return loaded.ok ? ok(loaded.value.doc) : loaded;
    },
  };
}
