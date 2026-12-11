// The host's lines in 3D, lying on the ground: a grid's cell lines one CSS pixel wide, and the
// areas. With every area showing: each area's line thin and faint, and the areas named once along
// the map's edges, on the ground outside it (rows down the west side, columns along the south side):
// the names lie on the ground, so the lens shrinks the far ones, and they turn about their middles
// to read upright as the view turns. Both fade as the view closes in to a few areas. The area under
// the pointer: a dashed line in the theme's selected colour, and its whole name in a pill that faces
// the camera at the same size at every distance. Lines climb each step of the ground, so they lie
// on its faces too, and bend with the world. They sit with the overlays, so captures leave them out.
// The look's grade would wash their colours out: the lines and names take the colour the grade
// turns into theirs (as the sky does), and the pill is drawn after the grade, over the frame.

import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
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
  areaFade,
  areaSides,
  areasIn,
  drapeLines,
  drapeOptions,
  drawAreaLabel,
  edgeAspect,
  edgeFont,
  edgeInk,
  edgeLabelHeight,
  edgeLabels,
  gridLines,
  groundHeights,
  labelFont,
  labelSize,
  linesOf,
  placeEdgeLabels,
  sameHeights,
  type AreaLook,
  type AreaNames,
  type EdgeLabel,
  type LineColor,
  type MapArea,
} from "@glade/render";
import { bendLine, curved, curvedLine, shared } from "./materials";
import { shown, type PostLook } from "./post";

