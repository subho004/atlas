import { riderShader, printShader, printUniforms } from "./courier-print";
import { bounce } from "./street-light";
import { paintReflection } from "./skyline";
import { wheels, wiperShader } from "./wheel-rig";
import { cabin } from "./cabin";
import type { Library } from "../environment";

// Rain collects on glass in the car frame. The wipers use the same
// surface equation in the vertex and fragment stages. Fade fine beads
// before they become single-pixel flashes on receding cars.
const rainGlass = `
float beads(vec2 p){
  vec2 cell=floor(p);
  vec3 seed=fract(vec3(.371,.517,.781)*dot(cell,vec2(17.31,9.58)));
  vec2 d=fract(p)-.2-.61*seed.xy;
  d.x*=1.36;
  float r=length(d);
  float body=1.-smoothstep(.078,.207,r);
  return body*(.074-.34*d.y)*smoothstep(.26,.85,seed.z);
}
`;
const body = (courier: boolean) => `
 vec3 source=fsInput.attributes.color_0.rgb;
 material.normalEC=normalize(czm_normal*v_spin);
 vec3 local=v_rest;
 vec3 sight=normalize(fsInput.attributes.positionEC);
 vec3 normal=normalize(material.normalEC);
 vec3 ray=reflect(sight,normal);
 vec3 up=normalize(czm_viewRotation*czm_model[2].xyz);
 float elevation=dot(ray,up);
 float glint=pow(1.-min(1.,abs(dot(normal,sight))),4.);
 float sky=smoothstep(-.08,.61,elevation);
 vec3 shine=reflectedSky(ray,mix(vec3(.11,.104,.086),vec3(.54,.681,.79),sky));
 bool lamp=source.r>.96&&source.g>.9&&source.b>.42;
 bool brake=source.r>.83&&source.r<.93&&source.g<.024&&source.b<.024;
 bool amber=source.r>.97&&source.g<.22&&source.b<.04;
 if(source.r>.79&&source.b>.79&&source.g<.03){
   material.diffuse=u_paint;
   material.roughness=.235;
   material.specular=vec3(.055);
   material.emissive+=shine*u_lights.x*(.027+.198*glint);
   material.diffuse*=.61+.39*smoothstep(.15,.72,local.z);
   if(u_seat.z>0.){
     // A broad shoulder highlight below the clear coat follows the surface,
     // including when the door is in shadow. Dirt gathers on the rocker.
     float shoulder=smoothstep(-.12,.16,elevation)*(1.-smoothstep(.18,.48,elevation));
     float soil=(1.-smoothstep(.18,.55,local.z))*(.19+.07*cos(local.y*8.));
     material.diffuse=mix(material.diffuse,vec3(.102,.084,.069),soil);
     material.emissive+=u_lights.x*shine*(.036*sky+.08*shoulder+.10*glint);
     material.roughness+=soil*.72;
   }
 }else if(source.g>.8&&source.r<.016&&source.b<.016){
   material.diffuse=u_cloth;
   ${courier ? "material.diffuse=riderUniform(local);" : ""}
   material.roughness=.81;
   material.specular=vec3(.012);
 }else if(max(max(source.x,source.y),source.z)<.05){
   material.roughness=.91;
   material.specular=vec3(.003);
 }else if(source.b>source.r*2.5&&source.b<.128){
   vec3 direction=normalize(transpose(czm_normal)*sight);
   float highlight=max(0.,dot(ray,czm_sunDirectionEC));
   if(u_seat.z>0.){
     vec3 cabinLight=vec3(.035,.041,.044);
     if(length(fsInput.attributes.positionEC)<36.)
       cabinLight=cabinColour(local,direction);
     float reflection=.059+.46*glint+.071*sky;
     float tintStrip=smoothstep(u_seat.y+.075,u_seat.y+.192,local.z);
     reflection*=.96-.47*tintStrip;
     float horizon=smoothstep(-.08,.15,elevation);
     shine=mix(shine*.63,shine,horizon);
     vec3 tint=mix(vec3(.92,.98,1.),vec3(.72,.86,.86),smoothstep(.1,.6,-local.y));
     material.diffuse=vec3(.009,.012,.014);
     material.emissive=u_lights.x*(mix(cabinLight*tint,shine,reflection)
                         +vec3(1.,.86,.69)*pow(highlight,96.)*.53);
     material.roughness=.155;
     float detail=1.-smoothstep(4.,13.,length(fsInput.attributes.positionEC));
     if(u_lights.w>.5&&detail>0.){
       bool front=local.y>0. && abs(v_spin.y)>.38;
       float moisture=front?1.-wiperMask(local):1.;
       vec2 screen=vec2(abs(v_spin.y)>.38?local.x:local.y,local.z);
       vec2 drift=vec2(.012*u_drive.w*float(abs(v_spin.y)<.38),.046*u_drive.z);
       float drops=beads(screen*36.)+.57*beads((screen+drift)*22.);
       material.emissive+=detail*moisture*(vec3(.021,.026,.032)+drops)*(.21+.79*u_lights.x);
       material.roughness+=detail*moisture*.14;
     }
   }else{
     float distanceToSeat=(u_seat.x-local.y)/min(-.02,direction.y);
     vec2 chair=local.xz+direction.xz*distanceToSeat-vec2(0.,u_seat.y);
     float head=1.-smoothstep(.89,1.13,length((chair-vec2(.374,.055))*vec2(8.8,6.55)));
     vec2 seatPlane=vec2(abs(abs(chair.x)-.374),chair.y);
     float upper=1.-smoothstep(-.05,.015,seatPlane.y);
     float seat=upper*(1.-smoothstep(.17,.249,seatPlane.x+.32*max(0.,seatPlane.y+.134)));
     float rest=(1.-smoothstep(.10,.161,seatPlane.x))*(1.-smoothstep(.016,.062,seatPlane.y));
     seat=max(seat,rest*.73);
     float interior=max(head,seat)*step(.02,distanceToSeat)*step(1.,u_seat.y);
     float reflection=.12+.5*glint;
     float band=.93+.07*cos(local.z*24.+6.*elevation);
     material.diffuse*=.71-.44*interior;
     material.emissive+=u_lights.x*reflection*band*shine*(1.-.29*interior);
     material.emissive+=u_lights.x*vec3(1.,.86,.69)*pow(highlight,82.)*.61;
     material.roughness=.14;
   }
 }
`;

