// A model's picture on a 2D canvas, with no 3D engine: an item card's picture in the planner's
// drawer. The model's triangles (modelMesh) are seen from above and to one side, as the Iso view
// sees the map, lit from above, faces turned away left out and the rest painted from the farthest
// to the nearest. A soft shadow under it stands it on the ground. Glowing parts keep their own
// colour, glass is see-through. The picture fills the canvas, less a margin, centred.

import type { ModelMesh } from "./model-geometry";
import type { Finish } from "./models";

/** What of a 2D canvas the painter uses: a CanvasRenderingContext2D, or one of an OffscreenCanvas. */
export interface PaintTarget {
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  lineJoin: CanvasLineJoin;
  globalAlpha: number;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  fill(): void;
  stroke(): void;
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    start: number,
    end: number,
  ): void;
}

export interface PaintOptions {
  /** The view's turn round the model, degrees: 45 looks from the front (south) and the east. */
  yaw?: number;
  /** How far the view looks down, degrees (0 level, 90 straight down). */
  pitch?: number;
  /** Space left round the model, as a share of the picture's shorter side. */
  margin?: number;
  /** A soft shadow on the ground under the model. */
  shadow?: boolean;
}

/** One triangle to paint, in picture space. */
interface Flat {
  x: [number, number, number];
  y: [number, number, number];
  depth: number;
  color: string;
  alpha: number;
}

const DEFAULTS = { yaw: 45, pitch: 30, margin: 0.1, shadow: true };

/** Light from above, a little from the left of the view and from in front of it. */
const AMBIENT = 0.62;
const DIFFUSE = 0.42;
const GLASS_ALPHA = 0.55;
const SHADOW = "rgba(61, 54, 50, 0.16)";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const css = (r: number, g: number, b: number) =>
  `rgb(${Math.round(clamp01(r) * 255)}, ${Math.round(clamp01(g) * 255)}, ${Math.round(clamp01(b) * 255)})`;