/** Which of the host's lines show in 3D, and how they look. */
export interface SceneLines {
  /** A grid of the map's space whose cell lines show, with their colour; null for none. */
  grid: { grid: string; color: LineColor } | null;
  /** The areas; null for none. */
  areas: {
    /** Every area of this grid: its faint line, in this colour, and the names along the edges. */
    all: { grid: string; color: LineColor } | null;
    /** The area under the pointer: its line in the theme's colour and its name in a pill. */
    active: MapArea | null;
    names: AreaNames;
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

/** How the view sees the ground at its middle, each frame: for the fade and the edge names. */
export interface LinesView {
  /** 3D units a CSS px covers at the middle of the view. */
  perPx: number;
  /** Which way the view looks along the ground, turned from north (radians, toward the west). */
  yaw: number;
}

/** The areas' dashes on the ground, in world units. */
const DASH = 0.7;
const GAP = 0.45;
/** The labels' pixels per CSS px, so they stay sharp on fine screens. */
const LABEL_DENSITY = 2;
/** An edge name's texture: this many pixels tall, so it stays sharp close in. */
const EDGE_TEXTURE_PX = 96;

/**
 * The pill faces the camera at its size in CSS px, its top left `uOffset` px from its anchor on the
 * ground. It is drawn over everything, so one whose spot is past the world's horizon (the bent
 * ground there faces away from the camera) is hidden: it would show through the near ground.
 */
const LABEL_VERTEX = /* glsl */ `
#include <glade_curve_pars>
uniform vec2 uViewport;
uniform vec2 uSize;
uniform vec2 uOffset;
varying vec2 vUv;
varying float vFade;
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
  vec4 clip = projectionMatrix * viewMatrix * gladeCurve(anchor);
  vFade = clamp(facing(anchor) / 0.05, 0.0, 1.0);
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

/** A name along the map's edge in 3D: its label, its mesh, and the height of the ground it lies on. */
interface EdgeMesh {
  label: EdgeLabel;
  mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  y: number;
}

/** A flat square of side 1 lying on the ground, its texture's top to the north. */
function groundQuad(): PlaneGeometry {
  return new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
}

export class GroundLines {
  /** The lines and the names along the edges: add it to the scene's overlays. */
  readonly group = new Group();
  /** The pill: draw it after the frame and its grade, without clearing (MapScene.render). */
  readonly labels = new Group();
  private lines: SceneLines = { grid: null, areas: null };
  private dirty = { grid: false, faint: false, active: false };
  private host: LinesHost | null = null;
  /** A new host since the last frame: its ground is compared before the next one. */
  private hostChanged = false;
  /** The ground the lines lie on, cell by cell, and its host: laid again only when it changes. */
  private laid: { host: LinesHost; heights: Float32Array } | null = null;
  private readonly resolution = new Vector2(1, 1);
  private readonly viewport = { value: new Vector2(1, 1) };
  private readonly quad = labelQuad();
  private readonly flat = groundQuad();
  private gridLine: LineSegments2 | null = null;
  private faintLine: LineSegments2 | null = null;
  private activeLine: LineSegments2 | null = null;
  private labelMeshes: Mesh[] = [];
  private edges: EdgeMesh[] = [];
  /** How much of the faint lines and the edge names show (areaFade), as of the last frame. */
  private fade = 0;
  private post: PostLook | null = null;
  /** The names along the edges' colour, for what lies round the map (setPost). */
  private ink: LineColor = edgeInk(null);

  /** Show these lines (rebuilt before the next frame, only what changed). */
  set(lines: SceneLines): void {
    const [a, b] = [lines.areas, this.lines.areas];
    if (!sameGrid(lines.grid, this.lines.grid)) this.dirty.grid = true;
    if (!sameAll(a, b)) this.dirty.faint = true;
    if (!sameActive(a, b)) this.dirty.active = true;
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

  /**
   * The look's post (its grade, or its tone curve), which the lines' colours make up for, and the
   * colour of what lies round the map in the flat views ("#rrggbb"; none when nothing does): the
   * names along the edges take an ink that reads on it (edgeInk), dark on a light one.
   */
  setPost(post: PostLook | null, ground: string | null = null): void {
    this.post = post;
    this.ink = edgeInk(ground);
    const { grid, areas } = this.lines;
    if (this.gridLine && grid) this.gridLine.material.color.copy(this.gridColor(grid.color));
    if (this.faintLine && areas?.all) {
      this.faintLine.material.color.copy(this.gridColor(areas.all.color));
    }
    if (this.activeLine && areas) this.activeLine.material.color.copy(shown(areas.look.line, post));
    for (const e of this.edges) e.mesh.material.color.copy(this.edgeColor());
  }

  private gridColor(c: LineColor) {
    return shown(`rgb(${c.color})`, this.post);
  }

  private edgeColor() {
    return shown(`rgb(${this.ink.color})`, this.post);
  }

  /** The edge names' meshes, as laid out at the last frame (for checks). */
  get edgeNames(): readonly { text: string; mesh: Mesh<PlaneGeometry, MeshBasicMaterial> }[] {
    return this.edges.map((e) => ({ text: e.label.text, mesh: e.mesh }));
  }

  /** How much of the faint lines and edge names showed at the last frame (0 to 1). */
  get areaFade(): number {
    return this.fade;
  }

  /**
   * Before each frame: rebuild what changed, fit the lines' widths to the canvas's size, and fade
   * and lay out the faint lines and the edge names for the view.
   */
  update(size: { w: number; h: number }, view?: LinesView): void {
    this.resolution.set(size.w, size.h);
    this.viewport.value.set(size.w, size.h);
    if (this.hostChanged && (this.lines.grid || this.lines.areas)) {
      this.hostChanged = false;
      if (this.groundChanged()) this.dirty = { grid: true, faint: true, active: true };
    }
    if (this.dirty.grid) this.buildGrid();
    if (this.dirty.faint) this.buildFaint();
    if (this.dirty.active) this.buildActive();
    this.dirty = { grid: false, faint: false, active: false };
    this.follow(size, view);
  }

  /** The faint lines' and the edge names' fade, and the names' size, place and turn, for the view. */
  private follow(size: { w: number; h: number }, view?: LinesView): void {
    const all = this.lines.areas?.all;
    const host = this.host;
    if (!all || !host || !view) {
      this.fade = 0;
      return;
    }
    const k = host.scale;
    const area = gridDef(host.space, all.grid).cell[0];
    this.fade = areaFade((view.perPx * size.w) / k / area, host.space.bounds.w / area);
    if (this.faintLine) {
      this.faintLine.visible = this.fade > 0;
      this.faintLine.material.opacity = all.color.alpha * this.fade;
    }
    const labels = this.edges.map((e) => e.label);
    const unit = this.lines.areas?.look.unit ?? 1;
    const h = edgeLabelHeight(host.space, all.grid, labels, view.perPx / k, unit);
    const placed = placeEdgeLabels(host.space, labels, h);
    this.edges.forEach((e, i) => {
      const p = placed[i];
      e.mesh.visible = this.fade > 0;
      e.mesh.position.set(p.x * k, e.y, p.y * k);
      e.mesh.scale.set(p.w * k, 1, p.h * k);
      e.mesh.rotation.y = view.yaw;
      e.mesh.material.opacity = this.ink.alpha * this.fade;
    });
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

  /** Every area's faint line, and the names along the map's edges. */
  private buildFaint(): void {
    this.drop(this.faintLine);
    this.faintLine = null;
    for (const e of this.edges) this.dropEdge(e);
    this.edges = [];
    const { host } = this;
    const a = this.lines.areas;
    if (!host || !a?.all) return;
    const mat = curvedLine(
      new LineMaterial({
        color: this.gridColor(a.all.color),
        opacity: a.all.color.alpha,
        transparent: true,
        depthWrite: false,
        linewidth: AREA_LOOK.faint.lineWidth * a.look.unit,
      }),
      "faint-areas",
    );
    const sides = areaSides(areasIn(host.space, a.all.grid, host.space.bounds));
    this.faintLine = this.lineMesh(drapeLines(sides, host.ground, drapeOf(host)), mat, 5);
    const ctx = document.createElement("canvas").getContext("2d");
    const aspect = (t: string) => (ctx ? edgeAspect(ctx, t, a.look) : 0.8);
    for (const label of edgeLabels(host.space, a.all.grid, a.names, aspect)) {
      this.edges.push(this.edgeName(label, a.look, host));
    }
    waitForFont(edgeFont(a.look, EDGE_TEXTURE_PX), () => (this.dirty.faint = true));
  }

  /** The area under the pointer: its dashed line and its name in a pill. */
  private buildActive(): void {
    this.drop(this.activeLine);
    this.activeLine = null;
    for (const l of this.labelMeshes) this.dropLabel(l);
    this.labelMeshes = [];
    const { host } = this;
    const a = this.lines.areas;
    if (!host || !a?.active) return;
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
    const sides = areaSides([a.active]);
    const line = this.lineMesh(drapeLines(sides, host.ground, drapeOf(host)), mat, 6);
    line.computeLineDistances();
    this.activeLine = line;
    const name = a.names.area(a.active.column, a.active.row);
    this.labelMeshes.push(this.label(a.active, name, a.look, host));
    waitForFont(labelFont(a.look), () => (this.dirty.active = true));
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

  /**
   * A name along the map's edge: its text on a clear square lying on the ground, in the ink for
   * what lies round the map (edgeColor), at the height of the map's edge beside it. Its size,
   * place and turn are the view's (follow).
   */
  private edgeName(label: EdgeLabel, look: AreaLook, host: LinesHost): EdgeMesh {
    const canvas = document.createElement("canvas");
    const h = EDGE_TEXTURE_PX;
    canvas.width = Math.max(1, Math.ceil(label.aspect * h));
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = edgeFont(look, h);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label.text, canvas.width / 2, h / 2);
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    const mat = curved(
      new MeshBasicMaterial({
        map,
        color: this.edgeColor(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
      "edge-names",
    );
    const mesh = new Mesh(this.flat, mat);
    mesh.renderOrder = 6;
    mesh.frustumCulled = false;
    mesh.visible = false;
    const B = host.space.bounds;
    const e = 1e-3;
    const [x, y] = label.edge === "west" ? [B.x + e, label.along] : [label.along, B.y + B.h - e];
    this.group.add(mesh);
    return { label, mesh, y: host.ground(x, y) + drapeOf(host).lift * host.scale };
  }

  /** The area's name: a pill over its top line, near its left corner, facing the camera. */
  private label(area: MapArea, text: string, look: AreaLook, host: LinesHost): Mesh {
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

  private dropEdge(e: EdgeMesh): void {
    this.group.remove(e.mesh);
    e.mesh.material.map?.dispose();
    e.mesh.material.dispose();
  }

  private dropLabel(mesh: Mesh): void {
    this.labels.remove(mesh);
    const mat = mesh.material as ShaderMaterial;
    (mat.uniforms.uMap.value as CanvasTexture).dispose();
    mat.dispose();
  }
}

const sameGrid = (a: SceneLines["grid"], b: SceneLines["grid"]) =>
  a === b ||
  (!!a &&
    !!b &&
    a.grid === b.grid &&
    a.color.color === b.color.color &&
    a.color.alpha === b.color.alpha);

/** Whether two areas' looks and names are the same. */
function sameLook(a: NonNullable<SceneLines["areas"]>, b: NonNullable<SceneLines["areas"]>) {
  const keys = Object.keys(a.look) as (keyof AreaLook)[];
  return a.names === b.names && keys.every((k) => a.look[k] === b.look[k]);
}

/** Whether the faint lines and edge names would be the same. */
function sameAll(a: SceneLines["areas"], b: SceneLines["areas"]): boolean {
  if (a === b) return true;
  if (!a?.all || !b?.all) return !a?.all && !b?.all;
  return sameGrid(a.all, b.all) && sameLook(a, b);
}

/** Whether the area under the pointer would be drawn the same. */
function sameActive(a: SceneLines["areas"], b: SceneLines["areas"]): boolean {
  if (a === b) return true;
  const [x, y] = [a?.active ?? null, b?.active ?? null];
  if (!x || !y) return x === y;
  // Both have an active area, so both have areas.
  if (!a || !b || !sameLook(a, b)) return false;
  return x.column === y.column && x.row === y.row;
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