const auto = `
 vec3 source=material.diffuse;
 vec3 local=fsInput.attributes.positionMC;
 bool lamp=source.g>.79&&source.r>.9&&source.b>.35;
 bool brake=source.r>.79&&source.g<.19&&source.b<.065;
 bool amber=source.r>.9&&source.g<.31&&source.b<.022;
 bool enamel=source.g>.16&&source.r<.035&&source.b<.12;
 bool glass=material.alpha<.5;
 // Only the occupied auto sheds its canopy, glazing and near rear curtain.
 // Keep the driver, frame, handrails and dashboard visible from the bench.
 if(u_cutaway>.5&&(glass||local.z>1.54||(local.y<-.71&&local.z>1.04)))discard;
 if(enamel||glass){
   vec3 sight=normalize(fsInput.attributes.positionEC);
   vec3 normal=normalize(material.normalEC);
   vec3 ray=reflect(sight,normal);
   float edge=pow(1.-min(1.,abs(dot(sight,normal))),4.);
   float elevation=dot(ray,normalize(czm_viewRotation*czm_model[2].xyz));
   vec3 sky=mix(vec3(.07,.056,.043),vec3(.47,.6,.74),smoothstep(-.05,.55,elevation));
   vec3 shine=u_lights.x*reflectedSky(ray,sky);
   if(glass){
     material.diffuse*=.44;
     material.emissive+=shine*(.32+.54*edge);
     material.alpha=mix(material.alpha,.47,edge);
   }else{
     // Dust collects on the sill and around the lower wheel openings.
     float soil=(1.-smoothstep(.2,.58,local.z))*(.16+.05*cos(9.*local.y+5.*local.x));
     float rim=smoothstep(.72,.98,local.z);
     material.diffuse=mix(u_paint*(.76+source.g),vec3(.104,.086,.064),soil);
     material.diffuse*=.61+.39*smoothstep(.22,.96,local.z);
     material.roughness=.32+soil;
     material.emissive+=shine*(.028+.108*edge+.048*rim);
   }
 }else if(!lamp&&!brake&&!amber){
   // The open cabin lies under the canopy between the outer pillars.
   float inside=(1.-smoothstep(.38,.6,abs(local.x)))*(1.-smoothstep(.45,.76,local.y))
     *smoothstep(-1.23,-.94,local.y)*smoothstep(.41,.72,local.z)*(1.-smoothstep(1.55,1.65,local.z));
   material.diffuse*=1.-.38*inside;
   if(source.r>.63&&source.g>.31&&source.b<.083){
     float seam=smoothstep(1.6,1.73,local.z);
     material.diffuse*=.72+.27*seam;
     material.roughness=source.b>.022?.84:.44;
   }
 }
`;

export function lacquer(C: Library, autoBody: boolean, courier = false) {
  const type = C.UniformType;
  const vec3 = () => ({ type: type.VEC3, value: new C.Cartesian3() });
  const vec4 = () => ({ type: type.VEC4, value: new C.Cartesian4() });
  return new C.CustomShader({
    uniforms: {
      ...(courier ? printUniforms(C) : {}),
      ...(autoBody ? { u_cutaway: { type: type.FLOAT, value: 0 } } : {}),
      u_bounce: vec3(),
      u_paint: vec3(),
      u_cloth: vec3(),
      u_lights: vec4(),
      u_drive: vec4(),
      u_horizon: { type: type.MAT4, value: new C.Matrix4() },
      u_axles: vec4(),
      u_bodyPose: vec4(),
      u_rider: vec4(),
      u_spinAngle: vec4(),
      u_wheelLock: vec4(),
      u_compression: vec4(),
      u_seat: vec3(),
    },
    varyings: autoBody
      ? {}
      : { v_spin: C.VaryingType.VEC3, v_rest: C.VaryingType.VEC3 },
    vertexShaderText: autoBody ? undefined : wheels,
    fragmentShaderText: `
   ${courier ? printShader + riderShader : ""}
   ${paintReflection}
   ${autoBody ? "" : cabin + wiperShader + rainGlass}
   void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
     ${autoBody ? auto : body(courier)}
     float side=sign(fsInput.attributes.positionMC.x);
     float night=1.-u_lights.x;
     if(lamp) material.emissive=vec3(1.,.888,.646)*(.16+night*4.+u_lights.w*.86);
     if(brake) material.emissive=vec3(1.,.05,.012)*(.08+night*.49+u_lights.y*2.43);
     if(amber&&side*u_lights.z<-.5) material.emissive=vec3(2.8,.74,.04);
     material.roughness*=1.-.26*u_lights.w;
     material.emissive+=material.diffuse*mix(vec3(.034,.048,.067),vec3(.176,.184,.19),u_lights.x);
     ${bounce}
     material.diffuse*=.22+.78*u_lights.x;
   }`,
  });
}
