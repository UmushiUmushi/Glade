// @glade/three: runs a map's render formula in three.js. MapScene builds a map's chunks and
// materials and draws them on a Stage, with the look's sky, light, fog, curvature and
// post-processing, lays the host's grid and area lines on the ground, and captures images. No UI
// and no game: apps build their own 3D view around it.

export { MapScene, type CaptureLooks, type LookOptions } from "./map-scene";
export { DEFAULT_WALK, Stage, type CameraKind } from "./stage";
export { curved, curvedLine, lit, MaterialSet, shared, texturesReady } from "./materials";
export { light, LIGHT_PARS, SHADOW_RECORD, SHADOW_WRAP } from "./light";
export { GroundLines, type LinesHost, type SceneLines } from "./ground-lines";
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
  type V3,
} from "./pick";
export { geometryOf, unitGeometry } from "./geometry";
