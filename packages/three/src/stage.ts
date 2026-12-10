// Renderer, cameras, lights, sky, fog, and orbit controls for the 3D view. Presets: top
// (orthographic, north up, matches 2D), iso (from a slant, 35° pitch, 45° yaw, with no lens:
// SlantCamera), and walk: the game's own camera, close behind a plain figure the player's size
// that stands on the ground at the focus point, with the style's field of view, pitch and
// distance (world.camera.walk). Top and iso are the flat views, for building: the world never
// bends in them, every tile is the same size on screen near and far, and straight rows stay
// straight. Walk bends the world as the style says. In walk the figure follows what the camera
// looks at, keeps its back to the camera and walks; the zoom moves the camera nearer or farther,
// never the figure. Leaving walk for a flat view, that view looks at where the figure stands, as
// zoomed and tilted as it was left. The sun's shadow camera follows the view, so shadows stay
// sharp close up and soft by the style's blur.

import {
  BoxGeometry,
  CapsuleGeometry,
  DirectionalLight,
  Group,
  MeshToonMaterial,
  Fog,
  HemisphereLight,
  MOUSE,
  Mesh,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Camera,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { FigureStyle, Look, WalkCameraStyle } from "@glade/render";
import {
  boundsCenter,
  CAMERA_PRESETS,
  distanceRange,
  facingOf,
  fitDistance,
  lensDistance,
  ORBIT_PITCH,
  orbitPosition,
  orbitStep,
  orthoHalfHeight,
  rayBentGround,
  rayCurvedGround,
  slantHalfHeight,
  slantHalfRange,
  slantShadowFit,
  walkLens,
  walkRange,
  walkSpan,
  shadowFit,
  shadowMapSize,
  topHalfRange,
  walkMove,
  walkZoom,
  yawOf,
  yawPitch,
  zoomStep,
  type Bounds,
  type V3,
  type ZoomLimits,
} from "./pick";
import { driftClouds, setChain, setHazeSlide } from "./light";
import { applySky, lit, shared, skyMaterial } from "./materials";
import { needsPost, Post, postFor, postOf, shown, type PostLook } from "./post";

export type CameraKind = "top" | "iso" | "walk";

/**
 * The lens of a perspective view that is not Walk's. The slanted flat view has no lens, but its
 * camera stands where this one would to show as much (lensDistance).
 */
const FOV = 40;
/** Room past the map on every side that the slanted flat view still draws, in 3D units. */
const SLANT_ROOM = 100;

/**
 * How close and how far the camera zooms when no zoomLimits are set: its distance in 3D units,
 * and the top view's zoom.
 */
const DISTANCE_LIMITS = { min: 3, max: 3000 };
const TOP_ZOOM_LIMITS = { min: 0.3, max: 80 };
/**
 * How far off a point on the ground can be grabbed, in camera distances. Near the horizon a small
 * move of the pointer covers a huge stretch of ground: past this, a drag goes by screen distance.
 */
const GRAB_REACH = 6;

/**
 * The slanted flat view's camera. It draws with no lens: its lines of sight run side by side, so
 * a tile is as wide on screen far off as close by, and straight rows stay straight. And it stands
 * somewhere: where a lens showing as much would (lensDistance), so what a look works out from the
 * camera's place (the haze, the lawn's detail, a shadow box) is as that lens had it.
 *
 * To three.js it is a perspective camera, on purpose. Three tells every shader that an
 * orthographic camera stands nowhere (isOrthographic), and the looks leave the distance out
 * there: right from straight above, wrong from a slant. Only its projection is parallel, so
 * `aim` makes its rays itself.
 */
class SlantCamera extends PerspectiveCamera {
  /** Half the picture's height, in 3D units. */
  half = 1;

  constructor() {
    super();
    this.updateProjectionMatrix();
  }

  override updateProjectionMatrix(): void {
    // Three's own constructor calls this before `half` is set.
    const half = this.half ?? 1;
    const across = half * this.aspect;
    this.projectionMatrix.makeOrthographic(
      -across,
      across,
      half,
      -half,
      this.near,
      this.far,
      this.coordinateSystem,
    );
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }

  override copy(source: this, recursive?: boolean): this {
    super.copy(source, recursive);
    this.half = source.half;
    return this;
  }
}

/** Used when the style has no world.camera.walk / world.figure. */
export const DEFAULT_WALK: WalkCameraStyle = { fov: 45, pitch: 14, distance: 5, eye: 1 };
const DEFAULT_FIGURE: FigureStyle = { height: 1.9, radius: 0.34, color: "#c9573a" };
/** How fast the figure walks when the style does not say, in 3D units a second. */
const WALK_SPEED = 8;
/** How fast the view catches up with the ground under the figure (a step up or down), a second. */
const FOLLOW_PER_S = 12;

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly persp = new PerspectiveCamera(FOV, 1, 0.5, 5000);
  readonly ortho = new OrthographicCamera(-1, 1, 1, -1, 0.1, 5000);
  /** The slanted flat view's camera (the iso preset). */
  readonly flat: PerspectiveCamera = new SlantCamera();
  readonly controls: OrbitControls;
  readonly sun = new DirectionalLight(0xffffff, 1);
  readonly hemi = new HemisphereLight(0xffffff, 0x444444, 1);
  readonly sky: Mesh;
  private readonly skyMat: ShaderMaterial = skyMaterial();
  /**
   * The lens the sky is drawn through in the slanted flat view (the sky material's uLens), which
   * has none of its own: the sky then looks as it did through the perspective lens, at any zoom.
   */
  readonly skyLens = this.skyMat.uniforms.uLens.value as Vector2;
  /**
   * Which camera draws: the perspective one (Walk), or one of the two flat views', from straight
   * above ("top", orthographic) or from a slant ("iso", SlantCamera).
   */
  mode: "persp" | "top" | "iso" = "persp";
  /** In the walk view: the camera follows the figure at the controls' target. */
  walking = false;
  walkCam: WalkCameraStyle = DEFAULT_WALK;
  /** The player-sized figure, shown in the walk view (feet at its origin, its back to +z). */
  readonly figure = new Group();
  /** How fast the figure walks, in 3D units a second (the style's world.figure.speed). */
  walkSpeed = WALK_SPEED;
  /** The map's ground height under a 3D point (x, z), in 3D units; the walk view stands on it. */
  ground: ((x: number, z: number) => number) | null = null;
  /** Map bounds, for shadow fitting and fit-map. */
  world: Bounds = { x0: 0, x1: 320, y0: 0, y1: 8, z0: 0, z1: 288 };
  /**
   * How far a zoom goes, from the whole map to a few tiles across (the viewport sets them, the
   * same as the plan's), or null for the wide fixed limits.
   */
  zoomLimits: ZoomLimits | null = null;
  /**
   * The style's curvature radius (0 when off) and the viewer's toggle. Walk always bends, and the
   * flat views (top and iso) never do; the toggle is for any other perspective view.
   */
  private lookCurve = 0;
  curveOn = false;
  /** The flat view Walk was entered from: how much it showed, and its tilt (the slanted one's). */
  private beforeWalk: { half: number; pitch: number | null } | null = null;
  private fogBase = { near: 200, far: 600 };
  /** The look is lit by the light chain: its haze stands in for the fog. */
  private chain = false;
  private sunDir = new Vector3(0, 1, 0);
  /** Shadow blur in 3D units, or null to use the style's texel radius as is. */
  private shadowBlur: number | null = null;
  private shadowTexels = 3;
  private shadowKey = "";

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    this.sky = new Mesh(new SphereGeometry(1000, 32, 16), this.skyMat);
    this.sky.renderOrder = -1000;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.buildFigure(DEFAULT_FIGURE);
    this.scene.add(this.figure);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.1;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scene.fog = new Fog(0xffffff, 200, 600);

    this.controls = new OrbitControls(this.persp, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.enableZoom = false; // wheel handled by the view: pan, ctrl/⌘ zoom (as in 2D)
    this.controls.screenSpacePanning = false;
    this.controls.maxPolarAngle = (88 * Math.PI) / 180;
    this.setLeftButtonOrbit(false);
  }

  get camera(): PerspectiveCamera | OrthographicCamera {
    return this.mode === "top" ? this.ortho : this.mode === "iso" ? this.flat : this.persp;
  }

  /** Left drag selects by default; with space held it orbits. */
  setLeftButtonOrbit(on: boolean): void {
    this.controls.mouseButtons = {
      LEFT: on ? MOUSE.ROTATE : (-1 as MOUSE),
      MIDDLE: MOUSE.PAN,
      RIGHT: MOUSE.ROTATE,
    };
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.postPass?.setSize(w, h);
    this.persp.aspect = w / Math.max(1, h);
    this.persp.updateProjectionMatrix();
    this.flat.aspect = this.persp.aspect;
    this.flat.updateProjectionMatrix();
    this.updateOrtho(w / Math.max(1, h));
  }

  private orthoHalf = 150;
  private updateOrtho(aspect: number): void {
    this.ortho.top = this.orthoHalf;
    this.ortho.bottom = -this.orthoHalf;
    this.ortho.left = -this.orthoHalf * aspect;
    this.ortho.right = this.orthoHalf * aspect;
    this.ortho.updateProjectionMatrix();
  }

  /** `scale`: 3D units per world unit, for the light chain's distances (haze, cloud shadows). */
  applyLook(look: Look, curvature: boolean, flat = false, scale = 1): void {
    this.post = postOf(look.light, flat);
    // Lit by the light chain (light.ts) when the look has one: three's lights then only cast the
    // sun's shadows, and light the flat view.
    setChain(look.light, flat, scale);
    this.chain = !!look.light.chain && !flat;
    const { sun, ambient } = look.light;
    const az = (sun.azimuth * Math.PI) / 180;
    const el = (sun.elevation * Math.PI) / 180;
    const dir: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
    this.sunDir.set(...dir).normalize();
    this.sun.color.set(sun.color);
    this.sun.intensity = sun.intensity * Math.PI;
    this.sun.castShadow = !!sun.shadows;
    // In the chain a shadow takes away the sun, all of it, and nothing else.
    this.sun.shadow.intensity = this.chain ? 1 : (sun.shadowOpacity ?? 0.3);
    this.shadowTexels = sun.shadowSoftness ?? 3;
    this.shadowBlur = sun.shadowBlur ?? null;
    this.shadowKey = "";
    const c = boundsCenter(this.world);
    this.fitShadows(new Vector3(...c), this.worldRadius());
    const walk = { ...DEFAULT_WALK, ...look.world.camera?.walk };
    const walkChanged = JSON.stringify(walk) !== JSON.stringify(this.walkCam);
    this.walkCam = walk;
    const figure = { ...DEFAULT_FIGURE, ...look.world.figure };
    this.walkSpeed = figure.speed ?? WALK_SPEED;
    this.buildFigure(figure);
    if (this.walking && walkChanged) this.placeWalkCamera(walkSpan(walk));
    this.persp.updateProjectionMatrix();
    this.hemi.color.set(ambient.sky);
    this.hemi.groundColor.set(ambient.ground);
    this.hemi.intensity = ambient.intensity * Math.PI;
    // The sky and the fog that fades into it are written as they show: undo the post for them.
    (this.scene.fog as Fog).color.copy(shown(look.sky.fog.color, this.post));
    this.fogBase = { near: look.sky.fog.near, far: look.sky.fog.far };
    this.scene.background = shown(look.sky.horizon, this.post);
    applySky(this.skyMat, look, this.post);
    this.lookCurve = look.world.curvature.enabled ? look.world.curvature.radius : 0;
    this.curveOn = curvature;
    this.renderer.shadowMap.needsUpdate = true;
  }

  worldRadius(): number {
    return 0.5 * Math.hypot(this.world.x1 - this.world.x0, this.world.z1 - this.world.z0);
  }

  /**
   * Fit the sun's orthographic shadow box (half-width `half`) around `center`. The center snaps
   * to whole shadow texels in the light's view so shadows do not shimmer while the view moves;
   * the map is only re-rendered when the box actually changed.
   */
  fitShadows(center: Vector3, half: number): void {
    // Quantize the size so zooming refits in steps, not every frame.
    const q = Math.pow(1.2, Math.ceil(Math.log(Math.max(half, 1)) / Math.log(1.2)));
    const size = this.shadowBlur === null ? 4096 : shadowMapSize(q, this.shadowBlur);
    const texel = (2 * q) / size;
    const d = this.sunDir;
    const right = new Vector3(0, 1, 0).cross(d);
    if (right.lengthSq() < 1e-8) right.set(1, 0, 0);
    right.normalize();
    const up = d.clone().cross(right).normalize();
    const r = Math.round(center.dot(right) / texel) * texel;
    const u = Math.round(center.dot(up) / texel) * texel;
    const f = center.dot(d);
    const key = `${size}:${q.toFixed(3)}:${r.toFixed(4)}:${u.toFixed(4)}:${Math.round(f)}`;
    if (key === this.shadowKey) return;
    this.shadowKey = key;
    const snapped = right
      .multiplyScalar(r)
      .add(up.multiplyScalar(u))
      .add(d.clone().multiplyScalar(f));
    const reach = q + 40;
    this.sun.target.position.copy(snapped);
    this.sun.position.copy(snapped).addScaledVector(d, reach);
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size);
      shadow.map?.dispose();
      shadow.map = null;
    }
    shadow.radius =
      this.shadowBlur === null
        ? this.shadowTexels
        : Math.min(8, Math.max(1, this.shadowBlur / texel));
    const cam = shadow.camera;
    cam.left = -q;
    cam.right = q;
    cam.top = q;
    cam.bottom = -q;
    cam.near = 1;
    cam.far = reach * 2;
    cam.updateProjectionMatrix();
    this.sun.updateMatrixWorld();
    this.sun.target.updateMatrixWorld();
    this.renderer.shadowMap.needsUpdate = true;
  }

  /** Shadow box for what the camera looks at now. */
  fitShadowsToView(): void {
    const t = this.controls.target;
    const worldR = this.worldRadius();
    if (this.mode === "top") {
      const half = Math.min(
        worldR,
        (this.orthoHalf / this.ortho.zoom) * Math.max(1, this.persp.aspect),
      );
      this.fitShadows(t.clone(), half);
      return;
    }
    if (this.mode === "iso") {
      const { pitch } = yawPitch(this.flat.position.toArray() as V3, [t.x, t.y, t.z]);
      this.fitShadows(
        t.clone(),
        slantShadowFit(this.shownHalf(), pitch, this.persp.aspect, worldR),
      );
      return;
    }
    const dist = this.persp.position.distanceTo(t);
    const { half, ahead } = shadowFit(dist, this.walking, worldR);
    const fwd = t.clone().sub(this.persp.position).setY(0);
    if (fwd.lengthSq() > 1e-6) fwd.normalize();
    this.fitShadows(t.clone().addScaledVector(fwd, ahead), half);
  }

  /**
   * The figure: a body up to its shoulders, a round head above them and a pack on its back, so
   * which way it faces shows. Its back is to +z: with no turn it faces north.
   */
  private buildFigure(f: FigureStyle): void {
    const key = JSON.stringify(f);
    if (this.figure.userData.key === key) return;
    this.figure.userData.key = key;
    for (const c of this.figure.children as Mesh[]) {
      c.geometry.dispose();
      (c.material as MeshToonMaterial).dispose();
    }
    this.figure.clear();
    const r = f.radius;
    const shoulders = Math.max(2 * r, Math.min(f.height - r, f.shoulders ?? f.height * 0.63));
    // The head reaches the top, a little clear of the shoulders.
    const head = 0.45 * (f.height - shoulders);
    const body = new Mesh(
      new CapsuleGeometry(r, shoulders - 2 * r, 4, 12).translate(0, shoulders / 2, 0),
      lit(new MeshToonMaterial({ color: f.color }), "figure-body"),
    );
    const top = new Mesh(
      new SphereGeometry(head, 16, 12).translate(0, f.height - head, 0),
      lit(new MeshToonMaterial({ color: "#f0d2b4" }), "figure-head"),
    );
    const pack = new Mesh(
      new BoxGeometry(1.5 * r, 0.4 * shoulders, 0.7 * r).translate(0, 0.62 * shoulders, 0.85 * r),
      lit(new MeshToonMaterial({ color: "#5b4636" }), "figure-pack"),
    );
    for (const m of [body, top, pack]) {
      m.castShadow = true;
      m.receiveShadow = true;
      this.figure.add(m);
    }
    this.figure.visible = this.walking;
  }

  /** Point the active camera at `b` with a preset (or explicit yaw/pitch). */
  frame(kind: CameraKind, b: Bounds, yaw?: number, pitch?: number): void {
    this.setWalking(false);
    const preset = CAMERA_PRESETS[kind];
    const aspect = this.persp.aspect;
    const center = boundsCenter(b);
    if (kind === "top" && pitch === undefined) {
      this.mode = "top";
      this.orthoHalf = orthoHalfHeight(b, aspect);
      this.updateOrtho(aspect);
      this.ortho.zoom = 1;
      this.ortho.position.set(center[0], b.y1 + 400, center[2] + 0.001);
      this.ortho.up.set(0, 1, 0);
      this.ortho.lookAt(center[0], center[1], center[2]);
      this.controls.object = this.ortho;
      this.controls.enableRotate = false;
    } else if (kind === "iso") {
      const p = pitch ?? preset.pitch;
      const y = yaw ?? preset.yaw;
      // It looks at the ground, so the spot in the middle of the picture stays there in a turn.
      const at: V3 = [
        center[0],
        this.ground ? this.ground(center[0], center[2]) : center[1],
        center[2],
      ];
      this.controls.target.set(...at);
      this.slant(slantHalfHeight(b, y, p, aspect, undefined, at), y, p);
      this.controls.update();
      return;
    } else {
      this.mode = "persp";
      const p = pitch ?? preset.pitch;
      const y = yaw ?? preset.yaw;
      const dist = fitDistance(b, FOV, aspect) * (kind === "walk" ? 0.8 : 1);
      const pos = orbitPosition(center, dist, y, p);
      this.persp.position.set(...pos);
      this.persp.lookAt(center[0], center[1], center[2]);
      this.controls.object = this.persp;
      this.controls.enableRotate = true;
    }
    this.controls.target.set(center[0], center[1], center[2]);
    this.controls.update();
  }

  /** How much the flat views show now: half the picture's height, in 3D units. */
  private shownHalf(): number {
    return this.mode === "iso" ? this.slanted.half : this.orthoHalf / this.ortho.zoom;
  }

  private get slanted(): SlantCamera {
    return this.flat as SlantCamera;
  }

  /**
   * The slanted flat view of what the camera looks at, showing `half` above and below it, from
   * `yaw` and `pitch` (orbitPosition's).
   */
  private slant(half: number, yaw: number, pitch: number): void {
    const t = this.controls.target;
    const cam = this.slanted;
    this.mode = "iso";
    cam.half = half;
    cam.position.set(...orbitPosition([t.x, t.y, t.z], 1, yaw, pitch));
    cam.up.set(0, 1, 0);
    cam.lookAt(t);
    this.settleSlant();
    this.controls.object = cam;
    this.controls.enableRotate = true;
  }

  /**
   * The slanted flat view's camera, after a zoom: as far from what it looks at as a lens showing
   * as much would stand. Its picture is the same from any distance, so it draws what lies behind
   * it too (the near ground of a low view): all the map and some room round it.
   */
  private settleSlant(): void {
    const t = this.controls.target;
    const cam = this.slanted;
    const distance = lensDistance(cam.half, FOV);
    cam.position.sub(t).setLength(distance).add(t);
    const reach = 4 * this.worldRadius() + (this.world.y1 - this.world.y0) + SLANT_ROOM;
    cam.near = -reach;
    cam.far = distance + reach;
    cam.updateProjectionMatrix();
  }

  /**
   * Aim `ray` from the camera through a point of the picture (-1 to 1 across it and up it). The
   * slanted flat view's rays run side by side, the way it looks, from as far back as it draws
   * (it draws what lies behind it too), so a ray meets all that shows.
   */
  aim(ray: Raycaster, x: number, y: number): Raycaster {
    const cam = this.camera;
    cam.updateMatrixWorld();
    if (cam !== this.flat) {
      ray.setFromCamera(new Vector2(x, y), cam);
      return ray;
    }
    ray.camera = cam;
    ray.ray.origin.set(x, y, -1).unproject(cam);
    ray.ray.direction.set(0, 0, -1).transformDirection(cam.matrixWorld);
    return ray;
  }

  /**
   * The ground in the middle of the view, where the camera's own line of sight meets it (the
   * map's ground, bent as it is drawn), in 3D units. In the walk view: the figure's feet.
   */
  lookedAt(): Vector3 {
    const t = this.controls.target;
    if (this.walking) return this.figure.position.clone();
    const ground = this.ground;
    if (!ground) return t.clone();
    const cam = this.camera;
    const dir = t.clone().sub(cam.position).normalize();
    // From well behind the camera: the flat views draw ground that lies behind it.
    const from = t.clone().addScaledVector(dir, -(cam.position.distanceTo(t) + cam.far));
    const hit = rayBentGround(
      from.toArray() as V3,
      dir.toArray() as V3,
      t.y,
      [t.x, t.z],
      this.bend(),
      ground,
    );
    return hit ? new Vector3(...hit) : t.clone();
  }

  private setWalking(on: boolean): void {
    // Leaving the walk view, the view looks at the ground again, not at the figure's eye.
    if (this.walking && !on) {
      this.controls.target.y -= this.walkCam.eye;
      this.persp.position.y -= this.walkCam.eye;
    }
    this.walking = on;
    this.figure.visible = on;
    this.persp.fov = on ? this.walkCam.fov : FOV;
    this.persp.updateProjectionMatrix();
    if (!on) {
      this.controls.minPolarAngle = 0;
      this.controls.maxPolarAngle = (88 * Math.PI) / 180;
    }
  }

  /** How much the walk view shows (walkSpan); zooming changes it within the style's range. */
  walkShown = walkSpan(DEFAULT_WALK);

  /** Put the walk camera behind the figure, zoomed to show `span`, keeping its yaw unless given. */
  private placeWalkCamera(span: number, yaw?: number): void {
    const [lo, hi] = walkRange(this.walkCam);
    this.walkShown = Math.min(hi, Math.max(lo, span));
    const lens = walkLens(this.walkCam, this.walkShown);
    const t = this.controls.target;
    const y = yaw ?? yawPitch([...this.persp.position.toArray()] as V3, [t.x, t.y, t.z]).yaw;
    this.persp.fov = lens.fov;
    this.persp.updateProjectionMatrix();
    this.persp.position.set(...orbitPosition([t.x, t.y, t.z], lens.distance, y, lens.pitch));
    this.persp.lookAt(t);
    // Like the game: turn freely, but the pitch belongs to the zoom.
    const polar = ((90 - lens.pitch) * Math.PI) / 180;
    this.controls.minPolarAngle = this.controls.maxPolarAngle = polar;
    this.controls.update();
  }

  /**
   * The walk view: the figure stands at (x, ground, z) and the camera sits behind it, looking the
   * way `yaw` says (orbitPosition's convention), zoomed to `zoom` times the style's own (above 1
   * nearer; 1 when left out).
   */
  walkAt(x: number, ground: number, z: number, yaw: number, zoom = 1): void {
    if (!this.walking) {
      // Remember the flat view left behind: back from Walk, it shows as much, as tilted.
      const t = this.controls.target;
      const pitch =
        this.mode === "iso"
          ? yawPitch(this.flat.position.toArray() as V3, [t.x, t.y, t.z]).pitch
          : null;
      this.beforeWalk = this.mode === "persp" ? null : { half: this.shownHalf(), pitch };
    }
    this.setWalking(true);
    this.mode = "persp";
    this.controls.target.set(x, ground + this.walkCam.eye, z);
    this.controls.object = this.persp;
    this.controls.enableRotate = true;
    this.placeWalkCamera(walkSpan(this.walkCam) / zoom, yaw);
    this.figure.position.set(x, ground, z);
    this.figure.rotation.y = (yaw * Math.PI) / 180;
  }

  /**
   * Per frame in the walk view: walk the figure (forward, right) 3D units relative to the way the
   * camera looks, and turn the view round it by `turn` degrees (above 0 turns its heading left).
   * The camera comes along; the figure stays on the map. Up and down follow the ground (tick).
   */
  walkStep(forward: number, right: number, turn: number): void {
    if (!this.walking) return;
    const t = this.controls.target;
    const cam = this.persp.position;
    if (forward || right) {
      const [dx, dz] = walkMove(cam.toArray() as V3, t.toArray() as V3, forward, right, this.world);
      t.x += dx;
      t.z += dz;
      cam.x += dx;
      cam.z += dz;
    }
    if (turn) this.orbitBy(turn, 0);
  }

  /**
   * The walk view's figure: its feet on the ground under what the camera looks at, its back to the
   * camera. The view eases up and down with the ground, so a step does not jolt it.
   */
  private followGround(dt: number): void {
    const t = this.controls.target;
    const cam = this.persp.position;
    const feet = this.ground ? this.ground(t.x, t.z) : t.y - this.walkCam.eye;
    const dy = (feet + this.walkCam.eye - t.y) * Math.min(1, dt * FOLLOW_PER_S);
    t.y += dy;
    cam.y += dy;
    this.figure.position.set(t.x, feet, t.z);
    this.figure.rotation.y = Math.atan2(cam.x - t.x, cam.z - t.z);
  }

  /**
   * The walk view with the figure's feet on the ground at (x, z), facing `facing` compass degrees
   * (0 north, 90 east), zoomed to `zoom` times the style's own (above 1 nearer).
   */
  standAt(x: number, z: number, facing: number, zoom = 1): void {
    const ground = this.ground ? this.ground(x, z) : 0;
    this.walkAt(x, ground, z, yawOf(facing), zoom);
  }

  /** Which way the camera looks, in compass degrees (0 north, 90 east); north from the top. */
  heading(): number {
    if (this.mode === "top") return 0;
    const t = this.controls.target;
    return facingOf(yawPitch(this.camera.position.toArray() as V3, [t.x, t.y, t.z]).yaw);
  }

  /**
   * Where the walk view's figure stands (3D units), which way it faces (compass degrees) and the
   * zoom (times the style's own, above 1 nearer); null outside the walk view.
   */
  walker(): { feet: V3; facing: number; zoom: number } | null {
    if (!this.walking) return null;
    const f = this.figure.position;
    const zoom = walkSpan(this.walkCam) / this.walkShown;
    return { feet: [f.x, f.y, f.z], facing: this.heading(), zoom };
  }

  /**
   * Switch preset, keeping the ground in the middle of the view there and roughly the same
   * visible extent. Out of the walk view, the flat views look at the ground the figure stands on,
   * or at the ground point `at` (3D x and z) when given, showing as much as the flat view Walk was
   * entered from (the whole map when there was none); the slanted one keeps Walk's heading and
   * its own last tilt.
   */
  switchPreset(kind: CameraKind, at?: { x: number; z: number }): void {
    const walked = this.walking;
    const t = this.controls.target;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const preset = CAMERA_PRESETS[kind];
    const aspect = this.persp.aspect;
    const before = walked ? this.beforeWalk : null;
    const yaw = walked
      ? yawPitch(this.persp.position.toArray() as V3, [t.x, t.y, t.z]).yaw
      : preset.yaw;
    const pitch = before?.pitch ?? preset.pitch;
    const whole =
      kind === "top"
        ? orthoHalfHeight(this.world, aspect)
        : slantHalfHeight(this.world, yaw, pitch, aspect);
    const extent = walked
      ? (before?.half ?? whole)
      : this.mode === "persp"
        ? this.persp.position.distanceTo(t) * tan
        : this.shownHalf();
    const seen = this.lookedAt();
    if (at) seen.set(at.x, this.ground ? this.ground(at.x, at.z) : seen.y, at.z);
    this.setWalking(false);
    t.copy(seen);
    const b: Bounds = {
      x0: t.x - extent,
      x1: t.x + extent,
      z0: t.z - extent,
      z1: t.z + extent,
      y0: t.y,
      y1: t.y,
    };
    if (kind === "top") {
      this.frame("top", b);
      this.orthoHalf = extent;
      this.updateOrtho(this.persp.aspect);
      return;
    }
    if (kind === "iso") {
      this.slant(extent, yaw, pitch);
      this.keepOverMap();
      this.controls.update();
      return;
    }
    this.mode = "persp";
    this.persp.position.set(
      ...orbitPosition([t.x, t.y, t.z], extent / tan, preset.yaw, preset.pitch),
    );
    this.persp.lookAt(t);
    this.controls.object = this.persp;
    this.controls.enableRotate = true;
    this.controls.update();
  }

  /** Move the view by a screen delta in CSS px (wheel scrolling), keeping the angle. */
  panBy(dx: number, dy: number, heightPx: number): void {
    const cam = this.camera;
    const target = this.controls.target;
    const worldPerPx =
      this.mode === "persp"
        ? (2 * cam.position.distanceTo(target) * Math.tan((this.persp.fov * Math.PI) / 360)) /
          heightPx
        : (2 * this.shownHalf()) / heightPx;
    const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    const up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1).setY(0);
    if (up.lengthSq() < 1e-6) up.set(0, 0, -1);
    up.normalize();
    const move = right.multiplyScalar(dx * worldPerPx).add(up.multiplyScalar(-dy * worldPerPx));
    cam.position.add(move);
    target.add(move);
    this.keepOverMap();
    this.controls.update();
  }

  private readonly ray = new Raycaster();

  /**
   * How much the world bends now (the shader's uCurve): the style's curve in the walk view, and
   * in another perspective view when it is on. Never in the flat views.
   */
  private bend(): number {
    const bends = this.walking || (this.curveOn && this.mode === "persp");
    return this.lookCurve && bends ? 1 / (2 * this.lookCurve) : 0;
  }

  /**
   * The point under a canvas point (CSS px from its top left) on the focus ground: level ground
   * at the height of what the camera looks at, bent as the world is drawn. Null where the view
   * shows sky, or ground too far off to grab.
   */
  focusPoint(x: number, y: number): Vector3 | null {
    const size = this.renderer.getSize(new Vector2());
    const cam = this.camera;
    this.aim(this.ray, (x / size.x) * 2 - 1, 1 - (y / size.y) * 2);
    const { origin, direction } = this.ray.ray;
    const t = this.controls.target;
    // In the walk view the camera looks at the figure's eye: the ground is below it.
    const hit = rayCurvedGround(
      origin.toArray() as V3,
      direction.toArray() as V3,
      this.walking ? t.y - this.walkCam.eye : t.y,
      [t.x, t.z],
      this.bend(),
    );
    if (!hit) return null;
    const p = new Vector3(...hit);
    const reach = GRAB_REACH * Math.max(1, cam.position.distanceTo(t));
    return p.distanceTo(t) > reach ? null : p;
  }

  /**
   * Drag the view: the ground that was under (x0, y0) comes under (x1, y1), in CSS px on the
   * canvas, so the map follows the pointer. Where there is no ground to hold (sky), the view moves
   * by the screen distance instead.
   */
  dragBy(x0: number, y0: number, x1: number, y1: number): void {
    const from = this.focusPoint(x0, y0);
    const to = this.focusPoint(x1, y1);
    if (!from || !to) {
      this.panBy(x0 - x1, y0 - y1, this.renderer.getSize(new Vector2()).y);
      return;
    }
    const move = from.sub(to);
    this.camera.position.add(move);
    this.controls.target.add(move);
    this.keepOverMap();
    this.controls.update();
  }

  /**
   * Orbit the camera round what it looks at: `yaw` degrees round the vertical (above 0 turns its
   * heading left) and `pitch` degrees up. The top view stays north up, and the walk view keeps the
   * pitch its zoom gives it.
   */
  orbitBy(yaw: number, pitch: number): void {
    if (this.mode === "top") return;
    const t = this.controls.target;
    const cam = this.camera;
    const pos = orbitStep(
      cam.position.toArray() as V3,
      [t.x, t.y, t.z],
      yaw,
      this.walking ? 0 : pitch,
      this.walking ? { min: -90, max: 90 } : ORBIT_PITCH,
    );
    cam.position.set(...pos);
    cam.lookAt(t);
    this.controls.update();
  }

  /**
   * Turn the view `yaw` degrees (above 0 turns its heading left) round the ground under a canvas
   * point, in CSS px, which stays under it: a two-finger twist. The tilt stays. The walk view
   * turns round the figure, and the top view stays north up.
   */
  turnAtPoint(yaw: number, x: number, y: number): void {
    if (this.mode === "top") return;
    const held = this.walking ? null : this.focusPoint(x, y);
    this.orbitBy(yaw, 0);
    const now = held ? this.focusPoint(x, y) : null;
    if (!held || !now) return;
    const move = held.sub(now);
    this.camera.position.add(move);
    this.controls.target.add(move);
    this.keepOverMap();
    this.controls.update();
  }

  /**
   * Turn north up again: the camera swings round what it looks at to its south, keeping its tilt
   * and distance. The top view is always north up.
   */
  northUp(): void {
    if (this.mode === "top") return;
    const t = this.controls.target;
    const cam = this.camera;
    const { pitch, distance } = yawPitch(cam.position.toArray() as V3, [t.x, t.y, t.z]);
    cam.position.set(...orbitPosition([t.x, t.y, t.z], distance, 0, pitch));
    cam.lookAt(t);
    this.controls.update();
  }

  /**
   * The range a zoom keeps to: the top view's 1 / zoom, the slanted flat view's half-height, or
   * the camera's distance from what it looks at.
   */
  private zoomRange(): { min: number; max: number } {
    const limits = this.zoomLimits;
    const aspect = this.persp.aspect;
    if (this.mode === "top") {
      if (!limits) return { min: 1 / TOP_ZOOM_LIMITS.max, max: 1 / TOP_ZOOM_LIMITS.min };
      const half = topHalfRange(this.world, limits, aspect);
      return { min: half.min / this.orthoHalf, max: half.max / this.orthoHalf };
    }
    // The slanted flat view: as far in and out as its camera's distance would go with a lens.
    if (this.mode === "iso") {
      if (!limits) {
        const tan = Math.tan((FOV * Math.PI) / 360);
        return { min: DISTANCE_LIMITS.min * tan, max: DISTANCE_LIMITS.max * tan };
      }
      return slantHalfRange(this.world, limits, aspect);
    }
    return limits ? distanceRange(this.world, limits, FOV, aspect) : DISTANCE_LIMITS;
  }

  /** Keep what the camera looks at over the map, moving the camera along with it. */
  private keepOverMap(): void {
    const t = this.controls.target;
    const w = this.world;
    const move = new Vector3(
      Math.min(w.x1, Math.max(w.x0, t.x)) - t.x,
      0,
      Math.min(w.z1, Math.max(w.z0, t.z)) - t.z,
    );
    if (move.lengthSq() === 0) return;
    t.add(move);
    this.camera.position.add(move);
  }

  /** Zoom by `factor` (< 1 zooms in) toward a world point, which stays where it is on screen. */
  zoomAt(factor: number, toward: Vector3 | null): void {
    const target = this.controls.target;
    const cam = this.camera;
    const wanted = Math.min(4, Math.max(0.25, factor));
    if (this.walking) {
      this.placeWalkCamera(walkZoom(this.walkCam, this.walkShown, wanted));
      return;
    }
    const offset = cam.position.clone().sub(target);
    // The step the limits leave: at a limit the view stays put, it does not slide to the point.
    const range = this.zoomRange();
    const f = zoomStep(
      this.mode === "top"
        ? 1 / this.ortho.zoom
        : this.mode === "iso"
          ? this.slanted.half
          : offset.length(),
      wanted,
      range.min,
      range.max,
    );
    if (toward) {
      const shift = toward
        .clone()
        .sub(target)
        .multiplyScalar(1 - f);
      shift.y = 0;
      target.add(shift);
      cam.position.add(shift);
    }
    if (this.mode === "top") {
      this.ortho.zoom /= f;
      this.ortho.updateProjectionMatrix();
    } else if (this.mode === "iso") {
      this.slanted.half *= f;
      this.settleSlant();
    } else {
      cam.position.copy(target).add(offset.multiplyScalar(f));
    }
    this.keepOverMap();
    this.controls.update();
  }

  /**
   * Zoom by `factor` (< 1 zooms in) toward the ground under a canvas point, in CSS px, which
   * stays under it.
   */
  zoomAtPoint(factor: number, x: number, y: number): void {
    const held = this.focusPoint(x, y);
    this.zoomAt(factor, held);
    // On a bent world the zoom lands a little off: slide the view so the point is back.
    const now = held && !this.walking ? this.focusPoint(x, y) : null;
    if (!held || !now) return;
    const move = held.sub(now);
    this.camera.position.add(move);
    this.controls.target.add(move);
    this.keepOverMap();
    this.controls.update();
  }

  /**
   * Fog for a camera `distance` from what it looks at. The style's near/far suit the game's close
   * camera; farther out they slide back so the focus stays clear and only the horizon fades. A look
   * lit by the light chain has haze for fog (light.ts), which slides back the same way.
   */
  fitFog(distance: number): void {
    const fog = this.scene.fog as Fog;
    // The chain's haze holds for the game's own camera (the walk view's); a camera farther from
    // what it looks at slides it back by as much, so only the distance behind the focus fades.
    setHazeSlide(Number.isFinite(distance) ? distance - this.walkCam.distance : 0);
    if (!Number.isFinite(distance) || this.chain) {
      fog.near = fog.far = 1e6;
      return;
    }
    const { near, far } = this.fogBase;
    fog.near = Math.max(near, distance * 1.1);
    fog.far = fog.near + (far - near) * Math.max(1, distance / near);
  }

  /** Per frame: controls, curvature center (the camera's ground point), time, shadow box. */
  tick(dt: number, camera: Camera = this.camera): void {
    this.controls.update(dt);
    if (this.walking) this.followGround(dt);
    shared.uTime.value += dt;
    driftClouds(dt);
    const t = this.controls.target;
    shared.uCurveCenter.value.set(t.x, t.z);
    shared.uCurveGround.value = this.walking ? t.y - this.walkCam.eye : t.y;
    shared.uCurve.value = this.bend();
    this.sky.position.copy(camera.position);
    if (this.mode === "iso") {
      const tan = Math.tan((FOV * Math.PI) / 360);
      this.skyLens.set(tan * this.persp.aspect, tan);
    } else this.skyLens.set(0, 0);
    this.fitFog(this.mode === "top" ? Infinity : this.camera.position.distanceTo(t));
    if (this.sun.castShadow) this.fitShadowsToView();
  }

  /** The look's focus, glow and grade, when it has them and the view is not flat; see post.ts. */
  post: PostLook = { glow: null, grade: null, focus: null };
  private postPass: Post | null = null;

  render(camera: Camera = this.camera): void {
    // With post a frame is several renders; count them all for the fps line.
    const look = postFor(this.post, this.walking);
    const post = needsPost(look);
    this.renderer.info.autoReset = !post;
    if (!post) {
      this.renderer.render(this.scene, camera);
      this.opaque();
      return;
    }
    this.renderer.info.reset();
    if (!this.postPass) {
      this.postPass = new Post(this.renderer);
      const size = this.renderer.getSize(new Vector2());
      this.postPass.setSize(size.x, size.y);
    }
    this.postPass.render(
      this.scene,
      camera,
      look,
      camera.position.distanceTo(this.controls.target),
    );
    this.opaque();
  }

  /**
   * Alpha to coverage (cut-out sprites) writes their edges' alpha into the canvas, and the page
   * behind shows through as a dark rim round each one: set the canvas's alpha to 1, colors kept.
   */
  private opaque(): void {
    const gl = this.renderer.getContext();
    gl.colorMask(false, false, false, true);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.colorMask(true, true, true, true);
    this.renderer.resetState();
  }
}
