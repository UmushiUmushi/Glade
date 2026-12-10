// The island's rules in plain words (docs/profiles/petit-planet.md, Friendly rule text): for each
// rule of the map's rulebook, the title the problems chip and its tray show, and under Details the
// explanation and a fix tip. The same id can mean something else on another map type, so each map
// type has its own table. W3 only tells ponds from streams: it is never a problem, so it has none.
// The contract tests check that every rule of the rulebook has all three (packages/testkit).

/** A rule's friendly words. */
export interface RuleText {
  /** What went wrong, in a few words: "Items overlap". */
  title: string;
  /** The rule, plainly: "Two items can't share the same space." */
  explanation: string;
  /** What to do about it: "Move one of them." */
  fix: string;
}

export const islandRuleText: Readonly<Record<string, RuleText>> = {
  T1: {
    title: "Height out of range",
    explanation: "Land can go from level 0 to level 8.",
    fix: "Keep it between 0 and 8.",
  },
  T2: {
    title: "Island edge is fixed",
    explanation: "The beach and the ring of land next to it keep their height.",
    fix: "Work further inside the island.",
  },
  T3: {
    title: "Too steep",
    explanation: "Land next to each other can differ by at most 3 levels.",
    fix: "Add a step between them, or lower the high side.",
  },
  T4: {
    title: "Landmark ground is locked",
    explanation: "Ground under the town centre can't change or hold water.",
    fix: "Move your edit away from the landmark.",
  },
  T5: {
    title: "Corner can't be shaped here",
    explanation:
      "A cliff or water corner can only be clipped or rounded where the other three blocks are level.",
    fix: "Square the corner, or level the blocks around it.",
  },
  W1: {
    title: "No water on the beach",
    explanation: "Water can't go on the beach or the locked ring of land.",
    fix: "Move the water further inland.",
  },
  W2: {
    title: "Waterfall needs a wider cliff",
    explanation: "A waterfall must sit inside a straight cliff face at least 3 blocks wide.",
    fix: "Widen the cliff face, or move the water.",
  },
  W4: {
    title: "Water leaks at a corner",
    explanation: "Water can't touch lower ground only at a corner.",
    fix: "Add land at that corner, or extend the water.",
  },
  P1: {
    title: "Path can't go here",
    explanation: "Paths need a known path type, and can't go on the beach or landmarks.",
    fix: "Pick a path from the palette and move off the beach.",
  },
  P2: {
    title: "Path needs flat ground",
    explanation: "Paths lie on flat, dry ground.",
    fix: "Level the ground first, or remove the water.",
  },
  P3: {
    title: "Path corner can't be shaped",
    explanation: "Only outer corners can be clipped or rounded, and never on a single tile.",
    fix: "Choose an outer corner of a path at least 2 tiles long.",
  },
  O1: {
    title: "Unknown item",
    explanation: "This item is not in the loaded catalog, or its rotation is wrong.",
    fix: "Load the pack it comes from.",
  },
  O2: {
    title: "Two things share an id",
    explanation: "This is a bug, not your mistake.",
    fix: "Please send a report.",
  },
  L1: {
    title: "Plants go on whole tiles",
    explanation: "Plants snap to whole tiles, not half tiles.",
    fix: "Move it onto a whole tile.",
  },
  L2: {
    title: "No plants here",
    explanation: "Plants can't go on the beach or landmarks.",
    fix: "Move it inland.",
  },
  L3: {
    title: "Plant needs flat ground",
    explanation: "Plants sit on flat, dry ground.",
    fix: "Level the ground, or move the plant.",
  },
  L4: {
    title: "This path doesn't allow plants",
    explanation: "Only some paths let plants stand on them.",
    fix: "Move the plant, or use a path that allows plants.",
  },
  L5: {
    title: "Plant overlaps something",
    explanation: "Plants can't overlap other plants or items.",
    fix: "Move it to a free tile.",
  },
  L6: {
    title: "Trees need space",
    explanation: "Trees keep one free tile from other trees and buildings.",
    fix: "Leave a one-tile gap.",
  },
  I1: {
    title: "Item can't go here",
    explanation: "Items must be on the map, off the beach and landmarks.",
    fix: "Move it inland.",
  },
  I2: {
    title: "Item needs flat ground",
    explanation: "Items sit on flat, dry ground (boats may sit on water).",
    fix: "Level the ground, or move the item.",
  },
  I3: {
    title: "Items overlap",
    explanation: "Two items can't share the same space.",
    fix: "Move one of them.",
  },
  I4: {
    title: "Bridge doesn't fit",
    explanation: "A bridge rests on two cliffs of the same height, across a gap of 2 to 6 blocks.",
    fix: "Change the gap or use a longer or shorter bridge.",
  },
  I5: {
    title: "Something is under the bridge",
    explanation: "Only paths can go under a bridge.",
    fix: "Move the item or plant out from under it.",
  },
  I6: {
    title: "Incline needs a cliff edge",
    explanation:
      "A 3-tile incline climbs exactly one level; its top half tile rests on a straight cliff edge.",
    fix: "Put its top half tile on a straight one-level cliff.",
  },
  S1: {
    title: "Can't go on a table",
    explanation:
      "Only small things can stand on a table top, and only on items that have a top. Nothing stacks.",
    fix: "Put it on the ground, or pick a smaller thing.",
  },
  S2: {
    title: "Doesn't fit on the table",
    explanation: "A thing on a table must stand wholly on its top.",
    fix: "Move it inward, or use a bigger table.",
  },
  S3: {
    title: "Things on the table overlap",
    explanation: "Two things on one table top can't share space.",
    fix: "Move one of them.",
  },
  K1: {
    title: "Not for the island",
    explanation: "Wall and ceiling items, wallpaper and flooring go in homes, not on the island.",
    fix: "Use it in a home instead.",
  },
};
