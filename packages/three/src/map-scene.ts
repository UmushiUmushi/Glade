// A map in three.js: give it a canvas, a map (bound to a catalog), a document and a look, and it
// runs the map's render formula. The map builds geometry per chunk (its scene view) as typed arrays
// and instanced primitives, and gives its materials as specs; this turns them into three.js
// objects, rebuilds only the chunks a change touched, and draws them on a stage with the look's
// sky, light, fog, curvature and post-processing. No UI: apps add their own overlays to
// `overlays`, and drive the cameras and input themselves. It lays the host's lines on the ground
// when asked (a grid's cell lines and areas, setLines), with the overlays; the pill naming the area
// under the pointer is drawn over the finished frame. For the planner's Pointer it shows where things are on the canvas
// (thingShapes): each thing's triangles as the map builds it alone, bent and projected as drawn,
// and whether a point of one is in front of the ground there (inFront).

import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshToonMaterial,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from "three";
import { rectToWorld, type Bound, type Doc, type Entity } from "@glade/core";
import type {
  InstancesSpec,
  Look,
  MeshSpec,
  Primitive,
  Render3D,
  RenderableMap,
  RenderRequest,
} from "@glade/render";
import { capture, type CaptureHost } from "./capture";
import { geometryOf, unitGeometry } from "./geometry";
import { GroundLines, type LinesView, type SceneLines } from "./ground-lines";
import { lit, MaterialSet, shared, texturesReady } from "./materials";
import { rayBentGround, rayPlaneY, type V3 } from "./pick";
import { Stage } from "./stage";
import { setSurround, surroundHex } from "./light";
import {
  arraysBox,
  boxOf,
  distanceToBox,
  flatRect,
  projectBox,
  projectPoint,
  projectTriangles,
  specBox,
  specTriangles,
  type Box3,
  type Projector,
  type ScreenTriangles,
  type Shape,
  type Triangles,
} from "./things";

/** How to draw a look: flat colors or shaded, and whether the world curves. */
export interface LookOptions {
  flat: boolean;
  curvature: boolean;
}

/**
 * The see-through copy that placing or a drag carries: things of entity layers, each standing
 * where its own fields put it, in their own colours, or all in `tint` (where they can't stand).
 * White, they keep their colours.
 */
export interface SceneGhost {
  things: readonly { layer: string; thing: Entity }[];
  tint: string;
}

/** How much of the copy placing carries shows: the rest of the map shows through it. */
export const GHOST_OPACITY = 0.6;
/** The copy where it can't stand shows a little more: its colour is the warning. */
const GHOST_TINTED_OPACITY = 0.75;
/** How the copy is drawn: see-through, and in front of a thing in its very place. */
const GHOST_DRAW = {
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -8,
};

/** A thing a document holds, by its entity layer: what the planner's Pointer picks. */
export interface SceneThing {
  layer: string;
  thing: Entity;
}

/** How many things keep their triangles between picks (the rest keep only their box). */
const KEPT_SHAPES = 48;

/** For a capture: the look for a preset, season or time, and how to put the live look back. */
export interface CaptureLooks {
  lookFor(preset?: string, season?: string, time?: number): Look;
  restore(): void;
}

export class MapScene {
  readonly stage: Stage;
  /**
   * Drawn over the map and left out of captures unless asked for: the map's own overlay meshes
   * (MeshSpec.overlay) and anything an app adds (selection, hover, violations).
   */
  readonly overlays = new Group();
  /** How long the last rebuild took, and how many chunks it built. */
  lastBuild = { ms: 0, chunks: 0 };

  map: Bound<RenderableMap> | null = null;
  doc: Doc | null = null;
  look: Look | null = null;
  /** The map's ground height at a world point, in 3D units, for the current doc and look. */
  ground: ((x: number, y: number) => number) | null = null;