/** The view's axes in model space: right, up and towards the viewer. */
function viewAxes(yawDeg: number, pitchDeg: number) {
  const y = (yawDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  const toViewer = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const right = [Math.cos(y), 0, -Math.sin(y)];
  const up = [-Math.sin(y) * Math.sin(p), Math.cos(p), -Math.cos(y) * Math.sin(p)];
  return { right, up, toViewer };
}

const dot = (a: number[], x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;

function normalize(v: number[]): number[] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/**
 * Paints `mesh` on `ctx`, `width` by `height` pixels, over what is there. Returns how many
 * triangles it painted (the ones that face the view); 0 for an empty model.
 */
export function paintModel(
  ctx: PaintTarget,
  mesh: ModelMesh,
  width: number,
  height: number,
  options: PaintOptions = {},
): number {
  const o = { ...DEFAULTS, ...options };
  const { right, up, toViewer } = viewAxes(o.yaw, o.pitch);
  const light = normalize(
    [0, 1, 0].map((upward, i) => upward - 0.45 * right[i] + 0.35 * toViewer[i]),
  );

  const flats: Flat[] = [];
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  let [gx0, gx1, gz0, gz1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [finish, m] of Object.entries(mesh.meshes) as [
    Finish,
    ModelMesh["meshes"]["matte"],
  ][]) {
    if (!m) continue;
    const { position: p, normal: n, index } = m;
    const color = m.attributes.color.array;
    // Every vertex in picture space (y down), with its depth towards the viewer.
    const sx = new Float32Array(m.vertexCount);
    const sy = new Float32Array(m.vertexCount);
    const sd = new Float32Array(m.vertexCount);
    for (let v = 0; v < m.vertexCount; v++) {
      const [px, py, pz] = [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]];
      sx[v] = dot(right, px, py, pz);
      sy[v] = -dot(up, px, py, pz);
      sd[v] = dot(toViewer, px, py, pz);
      x0 = Math.min(x0, sx[v]);
      x1 = Math.max(x1, sx[v]);
      y0 = Math.min(y0, sy[v]);
      y1 = Math.max(y1, sy[v]);
      gx0 = Math.min(gx0, px);
      gx1 = Math.max(gx1, px);
      gz0 = Math.min(gz0, pz);
      gz1 = Math.max(gz1, pz);
    }
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      // The face's normal: its corners' (outward, whatever the winding) put together.
      const nx = n[a * 3] + n[b * 3] + n[c * 3];
      const ny = n[a * 3 + 1] + n[b * 3 + 1] + n[c * 3 + 1];
      const nz = n[a * 3 + 2] + n[b * 3 + 2] + n[c * 3 + 2];
      const len = Math.hypot(nx, ny, nz) || 1;
      if (dot(toViewer, nx, ny, nz) / len <= 0.001) continue;
      const lit =
        finish === "glow" ? 1 : AMBIENT + DIFFUSE * Math.max(0, dot(light, nx, ny, nz) / len);
      flats.push({
        x: [sx[a], sx[b], sx[c]],
        y: [sy[a], sy[b], sy[c]],
        depth: (sd[a] + sd[b] + sd[c]) / 3,
        color: css(color[a * 3] * lit, color[a * 3 + 1] * lit, color[a * 3 + 2] * lit),
        alpha: finish === "glass" ? GLASS_ALPHA : 1,
      });
    }
  }
  if (!flats.length) return 0;

  // Fit the model, and its shadow, into the picture less the margin, centred.
  const shadow = o.shadow ? groundShadow(right, up, gx0, gx1, gz0, gz1) : null;
  if (shadow) {
    x0 = Math.min(x0, shadow.cx - shadow.rx);
    x1 = Math.max(x1, shadow.cx + shadow.rx);
    y1 = Math.max(y1, shadow.cy + shadow.ry);
  }
  const pad = o.margin * Math.min(width, height);
  const scale = Math.min((width - 2 * pad) / (x1 - x0 || 1), (height - 2 * pad) / (y1 - y0 || 1));
  const ox = width / 2 - ((x0 + x1) / 2) * scale;
  const oy = height / 2 - ((y0 + y1) / 2) * scale;

  ctx.lineJoin = "round";
  if (shadow) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = SHADOW;
    ctx.beginPath();
    ctx.ellipse(
      ox + shadow.cx * scale,
      oy + shadow.cy * scale,
      shadow.rx * scale,
      shadow.ry * scale,
      0,
      0,
      2 * Math.PI,
    );
    ctx.fill();
  }

  flats.sort((a, b) => a.depth - b.depth);
  // A thin edge in the face's own colour hides the hairline seams between neighbouring faces.
  ctx.lineWidth = Math.max(0.5, Math.min(width, height) / 200);
  for (const f of flats) {
    ctx.globalAlpha = f.alpha;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.moveTo(ox + f.x[0] * scale, oy + f.y[0] * scale);
    ctx.lineTo(ox + f.x[1] * scale, oy + f.y[1] * scale);
    ctx.lineTo(ox + f.x[2] * scale, oy + f.y[2] * scale);
    ctx.closePath();
    ctx.fill();
    if (f.alpha === 1) {
      ctx.strokeStyle = f.color;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return flats.length;
}

/**
 * The shadow under a model whose ground plan spans x0..x1 and z0..z1: an ellipse round that
 * plan's middle on the ground (y = 0), in picture space.
 */
function groundShadow(
  right: number[],
  up: number[],
  x0: number,
  x1: number,
  z0: number,
  z1: number,
) {
  const corners = [
    [x0, z0],
    [x1, z0],
    [x0, z1],
    [x1, z1],
  ].map(([x, z]) => [dot(right, x, 0, z), -dot(up, x, 0, z)]);
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const [ax, bx, ay, by] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return {
    cx: (ax + bx) / 2,
    cy: (ay + by) / 2,
    rx: ((bx - ax) / 2) * 0.85,
    ry: ((by - ay) / 2) * 0.85,
  };
}
