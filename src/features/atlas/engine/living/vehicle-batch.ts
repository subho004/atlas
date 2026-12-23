import { asset } from "@/lib/assets";
import type { Cartesian3, Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
import { fleetKinds, fleetStyle, riderColor } from "./fleet-style";
import { courierKit } from "./courier";
import {
  cellWidth,
  cellHeight,
  fleetView,
  overhead,
  projection,
} from "./fleet-views";
import { spriteBatch } from "./sprite-batch";
import type { Actor } from "./types";

// The flight population ceiling is 255 at normal settings, 1.3× at maximum.
const capacity = Math.round(255 * 1.3);
const registry = new Map(
  fleetKinds.map((kind, row) => {
    const style = fleetStyle(kind, 0);
    const views = Array.from({ length: overhead + 1 }, (_, i) =>
      projection(style, i),
    );
    return [kind, { row, views, height: style.height }];
  }),
);

const vertexShaderSource = `
in vec3 position3DHigh;
in vec3 position3DLow;
in float batchId;
in vec2 st;
out vec2 v_uv;
out vec4 v_paint;
out vec4 v_cloth;
void main(){
 vec4 size=czm_batchTable_layoutPose(batchId);
 if(size.x<=0.){
   gl_Position=vec4(2.,2.,2.,1.);
   return;
 }
 vec4 p=czm_computePosition();
 p.xyz+=czm_batchTable_centerLocal(batchId);
 vec2 offset=(st-.5)*size.xy;
 vec4 paint=czm_batchTable_bodyDye(batchId);
 vec4 cloth=czm_batchTable_riderDye(batchId);
 bool top=size.z==${overhead}.;
 if(top){
   float c=cos(paint.w),s=sin(paint.w);
   p.xy+=mat2(c,s,-s,c)*vec2(-offset.y,offset.x);
 }
 vec4 eye=czm_modelViewRelativeToEye*p;
 if(!top)eye.xy+=offset;
 gl_Position=czm_projection*eye;
 vec2 halfTexel=.5/vec2(${cellWidth}.,${cellHeight}.);
 vec2 uv=clamp(st,halfTexel,1.-halfTexel);
 v_uv=(vec2(size.z,${fleetKinds.length - 1}.-size.w)+uv)/vec2(${(overhead + 1) * 2}.,${fleetKinds.length}.);
 v_paint=vec4(paint.rgb,abs(cloth.w));
 v_cloth=vec4(cloth.rgb,float(cloth.w<0.));
}`;

const fragmentShaderSource = `
in vec2 v_uv;
in vec4 v_paint;
in vec4 v_cloth;
void main(){
 vec4 base=fleetSample(v_uv);
 if(base.a<.12)discard;
 vec3 mask=fleetSample(v_uv+vec2(.5,0.)).rgb;
 vec3 color=(base.rgb+v_paint.rgb*mask.r+v_cloth.rgb*mask.g)*v_paint.w;
 float red=smoothstep(.12,.55,base.r-base.g);
 vec3 lamps=mix(vec3(1.,.91,.67),vec3(1.,.055,.015),red);
 color+=mask.b*lamps*(1.2-v_paint.w+red*v_cloth.w);
 out_FragColor=czm_gammaCorrect(vec4(color,base.a));
}`;
type Attributes = {
  centerLocal: Float32Array;
  layoutPose: Float32Array;
  bodyDye: Float32Array;
  riderDye: Float32Array;
};
function dye(color: string) {
  return new Float32Array(
    [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).concat(0),
  );
}
function finish(kind: string, seed: number) {
  const kit = kind === "courier" ? courierKit(seed) : undefined;
  return {
    kind,
    seed,
    body: dye(fleetStyle(kind, seed).color),
    rider: dye(kit?.color ?? riderColor(seed)),
  };
}

export function vehicleBatch(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const material = new C.Material({
    fabric: {
      type: "AtlasFleetViews",
      uniforms: { fleetSheet: asset("/atlas/fleet-views.webp") },
      source: `vec4 fleetSample(vec2 uv){
     if(fleetSheetDimensions.x<=1)discard;
     return texture(fleetSheet,uv);
   }`,
    },
    translucent: false,
  });
  const batch = spriteBatch(C, scene, frame, signal, {
    capacity,
    fields: { bodyDye: 4, riderDye: 4 },
    material,
    vertexShaderSource,
    fragmentShaderSource,
  });
  const paints = new WeakMap<Actor, ReturnType<typeof finish>>();
  const slots: Attributes[] = [];
  const center = new Float32Array(3),
    pose = new Float32Array(4),
    hidden = new Float32Array(4);
  let used = 0,
    last = 0;
  function show(a: Actor, eye: Cartesian3, brightness: number) {
    if (!batch.ready || used >= capacity) return;
    const type = registry.get(a.kind);
    if (!type) return;
    const slot = (slots[used] ??= batch.getGeometryInstanceAttributes(
      used,
    ) as Attributes);
    let color = paints.get(a);
    if (!color || color.kind !== a.kind || color.seed !== a.seed) {
      color = finish(a.kind, a.seed);
      paints.set(a, color);
    }
    const view = fleetView(a.yaw, eye.x - a.x, eye.y - a.y, eye.z - a.z);
    const size = type.views[view];
    center[0] = a.x;
    center[1] = a.y;
    center[2] = a.z + type.height * 0.5;
    pose[0] = size.width;
    pose[1] = size.height;
    pose[2] = view;
    pose[3] = type.row;
    color.body[3] = a.yaw;
    // Pack brake state into the sign of the strictly positive light factor.
    color.rider[3] = a.braking ? -brightness : brightness;
    slot.centerLocal = center;
    slot.layoutPose = pose;
    slot.bodyDye = color.body;
    slot.riderDye = color.rider;
    used++;
  }
  function end() {
    for (let i = used; i < last; i++) slots[i].layoutPose = hidden;
    batch.show = !batch.ready || used > 0;
    last = used;
    used = 0;
  }
  return { show, end };
}
