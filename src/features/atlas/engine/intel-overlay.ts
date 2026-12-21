import type { Matrix4, Scene, PostProcessStage } from "cesium";
import type { District } from "../data";
import { heightField } from "./height-field";
import { ground } from "./terrain";
import {
  band,
  cell,
  columns,
  count,
  intel,
  reading,
  rows,
  useIntel,
  type Grid,
} from "../intelligence";
import type { Library } from "./environment";

const fragmentShader = `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform sampler2D heat;
uniform sampler2D buildings;
uniform vec3 eyeLocal;
uniform mat3 worldToLocal;
uniform vec4 scope;
in vec2 v_textureCoordinates;
void main(){
 vec2 uv=v_textureCoordinates;
 vec4 base=texture(colorTexture,uv);
 out_FragColor=base;
 float depth=texture(depthTexture,uv).r;
 if(depth>=.9999999)return;
 vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
 vec2 xy=eyeLocal.xy+(worldToLocal*czm_inverseViewRotation*(eye.xyz/eye.w)).xy;
 vec2 tile=(xy+vec2(32768.,24576.))/128.;
 if(any(lessThan(tile,vec2(0.)))||any(greaterThanEqual(tile,vec2(512.,576.))))return;
 vec2 tex=(floor(tile)+.5)/vec2(512.,576.);
 float b=texture(heat,vec2(tex.x,1.-tex.y)).r;
 vec3 tint=b>.83?vec3(1.,.36,.22):b>.5?vec3(1.,.77,.23):vec3(.12,.76,.79);
 float weight=b>0.1?.77:0.;
 if(weight>0.){
    vec2 edge=min(fract(tile),1.-fract(tile));
    if(min(edge.x,edge.y)<.004)weight=.95;
 }
 vec2 local=xy-scope.xy;
 if(scope.w>0. && all(greaterThanEqual(local,vec2(0.)))&&all(lessThan(local,vec2(1024.)))){
    if(scope.w>1.5) weight=0.;
    vec2 st=(floor(local)+.5)/1024.;
    vec2 roof=texture(buildings,vec2(st.x,1.-st.y)).rg;
    float h=roof.r*255.;
    if(h>.5){
      tint=h>=29.5?vec3(.87,.38,1.):h>=11.5?vec3(.34,.54,1.):vec3(.34,.96,.64);
      if(scope.w>1.5) tint=roof.g>.83?vec3(.53,.68,1.):roof.g>.58?vec3(.34,.96,.64):roof.g>.42?vec3(.12,.76,.79):roof.g>.16?vec3(1.,.77,.23):vec3(.87,.38,1.);
      weight=.94;
    }
 }
 float luma=dot(base.rgb,vec3(.21,.72,.07));
 out_FragColor.rgb=mix(base.rgb,tint*(.65+.6*luma),weight*scope.z);
}`;

