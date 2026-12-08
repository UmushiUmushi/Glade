// The host's lines in 3D, lying on the ground: a grid's cell lines one CSS pixel wide, and areas
// as dashed lines in the theme's selected colour with their labels, which face the camera at the
// same size at every distance. Lines climb each step of the ground, so they lie on its faces too, and
// bend with the world. They sit with the overlays, so captures leave them out. The look's grade
// would wash their colours out: the lines take the colour the grade turns into theirs (as the sky
// does), and the labels are drawn after the grade, over the finished frame.

import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
} from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";
import { gridDef, type Space } from "@glade/core";
import {
  AREA_LOOK,
  FULL_CELL_PX,
  MIN_CELL_PX,
  areaSides,
  drapeLines,
  drapeOptions,
  drawAreaLabel,
  gridLines,
  groundHeights,
  labelFont,
  labelSize,
  linesOf,
  sameHeights,
  type AreaLook,
  type LineColor,
  type MapArea,
} from "@glade/render";
import { bendLine, curvedLine, shared } from "./materials";
import { shown, type PostLook } from "./post";

/** Which of the host's lines show in 3D, and how they look. */
export interface SceneLines {
  /** A grid of the map's space whose cell lines show, with their colour; null for none. */
  grid: { grid: string; color: LineColor } | null;
  /** Areas with their lines and labels; null for none. */
  areas: {
    list: readonly MapArea[];
    label: (column: number, row: number) => string;
    look: AreaLook;
  } | null;
}

/** What the lines are laid on: the map's space, its finest grid, its ground and its 3D scale. */
export interface LinesHost {
  space: Space;
  fine: string;
  /** 3D height at a world point. */
  ground: (x: number, y: number) => number;
  scale: number;
}

/** The areas' dashes on the ground, in world units. */
const DASH = 0.7;
const GAP = 0.45;
/** The labels' pixels per CSS px, so they stay sharp on fine screens. */
const LABEL_DENSITY = 2;

/**
 * A label faces the camera at its size in CSS px, its top left `uOffset` px from its anchor on the
 * ground. It shows only with room for it: where the labels of the areas next to it (east, south
 * and both diagonals, `uStep` 3D units away) would not cover it on screen. So far labels, squeezed
 * by distance or the world's curve, don't pile up; it fades in over the last tenth of the room.
 * Labels are drawn over everything, so one whose spot is past the world's horizon (the bent ground
 * there faces away from the camera) is hidden: it would show through the near ground.
 */
const LABEL_VERTEX = /* glsl */ `
#include <glade_curve_pars>
uniform vec2 uViewport;
uniform vec2 uSize;
uniform vec2 uOffset;
uniform float uStep;
varying vec2 vUv;
varying float vFade;
vec4 clipOf(vec4 world) {
  return projectionMatrix * viewMatrix * gladeCurve(world);
}
/** How far apart this label and the next area's are, in label sizes (1 is just touching). */
float roomTo(vec4 anchor, vec2 at, vec2 step) {
  vec4 c = clipOf(anchor + vec4(step.x * uStep, 0.0, step.y * uStep, 0.0));
  if (c.w <= 0.0) return 1e3;
  vec2 d = (c.xy / c.w - at) * 0.5 * uViewport;
  return max(abs(d.x) / uSize.x, abs(d.y) / uSize.y);
}
/** How much the bent ground at a point faces the camera: below 0 it is past the horizon. */
float facing(vec4 world) {
  vec2 d = world.xz - uCurveCenter;
  vec3 up = normalize(vec3(2.0 * uCurve * d.x, 1.0, 2.0 * uCurve * d.y));
  bool perspective = projectionMatrix[2][3] == -1.0;
  vec3 toCamera = perspective
    ? cameraPosition - gladeCurve(world).xyz
    : vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  return dot(up, normalize(toCamera));
}
void main() {
  vUv = uv;
  vec4 anchor = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec4 clip = clipOf(anchor);
  vec2 at = clip.xy / max(clip.w, 1e-4);
  float room = min(
    min(roomTo(anchor, at, vec2(1.0, 0.0)), roomTo(anchor, at, vec2(0.0, 1.0))),
    min(roomTo(anchor, at, vec2(1.0, 1.0)), roomTo(anchor, at, vec2(1.0, -1.0)))
  );
  vFade = min(clamp((room - 0.9) / 0.1, 0.0, 1.0), clamp(facing(anchor) / 0.05, 0.0, 1.0));
  vec2 px = uOffset + position.xy * uSize;
  clip.xy += vec2(px.x, -px.y) / uViewport * 2.0 * clip.w;
  gl_Position = clip.w > 0.0 && vFade > 0.0 ? clip : vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const LABEL_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
varying vec2 vUv;
varying float vFade;
void main() {
  vec4 c = texture2D(uMap, vUv);
  if (c.a * vFade < 0.01) discard;
  gl_FragColor = vec4(c.rgb, c.a * vFade);
  #include <colorspace_fragment>
}
`;

