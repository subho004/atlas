import { discLift, discRadius, sunVisible } from "./solar";
import { clouds } from "./clouds";
import type { Scene } from "cesium";
import type { Library } from "./environment";
import type { Weather } from "../climate";

export function daylightProfile(elevation: number, weather: Weather) {
  const day = Math.max(0, Math.min(1, (elevation + 7) / 12));
  const cover = { Rain: 0.81, Cloudy: 0.54, Haze: 0.25, Clear: 0 }[weather];
  const gold = Math.max(0, 1 - Math.abs(elevation - 2) / 17) * (1 - cover);
  const exposure = 0.94 + 0.13 * cover + 0.21 * (1 - day);
  return { day, cover, gold, exposure };
}

// The sky and weather are evaluated in camera space after scene rendering.
// Only rays at clear depth receive the horizon glow. Two rain layers have
// independent drift and fade when the nearest surface is closer than the drop.
const fragmentShader = `
uniform sampler2D colorTexture;
uniform sampler2D depthTexture;
uniform vec3 up;
uniform vec4 lighting;
uniform float lift;
uniform vec3 shower;
uniform float advection;
${clouds}
in vec2 v_textureCoordinates;
float falling(vec2 p,float density,float velocity,float width){
  p*=density;
  p.x+=p.y*shower.y;
  float column=floor(p.x);
  float rand=fract(sin(column*34.57)*4131.87);
  p.y=p.y*.052+shower.x*velocity*(.68+rand*.62)+rand*39.;
  float chance=fract(sin(column*12.45+floor(p.y)*84.)*3531.2);
  float streak=1.-smoothstep(.015,width,abs(fract(p.x)-(.22+.56*chance)));
  return streak*step(.52,chance)*smoothstep(.71,.95,fract(p.y))*(1.-smoothstep(.95,1.,fract(p.y)));
}
void main(){
 vec2 uv=v_textureCoordinates;
 vec4 source=texture(colorTexture,uv);
 vec3 color=source.rgb;
 float depth=texture(depthTexture,uv).r;
 float day=lighting.x, clouds=lighting.y, warm=lighting.z;
 if(depth>=.9999999){
   vec3 ray=normalize((czm_inverseProjection*vec4(uv*2.-1.,1.,1.)).xyz);
   vec3 vertical=czm_viewRotation*up;
   float altitude=dot(ray,vertical);
   float height=max(0.,altitude);
   float horizon=exp(-height*5.);
   vec3 sun=normalize(czm_sunDirectionEC+vertical*lift);
   float facing=clamp(dot(ray,sun),0.,1.);
   float halo=pow(facing,8.);
   vec3 dusk=mix(vec3(.14,.17,.25),vec3(.87,.52,.34),.36+.64*halo);
   vec3 haze=mix(vec3(.085,.103,.164),vec3(.8,.86,.9),day);
   haze=mix(haze,dusk*(.57+.57*day),warm);
   // A finite district has no opaque globe behind it. Blend the bright
   // atmospheric limb into haze and clip the solar disc to the local horizon.
   float layerWeight=.92*smoothstep(.0,.14,height)+.08*smoothstep(.0,.33,height);
   color=mix(haze,color,layerWeight);
   color=mix(color,vec3(.32,.38,.49)*(.31+.69*day),smoothstep(.0,.15,-altitude)*.74);
   vec3 amber=vec3(1.,.58,.24);
   color=mix(color,amber,warm*halo*horizon*(.17+.21*day));
   float pixel=abs(czm_inverseProjection[1][1])/czm_viewport.w;
   float radius=radians(${discRadius});
   float limb=length(ray-sun)-radius;
   float disc=(1.-smoothstep(-pixel,pixel,limb))*smoothstep(-pixel,pixel,altitude);
   float rising=smoothstep(-.012,.025,dot(sun,vertical));
   float glow=.12*pow(facing,88.)+.2*pow(facing,1900.);
   vec3 radiance=mix(vec3(1.,.97,.87),amber,warm);
   color*=1.-.14*pow(facing,42.)*day;
   color+=radiance*glow*rising*(1.-clouds)*(1.-.42*color);
   color=mix(color,mix(vec3(1.25,1.2,1.11),vec3(1.25,1.02,.66),warm*warm),
       disc*(1.-smoothstep(.15,.78,clouds)));
   vec3 cloudy=mix(vec3(.29,.34,.41),vec3(.74,.76,.78),horizon);
   color=mix(color,cloudy*(.13+.87*day),clouds*.69);
   vec3 east=normalize(cross(vec3(0.,0.,1.),up));
   vec3 world=czm_inverseViewRotation*ray;
   vec2 layer=vec2(dot(world,east),dot(world,cross(up,east)))/(.11+height);
   layer=layer*vec2(1.2,2.7)-vec2(advection,.0);
   float wisps=cloudDensity(layer);
   float vapour=smoothstep(.56-.31*clouds,.8-.22*clouds,wisps)*smoothstep(.015,.19,height);
   vec3 light=mix(vec3(.94,.96,.99),vec3(.99,.67,.49),warm)*(.76+.24*halo-.26*clouds);
   color=mix(color,light,(.52-.37*clouds)*vapour*day);
   if(clouds>.12){
     vec2 low=layer*vec2(1.43,.81)-vec2(advection*.54,3.);
     float deck=cloudDensity(low);
     float edge=smoothstep(.32-.26*clouds,.74-.18*clouds,deck);
     float body=smoothstep(.24,.85,deck);
     vec3 shade=mix(vec3(.76,.79,.83),vec3(.33,.38,.44),body);
     shade+=vec3(.21,.16,.10)*halo*(1.-body);
     color=mix(color,shade*(.135+.865*day),edge*smoothstep(.018,.135,height)*min(.86,1.43*clouds));
   }
   float canopy=smoothstep(.0,.075,source.g-source.b)*smoothstep(.0,.05,source.g-source.r);
   color=mix(color,source.rgb,canopy*(1.-smoothstep(.38,.55,source.g)));
 }else{
   float luma=dot(color,vec3(.213,.715,.072));
   float shade=1.-smoothstep(.05,.47,luma);
   color+=shade*day*(1.-clouds)*color*vec3(.47,.52,.59);
 }
 if(shower.z>0.){
    vec4 eye=czm_windowToEyeCoordinates(gl_FragCoord.xy,depth);
    float distanceMetres=length(eye.xyz)/max(abs(eye.w),.00001);
    vec2 p=gl_FragCoord.xy/czm_viewport.w;
    float mist=falling(p,132.,2.6,.125)*smoothstep(4.,12.,distanceMetres);
    float drops=falling(p,73.,3.9,.073)*smoothstep(.5,3.,distanceMetres);
    color+=vec3(.71,.81,.9)*(.12*mist+.24*drops)*(.2+.8*day);
 }
 out_FragColor=vec4(color*lighting.w,source.a);
}`;

