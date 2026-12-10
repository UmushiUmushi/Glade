// The plain shapes Petit Planet's base items are built from (docs/profiles/models.md): one small
// function per part, and the colours the items share. A model is in tiles across (x) and deep (z)
// from its footprint's top-left corner, and in blocks up (y); a part's `at` is the middle of its
// foot (a ball: its middle).

import type {
  BoxPart,
  ConePart,
  CylinderPart,
  GroupPart,
  Model,
  ModelPart,
  SpherePart,
  TorusPart,
  TubePart,
  Vec3,
  WedgePart,
} from "@glade/render";

/** The colours of the base items: warm woods, soft plaster, cosy greens and bright petals. */
export const COLOR = {
  wood: "#b07d52",
  darkWood: "#7b5539",
  paleWood: "#d8b384",
  bark: "#6d4c35",
  plaster: "#f4e8d2",
  tile: "#c86a52",
  slate: "#5f7890",
  stone: "#b9b2a6",
  darkStone: "#8f887d",
  iron: "#4f545c",
  brass: "#c8a25a",
  cream: "#f6eedc",
  leaf: "#62a34c",
  deepLeaf: "#3f7f3e",
  paleLeaf: "#8cc25e",
  petal: "#f7d64a",
  trumpet: "#f29b38",
  clay: "#c97f58",
  sky: "#6f9fc8",
  sage: "#6f9a78",
  berry: "#b65a5a",
  glow: "#ffe2a0",
  glass: "#c9e6f1",
} as const;

type Look<P> = Partial<Omit<P, "shape" | "at" | "color">>;

export const box = (at: Vec3, size: Vec3, color: string, look: Look<BoxPart> = {}): BoxPart => ({
  shape: "box",
  at,
  size,
  color,
  ...look,
});

export const wedge = (
  at: Vec3,
  size: Vec3,
  color: string,
  look: Look<WedgePart> = {},
): WedgePart => ({ shape: "wedge", at, size, color, ...look });

export const cylinder = (
  at: Vec3,
  radius: number,
  height: number,
  color: string,
  look: Look<CylinderPart> = {},
): CylinderPart => ({ shape: "cylinder", at, radius, height, color, ...look });

export const cone = (
  at: Vec3,
  radius: number,
  height: number,
  color: string,
  look: Look<ConePart> = {},
): ConePart => ({ shape: "cone", at, radius, height, color, ...look });

export const ball = (
  at: Vec3,
  radius: number,
  color: string,
  look: Look<SpherePart> = {},
): SpherePart => ({ shape: "sphere", at, radius, color, ...look });

export const ring = (
  at: Vec3,
  radius: number,
  tube: number,
  color: string,
  look: Look<TorusPart> = {},
): TorusPart => ({ shape: "torus", at, radius, tube, color, ...look });

/** A round pipe through `points` (around `at`: x and z in tiles, y in blocks): a rope, a rail. */
export const tube = (
  at: Vec3,
  points: Vec3[],
  radius: number,
  color: string,
  look: Look<TubePart> = {},
): TubePart => ({ shape: "tube", at, points, radius, color, ...look });

/** Parts drawn twice, mirrored across the group's origin on x, z or both (four times). */
export const mirror = (at: Vec3, axes: ("x" | "z")[], parts: ModelPart[]): GroupPart => ({
  shape: "group",
  at,
  mirror: axes,
  parts,
});

/** `count` copies of parts, each moved by `step` (and turned by `turn`) from the one before. */
export const repeat = (
  at: Vec3,
  count: number,
  step: Vec3,
  parts: ModelPart[],
  turn?: Vec3,
): GroupPart => ({
  shape: "group",
  at,
  repeat: turn ? { count, step, turn } : { count, step },
  parts,
});

export const model = (...parts: ModelPart[]): Model => ({ parts });
