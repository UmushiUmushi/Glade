// Material specs -> three.js materials. The host owns the shader chunks every material shares:
// curvature (y -= d² / (2 · radius), d = horizontal distance from the camera's ground point,
// applied after the model matrix; shadows, picking and measurements use the undisplaced world) and
// noise, plus the shared uniforms (time, flat colors, curvature). A game's spec with the same key
// is updated in place: only uniform values change, so style edits and preset switches need no
// recompile and no geometry rebuild.

import {
  AddEquation,
  BackSide,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  DstColorFactor,
  FrontSide,
  Material,
  MeshBasicMaterial,
  MeshToonMaterial,
  LinearFilter,
  LinearMipmapLinearFilter,
  NearestFilter,
  NormalBlending,
  OneFactor,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  ShaderChunk,
  ShaderMaterial,
  Texture,
  TextureLoader,
  UniformsLib,
  UniformsUtils,
  Vector2,
  Vector3,
  Vector4,
  ZeroFactor,
  type WebGLProgramParametersWithUniforms,
} from "three";
import type { MaterialSpec, TextureValue, UniformValue } from "@glade/render";
import { skyHaze, skyHazeColor, STAR_POINTS, sunShows, type Look } from "@glade/render";
import { light, withChain, withShown } from "./light";
import { shown, type PostLook } from "./post";

// ---- shared shader chunks ----

const CURVE_PARS = /* glsl */ `
uniform float uCurve;
uniform vec2 uCurveCenter;
vec4 gladeCurve(vec4 world) {
  vec2 d = world.xz - uCurveCenter;
  world.y -= dot(d, d) * uCurve;
  return world;
}
`;

