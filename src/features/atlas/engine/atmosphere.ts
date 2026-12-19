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
   float height=clamp(dot(ray,czm_viewRotation*up),0.,1.);
   float horizon=exp(-height*5.);
   float facing=max(0.,dot(ray,czm_sunDirectionEC));
   float halo=pow(facing,8.);
   vec3 amber=mix(vec3(.66,.418,.364),vec3(1.,.68,.37),halo);
   vec3 twilight=mix(vec3(.068,.099,.208),vec3(.36,.48,.63),day);
   vec3 evening=mix(twilight,amber,horizon*(.72+.28*halo));
   color=mix(color,evening,warm*(.53+.38*horizon));
   color+=warm*vec3(.42,.22,.04)*pow(facing,46.);
   color+=vec3(.95,.77,.43)*smoothstep(.99988,.999985,facing)*day*(1.-clouds);
   color+=vec3(.146,.117,.117)*horizon*(1.-day);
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
   color=mix(color,source.rgb,canopy);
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
  const lighting = new C.Cartesian4();
  const shower = new C.Cartesian3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let advection = 0;
  const stage = new C.PostProcessStage({
    name: "atlas-atmosphere",
    fragmentShader,
    uniforms: {
      up,
      advection: () => advection,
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