  private r3: Render3D | null = null;
  private readonly mats = new MaterialSet();
  private readonly primitives = new Map<Primitive, BufferGeometry>();
  /** The map's own instanced geometries by key, with how many meshes use each. */
  private readonly owned = new Map<string, { geometry: BufferGeometry; users: number }>();
  private readonly ownedKeys = new Map<Object3D, string>();
  /** One group per layer toggle ("" = always shown), and one for the map's overlay meshes. */
  private readonly layerGroups = new Map<string, Group>();
  private readonly overlayGroups = new Map<string, Group>();
  private readonly mapOverlays = new Group();
  private readonly chunks = new Map<string, Object3D[]>();
  private readonly pickables = new Set<Object3D>();
  private layers: Record<string, boolean> = {};
  private options: LookOptions = { flat: false, curvature: true };
  private floor: number | null = null;
  private geomKey = "";
  private built: Doc | null = null;
  private readonly ray = new Raycaster();
  private readonly lines = new GroundLines();
  /** The areas' labels, drawn over the finished frame. */
  private readonly labelScene = new Scene();
  /** The copy placing carries, with the overlays: never picked, left out of captures. */
  private readonly ghostGroup = new Group();
  private ghost: SceneGhost | null = null;
  // Pulled a little toward the camera: over a thing just like it, the copy shows on top.
  private readonly ghostMaterial = lit(
    new MeshToonMaterial({ ...GHOST_DRAW, opacity: GHOST_OPACITY }),
    "ghost",
  );
  /** Where it can't stand: all in the tint, glowing with it, so it reads red in any light. */
  private readonly ghostTinted = lit(
    new MeshToonMaterial({ ...GHOST_DRAW, opacity: GHOST_TINTED_OPACITY, emissiveIntensity: 0.55 }),
    "ghost-tinted",
  );

  /** Each thing's box in the world, and the triangles of the things picked or outlined lately. */
  private thingBoxes = new WeakMap<Entity, Box3 | null>();
  private readonly thingTris = new Map<Entity, Triangles>();
  private readonly shapeBoxes = new Map<string, Box3 | null>();

  constructor(readonly canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.stage.ground = (x, z) => this.groundAt(x, z);
    this.stage.renderer.localClippingEnabled = false;
    this.overlays.add(this.mapOverlays);
    this.overlays.add(this.lines.group);
    this.overlays.add(this.ghostGroup);
    this.stage.scene.add(this.overlays);
    this.labelScene.add(this.lines.labels);
  }

  /** The host's lines on the ground: a grid's cell lines, and areas with their labels. */
  setLines(lines: SceneLines): void {
    this.lines.set(lines);
  }

  /**
   * The see-through copy that placing or a drag carries, or null for none: each thing as the map
   * builds it alone (Render3D.buildThing), on the ground of the document shown, see-through and
   * tinted. It follows the document and the look. A map that can't build one thing shows none.
   */
  setGhost(ghost: SceneGhost | null): void {
    const now = this.ghost;
    const same =
      now === ghost ||
      (!!now &&
        !!ghost &&
        now.tint === ghost.tint &&
        now.things.length === ghost.things.length &&
        now.things.every(
          (t, i) => t.layer === ghost.things[i].layer && t.thing === ghost.things[i].thing,
        ));
    this.ghost = ghost;
    if (!same) this.buildGhost();
  }

  /** How many meshes the copy placing or a drag carries is made of now (0: none shows). */
  ghostParts(): number {
    return this.ghostGroup.children.length;
  }

  /**
   * Shows a map. Another map starts over; the same map with another catalog rebuilds every chunk,
   * since any may draw from it (path colors, items).
   */
  setMap(map: Bound<RenderableMap>): void {
    const prev = this.map;
    this.map = map;
    if (prev && prev.game === map.game && prev.id === map.id) {
      if (map.catalog !== prev.catalog) this.built = null;
    } else {
      for (const id of [...this.chunks.keys()]) this.dropChunk(id);
      if (!map.views.scene) throw new Error(`${map.game}/${map.id} has no 3D view`);
      this.r3 = map.views.scene;
      this.built = null;
      this.geomKey = "";
      this.applyFloor();
    }
    this.rebuild();
  }

  /** Shows a document of the map, rebuilding only the chunks it changed. Returns their ids. */
  setDoc(doc: Doc): string[] {
    this.doc = doc;
    return this.rebuild();
  }

  /** Draws with a look; rebuilds every chunk when its geometry or a material program changed. */
  setLook(look: Look, options: LookOptions): void {
    this.look = look;
    this.options = options;
    const programs = this.applyLook(look, options);
    const key = this.r3?.geometryKey(look) ?? "";
    if (programs || key !== this.geomKey) {
      this.geomKey = key;
      this.built = null;
    }
    this.rebuild();
  }

