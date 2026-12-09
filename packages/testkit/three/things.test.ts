// Things in 3D as the pointer sees them (three/src/things.ts), pure: a thing's triangles and box
// from what its map builds, and both bent and projected as the curvature shader draws them.

import type { InstancesSpec, MeshSpec } from "@glade/render";
import { describe, expect, it } from "vitest";
import {
  boxOf,
  distanceToBox,
  flatRect,
  projectBox,
  projectPoint,
  projectTriangles,
  specBox,
  specTriangles,
  type Projector,
} from "../../three/src/things";

/** A unit triangle as a shape: corners (0,0,0), (1,0,0), (0,1,0). */
const TRI = { position: [0, 0, 0, 1, 0, 0, 0, 1, 0], index: [0, 1, 2] };

/** A matrix that moves by (x, y, z) and scales by s, column by column. */
const placed = (x: number, y: number, z: number, s = 1) => [
  s,
  0,
  0,
  0,
  0,
  s,
  0,
  0,
  0,
  0,
  s,
  0,
  x,
  y,
  z,
  1,
];

const instances = (over: Partial<InstancesSpec>): InstancesSpec => ({
  kind: "instances",
  layer: "things",
  material: "m",
  primitive: "box",
  matrices: [...placed(10, 0, 20), ...placed(0, 5, 0, 2)],
  colors: ["#fff", "#fff"],
  ...over,
});

const mesh: MeshSpec = {
  kind: "mesh",
  layer: "things",
  material: "m",
  arrays: {
    position: new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9]),
    normal: new Float32Array(9),
    index: new Uint32Array([0, 1, 2]),
    attributes: {},
    vertexCount: 3,
  },
};

/**
 * Looking straight down from above, orthographically: world x goes right and z down, a 100 x 100
 * canvas showing x and z from -50 to 50; depth from y = 50 (near, -1) to y = -50 (far, 1).
 */
const topDown = (curve = 0, center: [number, number] = [0, 0]): Projector => ({
  // clip x = x / 50, clip y = -z / 50, clip z = -y / 50, w = 1.
  matrix: [1 / 50, 0, 0, 0, 0, 0, -1 / 50, 0, 0, -1 / 50, 0, 0, 0, 0, 0, 1],
  width: 100,
  height: 100,
  curve,
  center,
});

describe("a thing's triangles and box", () => {
  it("places each instance's shape by its matrix, and keeps meshes as they are", () => {
    const tris = specTriangles([instances({}), mesh], () => TRI);
    expect([...tris]).toEqual([
      ...[10, 0, 20, 11, 0, 20, 10, 1, 20],
      ...[0, 5, 0, 2, 5, 0, 0, 7, 0],
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9],
    ]);
  });

  it("uses an instance spec's own geometry before a primitive, and leaves sprites out", () => {
    const own = instances({
      geometry: { key: "k", arrays: { ...mesh.arrays } },
      matrices: placed(0, 0, 0),
      colors: ["#fff"],
    });
    const sprite = instances({ primitive: "quad" });
    expect([...specTriangles([own, sprite], () => TRI)]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("has a box round every placed shape, without making the triangles", () => {
    const local = [0, 0, 0, 1, 1, 0] as const;
    expect(specBox([instances({})], () => local)).toEqual([0, 0, 0, 11, 7, 20]);
    expect(specBox([instances({}), mesh], () => local)).toEqual([0, 0, 0, 11, 8, 20]);
    expect(specBox([instances({}), mesh], () => local)).toEqual(
      boxOf(specTriangles([instances({}), mesh], () => TRI)),
    );
    expect(specBox([], () => local)).toBeNull();
    expect(boxOf(new Float32Array())).toBeNull();
  });

  it("lays a flat rect as two triangles at a height", () => {
    expect(boxOf(flatRect(1, 2, 3, 5, 0.5))).toEqual([1, 0.5, 2, 3, 0.5, 5]);
    expect(flatRect(1, 2, 3, 5, 0.5)).toHaveLength(18);
  });
});

/** Numbers equal to within a millionth. */
function close(actual: readonly number[] | null, expected: readonly number[]) {
  expect(actual).not.toBeNull();
  expect(actual).toHaveLength(expected.length);
  expected.forEach((v, i) => expect(actual![i]).toBeCloseTo(v, 6));
}

/** A box on the canvas as [x0, y0, x1, y1]. */
const corners = (b: { x0: number; y0: number; x1: number; y1: number } | null) =>
  b && [b.x0, b.y0, b.x1, b.y1];

describe("on the canvas", () => {
  it("projects a point to CSS px and a depth", () => {
    close(projectPoint(topDown(), 0, 0, 0), [50, 50, 0]);
    close(projectPoint(topDown(), 25, 10, -25), [75, 25, -0.2]);
  });

  it("drops a point by the world's bend, as the shader does", () => {
    // 10 from the bend's center, with a curve of 0.1: 10 lower, so 0.2 farther in depth.
    close(projectPoint(topDown(0.1), 10, 0, 0), [60, 50, 0.2]);
    close(projectPoint(topDown(0.1, [10, 0]), 10, 0, 0), [60, 50, 0]);
  });

  it("leaves out a triangle behind the camera, or past its far plane", () => {
    const behind: Projector = { ...topDown(), matrix: Array.from(topDown().matrix).fill(0) };
    expect(projectTriangles(behind, flatRect(0, 0, 1, 1, 0))).toHaveLength(0);
    expect(projectTriangles(topDown(), flatRect(0, 0, 10, 10, 0))).toHaveLength(18);
    expect(projectTriangles(topDown(), flatRect(0, 0, 10, 10, -60))).toHaveLength(0);
  });

  it("boxes a world box on the canvas, its height taken from the least drop to the most", () => {
    const flat = projectBox(topDown(), [0, 0, 0, 10, 4, 20]);
    close(corners(flat), [50, 50, 60, 70]);
    // From the top the bend changes depth only, never the place on the canvas.
    close(corners(projectBox(topDown(0.1), [0, 0, 0, 10, 4, 20])), [50, 50, 60, 70]);
    expect(distanceToBox(flat!, 55, 60)).toBe(0);
    expect(distanceToBox(flat!, 63, 74)).toBeCloseTo(5, 6);
  });
});