/**
 * Grid lines fade as their cells get small on screen, as in the plan: each end of a piece works out
 * how many CSS px a cell is wide at its depth.
 */
const FADE_VERTEX: [string, string] = [
  "vec4 clipEnd = projectionMatrix * end;",
  `vec4 clipEnd = projectionMatrix * end;
  float cellW = max( position.y < 0.5 ? clipStart.w : clipEnd.w, 1e-4 );
  float cellPx = uCell * projectionMatrix[ 1 ][ 1 ] * resolution.y * 0.5 / cellW;
  vFade = cellPx < uMinPx ? 0.0 : min( 1.0, cellPx / uFullPx );`,
];
const FADE_FRAGMENT: [string, string] = [
  "gl_FragColor = vec4( diffuseColor.rgb, alpha );",
  "if ( vFade <= 0.0 ) discard;\n  gl_FragColor = vec4( diffuseColor.rgb, alpha * vFade );",
];

/** A line material for a grid whose cells are `cell` 3D units: bent with the world, and fading. */
function fadingGrid(m: LineMaterial, cell: number): LineMaterial {
  m.onBeforeCompile = (s) => {
    bendLine(s);
    s.uniforms.uCell = { value: cell };
    s.uniforms.uMinPx = { value: MIN_CELL_PX };
    s.uniforms.uFullPx = { value: FULL_CELL_PX };
    for (const [from, to, where] of [
      [...FADE_VERTEX, "vertex"],
      [...FADE_FRAGMENT, "fragment"],
    ] as const) {
      const key = where === "vertex" ? "vertexShader" : "fragmentShader";
      if (!s[key].includes(from)) throw new Error("three's line shader changed: can't fade it");
      s[key] = s[key].replace(from, to);
    }
    s.vertexShader =
      "uniform float uCell;\nuniform float uMinPx;\nuniform float uFullPx;\nvarying float vFade;\n" +
      s.vertexShader;
    s.fragmentShader = "varying float vFade;\n" + s.fragmentShader;
  };
  m.customProgramCacheKey = () => "glade-grid-line";
  return m;
}