  /** Shows and hides the map's layers (and their materials, which may depend on them). */
  setLayers(layers: Record<string, boolean>): void {
    this.layers = layers;
    for (const [layer, g] of this.layerGroups) g.visible = this.shown(layer);
    for (const [layer, g] of this.overlayGroups) g.visible = this.shown(layer);
    if (this.look) this.applyMaterials(this.look, this.options.flat);
  }

  /** Clips everything above a floor (maps with floors), or nothing (null). */
  setFloor(floor: number | null): void {
    this.floor = floor;
    this.applyFloor();
  }

  /** World point under a screen point (pickable meshes only), with the hit's 3D height. */
  pick(clientX: number, clientY: number): { p: { x: number; y: number }; y: number } | null {
    return this.hitBy(this.castAt(clientX, clientY));
  }

  /**
   * World point on the map under a canvas point (CSS px from its top left), or null: on the
   * ground as it is drawn, bent by the world's curvature, so what follows the pointer stays under
   * it away from the middle of the view too.
   */
  pickAt(x: number, y: number): { x: number; y: number } | null {
    const size = this.stage.renderer.getSize(new Vector2());
    this.stage.aim(this.ray, (x / size.x) * 2 - 1, -(y / size.y) * 2 + 1);
    const hit = this.hitBy(this.ray);
    const curve = shared.uCurve.value;
    if (!hit || !curve || !this.map || !this.r3) return hit?.p ?? null;
    // The meshes are picked unbent: from there, find the ground where the bent picture shows it.
    const { origin, direction } = this.ray.ray;
    const c = shared.uCurveCenter.value;
    const groundAt = this.ground ? (gx: number, gz: number) => this.groundAt(gx, gz) : () => hit.y;
    const bent = rayBentGround(
      origin.toArray() as V3,
      direction.toArray() as V3,
      hit.y,
      [c.x, c.y],
      curve,
      groundAt,
    );
    if (!bent) return null;
    const B = this.map.space.bounds;
    const p = { x: bent[0] / this.r3.scale, y: bent[2] / this.r3.scale };
    const inside = p.x >= B.x && p.y >= B.y && p.x < B.x + B.w && p.y < B.y + B.h;
    return inside ? p : null;
  }

  /** What a ray hits first among the pickable meshes, as a world point and a 3D height. */
  private hitBy(ray: Raycaster): { p: { x: number; y: number }; y: number } | null {
    if (!this.map || !this.r3) return null;
    const hit = ray.intersectObjects([...this.pickables], false)[0];
    if (!hit || !hit.face) return null;
    const n = hit.face.normal;
    const w = this.r3.pick(
      { point: [hit.point.x, hit.point.y, hit.point.z], normal: [n.x, n.y, n.z] },
      this.map,
    );
    return { p: { x: w.x, y: w.y }, y: hit.point.y };
  }

  /** World point on the horizontal plane at 3D height y under a screen point, on the map. */
  pickPlane(clientX: number, clientY: number, y: number): { x: number; y: number } | null {
    if (!this.map || !this.r3) return null;
    const r = this.castAt(clientX, clientY).ray;
    const p = rayPlaneY(
      [r.origin.x, r.origin.y, r.origin.z],
      [r.direction.x, r.direction.y, r.direction.z],
      y,
    ) as V3 | null;
    if (!p) return null;
    const B = this.map.space.bounds;
    const clamp = (v: number, lo: number, len: number) =>
      Math.min(lo + len - 1e-6, Math.max(lo, v));
    return { x: clamp(p[0] / this.r3.scale, B.x, B.w), y: clamp(p[2] / this.r3.scale, B.y, B.h) };
  }