// vGladeWorld: the point in the world before the bend, for the light chain (light.ts).
const CURVE_PROJECT = /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
vGladeWorld = mvPosition.xyz;
mvPosition = viewMatrix * gladeCurve( mvPosition );
gl_Position = projectionMatrix * mvPosition;
`;

const NOISE = /* glsl */ `
float gladeHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float gladeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(gladeHash(i), gladeHash(i + vec2(1.0, 0.0)), u.x),
             mix(gladeHash(i + vec2(0.0, 1.0)), gladeHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float gladeFbm(vec2 p) {
  return 0.55 * gladeNoise(p) + 0.3 * gladeNoise(p * 2.13 + 7.1) + 0.15 * gladeNoise(p * 4.37 + 3.3);
}
`;

const chunks = ShaderChunk as unknown as Record<string, string>;
chunks.glade_noise = NOISE;
chunks.glade_curve_pars = CURVE_PARS;

/** Uniforms every material shares. */
export const shared = {
  uCurve: { value: 0 },
  uCurveCenter: { value: new Vector2() },
  /** Ground height at the curvature center: with the camera's height it sets the horizon's dip. */
  uCurveGround: { value: 0 },
  uTime: { value: 0 },
  uFlat: { value: 0 },
};

type Shader = WebGLProgramParametersWithUniforms;

function withCurve(shader: Shader): void {
  shader.uniforms.uCurve = shared.uCurve;
  shader.uniforms.uCurveCenter = shared.uCurveCenter;
  shader.vertexShader =
    CURVE_PARS +
    "varying vec3 vGladeWorld;\n" +
    shader.vertexShader.replace("#include <project_vertex>", CURVE_PROJECT);
}

/** Give any built-in material (basic, line) the curvature chunk. */
export function curved<T extends Material>(m: T, key: string): T {
  m.onBeforeCompile = (s) => withCurve(s);
  m.customProgramCacheKey = () => `glade-curved-${key}`;
  return m;
}

/**
 * Give a built-in lit material (toon) the curvature chunk and the light chain: where the look has
 * a chain it is lit by it, like the map's own materials (the walk view's figure).
 */
export function lit<T extends Material>(m: T, key: string): T {
  m.onBeforeCompile = (s) => {
    withCurve(s);
    withChain(s);
  };
  m.customProgramCacheKey = () => `glade-lit-${key}`;
  return m;
}

/** Where three's LineMaterial places each end of a piece, and the same bent with the world. */
const LINE_ENDS: [string, string][] = [
  [
    "vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );",
    "vec4 start = viewMatrix * gladeCurve( modelMatrix * vec4( instanceStart, 1.0 ) );",
  ],
  [
    "vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );",
    "vec4 end = viewMatrix * gladeCurve( modelMatrix * vec4( instanceEnd, 1.0 ) );",
  ],
];

/** Bend a line material's shader (three's LineMaterial) with the world: both ends of each piece. */
export function bendLine(s: Shader): void {
  s.uniforms.uCurve = shared.uCurve;
  s.uniforms.uCurveCenter = shared.uCurveCenter;
  let vertex = s.vertexShader;
  for (const [from, to] of LINE_ENDS) {
    if (!vertex.includes(from)) throw new Error("three's line shader changed: can't bend it");
    vertex = vertex.replace(from, to);
  }
  s.vertexShader = CURVE_PARS + vertex;
}

/**
 * Give a line material a number of pixels wide (three's LineMaterial) the curvature chunk: both
 * ends of each piece bend with the world.
 */
export function curvedLine<T extends Material>(m: T, key: string): T {
  m.onBeforeCompile = bendLine;
  m.customProgramCacheKey = () => `glade-curved-line-${key}`;
  return m;
}

function gradientMap(steps: number): DataTexture {
  const n = Math.max(2, Math.round(steps));
  const data = new Uint8Array(n);
  for (let i = 0; i < n; i++) data[i] = Math.round(255 * (0.5 + (0.5 * i) / (n - 1)));
  const t = new DataTexture(data, n, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const isTexture = (v: unknown): v is TextureValue => !!v && typeof v === "object" && "texture" in v;

/** Textures by key, uploaded once and shared by every material that names them. */
const textures = new Map<string, Texture>();
/** Images still loading. */
const loading = new Set<Promise<unknown>>();
const loader = new TextureLoader();

/** Resolves once every texture image asked for so far has loaded (or failed). */
export async function texturesReady(): Promise<void> {
  while (loading.size) await Promise.all([...loading]);
}

function textureOf({ texture: t }: TextureValue): Texture {
  let tex = textures.get(t.key);
  if (!tex) {
    if ("url" in t) {
      const done = loader.loadAsync(t.url).then(
        (img) => {
          /* eslint-disable @typescript-eslint/no-non-null-assertion -- set just below, before the load ends */
          tex!.image = img.image;
          tex!.needsUpdate = true;
          /* eslint-enable @typescript-eslint/no-non-null-assertion -- end of the lines above */
        },
        (e) => console.warn(`texture ${t.key}: ${e}`),
      );
      loading.add(done);
      void done.finally(() => loading.delete(done));
      // Mid grey until it loads (a detail map's neutral value), not black.
      const grey = document.createElement("canvas");
      grey.width = grey.height = 1;
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- a new canvas always gives a 2D context
      const g = grey.getContext("2d")!;
      g.fillStyle = "#808080";
      g.fillRect(0, 0, 1, 1);
      tex = new Texture(grey);
      tex.needsUpdate = true;
    } else {
      tex = new DataTexture(t.data, t.width, t.height, RGBAFormat);
      tex.needsUpdate = true;
    }
    tex.wrapS = tex.wrapT = RepeatWrapping;
    tex.magFilter = LinearFilter;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    // The ground is seen at a low angle: keep its detail along the view.
    tex.anisotropy = 8;
    textures.set(t.key, tex);
  }
  return tex;
}

/** A uniform value as three.js wants it: colors as Color, color lists as Color[], textures. */
function uniformValue(v: UniformValue): unknown {
  if (isTexture(v)) return textureOf(v);
  if (isColor(v)) return new Color(v);
  if (Array.isArray(v) && v.length && isColor(v[0]))
    return (v as string[]).map((c) => new Color(c));
  return Array.isArray(v) ? [...v] : v;
}

/** Update a uniform in place (keeps Color and array identities). */
function setUniform(u: { value: unknown }, v: UniformValue): void {
  if (isColor(v) && u.value instanceof Color) u.value.set(v);
  else if (Array.isArray(v) && Array.isArray(u.value) && u.value.length === v.length) {
    v.forEach((x, i) => {
      const cur = (u.value as unknown[])[i];
      if (cur instanceof Color && isColor(x)) cur.set(x);
      else (u.value as unknown[])[i] = x;
    });
  } else u.value = uniformValue(v);
}

const SIDES = { front: FrontSide, back: BackSide, double: DoubleSide };

interface Built {
  spec: MaterialSpec;
  material: Material;
  uniforms: Record<string, { value: unknown }>;
}

/** The game's materials, rebuilt only when a spec's key changes. */
export class MaterialSet {
  private built = new Map<string, Built>();

  get(name: string): Material | undefined {
    return this.built.get(name)?.material;
  }

  has(name: string): boolean {
    return this.built.has(name);
  }

  /** Apply a fresh set of specs; returns true when the set of names or programs changed. */
  apply(specs: Record<string, MaterialSpec>): boolean {
    let changed = false;
    for (const [name, b] of this.built) {
      if (!specs[name] || specs[name].key !== b.spec.key) {
        b.material.dispose();
        this.built.delete(name);
        changed = true;
      }
    }
    for (const [name, spec] of Object.entries(specs)) {
      const b = this.built.get(name);
      if (b) this.update(b, spec);
      else {
        this.built.set(name, this.build(spec));
        changed = true;
      }
    }
    return changed;
  }

  private build(spec: MaterialSpec): Built {
    const uniforms: Record<string, { value: unknown }> = {};
    for (const [k, v] of Object.entries(spec.uniforms ?? {}))
      uniforms[k] = { value: uniformValue(v) };
    let material: Material;
    if (spec.base === "shader") {
      const m = new ShaderMaterial({
        uniforms: UniformsUtils.merge([UniformsLib.fog]),
        vertexShader: spec.vertexShader ?? "",
        fragmentShader: spec.fragmentShader ?? "",
        fog: spec.fog ?? false,
      });
      Object.assign(m.uniforms, uniforms, shared, light);
      material = m;
    } else {
      const params = { color: spec.color ?? "#ffffff" };
      const m = spec.base === "toon" ? new MeshToonMaterial(params) : new MeshBasicMaterial(params);
      const patch = (s: Shader) => {
        withCurve(s);
        // Where the look has a light chain a lit material is lit by it, and an unlit one shows
        // its colour as written; a material's own patches may call the chain (glade_light_pars).
        if (spec.base === "toon") withChain(s);
        else withShown(s);
        Object.assign(s.uniforms, uniforms, { uTime: shared.uTime, uFlat: shared.uFlat });
        for (const [a, b] of spec.vertexPatches ?? [])
          s.vertexShader = s.vertexShader.replace(a, b);
        for (const [a, b] of spec.fragmentPatches ?? []) {
          s.fragmentShader = s.fragmentShader.replace(a, b);
        }
      };
      m.onBeforeCompile = patch;
      if (spec.fog !== undefined) m.fog = spec.fog;
      material = m;
    }
    material.customProgramCacheKey = () => `glade-${spec.key}`;
    const b: Built = { spec, material, uniforms };
    this.update(b, spec);
    return b;
  }

  private update(b: Built, spec: MaterialSpec): void {
    b.spec = spec;
    const m = b.material;
    for (const [k, v] of Object.entries(spec.uniforms ?? {})) {
      if (b.uniforms[k]) setUniform(b.uniforms[k], v);
    }
    m.side = SIDES[spec.side ?? "front"];
    m.transparent = spec.transparent ?? false;
    m.depthWrite = spec.depthWrite ?? true;
    m.opacity = spec.opacity ?? 1;
    m.alphaToCoverage = !!spec.alphaToCoverage;
    if (spec.blend === "multiply") {
      // What is drawn there already times this colour; its alpha is kept.
      m.blending = CustomBlending;
      m.blendEquation = AddEquation;
      m.blendSrc = DstColorFactor;
      m.blendDst = ZeroFactor;
      m.blendSrcAlpha = ZeroFactor;
      m.blendDstAlpha = OneFactor;
    } else m.blending = NormalBlending;
    m.polygonOffset = !!spec.polygonOffset;
    [m.polygonOffsetFactor, m.polygonOffsetUnits] = spec.polygonOffset ?? [0, 0];
    if (m instanceof MeshToonMaterial || m instanceof MeshBasicMaterial) {
      m.color.set(spec.color ?? "#ffffff");
    }
    if (m instanceof MeshToonMaterial) {
      m.gradientMap?.dispose();
      m.gradientMap = spec.gradientSteps ? gradientMap(spec.gradientSteps) : null;
    }
  }
}

/** Degrees above the horizon by which a flat view's backdrop has turned into the sky. */
export const BACKDROP_UP = 12;

/**
 * The sky dome (docs/look/README.md, The sky; the formulas are @glade/render's sky.ts, here in
 * GLSL): a gradient from horizon through an optional middle stop to top (by degrees above the
 * horizon the viewer sees), four-pointed stars down to the horizon, the sun with its glow, small
 * flat clouds low over the horizon, and the haze's far colour low down by the hour. Also, for a
 * look that asks, shooting stars and glowing glyphs.
 */
export function skyMaterial(): ShaderMaterial {
  const m = new ShaderMaterial({
    uniforms: {
      uTop: { value: new Color() },
      uMid: { value: new Color() },
      uHorizon: { value: new Color() },
      uMidAt: { value: 0 },
      uTopAt: { value: 90 },
      /** Stars: their colour; how strongly they show, the patch (degrees), the share with a star. */
      uStarColor: { value: new Color() },
      uStars: { value: new Vector3() },
      /** Across, degrees: the smallest star and the largest. */
      uStarSize: { value: new Vector2() },
      /** The sun: azimuth and elevation (radians), its radius (degrees), how much of it shows. */
      uSun: { value: new Vector4() },
      uSunCore: { value: new Color() },
      uSunRim: { value: new Color() },
      uSunGlow: { value: new Color() },
      /** Its glow's strength at the rim, and how far past the rim it reaches (degrees). */
      uSunGlowAt: { value: new Vector2(0, 1) },
      /** Clouds: how much shows, how many round the sky, their band (degrees up). */
      uCloudColor: { value: new Color() },
      uClouds: { value: new Vector4() },
      /** Across, degrees: the smallest cloud and the largest; their drift, degrees a second. */
      uCloudSize: { value: new Vector3() },
      /** The haze's far colour (light values), and how much of it the horizon takes, fading by `y` degrees up. */
      uSkyHaze: { value: new Color() },
      uSkyHazeAt: { value: new Vector2(0, 1) },
      uMeteors: { value: 0 },
      uGlyphs: { value: 0 },
      uGlyphShape: { value: 0 },
      uGlyphSize: { value: 3 },
      uGlyphColor: { value: new Color() },
      /** The flat views' backdrop (light.ts): its colour, and 1 while a flat view shows it. */
      uBackdrop: light.uBackdrop,
      uTime: shared.uTime,
      uCurve: shared.uCurve,
      uCurveGround: shared.uCurveGround,
    },
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`,
    fragmentShader: /* glsl */ `
${NOISE}
#define STAR_POINTS ${STAR_POINTS.toFixed(4)}
uniform vec3 uTop, uMid, uHorizon, uStarColor, uSunCore, uSunRim, uSunGlow, uCloudColor, uSkyHaze;
uniform float uMidAt, uTopAt, uTime, uCurve, uCurveGround;
uniform vec3 uStars, uCloudSize;
uniform vec4 uSun, uClouds;
uniform vec2 uStarSize, uSunGlowAt, uSkyHazeAt;
uniform float uMeteors, uGlyphs, uGlyphShape, uGlyphSize;
uniform vec3 uGlyphColor;
uniform vec4 uBackdrop;
varying vec3 vDir;
// 0..1 from a point, by chance but always the same, with no sine so every graphics card agrees
// (sky.ts skyHash): where the stars and clouds stand.
float gladeSkyHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
// A four-pointed star size degrees across at p (degrees from its middle): how far outside its
// edge, in degrees. Its sides curve in between the points (sky.ts starEdge).
float gladeStar4(vec2 p, float size) {
  float r = 0.5 * size;
  vec2 q = abs(p) / r;
  float f = pow(q.x, STAR_POINTS) + pow(q.y, STAR_POINTS);
  return (pow(f, 1.0 / STAR_POINTS) - 1.0) * r;
}
float gladeSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
// A small flat cloud w degrees across at p (degrees from its middle): how far outside its edge,
// in degrees. A long rounded base, two puffs on top, flat underneath (sky.ts cloudEdge).
float gladeCloudEdge(vec2 p, float w) {
  vec2 q = p / w;
  float base = length(vec2(max(abs(q.x) - 0.36, 0.0), q.y)) - 0.12;
  float puffs = min(length(q - vec2(-0.12, 0.07)) - 0.17, length(q - vec2(0.15, 0.04)) - 0.13);
  return max(gladeSmin(base, puffs, 0.08), -q.y - 0.1) * w;
}
// Signed distance to a glyph (unit size, centered): 0 paw, 1 heart, 2 crescent moon.
float gladeGlyph(vec2 p, float shape) {
  if (shape < 0.5) {
    float pad = length((p - vec2(0.0, -0.14)) / vec2(0.26, 0.2)) - 1.0;
    pad *= 0.2;
    float toes = min(
      min(length(p - vec2(-0.27, 0.1)), length(p - vec2(0.27, 0.1))) - 0.09,
      min(length(p - vec2(-0.1, 0.28)), length(p - vec2(0.1, 0.28))) - 0.1);
    return min(pad, toes);
  }
  if (shape < 1.5) {
    // Inigo Quilez's heart, scaled to about 0.7 across.
    vec2 q = vec2(abs(p.x), p.y + 0.3) * 1.6;
    if (q.y + q.x > 1.0) return (length(q - vec2(0.25, 0.75)) - 0.35355) / 1.6;
    vec2 e = q - 0.5 * max(q.x + q.y, 0.0);
    return sqrt(min(dot(q - vec2(0.0, 1.0), q - vec2(0.0, 1.0)), dot(e, e))) * sign(q.x - q.y) / 1.6;
  }
  return max(length(p) - 0.3, -(length(p - vec2(0.13, 0.08)) - 0.26));
}
void main() {
  vec3 d = normalize(vDir);
  // Measure up from the horizon the viewer sees: on a curved world it dips below level by
  // atan(2 sqrt(h k)) for a camera h above the ground (k = uCurve), so the walk camera, which
  // looks down past level, still sees the whole gradient, stars and all.
  float dip = uCurve > 0.0 ? atan(2.0 * sqrt(max(cameraPosition.y - uCurveGround, 0.0) * uCurve)) : 0.0;
  // Below the horizon the sky continues as a reflection of itself (with its own stars), so a
  // camera looking down past the land, as the top and iso views do on a flat world, sees sky.
  float raw = asin(clamp(d.y, -1.0, 1.0)) + dip;
  float below = step(raw, 0.0);
  float el = abs(raw);
  float t = clamp(sin(el), 0.0, 1.0);
  // The reflection stays near the horizon's color for longer, so the land's edge meets it softly.
  float deg = degrees(el) * mix(1.0, 0.35, below);
  vec3 col;
  if (uMidAt > 0.0) {
    col = deg < uMidAt
      ? mix(uHorizon, uMid, smoothstep(0.0, uMidAt, deg))
      : mix(uMid, uTop, smoothstep(uMidAt, max(uTopAt, uMidAt + 1.0), deg));
  } else {
    col = mix(uHorizon, uTop, pow(uTopAt >= 90.0 ? t : clamp(deg / uTopAt, 0.0, 1.0), 0.55));
  }
  // Where on the sky: compass degrees round (0 north, 90 east), degrees up from the horizon. One
  // pixel in degrees keeps every edge clean at every zoom.
  float az = degrees(atan(d.x, -d.z));
  float up = degrees(el);
  float px = clamp(fwidth(up), 1e-4, 1.0);
  float lift = cos(radians(up));
  // Stars: patches uStars.y degrees on a side in rows up the sky, as many round each row as fit;
  // uStars.z of them hold a four-pointed star at a chance place, of a chance size, a little turned.
  if (uStars.x > 0.0) {
    float cell = uStars.y;
    float row = floor(up / cell);
    float rowUp = (row + 0.5) * cell;
    float n = max(1.0, floor(360.0 * cos(radians(min(rowUp, 89.0))) / cell));
    float w = 360.0 / n;
    float k = floor((az + 180.0) / w);
    vec2 id = vec2(k, row + below * 1000.0);
    if (gladeSkyHash(id + 0.37) < uStars.z) {
      vec2 j = vec2(gladeSkyHash(id + 5.1), gladeSkyHash(id + 8.3)) - 0.5;
      float size = mix(uStarSize.x, uStarSize.y, pow(gladeSkyHash(id + 2.9), 2.0));
      vec2 p = vec2((az - ((k + 0.5 + 0.5 * j.x) * w - 180.0)) * lift, up - (rowUp + 0.5 * j.y * cell));
      float r = (gladeSkyHash(id + 4.4) - 0.5) * 0.4;
      p = vec2(p.x * cos(r) - p.y * sin(r), p.x * sin(r) + p.y * cos(r));
      float on = 1.0 - smoothstep(-0.5 * px, 0.5 * px, gladeStar4(p, size));
      col = mix(col, uStarColor, on * uStars.x * smoothstep(0.0, 1.5, up));
    }
  }
  // The old low-sky fade, for shooting stars and glyphs.
  float low = smoothstep(-0.005, 0.03, t);
  vec2 sp = vec2(atan(d.z, d.x) * 60.0, el * 60.0 + below * 1000.0);
  // Shooting stars: parallel streaks rising to the right, each a thin line with a bright head
  // fading along its tail, drifting slowly along itself.
  if (uMeteors > 0.0) {
    vec2 m = sp / vec2(14.0, 6.0);
    float ang = 0.42;
    vec2 r = vec2(m.x * cos(ang) + m.y * sin(ang), -m.x * sin(ang) + m.y * cos(ang));
    r.x -= uTime * 0.05;
    vec2 cellM = vec2(floor(r.x / 3.0), floor(r.y));
    float hm = gladeHash(cellM + 41.3);
    float along = fract(r.x / 3.0);
    float across = fract(r.y) - (0.2 + 0.6 * gladeHash(cellM + 7.7));
    float len = 0.4 + 0.5 * gladeHash(cellM + 2.9);
    float head = 0.95;
    float tail = smoothstep(head - len, head, along) * step(along, head);
    float width = 0.02 + 0.035 * tail;
    float line = (1.0 - smoothstep(width * 0.3, width, abs(across))) * tail;
    col = mix(col, vec3(1.0), clamp(line * step(1.0 - uMeteors * 0.6, hm) * low, 0.0, 1.0));
  }
  // Glyphs: rare glowing shapes, each with a soft halo.
  if (uGlyphs > 0.0) {
    vec2 gq = sp / (uGlyphSize * 2.2);
    vec2 gc = floor(gq);
    float hg = gladeHash(gc + 13.1);
    vec2 gp = (fract(gq) - 0.5 - 0.2 * (vec2(gladeHash(gc + 5.0), gladeHash(gc + 9.0)) - 0.5)) * 2.2;
    float rot = (gladeHash(gc + 1.7) - 0.5) * 0.9;
    gp = vec2(gp.x * cos(rot) - gp.y * sin(rot), gp.x * sin(rot) + gp.y * cos(rot));
    float sd = gladeGlyph(gp, uGlyphShape);
    float on = step(1.0 - uGlyphs * 0.12, hg) * low;
    float body = 1.0 - smoothstep(-0.01, 0.02, sd);
    float halo = exp(-max(sd, 0.0) * 14.0) * 0.45;
    vec3 gcol = mix(uGlyphColor, vec3(1.0, 0.97, 0.8), smoothstep(0.0, -0.12, sd) * 0.5);
    col = mix(col, uGlyphColor, clamp(halo * on, 0.0, 1.0));
    col = mix(col, gcol, clamp(body * on, 0.0, 1.0));
  }
  // The sun: a round disc, its core turning to its rim, with a glow round it that adds its light
  // to the sky (sky.ts sunAt). Only above the horizon: the land stands in front of it.
  if (uSun.w > 0.0 && below < 0.5) {
    float azr = radians(az);
    vec3 v = vec3(cos(raw) * sin(azr), sin(raw), -cos(raw) * cos(azr));
    vec3 s = vec3(cos(uSun.y) * sin(uSun.x), sin(uSun.y), -cos(uSun.y) * cos(uSun.x));
    float a = degrees(2.0 * asin(clamp(0.5 * length(v - s), 0.0, 1.0)));
    float r = uSun.z;
    float glow = uSunGlowAt.x * exp(-3.0 * max(a - r, 0.0) / max(uSunGlowAt.y, 1e-3));
    col += uSunGlow * glow * uSun.w;
    vec3 face = mix(uSunCore, uSunRim, smoothstep(0.35, 1.0, a / r));
    col = mix(col, face, (1.0 - smoothstep(r - 0.5 * px, r + 0.5 * px, a)) * uSun.w);
  }
  // Clouds: one in each of uClouds.y equal slices round the sky, at a chance place in it, in the
  // band uClouds.zw degrees up, of a chance width, drifting round; some face the other way.
  if (uClouds.x > 0.0 && below < 0.5) {
    float n = max(1.0, floor(uClouds.y + 0.5));
    float w = 360.0 / n;
    float drifted = mod(az - uCloudSize.z * uTime + 180.0, 360.0) - 180.0;
    float k = floor((drifted + 180.0) / w);
    vec2 id = vec2(k, 17.0);
    float azc = (k + 0.5 + 0.5 * (gladeSkyHash(id + 1.3) - 0.5)) * w - 180.0;
    vec2 p = vec2((drifted - azc) * lift, up - mix(uClouds.z, uClouds.w, gladeSkyHash(id + 2.7)));
    if (gladeSkyHash(id + 6.1) < 0.5) p.x = -p.x;
    float e = gladeCloudEdge(p, mix(uCloudSize.x, uCloudSize.y, gladeSkyHash(id + 3.9)));
    col = mix(col, uCloudColor, (1.0 - smoothstep(-0.5 * px, 0.5 * px, e)) * uClouds.x);
  }
  // The haze low down: the haze's far colour at the horizon, as much as the hour says, fading
  // out uSkyHazeAt.y degrees up (sky.ts skyHaze). Far land in the haze meets it in one colour.
  col = mix(col, uSkyHaze, uSkyHazeAt.x * (1.0 - smoothstep(0.0, max(uSkyHazeAt.y, 1e-3), up)));
  // A flat view (Iso) stands the map on the backdrop: the sky below the horizon is the backdrop,
  // which what lies round the map fades into, and it turns into the sky by ${BACKDROP_UP} degrees
  // up. So no horizon line shows at any tilt; tilted low, the sky shows above it.
  if (uBackdrop.w > 0.0) {
    col = mix(uBackdrop.rgb, col, below > 0.5 ? 0.0 : smoothstep(0.0, ${BACKDROP_UP.toFixed(1)}, up));
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
  m.customProgramCacheKey = () => "glade-sky";
  return m;
}

/**
 * `post`: the look's post when it runs; the sky's colors are undone against it (post.ts shown).
 * With the light chain (the post's tone curve) the sun shows and the horizon takes the haze as the
 * chain's hour says.
 */
export function applySky(m: ShaderMaterial, look: Look, post: PostLook | null = null): void {
  const u = m.uniforms;
  const sky = look.sky;
  u.uTop.value.copy(shown(sky.top, post));
  u.uMid.value.copy(shown(sky.mid ?? sky.top, post));
  u.uMidAt.value = sky.mid ? (sky.midAt ?? 10) : 0;
  u.uTopAt.value = sky.topAt ?? 90;
  u.uHorizon.value.copy(shown(sky.horizon, post));
  const chain = post?.tone ? look.light.chain : undefined;
  const stars = sky.stars;
  u.uStars.value.set(stars?.amount ?? 0, stars?.cell ?? 1, stars?.share ?? 0);
  u.uStarSize.value.set(...(stars?.size ?? [0, 0]));
  u.uStarColor.value.copy(shown(stars?.color ?? "#ffffff", post));
  const sun = sky.sun;
  const rad = Math.PI / 180;
  u.uSun.value.set(
    (sun?.azimuth ?? 0) * rad,
    (sun?.elevation ?? 0) * rad,
    (sun?.size ?? 0) / 2,
    sun ? sunShows(chain) : 0,
  );
  u.uSunCore.value.copy(shown(sun?.core ?? "#ffffff", post));
  u.uSunRim.value.copy(shown(sun?.rim ?? "#ffffff", post));
  u.uSunGlow.value.copy(shown(sun?.glow.color ?? "#ffffff", post));
  u.uSunGlowAt.value.set(sun?.glow.strength ?? 0, sun?.glow.reach ?? 1);
  const clouds = sky.clouds;
  u.uClouds.value.set(
    clouds?.amount ?? 0,
    clouds?.count ?? 1,
    clouds?.band[0] ?? 0,
    clouds?.band[1] ?? 0,
  );
  u.uCloudSize.value.set(clouds?.size[0] ?? 0, clouds?.size[1] ?? 0, clouds?.speed ?? 0);
  u.uCloudColor.value.copy(shown(clouds?.color ?? "#ffffff", post));
  // The haze's colour is a light value already, as the chain mixes it on far land.
  u.uSkyHaze.value.setRGB(...(chain ? skyHazeColor(chain) : ([0, 0, 0] as const)));
  u.uSkyHazeAt.value.set(chain ? skyHaze(chain, 0) : 0, chain?.dome?.reach ?? 1);
  u.uMeteors.value = sky.meteors ?? 0;
  const g = sky.glyphs;
  u.uGlyphs.value = g?.amount ?? 0;
  u.uGlyphShape.value = ["paw", "heart", "moon"].indexOf(g?.shape ?? "paw");
  u.uGlyphSize.value = g?.size ?? 3;
  u.uGlyphColor.value.set(g?.color ?? "#ffc040");
}
