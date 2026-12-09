// Things in 3D as the pointer sees them (docs/planner/behaviour.md, The Pointer): a thing's
// triangles as its map builds it alone (Render3D.buildThing), the box round them, and both bent
// with the world and projected onto the canvas the way the curvature shader draws them, so what
// the planner picks and outlines is what shows. Pure: the camera comes in as one matrix.

import type { InstancesSpec, MeshArrays, MeshSpec } from "@glade/render";

/** Triangles in 3D units, unbent: x, y, z for each corner, nine numbers a triangle. */
export type Triangles = Float32Array;

/** A box in 3D units: [x0, y0, z0, x1, y1, z1]. */
export type Box3 = readonly [number, number, number, number, number, number];

/** A shape's corners and how they join into triangles (an indexed mesh). */
export interface Shape {
  position: ArrayLike<number>;
  index: ArrayLike<number> | null;
}

/**
 * What the canvas shows of the 3D world: the camera's projection times its view (column by column,
 * as three.js keeps it), the canvas's size in CSS px, and the world's bend (y -= d² × curve, d the
 * distance from `center` along the ground).
 */
export interface Projector {
  matrix: ArrayLike<number>;
  width: number;
  height: number;
  curve: number;
  center: readonly [x: number, z: number];
}

/**
 * A thing on screen: its triangles' corners in CSS px from the canvas's top left and their depth
 * (-1 near … 1 far, the canvas's own depth), three numbers a corner, nine a triangle.
 */
export type ScreenTriangles = Float32Array;

/** A box on screen, in CSS px. */
export interface ScreenBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Where `p` goes under a 4 x 4 matrix kept column by column: [x, y, z, w]. */
function apply(
  m: ArrayLike<number>,
  x: number,
  y: number,
  z: number,
): [number, number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
    m[3] * x + m[7] * y + m[11] * z + m[15],
  ];
}

/** The triangles of a shape placed by `matrix` (or as it is), appended to `out`. */
function pushShape(out: number[], shape: Shape, matrix: ArrayLike<number> | null): void {
  const p = shape.position;
  const corner = (i: number) => {
    const [x, y, z] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
    if (!matrix) out.push(x, y, z);
    else {
      const q = apply(matrix, x, y, z);
      out.push(q[0], q[1], q[2]);
    }
  };
  if (shape.index) for (let i = 0; i < shape.index.length; i++) corner(shape.index[i]);
  else for (let i = 0; i < p.length / 3; i++) corner(i);
}

/** A mesh's arrays as a shape. */
const shapeOfArrays = (a: MeshArrays): Shape => ({ position: a.position, index: a.index });

/**
 * The triangles of what a map builds for a thing, in the world, unbent: each mesh as it is, each
 * instance's shape (a unit primitive from `unit`, or the spec's own geometry) placed by its matrix.
 * Sprites (quads a material turns to the camera) are left out: they show no fixed shape.
 */
export function specTriangles(
  specs: readonly (MeshSpec | InstancesSpec)[],
  unit: (primitive: NonNullable<InstancesSpec["primitive"]>) => Shape,
): Triangles {
  const out: number[] = [];
  for (const spec of specs) {
    if (spec.kind === "mesh") {
      if (spec.arrays.vertexCount) pushShape(out, shapeOfArrays(spec.arrays), null);
      continue;
    }
    if (spec.primitive === "quad" && !spec.geometry) continue;
    const shape = spec.geometry
      ? shapeOfArrays(spec.geometry.arrays)
      : spec.primitive
        ? unit(spec.primitive)
        : null;
    if (!shape) continue;
    for (let i = 0; i < spec.colors.length; i++) {
      pushShape(out, shape, spec.matrices.slice(i * 16, i * 16 + 16));
    }
  }
  return Float32Array.from(out);
}

/** The box round the corners of `b` placed by `matrix`. */
function placedBox(b: Box3, matrix: ArrayLike<number>): Box3 {
  const out = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const x of [b[0], b[3]]) {
    for (const y of [b[1], b[4]]) {
      for (const z of [b[2], b[5]]) {
        const q = apply(matrix, x, y, z);
        for (let k = 0; k < 3; k++) {
          out[k] = Math.min(out[k], q[k]);
          out[k + 3] = Math.max(out[k + 3], q[k]);
        }
      }
    }
  }
  return out as unknown as Box3;
}

/** The box round two boxes (either may be none). */
function joinBoxes(a: Box3 | null, b: Box3 | null): Box3 | null {
  if (!a || !b) return a ?? b;
  return [
    Math.min(a[0], b[0]),
    Math.min(a[1], b[1]),
    Math.min(a[2], b[2]),
    Math.max(a[3], b[3]),
    Math.max(a[4], b[4]),
    Math.max(a[5], b[5]),
  ];
}