  /**
   * Where things show on the canvas now: for each, its triangles as the map builds it alone
   * (Render3D.buildThing; for a map without it, its footprint flat on the ground), bent with the
   * world and projected, as ScreenTriangles (CSS px from the canvas's top left, and the depth).
   * With `near`, a thing whose box on the canvas stays farther than `radius` px from `at` gets
   * null, so only the few near the pointer are projected.
   */
  thingShapes(
    things: readonly SceneThing[],
    near?: { at: { x: number; y: number }; radius: number },
  ): (ScreenTriangles | null)[] {
    const proj = this.projector();
    if (!proj) return things.map(() => null);
    return things.map((t) => {
      if (near) {
        const box = this.boxOfThing(t);
        if (!box) return null;
        // A box partly behind the camera can't be put on screen: its triangles are looked at.
        const onScreen = projectBox(proj, box);
        if (onScreen && distanceToBox(onScreen, near.at.x, near.at.y) > near.radius) return null;
      }
      return projectTriangles(proj, this.trianglesOf(t));
    });
  }

  /**
   * Where flat boxes of the map (world units: a paint tool's cells) show on the canvas now: each
   * at the ground's height under its middle, bent with the world, as its four corners (north-west,
   * north-east, south-east, south-west), x and y in CSS px from the canvas's top left; null for a
   * box with a corner behind the camera or past its near or far plane.
   */
  groundBoxes(
    boxes: readonly { x: number; y: number; w: number; h: number }[],
  ): (number[] | null)[] {
    const proj = this.projector();
    if (!proj) return boxes.map(() => null);
    const k = this.scale;
    return boxes.map((b) => {
      const y = this.ground ? this.ground(b.x + b.w / 2, b.y + b.h / 2) : 0;
      const out: number[] = [];
      for (const [x, z] of [
        [b.x, b.y],
        [b.x + b.w, b.y],
        [b.x + b.w, b.y + b.h],
        [b.x, b.y + b.h],
      ]) {
        const q = projectPoint(proj, x * k, y, z * k);
        if (!q || q[2] < -1 || q[2] > 1) return null;
        out.push(q[0], q[1]);
      }
      return out;
    });
  }

  /**
   * Whether a point at canvas point (x, y), at a depth as thingShapes gives it, is in front of the
   * ground drawn there (a tenth of a world unit behind it still counts): the sky hides nothing.
   */
  inFront(x: number, y: number, depth: number): boolean {
    const proj = this.projector();
    const ground = this.groundUnder(x, y);
    if (!proj || !ground) return true;
    const at = projectPoint(proj, ground[0], ground[1], ground[2]);
    if (!at) return true;
    const ndc = [(x / proj.width) * 2 - 1, 1 - (y / proj.height) * 2];
    const far = (d: number) =>
      -new Vector3(ndc[0], ndc[1], d).applyMatrix4(this.stage.camera.projectionMatrixInverse).z;
    return far(depth) <= far(at[2]) + 0.1 * this.scale;
  }

  /**
   * Numbers that change whenever things move on the canvas: the camera, the canvas's size and the
   * world's bend. Shapes from thingShapes hold until they change.
   */
  viewKey(): number[] {
    const cam = this.stage.camera;
    cam.updateMatrixWorld();
    const size = this.stage.renderer.getSize(new Vector2());
    const c = shared.uCurveCenter.value;
    return [
      ...cam.matrixWorld.elements,
      ...cam.projectionMatrix.elements,
      size.x,
      size.y,
      shared.uCurve.value,
      c.x,
      c.y,
    ];
  }

  /** The camera, the canvas and the bend, as the things' maths takes them; null before a size. */
  private projector(): Projector | null {
    const cam = this.stage.camera;
    cam.updateMatrixWorld();
    const size = this.stage.renderer.getSize(new Vector2());
    if (!size.x || !size.y) return null;
    const matrix = new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const c = shared.uCurveCenter.value;
    return {
      matrix: matrix.elements,
      width: size.x,
      height: size.y,
      curve: shared.uCurve.value,
      center: [c.x, c.y],
    };
  }

  /** The ground drawn under a canvas point, unbent (where it really is), or null for the sky. */
  private groundUnder(x: number, y: number): V3 | null {
    const size = this.stage.renderer.getSize(new Vector2());
    this.stage.aim(this.ray, (x / size.x) * 2 - 1, -(y / size.y) * 2 + 1);
    const hit = this.ray.intersectObjects([...this.pickables], false)[0];
    if (!hit) return null;
    const curve = shared.uCurve.value;
    if (!curve) return [hit.point.x, hit.point.y, hit.point.z];
    const { origin, direction } = this.ray.ray;
    const c = shared.uCurveCenter.value;
    const groundAt = this.ground
      ? (gx: number, gz: number) => this.groundAt(gx, gz)
      : () => hit.point.y;
    return rayBentGround(
      origin.toArray() as V3,
      direction.toArray() as V3,
      hit.point.y,
      [c.x, c.y],
      curve,
      groundAt,
    );
  }

