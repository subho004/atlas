import type { Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
import {
  cardAspect,
  cardHeight,
  distantLook,
  paintPedestrian,
  pedestrianFrames,
  pedestrianKey,
} from "./pedestrian-sprites";
import { width, height } from "./sprite-painter";
import type { Actor } from "./types";

const columns = 28;
const rows = Math.ceil(pedestrianFrames / columns);
// Maximum live demand is 152 walkers at 1.3×, including animals.
const capacity = 200;

function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = columns * width;
  canvas.height = rows * height;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas unavailable");
  const cell = context.createImageData(width, height);
  for (let i = 0; i < pedestrianFrames; i++) {
    cell.data.fill(0);
    paintPedestrian(i, cell.data);
    context.putImageData(
      cell,
      (i % columns) * width,
      Math.floor(i / columns) * height,
    );
  }
  return canvas;
}

const vertexShaderSource = `
in vec3 position3DHigh;
in vec3 position3DLow;
in float batchId;
in vec2 st;
out vec2 v_cell;
out vec2 v_uv;
out mat3 v_pigments;
out vec4 v_detail;

void main(){
  vec4 size=czm_batchTable_layoutPose(batchId);
  if(size.x<=0.){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec4 p=czm_computePosition();
  p.xyz+=czm_batchTable_centerLocal(batchId);
  vec4 eye=czm_modelViewRelativeToEye*p;
  eye.xy+=(st-.5)*size.xy;
  gl_Position=czm_projection*eye;
  v_uv=st;
  v_cell=vec2(mod(size.z,${columns}.),${rows - 1}.-floor(size.z/${columns}.));
  v_detail=vec4(czm_batchTable_hairDye(batchId)/255.,1.)*size.w;
  v_pigments=mat3(czm_batchTable_skinDye(batchId),czm_batchTable_shirtDye(batchId),
    czm_batchTable_pantsDye(batchId))*(size.w/255.);
}`;

const fragmentShaderSource = `
in vec2 v_cell;
in vec2 v_uv;
in mat3 v_pigments;
in vec4 v_detail;
void main(){
  vec2 halfTexel=.5/vec2(${width}.,${height}.);
  vec2 uv=(v_cell+clamp(v_uv,halfTexel,1.-halfTexel))/vec2(${columns}.,${rows}.);
  vec4 mask=crowdSample(uv);
  if(mask.a<.08) discard;
  float trim=1.-smoothstep(0.,.45,dot(mask.rgb,vec3(1.)));
  vec3 detail=v_uv.y>.56?v_detail.rgb:vec3(.18,.15,.14)*v_detail.w;
  vec3 rgb=v_pigments*mask.rgb+detail*trim;
  out_FragColor=czm_gammaCorrect(vec4(rgb,mask.a));
}`;

function quad(C: Library) {
  const attributes = new C.GeometryAttributes();
  attributes.position = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.DOUBLE,
    componentsPerAttribute: 3,
    values: new Float64Array(12),
  });
  attributes.st = new C.GeometryAttribute({
    componentDatatype: C.ComponentDatatype.FLOAT,
    componentsPerAttribute: 2,
    values: new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]),
  });
  return new C.Geometry({
    attributes,
    indices: new Uint16Array([0, 1, 2, 2, 1, 3]),
    primitiveType: C.PrimitiveType.TRIANGLES,
    boundingSphere: new C.BoundingSphere(C.Cartesian3.ZERO, 4500),
  });
}

function instance(C: Library, id: number) {
  const field = (length = 3) =>
    new C.GeometryInstanceAttribute({
      componentDatatype: C.ComponentDatatype.FLOAT,
      componentsPerAttribute: length,
      value: Array.from({ length }, () => 0),
    });
  return new C.GeometryInstance({
    geometry: quad(C),
    id,
    attributes: {
      centerLocal: field(),
      layoutPose: field(4),
      skinDye: field(),
      hairDye: field(),
      shirtDye: field(),
      pantsDye: field(),
    },
  });
}

type Attributes = {
  centerLocal: Float32Array;
  layoutPose: Float32Array;
  skinDye: number[];
  hairDye: number[];
  shirtDye: number[];
  pantsDye: number[];
};

export function crowdBatch(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const sheet = atlas();
  const material = new C.Material({
    fabric: {
      type: "AtlasPedestrianMasks",
      uniforms: { masks: C.Material.DefaultImageId },
      source: `vec4 crowdSample(vec2 st){
        if(masksDimensions.x<=1) discard;
        return texture(masks,st);
      }`,
    },
    translucent: false,
  });
  material.uniforms.masks = sheet;
  const batch = new C.Primitive({
    geometryInstances: Array.from({ length: capacity }, (_, i) =>
      instance(C, i),
    ),
    appearance: new C.Appearance({
      material,
      vertexShaderSource,
      fragmentShaderSource,
      translucent: false,
      renderState: {
        depthTest: { enabled: true },
        blending: C.BlendingState.ALPHA_BLEND,
      },
    }),
    modelMatrix: frame,
    asynchronous: false,
    allowPicking: false,
    compressVertices: false,
  });
  scene.primitives.add(batch);
  signal.addEventListener(
    "abort",
    () => {
      sheet.width = 0;
      if (!scene.isDestroyed()) scene.primitives.remove(batch);
      if (!material.isDestroyed()) material.destroy();
    },
    { once: true },
  );
  const looks = new WeakMap<Actor, ReturnType<typeof distantLook>>();
  const slots: Attributes[] = [];
  const wardrobe: ReturnType<typeof distantLook>[] = [];
  const center = new Float32Array(3);
  const pose = new Float32Array(4);
  const hidden = new Float32Array(4);
  let used = 0,
    last = 0;
  function show(
    a: Actor,
    bearing: number,
    cosPitch: number,
    brightness: number,
  ) {
    if (!batch.ready || used >= capacity) return;
    const slot = (slots[used] ??= batch.getGeometryInstanceAttributes(
      used,
    ) as Attributes);
    let look = looks.get(a);
    if (!look || look.seed !== a.seed || look.kind !== a.kind) {
      look = distantLook(a);
      looks.set(a, look);
    }
    const h = look.height * cardHeight;
    center[0] = a.x;
    center[1] = a.y;
    center[2] = a.z + h * 0.5;
    pose[0] = h * cardAspect * look.build;
    pose[1] = h * Math.max(0.35, cosPitch);
    pose[2] = pedestrianKey(a, look, bearing);
    pose[3] = brightness;
    slot.centerLocal = center;
    slot.layoutPose = pose;
    if (wardrobe[used] !== look) {
      slot.skinDye = look.skin;
      slot.hairDye = look.hair;
      slot.shirtDye = look.top;
      slot.pantsDye = look.bottom;
      wardrobe[used] = look;
    }
    used++;
  }
  function end() {
    // Cesium uploads a canvas on a later update. Release the CPU pixels
    // only once the sampler reports the actual dimensions.
    if (sheet.width && material.uniforms.masksDimensions.x === sheet.width)
      sheet.width = 0;
    for (let i = used; i < last; i++) slots[i].layoutPose = hidden;
    batch.show = !batch.ready || used > 0;
    last = used;
    used = 0;
  }
  return { show, end };
}
