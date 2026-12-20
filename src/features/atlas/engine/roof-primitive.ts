import type { Matrix4, Scene, Primitive } from "cesium";
import type { Library } from "./environment";
import type { Mesh } from "./street-detail-mesh";
import { streetGeometry, streetVertex } from "./street-detail";

// The alpha channel carries surface finish. Opaque terraces share a single draw.
const fragmentShaderSource = `
in vec4 v_tone;
in vec3 v_positionEC;
in vec3 v_world;
in float v_day;
uniform float u_wet;
void main(){
 vec3 n=normalize(cross(dFdx(v_positionEC),dFdy(v_positionEC)));
 vec3 eye=normalize(-v_positionEC);
 float direct=max(0.,dot(n,czm_sunDirectionEC));
 float gloss=v_tone.a;
 float reflection=pow(max(dot(n,normalize(eye+czm_sunDirectionEC)),0.),mix(9.,66.,gloss));
 float rim=pow(1.-abs(dot(n,eye)),4.);
 vec3 p=fract(floor(v_world*7.)*.1031);
 p+=dot(p,p.yzx+33.33);
 float variation=fract((p.x+p.y)*p.z)-.5;
 float level=mix(.18,.72+direct*.39,v_day)*(1.-u_wet*.16);
 vec3 base=v_tone.rgb*(1.+variation*.065*(1.-gloss))*level;
 vec3 gleam=vec3(.89,.91,1.)*(reflection*direct*(.025+.24*gloss+.07*u_wet)+rim*gloss*.11);
 out_FragColor=vec4(base+v_day*gleam,1.);
}`;

export function roofPrimitive(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  mesh: Mesh,
  wet: () => number,
): Primitive {
  const appearance = Object.assign(
    new C.Appearance({
      translucent: false,
      closed: false,
      vertexShaderSource: streetVertex,
      fragmentShaderSource,
      renderState: { depthTest: { enabled: true }, cull: { enabled: false } },
    }),
    {
      uniforms: {
        get u_wet() {
          return wet();
        },
      },
    },
  );
  const primitive = new C.Primitive({
    geometryInstances: new C.GeometryInstance({
      geometry: streetGeometry(C, mesh),
    }),
    modelMatrix: frame,
    appearance,
    allowPicking: false,
    asynchronous: false,
    compressVertices: false,
    shadows: C.ShadowMode.ENABLED,
  });
  scene.primitives.add(primitive);
  return primitive;
}