  /** What the map builds for a thing alone, standing on the document shown. */
  private specsOf(t: SceneThing) {
    const { map, r3, look, doc } = this;
    if (!map || !r3?.buildThing || !look || !doc) return [];
    return r3.buildThing(doc, map, look, t.layer, t.thing);
  }

  /** A unit primitive's corners, as instances are built from them. */
  private unitShape(p: Primitive): Shape {
    const g = this.unit(p);
    return { position: g.getAttribute("position").array, index: g.getIndex()?.array ?? null };
  }

  /** An instance spec's own shape box: its primitive's, or its geometry's (kept by its key). */
  private shapeBox(spec: {
    primitive?: Primitive;
    geometry?: { key: string; arrays: { position: Float32Array } };
  }): Box3 | null {
    const key = spec.geometry ? `g:${spec.geometry.key}` : `p:${spec.primitive ?? ""}`;
    if (this.shapeBoxes.has(key)) return this.shapeBoxes.get(key) ?? null;
    const box = spec.geometry
      ? arraysBox(spec.geometry.arrays)
      : spec.primitive
        ? boxOf(Float32Array.from(this.unitShape(spec.primitive).position))
        : null;
    this.shapeBoxes.set(key, box);
    return box;
  }

  /**
   * A thing's footprint, flat on the ground under its middle, for a map that can't build one
   * thing: two triangles per rect of it.
   */
  private footprintOf(t: SceneThing): Triangles {
    const { map, doc } = this;
    if (!map || !doc) return new Float32Array();
    const k = this.scale;
    const parts = map.locate(map, doc, t.layer, t.thing).map((r) => {
      const b = rectToWorld(map.space, r);
      const y = this.ground ? this.ground(b.x + b.w / 2, b.y + b.h / 2) : 0;
      return flatRect(b.x * k, b.y * k, (b.x + b.w) * k, (b.y + b.h) * k, y);
    });
    return Float32Array.from(parts.flatMap((p) => [...p]));
  }

  /** A thing's triangles in the world: kept for the things asked about lately. */
  private trianglesOf(t: SceneThing): Triangles {
    const kept = this.thingTris.get(t.thing);
    if (kept) {
      this.thingTris.delete(t.thing);
      this.thingTris.set(t.thing, kept);
      return kept;
    }
    const specs = this.specsOf(t);
    let tris = specTriangles(specs, (p) => this.unitShape(p));
    if (!tris.length) tris = this.footprintOf(t);
    this.thingTris.set(t.thing, tris);
    if (this.thingTris.size > KEPT_SHAPES) {
      const oldest = this.thingTris.keys().next().value;
      if (oldest) this.thingTris.delete(oldest);
    }
    return tris;
  }

  /** A thing's box in the world, kept while the thing and the ground under it stay the same. */
  private boxOfThing(t: SceneThing): Box3 | null {
    if (this.thingBoxes.has(t.thing)) return this.thingBoxes.get(t.thing) ?? null;
    const specs = this.specsOf(t);
    const box = specs.length
      ? specBox(specs, (spec) => this.shapeBox(spec))
      : boxOf(this.footprintOf(t));
    this.thingBoxes.set(t.thing, box);
    return box;
  }

  /**
   * Forget what was worked out about things: their boxes and triangles stand on the ground, on
   * other things and on the look, so a new document, map or look makes them again.
   */
  private forgetThings(): void {
    this.thingBoxes = new WeakMap();
    this.thingTris.clear();
  }

  /** 3D units per world unit. */
  get scale(): number {
    return this.r3?.scale ?? 1;
  }

  /** 3D ground height under a 3D point (x, z). */
  groundAt(x: number, z: number): number {
    return this.ground && this.r3 ? this.ground(x / this.r3.scale, z / this.r3.scale) : 0;
  }

