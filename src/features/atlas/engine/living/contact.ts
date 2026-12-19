import { shopKeys, shopFunction, shopSpill, beamCount } from "./street-light";
import type { quadrupedPose } from "./quadruped-gait";
import { animalScale, isAnimal, species } from "./animals";
import type { CustomShader } from "cesium";
import type { Library } from "../environment";
import { axles, fleetStyle } from "./fleet-style";
import type { Actor, Frame } from "./types";

// Fold a small number of local footprints into the existing street pass.
// No separate translucent quads, ground depth offsets or per-actor draw calls.
const cars = Array.from({ length: beamCount }, (_, i) => "u_car" + i);
const feet = Array.from({ length: 8 }, (_, i) => "u_feet" + i);
export function contactUniforms(C: Library) {
  return Object.fromEntries(
    [
      ...cars,
      ...cars.flatMap((key) => [key + "Size", key + "Axle", key + "Paint"]),
      ...feet,
      ...shopKeys,
      "u_shopGain",
    ].map((name) => [
      name,
      { type: C.UniformType.VEC4, value: new C.Cartesian4() },
    ]),
  );
}
export function contacts(C: Library, shader: CustomShader) {
  const v = new C.Cartesian4();
  function set(key: string, x = 0, y = 0, z = 0, w = 0) {
    shader.setUniform(key, C.Cartesian4.fromElements(x, y, z, w, v));
  }
  return (
    drivers: Actor[],
    people: Actor[],
    view: Frame,
    soles: ReadonlyMap<number, ReturnType<typeof quadrupedPose>["legs"]>,
  ) => {
    const fade = (a: Actor, r: number) =>
      Math.min(
        1,
        Math.max(
          0,
          (r - Math.hypot(a.x - view.x, a.y - view.y, view.height)) * 0.21,
        ),
      );
    let n = 0;
    for (const a of people) {
      if (n >= feet.length) break;
      const weight = fade(a, 17);
      if (a.seated) {
        set(
          feet[n++],
          a.x - 0.45 * Math.sin(a.yaw),
          a.y + 0.45 * Math.cos(a.yaw),
          a.z,
          weight,
        );
        continue;
      }
      if (!isAnimal(a.kind)) {
        set(feet[n++], a.x, a.y, a.z, weight);
        continue;
      }
      const scale = animalScale(a.kind, a.seed);
      const shape = species[a.kind];
      const length = scale * shape.length;
      const steps = Math.min(feet.length - n, Math.ceil(length / 1.05));
      for (let j = 0; j < steps; j++) {
        const along = length * ((j + 0.5) / steps - 0.5) * 0.76;
        set(
          feet[n++],
          a.x - along * Math.sin(a.yaw),
          a.y + along * Math.cos(a.yaw),
          a.z,
          weight * Math.min(0.84, length),
        );
      }
      // Narrow contact marks follow the solved soles, even at rest. Spend
      // only spare slots from the existing eight-footprint street pass.
      const legs = soles.get(a.id),
        near = fade(a, 10);
      if (!legs || near === 0 || n + legs.length > feet.length) continue;
      const c = Math.cos(a.yaw),
        s = Math.sin(a.yaw);
      for (const { stance, lift } of legs) {
        const forward = stance.forward - shape.centre;
        const strength = near * Math.max(0, 1 - lift / shape.lift);
        set(
          feet[n++],
          a.x + scale * (stance.right * c - forward * s),
          a.y + scale * (stance.right * s + forward * c),
          a.z + scale * stance.ground,
          -strength,
        );
      }
    }
    while (n < feet.length) set(feet[n++]);
    for (let i = 0; i < cars.length; i++) {
      const a = drivers[i],
        key = cars[i];
      if (!a) {
        set(key);
        continue;
      }
      const style = fleetStyle(a.kind, a.seed);
      const rig = axles(a.kind);
      set(key, a.x, a.y, a.z, fade(a, 30));
      set(
        key + "Axle",
        rig.singleFront ? 0 : rig.track,
        rig.track,
        rig.front,
        rig.rear,
      );
      const color = parseInt(style.color.slice(1), 16);
      set(
        key + "Paint",
        ((color >> 16) / 255) ** 2.2,
        (((color >> 8) & 255) / 255) ** 2.2,
        ((color & 255) / 255) ** 2.2,
        style.height,
      );
      set(
        key + "Size",
        Math.cos(a.yaw),
        Math.sin(a.yaw),
        style.length,
        style.width * (a.braking ? -1 : 1),
      );
    }
  };
}
export const contactFunctions = `
 ${shopFunction}
 float footShade(vec3 p,vec4 a){
   // Negative weights mark individual soles, positive weights the body.
   float radiusInv=a.w<0.?6.8:1.75;
   vec3 q=(p-a.xyz)*vec3(radiusInv,radiusInv,2.8);
   return abs(a.w)*max(0.,1.-dot(q,q));
 }
 // Project the reflected sight ray onto a pair of softened vehicle volumes.
 // No screen history, second camera or extra pass for the wet road.
 float carImage(vec3 p,vec3 ray,vec3 halfSize){
   vec3 projected=p+ray*max(0.,-dot(p/halfSize,ray/halfSize)/max(.0001,dot(ray/halfSize,ray/halfSize)));
   vec3 rel=abs(projected)/halfSize;
   return 1.-smoothstep(.72,1.15,max(rel.x,max(rel.y,rel.z)));
 }
 void roadLight(vec3 p,vec4 a,vec4 size,vec4 axle,vec4 paintColour,
                vec3 n,vec3 ray,float film,float night,bool road,
                inout float occ,inout vec3 light,inout vec3 image){
   vec3 d=p-a.xyz;
   if(a.w<=0.||d.z>2.45||d.z<-.93||dot(d.xy,d.xy)>324.)return;
   vec2 front=vec2(-size.y,size.x);
   mat2 toCar=transpose(mat2(size.xy,front));
   vec2 q=toCar*d.xy;
   float width=abs(size.w),halfLength=.5*size.z;
   if(road){
     float fade=a.w*(1.-smoothstep(.21,.83,abs(d.z)));
     vec2 belly=q/(vec2(width,size.z)*.62+vec2(.16));
     vec2 hub=vec2(abs(q.x)-(q.y>0.?axle.x:axle.y),q.y-(q.y>0.?axle.z:axle.w));
     vec2 pad=hub/vec2(.133+.052*width,.24+.033*size.z);
     float patchShade=1.-smoothstep(.04,1.21,dot(pad,pad));
     float bodyShade=1.-smoothstep(.17,1.15,dot(belly,belly));
     occ=max(occ,fade*min(1.,bodyShade*.91+patchShade*.98));
     if(film>.045 && dot(d.xy,d.xy)<115. && dot(d.xy,ray.xy)<0.){
       vec3 dir=vec3(toCar*ray.xy,ray.z);
       float h=paintColour.w;
       vec3 atPoint=vec3(q,d.z-.38*h);
       float lower=carImage(atPoint,dir,vec3(.45*width,halfLength,.25*h));
       float upper=carImage(atPoint-vec3(0.,-.09*size.z,.34*h),dir,vec3(.4*width,.32*size.z,.245*h));
       vec3 body=mix(paintColour.rgb,vec3(.052,.083,.105),.8*upper);
       float alpha=max(lower,upper)*film*a.w;
       image=mix(image,body*(.3-.23*night),alpha*.64);
     }
   }
   if(night<.02)return;
   float ahead=q.y-halfLength;
   float r=abs(abs(q.x)-(width<1.?0.:width*.32));
   float lens=clamp(.39*paintColour.w,.49,.96);
   // Paired, dipping low beams. Fade at the cutoff and on back-facing walls.
   float spread=.24+.196*max(0.,ahead);
   float below=1.-smoothstep(.02,.18+.07*max(0.,ahead),d.z-lens+.026*ahead);
   float cone=(1.-smoothstep(.12*spread,spread,r))*smoothstep(.03,road?1.46:.26,ahead)*(1.-smoothstep(1.6,14.,ahead));
   float incidence=road?1.:max(0.,dot(n,normalize(vec3(front*(-max(.05,ahead))-size.xy*q.x,lens-d.z))));
   float rear=q.y+halfLength+.39;
   float red=max(0.,1.-r*r*2.3-rear*rear*.65)*float(road);
   light+=a.w*night*(vec3(1.,.895,.73)*cone*below*incidence*(road?1.21:2.35)+vec3(1.,.019,.009)*red*(size.w<0.?1.65:.26));
 }
`;
export const contactFragment = `
 bool road=grass+dirt+asphalt+paint+pavement>0.;
 float lampStrength=max(u_night,.37*u_wet);
 if(d<42. && (road || (lampStrength>.02 && hasAtlas))){
   float occ=0.;
   vec3 pools=vec3(0.);
   if(road&&d<18.){
     float feet=0.;
     ${feet.map((key) => "feet=max(feet,footShade(streetPosition," + key + "));").join("\n")}
     occ=feet*feet*.91;
   }
   vec3 nLocal=u_enu*czm_inverseViewRotation*normalize(material.normalEC);
   vec3 mirrored=reflect(normalize(streetPosition-u_eye),nLocal);
   float localFilm=streetFilm*float(road)*u_trace;
   ${cars.map((k) => "roadLight(streetPosition," + k + "," + k + "Size," + k + "Axle," + k + "Paint,nLocal,mirrored,localFilm,lampStrength,road,occ,pools,base);").join("\n")}
   ${shopSpill}
   material.emissive+=(base+.025)*pools*(.81+.68*u_wet);
   // Occluded tyre patches see the undercarriage instead of the sky.
   // Reduce the grazing Fresnel lobe too. Diffuse alone leaves a bright gap.
   material.roughness=mix(material.roughness,1.,occ);
   material.specular*=1.-.98*occ;
   material.emissive*=1.-occ*.92;
   base*=1.-occ*.91;
 }
`;