/** The box round a mesh's corners, or null for none. */
export function arraysBox(a: Pick<MeshArrays, "position">): Box3 | null {
  return boxOf(a.position as Triangles);
}

/**
 * The box round what a map builds for a thing, as specTriangles would place it, without making
 * the triangles: each instance's shape box (`shapeBox`: a unit primitive's, or the spec's own
 * geometry's) placed by its matrix. Sprites are left out, as there.
 */
export function specBox(
  specs: readonly (MeshSpec | InstancesSpec)[],
  shapeBox: (spec: InstancesSpec) => Box3 | null,
): Box3 | null {
  let out: Box3 | null = null;
  for (const spec of specs) {
    if (spec.kind === "mesh") {
      if (spec.arrays.vertexCount) out = joinBoxes(out, arraysBox(spec.arrays));
      continue;
    }
    if (spec.primitive === "quad" && !spec.geometry) continue;
    const local = shapeBox(spec);
    if (!local) continue;
    for (let i = 0; i < spec.colors.length; i++) {
      out = joinBoxes(out, placedBox(local, spec.matrices.slice(i * 16, i * 16 + 16)));
    }
  }
  return out;
}

/** The box round some triangles, or null for none. */
export function boxOf(tris: Triangles): Box3 | null {
  if (tris.length < 9) return null;
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < tris.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      b[k] = Math.min(b[k], tris[i + k]);
      b[k + 3] = Math.max(b[k + 3], tris[i + k]);
    }
  }
  return b as unknown as Box3;
}

/** The two triangles of a flat rectangle at height y (x and z in 3D units). */
export function flatRect(x0: number, z0: number, x1: number, z1: number, y: number): Triangles {
  return Float32Array.from([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1]);
}

/** How far the world's bend drops a point: d² × curve, d its distance from the bend's center. */
function drop(p: Projector, x: number, z: number): number {
  const dx = x - p.center[0];
  const dz = z - p.center[1];
  return (dx * dx + dz * dz) * p.curve;
}

/** A point of the world (unbent) on the canvas: [x px, y px, depth], or null behind the camera. */
export function projectPoint(
  p: Projector,
  x: number,
  y: number,
  z: number,
): [number, number, number] | null {
  const [cx, cy, cz, cw] = apply(p.matrix, x, y - drop(p, x, z), z);
  if (cw <= 1e-9) return null;
  return [((cx / cw + 1) / 2) * p.width, ((1 - cy / cw) / 2) * p.height, cz / cw];
}

/**
 * Triangles of the world on the canvas, bent as the shader bends them: a triangle with a corner
 * behind the camera, or past its near or far plane, is left out.
 */
export function projectTriangles(p: Projector, tris: Triangles): ScreenTriangles {
  const out = new Float32Array(tris.length);
  let n = 0;
  for (let i = 0; i + 8 < tris.length; i += 9) {
    const a = projectPoint(p, tris[i], tris[i + 1], tris[i + 2]);
    const b = projectPoint(p, tris[i + 3], tris[i + 4], tris[i + 5]);
    const c = projectPoint(p, tris[i + 6], tris[i + 7], tris[i + 8]);
    if (!a || !b || !c) continue;
    if ([a[2], b[2], c[2]].some((d) => d < -1 || d > 1)) continue;
    out.set(a, n);
    out.set(b, n + 3);
    out.set(c, n + 6);
    n += 9;
  }
  return out.slice(0, n);
}

/**
 * The box a world box covers on the canvas once bent, or null when any of it is behind the
 * camera. The bend drops the box's middle less than its corners when the bend's center is under
 * it, so its height is taken from the least drop to the most.
 */
export function projectBox(p: Projector, b: Box3): ScreenBox | null {
  const [x0, y0, z0, x1, y1, z1] = b;
  const nx = Math.min(Math.max(p.center[0], x0), x1);
  const nz = Math.min(Math.max(p.center[1], z0), z1);
  const least = drop(p, nx, nz);
  const most = Math.max(drop(p, x0, z0), drop(p, x1, z0), drop(p, x0, z1), drop(p, x1, z1));
  const out = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const x of [x0, x1]) {
    for (const z of [z0, z1]) {
      // The corner's own drop is undone, so each height is the bent one wanted.
      const own = drop(p, x, z);
      for (const y of [y0 - most + own, y1 - least + own]) {
        const q = projectPoint(p, x, y, z);
        if (!q) return null;
        out.x0 = Math.min(out.x0, q[0]);
        out.y0 = Math.min(out.y0, q[1]);
        out.x1 = Math.max(out.x1, q[0]);
        out.y1 = Math.max(out.y1, q[1]);
      }
    }
  }
  return out;
}

/** How far a point is from a box on screen, in px (0 inside it). */
export function distanceToBox(b: ScreenBox, x: number, y: number): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dy = Math.max(b.y0 - y, 0, y - b.y1);
  return Math.hypot(dx, dy);
}