  /**
   * How the view sees the ground at its middle: how many 3D units a CSS px covers there, and which
   * way it looks along the ground (for the areas' faint lines and the names along the edges).
   */
  private linesView(size: Vector2): LinesView {
    const cam = this.stage.camera;
    cam.updateMatrixWorld();
    let perPx: number;
    if (cam instanceof PerspectiveCamera) {
      const far = cam.position.distanceTo(this.stage.lookedAt());
      perPx = (2 * far * Math.tan((cam.fov * Math.PI) / 360)) / cam.zoom / Math.max(1, size.y);
    } else perPx = (cam.top - cam.bottom) / cam.zoom / Math.max(1, size.y);
    // Up on the screen, along the ground: the camera's ahead and up both lean that way.
    const e = cam.matrixWorld.elements;
    const x = e[4] - e[8];
    const z = e[6] - e[10];
    return { perPx, yaw: Math.atan2(-x, -z) };
  }

  /**
   * Where the names along the map's edges show, for the view as it is now: each name's four
   * corners in CSS px from the canvas's top left, its text, and the colour ("#rrggbb", before the
   * look's post) and opacity it is drawn in (none while they are faded out).
   */
  edgeNamesOnScreen(): {
    text: string;
    corners: { x: number; y: number }[];
    color: string;
    opacity: number;
  }[] {
    const size = this.stage.renderer.getSize(new Vector2());
    this.lines.update({ w: size.x, h: size.y }, this.linesView(size));
    if (this.lines.areaFade <= 0) return [];
    const cam = this.stage.camera;
    return this.lines.edgeNames.map(({ text, mesh }) => {
      mesh.updateMatrixWorld();
      const corners = [
        [-0.5, 0.5],
        [0.5, 0.5],
        [0.5, -0.5],
        [-0.5, -0.5],
      ].map(([u, v]) => {
        const p = new Vector3(u, 0, v).applyMatrix4(mesh.matrixWorld).project(cam);
        return { x: ((p.x + 1) / 2) * size.x, y: ((1 - p.y) / 2) * size.y };
      });
      const { color, opacity } = mesh.material;
      return { text, corners, color: `#${color.getHexString()}`, opacity };
    });
  }

  /** How many world units a CSS px covers at the middle of the view as it is now. */
  viewPerPx(): number {
    const size = this.stage.renderer.getSize(new Vector2());
    return this.linesView(size).perPx / this.scale;
  }

  /** How much of the areas' faint lines and edge names shows in the view as it is now (0 to 1). */
  areaFade(): number {
    const size = this.stage.renderer.getSize(new Vector2());
    this.lines.update({ w: size.x, h: size.y }, this.linesView(size));
    return this.lines.areaFade;
  }

  /** Advances animations and draws a frame. */
  render(dt: number): void {
    this.stage.tick(dt);
    const { renderer } = this.stage;
    const size = renderer.getSize(new Vector2());
    this.lines.update({ w: size.x, h: size.y }, this.linesView(size));
    this.stage.render();
    if (!this.lines.labels.children.length || !this.overlays.visible) return;
    // Over the finished frame, after its grade: the labels keep the theme's colours.
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(this.labelScene, this.stage.camera);
    renderer.autoClear = clear;
  }

  /** Draws the map offscreen as a request asks (a camera, a look, a size) and returns PNG data. */
  async capture(req: RenderRequest, looks: CaptureLooks): Promise<string> {
    const { map, r3, ground } = this;
    if (!map || !r3 || !ground || !this.look) throw new Error("no map, document and look yet");
    await texturesReady();
    const host: CaptureHost = {
      stage: this.stage,
      space: map.space,
      fine: map.ui.grids().fine,
      ground,
      scale: r3.scale,
      overlays: this.overlays,
      applyLook: (l, opts) => void this.applyLook(l, opts),
      lookFor: looks.lookFor,
      restore: looks.restore,
    };
    return capture(host, req);
  }

  /** The scene's parts by name, for poking at from a browser console. */
  debug(): Record<string, unknown> {
    return {
      stage: this.stage,
      layerGroups: this.layerGroups,
      mats: this.mats,
      chunks: this.chunks,
    };
  }

  // ---- building ----

  private shown(layer: string): boolean {
    return !layer || this.layers[layer] !== false;
  }

  private unit(p: Primitive): BufferGeometry {
    let g = this.primitives.get(p);
    if (!g) this.primitives.set(p, (g = unitGeometry(p)));
    return g;
  }