function raster(width: number, height: number, bytes?: Uint8Array) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  if (bytes) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Missing canvas");
    const image = ctx.createImageData(width, height);
    image.data.set(bytes);
    ctx.putImageData(image, 0, 0);
  }
  return canvas;
}
function heatmap(grid: Grid, layer: number, minimum: number) {
  const pixels = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const n = band(layer, reading(grid, i, layer) ?? 0);
    pixels[i * 4] = n >= minimum ? n * 85 : 0;
    pixels[i * 4 + 3] = 255;
  }
  return raster(columns, rows, pixels);
}
type Vehicle = { x: number; y: number; motor: boolean };
export function intelOverlay(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: District,
  signal: AbortSignal,
) {
  const field = heightField(data, signal);
  const inverse = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const eye = new C.Cartesian3();
  const scope = new C.Cartesian4(0, 0, 0, 0);
  let stage: PostProcessStage | undefined;
  let palette = "";
  let heat: HTMLCanvasElement | undefined;
  let buildings: HTMLCanvasElement | undefined;
  let dirty = false;
  let dots: InstanceType<Library["PointPrimitiveCollection"]> | undefined;
  let next = 0;
  function remove() {
    if (stage) scene.postProcessStages.remove(stage);
    if (dots) scene.primitives.remove(dots);
    stage = dots = undefined;
    buildings = heat = undefined;
    field.update(
      0,
      0,
      false,
      () => {},
      () => {},
    );
    scope.w = 0;
    next = 0;
  }
  signal.addEventListener("abort", remove, { once: true });
  function publish(pixels: Uint8Array, west: number, south: number) {
    if (!stage) return;
    buildings = raster(1024, 1024, pixels);
    dirty = true;
    scope.x = west;
    scope.y = south;
    scope.w = 1;
    const p = useIntel.getState().probe;
    intel({
      heightError: false,
      probe: p ? { x: p.x, y: p.y, ...field.inspect(p.x, p.y) } : undefined,
    });
  }
  function traffic(actors: readonly Vehicle[] | undefined, opacity: number) {
    if (!dots) {
      dots = new C.PointPrimitiveCollection({ modelMatrix: frame });
      scene.primitives.add(dots);
    }
    const groups = new Map<number, number>();
    let total = 0;
    for (const a of actors ?? []) {
      if (!a.motor) continue;
      const key = cell(a.x, a.y);
      if (key < 0) continue;
      total++;
      groups.set(key, (groups.get(key) ?? 0) + 1);
    }
    let j = 0;
    for (const [key, n] of groups) {
      const x = (key % columns) * 128 - 32768 + 64,
        y = Math.floor(key / columns) * 128 - 24576 + 64;
      const dot = j < dots.length ? dots.get(j) : dots.add();
      dot.show = true;
      dot.position = new C.Cartesian3(x, y, ground(data.ground, x, y) + 2);
      dot.pixelSize = 8 + Math.min(21, Math.sqrt(n) * 5);
      dot.color = C.Color.WHITE.withAlpha(opacity);
      dot.outlineColor = C.Color.BLACK.withAlpha(opacity);
      dot.outlineWidth = 1;
      dot.disableDepthTestDistance = Number.POSITIVE_INFINITY;
      j++;
    }
    for (; j < dots.length; j++) dots.get(j).show = false;
    intel({ vehicles: actors ? total : undefined });
  }
  function update(
    x: number,
    y: number,
    stamp: number,
    actors?: readonly Vehicle[],
  ) {
    const state = useIntel.getState();
    if (!state.active || !state.grid) {
      if (stage) remove();
      return;
    }
    const key = state.layer + "/" + state.minimum;
    if (!state.heights && buildings) {
      buildings = undefined;
      dirty = true;
    }
    // Swapping canvas uniforms in place leaves Cesium without a sampler for one frame.
    if (!stage || palette !== key || dirty) {
      if (!scene.pickPositionSupported) {
        if (!state.error)
          intel({ error: "3D depth is unavailable on this device." });
        return;
      }
      if (stage) scene.postProcessStages.remove(stage);
      if (!heat || palette !== key)
        heat = heatmap(state.grid, state.layer, state.minimum);
      dirty = false;
      stage = new C.PostProcessStage({
        name: "atlas-intelligence",
        fragmentShader,
        uniforms: {
          worldToLocal: C.Matrix4.getMatrix3(inverse, new C.Matrix3()),
          eyeLocal: eye,
          scope,
          heat,
          buildings: buildings ?? raster(1, 1),
        },
      });
      scene.postProcessStages.add(stage);
      palette = key;
    }
    C.Matrix4.multiplyByPoint(inverse, scene.camera.positionWC, eye);
    scope.z = state.opacity / 100;
    if (!state.heights) scope.w = 0;
    else if (buildings) scope.w = state.showAccuracy && state.accuracy ? 2 : 1;
    field.update(
      x,
      y,
      state.heights,
      publish,
      () => intel({ heightError: true }),
      state.heights ? state.accuracy : undefined,
    );
    if (dots) dots.show = state.traffic;
    if (state.traffic && stamp >= next) {
      traffic(actors, scope.z);
      next = stamp + 500;
    }
  }
  function inspect(x: number, y: number) {
    if (!useIntel.getState().active) return false;
    intel({ probe: { x, y, ...field.inspect(x, y) } });
    return true;
  }
  return { update, inspect };
}
