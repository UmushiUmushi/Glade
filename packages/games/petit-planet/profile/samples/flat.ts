// A flat island: the beach and the town center as on a new island, but the lawn all at one level,
// with no hills and no ponds. For tests about level ground (how Iso draws it, where a click lands),
// which a new island's hills would get in the way of.

import { profile } from "../src/maps/planet/data";
import { newMap, type MapDoc } from "../src/maps/planet/model";

export function flatIsland(name = "Flat", now = new Date("2026-12-01T00:00:00Z")): MapDoc {
  return newMap(profile, name, now);
}