  private shapeOf(spec: InstancesSpec): BufferGeometry | null {
    if (!spec.geometry) return spec.primitive ? this.unit(spec.primitive) : null;
    const { key, arrays } = spec.geometry;
    let o = this.owned.get(key);
    if (!o) {
      const geometry = geometryOf(arrays);
      geometry.computeBoundingSphere();
      this.owned.set(key, (o = { geometry, users: 0 }));
    }
    o.users++;
    return o.geometry;
  }

  private releaseShape(mesh: Object3D): void {
    const key = this.ownedKeys.get(mesh);
    if (key === undefined) return;
    this.ownedKeys.delete(mesh);
    const o = this.owned.get(key);
    if (o && --o.users <= 0) {
      o.geometry.dispose();
      this.owned.delete(key);
    }
  }

  private groupFor(layer: string, overlay: boolean): Group {
    const groups = overlay ? this.overlayGroups : this.layerGroups;
    let g = groups.get(layer);
    if (!g) {
      groups.set(layer, (g = new Group()));
      (overlay ? this.mapOverlays : this.stage.scene).add(g);
      g.visible = this.shown(layer);
    }
    return g;
  }

  private dropChunk(id: string): void {
    for (const o of this.chunks.get(id) ?? []) {
      o.parent?.remove(o);
      this.pickables.delete(o);
      this.releaseShape(o);
      if (o instanceof InstancedMesh) o.dispose();
      else if (o instanceof Mesh) o.geometry.dispose();
    }
    this.chunks.delete(id);
  }

  private addMesh(spec: MeshSpec, out: Object3D[]): void {
    const mat = this.mats.get(spec.material);
    if (!spec.arrays.vertexCount || !mat) return;
    const geometry = geometryOf(spec.arrays);
    geometry.computeBoundingSphere();
    const m = new Mesh(geometry, mat);
    m.castShadow = !!spec.castShadow;
    m.receiveShadow = !!spec.receiveShadow;
    if (spec.renderOrder !== undefined) m.renderOrder = spec.renderOrder;
    const outline = this.mats.get("outline");
    if (spec.outline && outline) m.add(new Mesh(geometry, outline));
    if (spec.pickable) this.pickables.add(m);
    this.groupFor(spec.layer, !!spec.overlay).add(m);
    out.push(m);
  }

