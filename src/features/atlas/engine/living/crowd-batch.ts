import { spriteBatch } from "./sprite-batch";
import type { Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
import {
  cardAspect,
  cardHeight,
  distantLook,
  paintPedestrian,
  paintUmbrella,
  pedestrianFrames,
  pedestrianKey,
} from "./pedestrian-sprites";
import { width, height } from "./sprite-painter";
import type { Actor } from "./types";
import { canopies, canopyIndex } from "./weather-wear";

const columns = 28;
// One cell past the walkers holds the umbrella.
const rows = Math.ceil((pedestrianFrames + 1) / columns);
// Maximum live demand is 152 walkers at 1.3×, including animals, plus their
// umbrellas.
const capacity = 340;

function atlas() {
  const canvas = document.createElement("canvas");
  canvas.width = columns * width;
  canvas.height = rows * height;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas unavailable");
  const cell = context.createImageData(width, height);
  for (let i = 0; i <= pedestrianFrames; i++) {
    cell.data.fill(0);
    if (i === pedestrianFrames) paintUmbrella(cell.data);
    else paintPedestrian(i, cell.data);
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
  const batch = spriteBatch(C, scene, frame, signal, {
    capacity,
    fields: { skinDye: 3, hairDye: 3, shirtDye: 3, pantsDye: 3 },
    material,
    vertexShaderSource,
    fragmentShaderSource,
  });
  signal.addEventListener(
    "abort",
    () => {
      sheet.width = 0;
    },
    { once: true },
  );
  const looks = new WeakMap<Actor, ReturnType<typeof distantLook>>();
  const slots: Attributes[] = [];
  const wardrobe: object[] = [];
  const center = new Float32Array(3);
  const pose = new Float32Array(4);
  const hidden = new Float32Array(4);
  let used = 0,
    last = 0;
  const shades = canopies.map((css) => {
    const rgb = [1, 3, 5].map((i) => parseInt(css.slice(i, i + 2), 16));
    return { top: rgb, skin: rgb, bottom: rgb, hair: rgb };
  });
  function place(
    size: number[],
    dyes: Pick<
      ReturnType<typeof distantLook>,
      "top" | "skin" | "bottom" | "hair"
    >,
  ) {
    if (used >= capacity) return;
    const slot = (slots[used] ??= batch.getGeometryInstanceAttributes(
      used,
    ) as Attributes);
    pose.set(size);
    slot.centerLocal = center;
    slot.layoutPose = pose;
    if (wardrobe[used] !== dyes) {
      slot.skinDye = dyes.skin;
      slot.hairDye = dyes.hair;
      slot.shirtDye = dyes.top;
      slot.pantsDye = dyes.bottom;
      wardrobe[used] = dyes;
    }
    used++;
  }
  function show(
    a: Actor,
    bearing: number,
    cosPitch: number,
    brightness: number,
  ) {
    if (!batch.ready) return;
    let look = looks.get(a);
    if (
      !look ||
      look.seed !== a.seed ||
      look.kind !== a.kind ||
      look.winter !== a.winter
    ) {
      look = distantLook(a);
      looks.set(a, look);
    }
    const h = look.height * cardHeight;
    const flat = Math.max(0.35, cosPitch);
    center[0] = a.x;
    center[1] = a.y;
    center[2] = a.z + h * 0.5;
    const key = pedestrianKey(a, look, bearing);
    place([h * cardAspect * look.build, h * flat, key, brightness], look);
    if (!a.umbrella) return;
    // Lift the card until the baked canopy sits just above the head.
    center[2] = a.z + h * 1.32;
    place(
      [h * cardAspect * 1.5, h * flat, pedestrianFrames, brightness],
      shades[canopyIndex(a.seed)],
    );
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
