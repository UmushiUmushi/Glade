// @glade/three: runs a map's render formula in three.js. MapScene builds a map's chunks and
// materials and draws them on a Stage, with the look's sky, light, fog, curvature and
// post-processing, lays the host's grid and area lines on the ground, shows where things are on
// the canvas for picking and outlines, and captures images. No UI
// and no game: apps build their own 3D view around it.

export {
  GHOST_OPACITY,
  MapScene,
  type CaptureLooks,
  type LookOptions,
  type SceneGhost,
  type SceneThing,
} from "./map-scene";
export { DEFAULT_WALK, ISO_FOV, Stage, type CameraKind, type CameraPose } from "./stage";
export { light } from "./light";
export { curved, curvedLine, lit, MaterialSet, shared, texturesReady } from "./materials";
export { GroundLines, type LinesHost, type LinesView, type SceneLines } from "./ground-lines";
export {
  focusing,
  glowing,
  grading,
  needsPost,
  postFor,
  postOf,
  shown,
  ungraded,
  type PostLook,
} from "./post";
export { captureBounds, captureCamera, poseCamera, RENDER_SIZES } from "./capture";
export {
  boundsCenter,
  boxBounds,
  CAMERA_PRESETS,
  facingOf,
  orbitPosition,
  rayPlaneY,
  walkMove,
  walkZoom,
  yawOf,
  yawPitch,
  type Bounds,
  type PicturePart,
  type V3,
} from "./pick";
export { geometryOf, unitGeometry } from "./geometry";
export {
  distanceToBox,
  projectBox,
  projectPoint,
  projectTriangles,
  specBox,
  specTriangles,
  type Box3,
  type Projector,
  type ScreenBox,
  type ScreenTriangles,
} from "./things";