  private addInstances(spec: InstancesSpec, out: Object3D[]): void {
    const mat = this.mats.get(spec.material);
    const count = spec.colors.length;
    if (!count || !mat || (!spec.primitive && !spec.geometry)) return;
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the guard above makes sure there is a primitive or a geometry
    const mesh = new InstancedMesh(this.shapeOf(spec)!, mat, count);
    if (spec.geometry) this.ownedKeys.set(mesh, spec.geometry.key);
    const m4 = new Matrix4();
    const color = new Color();
    for (let i = 0; i < count; i++) {
      m4.fromArray(spec.matrices, i * 16);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, color.set(spec.colors[i]));
    }
    mesh.castShadow = spec.castShadow ?? true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const group = this.groupFor(spec.layer, false);
    group.add(mesh);
    out.push(mesh);
    const outline = this.mats.get("outline");
    if (spec.outline && outline) {
      const hull = new InstancedMesh(mesh.geometry, outline, count);
      hull.instanceMatrix = mesh.instanceMatrix;
      hull.frustumCulled = false;
      group.add(hull);
      out.push(hull);
    }
  }

  private buildChunk(id: string): void {
    const { map, r3, look, doc } = this;
    if (!map || !r3 || !look || !doc) return;
    this.dropChunk(id);
    const out: Object3D[] = [];
    for (const spec of r3.buildChunk(doc, map, look, id)) {
      if (spec.kind === "mesh") this.addMesh(spec, out);
      else this.addInstances(spec, out);
    }
    this.chunks.set(id, out);
  }

  /** The copy placing or a drag carries, built again for the document and look shown. */
  private buildGhost(): void {
    for (const o of [...this.ghostGroup.children]) {
      this.ghostGroup.remove(o);
      this.releaseShape(o);
      if (o instanceof InstancedMesh) o.dispose();
      else if (o instanceof Mesh) o.geometry.dispose();
    }
    const { ghost, map, r3, look, doc } = this;
    if (!ghost || !map || !r3?.buildThing || !look || !doc) return;
    const tinted = ghost.tint.toLowerCase() !== "#ffffff";
    const material = tinted ? this.ghostTinted : this.ghostMaterial;
    if (tinted) this.ghostTinted.emissive.set(ghost.tint);
    const specs = ghost.things.flatMap(
      (t) => r3.buildThing?.(doc, map, look, t.layer, t.thing) ?? [],
    );
    for (const spec of specs) {
      if (spec.kind === "mesh") {
        if (spec.arrays.vertexCount) {
          this.ghostGroup.add(new Mesh(geometryOf(spec.arrays), material));
        }
        continue;
      }
      const count = spec.colors.length;
      const shape = this.shapeOf(spec);
      if (!count || !shape) continue;
      const mesh = new InstancedMesh(shape, material, count);
      if (spec.geometry) this.ownedKeys.set(mesh, spec.geometry.key);
      const m4 = new Matrix4();
      const color = new Color();
      for (let i = 0; i < count; i++) {
        m4.fromArray(spec.matrices, i * 16);
        mesh.setMatrixAt(i, m4);
        mesh.setColorAt(i, color.set(tinted ? ghost.tint : spec.colors[i]));
      }
      mesh.frustumCulled = false;
      this.ghostGroup.add(mesh);
    }
  }

  /** Rebuilds what changed since the last build (everything when nothing was built). */
  private rebuild(): string[] {
    const { doc, map, r3, look } = this;
    if (!doc || !map || !r3 || !look) return [];
    const t0 = performance.now();
    this.stage.world = r3.bounds(doc, map, look);
    const ground = r3.ground(doc, map, look);
    this.ground = ground;
    this.lines.setHost({ space: map.space, fine: map.ui.grids().fine, ground, scale: r3.scale });
    // Materials first: chunks name them, and a document may bring new ones (a room's wallpaper).
    const programs = this.applyMaterials(look, this.options.flat);
    const all = !this.built || programs;
    // A thing stands on the ground and on others (a cup on its table): worked out again.
    this.forgetThings();
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- not all means built is set
    const ids = all ? r3.chunks(doc, map) : r3.chunksTouched(this.built!, doc, map);
    if (all) for (const id of [...this.chunks.keys()]) this.dropChunk(id);
    for (const id of ids) this.buildChunk(id);
    this.built = doc;
    this.buildGhost();
    this.setLayers(this.layers);
    this.stage.renderer.shadowMap.needsUpdate = true;
    this.lastBuild = { ms: performance.now() - t0, chunks: ids.length };
    return ids;
  }

  /** Materials for a look, the flat setting and the layer toggles; true if a program changed. */
  private applyMaterials(look: Look, flat: boolean): boolean {
    if (!this.r3) return false;
    shared.uFlat.value = flat ? 1 : 0;
    const { doc, map } = this;
    const opts = { flat, layers: this.layers, ...(doc && map ? { doc, game: map } : {}) };
    return this.mats.apply(this.r3.materials(look, opts));
  }

  private applyLook(look: Look, opts: LookOptions): boolean {
    const changed = this.applyMaterials(look, opts.flat);
    this.stage.applyLook(
      look,
      opts.curvature && this.r3?.capabilities.curvature !== false,
      opts.flat,
      this.r3?.scale ?? 1,
    );
    // What lies round the map in a flat view (Iso), and the ink of the names along the map's edges
    // that lie on it.
    const surround = this.map ? (this.r3?.surround?.(look, this.map) ?? null) : null;
    setSurround(surround);
    this.lines.setPost(this.stage.post, surround ? surroundHex(surround, look) : null);
    return changed;
  }

  private applyFloor(): void {
    const floors = this.map?.space.floors;
    if (!floors || !this.r3?.capabilities.floors || this.floor === null) {
      this.stage.renderer.clippingPlanes = [];
      return;
    }
    const y = (this.floor + 1) * floors.height * this.r3.scale;
    this.stage.renderer.clippingPlanes = [new Plane(new Vector3(0, -1, 0), y)];
  }

  private castAt(clientX: number, clientY: number): Raycaster {
    const r = this.canvas.getBoundingClientRect();
    return this.stage.aim(
      this.ray,
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
  }
}
