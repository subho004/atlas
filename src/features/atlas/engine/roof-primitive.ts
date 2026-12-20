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
float hashPatch(vec2 p){
 vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
 h+=dot(h,h.yzx+19.19);
 return fract((h.x+h.y)*h.z);
}
float plaster(vec2 p){
 vec2 a=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hashPatch(a),hashPatch(a+vec2(1.,0.)),f.x),
            mix(hashPatch(a+vec2(0.,1.)),hashPatch(a+vec2(1.)),f.x),f.y)-.5;
}
void main(){
 vec3 n=normalize(cross(dFdx(v_positionEC),dFdy(v_positionEC)));
 vec3 eye=normalize(-v_positionEC);
 float gloss=v_tone.a;
 float code=gloss*255.;
 if(code>89.5 && code<162.5){
   float azimuth=(code-90.)*(czm_twoPi/72.);
   vec3 up=czm_normal*vec3(0.,0.,1.);
   float rise=clamp(dot(up,n),-1.,1.);
   vec3 radial=czm_normal*vec3(cos(azimuth),sin(azimuth),0.);
   n=normalize(radial*sqrt(max(0.,1.-rise*rise))+rise*up);
   gloss=.34;
 }
 float direct=max(0.,dot(n,czm_sunDirectionEC));
 float reflection=pow(max(dot(n,normalize(eye+czm_sunDirectionEC)),0.),mix(9.,66.,gloss));
 float rim=pow(1.-abs(dot(n,eye)),4.);
 vec2 local=v_world.xy+vec2(.47,.93)*v_world.z;
 float variation=0.;
 if(-v_positionEC.z<100.){
   float grain=hashPatch(floor(local*73.))-.5;
   variation=(plaster(local*2.8)+grain*.7)*(1.-smoothstep(18.,100.,-v_positionEC.z));
 }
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
