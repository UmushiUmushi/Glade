// The registry's half for the editor worker: each game's maps and the ops that change them, and
// nothing of a game's look, because the worker has no screen (games.ts joins a game's look to its
// planner, for the screens). Only these two files in the app list games; tests/games.test.ts
// checks that every map a planner opens can be edited here.

import type { GameProfile } from "@glade/core";
import { objectOps, pathOps, type EditableMap, type OpTable } from "@glade/edit";
import { ok } from "@glade/errors";
import { readMapFile } from "@glade/formats";
import { fixture } from "@glade/fixture-profile";
import { ownOps as petitPlanetOps } from "@glade/petit-planet-edit";
import { petitPlanet } from "@glade/petit-planet-profile";

export interface GameEdits {
  profile: GameProfile;
  /** The ops for one of the game's maps: the shared ones it uses, and its own. */
  ops(map: string): OpTable;
}

/**
 * The ops a game's map uses: the shared ones for placing, moving, turning and removing things, on
 * a map whose profile describes its `objects`, and for painting and erasing paths, on a map that
 * describes its `paths`; then the game's own, from its edit package, by map (`own`).
 */
const opsOf =
  (profile: GameProfile, own: Readonly<Record<string, OpTable>> = {}) =>
  (map: string): OpTable => {
    if (!Object.hasOwn(profile.maps, map)) return {};
    const { objects, paths } = profile.maps[map];
    const mine = Object.hasOwn(own, map) ? own[map] : {};
    return { ...(objects ? objectOps : {}), ...(paths ? pathOps : {}), ...mine };
  };

export const gameEdits: readonly GameEdits[] = [
  // The island's terrain ops are its own (@glade/petit-planet-edit).
  { profile: petitPlanet, ops: opsOf(petitPlanet, petitPlanetOps) },
  { profile: fixture, ops: opsOf(fixture) },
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