/** A unit square, x right and y down from its top left, for a label's pill. */
function labelQuad(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3),
  );
  g.setAttribute("uv", new BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

/** How lines lie on this host's ground. */
const drapeOf = (host: LinesHost) => drapeOptions(host.space, host.fine, host.scale);

export class GroundLines {
  /** The lines: add it to the scene's overlays. */
  readonly group = new Group();
  /** The labels: draw it after the frame and its grade, without clearing (MapScene.render). */
  readonly labels = new Group();
  private lines: SceneLines = { grid: null, areas: null };
  private dirty = { grid: false, areas: false };
  private host: LinesHost | null = null;
  /** A new host since the last frame: its ground is compared before the next one. */
  private hostChanged = false;
  /** The ground the lines lie on, cell by cell, and its host: laid again only when it changes. */
  private laid: { host: LinesHost; heights: Float32Array } | null = null;
  private readonly resolution = new Vector2(1, 1);
  private readonly viewport = { value: new Vector2(1, 1) };
  private readonly quad = labelQuad();
  private gridLine: LineSegments2 | null = null;
  private areaLine: LineSegments2 | null = null;
  private labelMeshes: Mesh[] = [];
  private post: PostLook | null = null;

  /** Show these lines (rebuilt before the next frame, only what changed). */
  set(lines: SceneLines): void {
    if (!sameGrid(lines.grid, this.lines.grid)) this.dirty.grid = true;
    if (!sameAreas(lines.areas, this.lines.areas)) this.dirty.areas = true;
    this.lines = lines;
  }

  /**
   * A new document or look. Before the next frame, while lines show, its ground is compared with
   * the one they lie on (a few ms for a big map), and they are laid again only if it changed
   * (tens of ms for a big map's grid).
   */
  setHost(host: LinesHost | null): void {
    this.host = host;
    this.hostChanged = true;
  }

  /** Whether the host's ground differs from the one the lines lie on; it is theirs from now. */
  private groundChanged(): boolean {
    const { host, laid } = this;
    if (!host) {
      this.laid = null;
      return true;
    }
    const heights = groundHeights(host.space, host.fine, host.ground);
    const same =
      !!laid &&
      laid.host.space === host.space &&
      laid.host.fine === host.fine &&
      laid.host.scale === host.scale &&
      sameHeights(laid.heights, heights);
    this.laid = { host, heights };
    return !same;
  }

  /** The look's post (its grade, or its tone curve): the lines' colours make up for it. */
  setPost(post: PostLook | null): void {
    this.post = post;
    const { grid, areas } = this.lines;
    if (this.gridLine && grid) this.gridLine.material.color.copy(this.gridColor(grid.color));
    if (this.areaLine && areas) this.areaLine.material.color.copy(shown(areas.look.line, post));
  }

  private gridColor(c: LineColor) {
    return shown(`rgb(${c.color})`, this.post);
  }

  /** Before each frame: rebuild what changed, and fit the lines' widths to the canvas's size. */
  update(size: { w: number; h: number }): void {
    this.resolution.set(size.w, size.h);
    this.viewport.value.set(size.w, size.h);
    if (this.hostChanged && (this.lines.grid || this.lines.areas)) {
      this.hostChanged = false;
      if (this.groundChanged()) this.dirty = { grid: true, areas: true };
    }
    if (this.dirty.grid) this.buildGrid();
    if (this.dirty.areas) this.buildAreas();
    this.dirty = { grid: false, areas: false };
  }

  private buildGrid(): void {
    this.drop(this.gridLine);
    this.gridLine = null;
    const { host } = this;
    const g = this.lines.grid;
    if (!host || !g) return;
    const lines = linesOf(gridLines(host.space, g.grid, host.space.bounds));
    const mat = fadingGrid(
      new LineMaterial({
        color: this.gridColor(g.color),
        opacity: g.color.alpha,
        transparent: true,
        depthWrite: false,
        linewidth: 1,
      }),
      Math.min(...gridDef(host.space, g.grid).cell) * host.scale,
    );
    this.gridLine = this.lineMesh(drapeLines(lines, host.ground, drapeOf(host)), mat, 5);
  }

  private buildAreas(): void {
    this.drop(this.areaLine);
    this.areaLine = null;
    for (const l of this.labelMeshes) this.dropLabel(l);
    this.labelMeshes = [];
    const { host } = this;
    const a = this.lines.areas;
    if (!host || !a) return;
    const A = AREA_LOOK;
    const mat = curvedLine(
      new LineMaterial({
        color: shown(a.look.line, this.post),
        opacity: A.lineAlpha,
        transparent: true,
        depthWrite: false,
        linewidth: A.lineWidth * a.look.unit,
        dashed: true,
        dashSize: DASH * host.scale,
        gapSize: GAP * host.scale,
      }),
      "areas",
    );
    const line = this.lineMesh(drapeLines(areaSides(a.list), host.ground, drapeOf(host)), mat, 6);
    line.computeLineDistances();
    this.areaLine = line;
    for (const area of a.list) this.labelMeshes.push(this.label(area, a.label, a.look, host));
    waitForFont(labelFont(a.look), () => (this.dirty.areas = true));
  }

  /** A line mesh of segments, drawn after the map. */
  private lineMesh(segments: Float32Array, mat: LineMaterial, order: number): LineSegments2 {
    // The canvas's size, shared: every line follows a resize.
    mat.uniforms.resolution.value = this.resolution;
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(segments);
    const line = new LineSegments2(geometry, mat);
    line.renderOrder = order;
    line.frustumCulled = false;
    this.group.add(line);
    return line;
  }

  /** An area's label: a pill over its top line, near its left corner, facing the camera. */
  private label(area: MapArea, name: AreaLabelFn, look: AreaLook, host: LinesHost): Mesh {
    const text = name(area.column, area.row);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const size = ctx ? labelSize(ctx, text, look) : { w: 1, h: 1 };
    canvas.width = Math.ceil(size.w * LABEL_DENSITY);
    canvas.height = Math.ceil(size.h * LABEL_DENSITY);
    if (ctx) {
      ctx.scale(LABEL_DENSITY, LABEL_DENSITY);
      drawAreaLabel(ctx, text, 0, 0, look);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const L = AREA_LOOK.label;
    const mat = new ShaderMaterial({
      vertexShader: LABEL_VERTEX,
      fragmentShader: LABEL_FRAGMENT,
      uniforms: {
        uMap: { value: map },
        uSize: { value: new Vector2(size.w, size.h) },
        uOffset: { value: new Vector2(L.left * look.unit, L.top * look.unit) },
        uStep: { value: Math.max(area.box.w, area.box.h) * host.scale },
        uViewport: this.viewport,
        uCurve: shared.uCurve,
        uCurveCenter: shared.uCurveCenter,
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(this.quad, mat);
    const { x, y } = area.box;
    // On the ground, as the lines lie.
    const lift = drapeOf(host).lift * host.scale;
    mesh.position.set(x * host.scale, host.ground(x + 1e-4, y + 1e-4) + lift, y * host.scale);
    mesh.renderOrder = 7;
    mesh.frustumCulled = false;
    this.labels.add(mesh);
    return mesh;
  }

  private drop(line: LineSegments2 | null): void {
    if (!line) return;
    this.group.remove(line);
    line.geometry.dispose();
    line.material.dispose();
  }

  private dropLabel(mesh: Mesh): void {
    this.labels.remove(mesh);
    const mat = mesh.material as ShaderMaterial;
    (mat.uniforms.uMap.value as CanvasTexture).dispose();
    mat.dispose();
  }
}

type AreaLabelFn = (column: number, row: number) => string;

const sameGrid = (a: SceneLines["grid"], b: SceneLines["grid"]) =>
  a === b ||
  (!!a &&
    !!b &&
    a.grid === b.grid &&
    a.color.color === b.color.color &&
    a.color.alpha === b.color.alpha);

function sameAreas(a: SceneLines["areas"], b: SceneLines["areas"]): boolean {
  if (a === b) return true;
  if (!a || !b || a.label !== b.label || a.list.length !== b.list.length) return false;
  const keys = Object.keys(a.look) as (keyof AreaLook)[];
  if (keys.some((k) => a.look[k] !== b.look[k])) return false;
  return a.list.every((x, i) => x.column === b.list[i].column && x.row === b.list[i].row);
}

/** Fonts asked for already: each is waited for once. */
const asked = new Set<string>();

/** Calls `ready` once the labels' font has loaded, when it hasn't yet. */
function waitForFont(font: string, ready: () => void): void {
  const fonts = typeof document !== "undefined" ? document.fonts : undefined;
  if (!fonts || asked.has(font) || fonts.check(font)) return;
  asked.add(font);
  fonts.load(font).then(ready, () => {});
}