export function atmosphere(
  C: Library,
  scene: Scene,
  up: import("cesium").Cartesian3,
) {
  if (scene.sun) scene.sun.show = false;
  scene.sunBloom = false;
  scene.fog.renderable = false;
  const lighting = new C.Cartesian4();
  const shower = new C.Cartesian3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let advection = 0,
    lift = 0;
  const stage = new C.PostProcessStage({
    name: "atlas-atmosphere",
    fragmentShader,
    uniforms: {
      up,
      advection: () => advection,
      lift: () => lift,
      lighting: () => lighting,
      shower: () => shower,
    },
  });
  scene.postProcessStages.add(stage);
  return (
    elevation: number,
    weather: Weather,
    wind: number,
    elapsed: number,
    drift: number,
    high: boolean,
  ) => {
    const { day, cover, gold, exposure } = daylightProfile(elevation, weather);
    lift = discLift(elevation);
    if (scene.moon) scene.moon.show = !sunVisible(elevation);
    advection = reduced.matches ? 0 : drift * 0.055;
    const hdr = high && scene.highDynamicRangeSupported;
    if (scene.highDynamicRange !== hdr) scene.highDynamicRange = hdr;
    if (hdr) scene.postProcessStages.exposure = exposure;
    C.Cartesian4.fromElements(day, cover, gold, hdr ? 1 : exposure, lighting);
    C.Cartesian3.fromElements(
      elapsed,
      wind * 0.023,
      weather === "Rain" && !reduced.matches ? 1 : 0,
      shower,
    );
  };
}
