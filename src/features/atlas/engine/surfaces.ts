import { asset } from "@/lib/assets";
import { rollerVertex, rollerFragment } from "./roller";
import {
  contactUniforms,
  contactFunctions,
  contactFragment,
} from "./living/contact";
import { bankProfile } from "./lake-shader";
import { reflections } from "./reflections";
import { finishes, frontageFunctions } from "./finishes";
import {
  canopyShadows,
  canopyCutout,
  barkFragment,
  leafVertex,
  leafFragment,
} from "./canopy";
import type { Matrix4 } from "cesium";
import type { Library } from "./environment";

export function surfaces(C: Library, frame: Matrix4) {
  canopyShadows(C);
  const texture = (url: string) => ({
    type: C.UniformType.SAMPLER_2D,
    value: new C.TextureUniform({
      url,
      repeat: true,
      minificationFilter: C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR,
      maximumAnisotropy: 4,
    }),
  });
  const scalar = { type: C.UniformType.FLOAT, value: 0 };
  return new C.CustomShader({
    uniforms: {
      ...contactUniforms(C),
      u_contact: {
        type: C.UniformType.VEC3,
        value: new C.Cartesian3(0, 0, -999),
      },
      u_wind: { ...scalar },
      u_elapsed: { ...scalar },
      u_fog: { ...scalar },
      u_rain: { ...scalar },
      u_night: { ...scalar },
      u_silhouette: texture(asset("/atlas/skyline.webp")),
      u_trace: { ...scalar },
      u_hour: { ...scalar },
      u_open: { ...scalar },
      u_eye: { type: C.UniformType.VEC3, value: new C.Cartesian3() },
      u_warm: { ...scalar },
      u_wet: { ...scalar },
      u_origin: {
        type: C.UniformType.VEC3,
        value: C.Matrix4.getTranslation(frame, new C.Cartesian3()),
      },
      u_enu: {
        type: C.UniformType.MAT3,
        value: C.Matrix3.transpose(
          C.Matrix4.getMatrix3(frame, new C.Matrix3()),
          new C.Matrix3(),
        ),
      },
      u_bark: texture(asset("/atlas/materials/bark_brown_02.webp")),
      u_landcover: texture(asset("/atlas/regional-cover.webp")),
      u_ground: texture(asset("/atlas/materials/grass_ground.webp")),
      u_concrete: texture(asset("/atlas/materials/dirty_concrete.webp")),
      u_leaves: texture(asset("/atlas/materials/leafy_grass.webp")),
      u_street: texture(asset("/atlas/street.jpg")),
      u_pavers: texture(asset("/atlas/materials/concrete_pavers_02.webp")),
      u_road: texture(asset("/atlas/materials/worn_asphalt.webp")),
      u_shade: texture(asset("/atlas/shade.jpg")),
    },
    varyings: {
      v_location: C.VaryingType.VEC3,
      v_surfaceId: C.VaryingType.FLOAT,
    },
    vertexShaderText: `void vertexMain(VertexInput vsInput, inout czm_modelVertexOutput vsOutput){
   vec3 c=vsInput.attributes.color_0.rgb;
   vec3 tile=u_enu*(czm_model[3].xyz-u_origin);
   v_location=tile+u_enu*(mat3(czm_model)*vsOutput.positionMC);
   // Each wall section owns four consecutive vertices in its indexed
   // primitive. Keep the same key across triangles, views and levels of detail.
   // Signed ENU cells can hash below zero. Reserve negative IDs for wire vertices.
   float cellKey=dot(floor(tile.xy/512.)+4.,vec2(313.,1733.));
   v_surfaceId=1.+float(gl_VertexID/4)+mod(cellKey,262144.);
   // street.py encodes this linear RGB byte triplet exclusively on cables.
   // Each three-vertex ring has two shoulders and one lower vertex.
   if(all(lessThan(abs(c*255.-vec3(5.,4.,4.)),vec3(.4)))){
     bool lower=gl_VertexID%3==2;
     v_surfaceId=lower?-1.:-2.;
     vec4 eye=czm_modelView*vec4(vsOutput.positionMC,1.);
     float metres=czm_metersPerPixel(eye,max(1.,czm_pixelRatio));
     float pad=clamp(.82*metres-.009,0.,.068);
     // Identical offsets on both sides of every joint prevent cracks
     // between the segments even though their end-cap normals differ.
     vsOutput.positionMC.y+=(lower?-pad:pad)/length(czm_model[1].xyz);
   }
   ${rollerVertex}
   else { ${leafVertex} }
 }`,
    fragmentShaderText: `
 ${reflections}
 ${bankProfile}
 ${contactFunctions}
 ${frontageFunctions}
 float extinction(float metres){
   // Keep near wet surfaces legible. Let the rain veil converge to the
   // original horizon colour and extinction for long sight lines.
   float depth=mix(1.,.43+.57*smoothstep(240.,1900.,metres),u_rain);
   return 1.-exp(-metres*u_fog*depth);
 }
 vec3 veil(){
   return mix(mix(vec3(.57,.72,.85),vec3(.29,.36,.42),u_rain),vec3(.025,.05,.11),u_night);
 }
 float matches(vec3 c,vec3 rgb){
   return 1.-step(.006,length(c-pow(rgb/255.,vec3(2.2))));
 }
 void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
   vec3 c=fsInput.attributes.color_0.rgb;
   ${canopyCutout}
   if(v_surfaceId<0.){
     // Rubber insulation catches a small amount of ambient light from
     // the street. Avoid the specular flashes of the triangular end caps.
     float range=length(fsInput.attributes.positionEC);
     float haze=extinction(range);
     material.diffuse=vec3(.009,.008,.007)*(1.-u_night);
     material.roughness=.96;
     material.specular=vec3(.001);
     float crown=clamp(-v_surfaceId-1.,0.,1.);
     float lamp=textureLod(u_street,v_location.xy/4096.+.5,0.).g;
     vec3 sky=vec3(.012,.016,.02)*(.89+.97*crown);
     vec3 local=lamp*vec3(.022,.013,.006)*(1.-.54*crown);
     vec3 ambient=mix(vec3(.003),sky+local,u_night);
     material.emissive=mix(ambient,veil(),haze);
     return;
   }
   vec2 xy=v_location.xy;
   vec2 uv=xy+v_location.z*vec2(.65,.78);
   float d=length(fsInput.attributes.positionEC);
   vec3 base=material.diffuse;
   float relief=0.;
   float stucco=1.;
   float closeup=1.-smoothstep(9.,40.,d);

   float grass=matches(c,vec3(137,149,95));
   float asphalt=matches(c,vec3(91,89,85));
   float dirt=matches(c,vec3(176,162,133));
   float pavement=matches(c,vec3(193,180,159));
   float paint=matches(c,vec3(230,224,195))+matches(c,vec3(213,206,186));
   // The top and bottom of a lamp differ in baked occlusion.
   vec3 bulb=pow(vec3(252.,236.,176.)/255.,vec3(2.2));
   float lamp=step(.58,c.r)*(1.-smoothstep(.006,.014,length(c/max(.001,c.r)-bulb/bulb.r)));
   vec2 sheet=fsInput.attributes.texCoord_0;
   bool hasAtlas=dot(sheet,sheet)>0.;
   float glass=hasAtlas ? step(base.r+0.012,base.b)*step(base.g,base.b+.02) : 0.;
   bool portal=length(vec2(dFdx(sheet.y),dFdy(sheet.y)))>
      .09*length(vec2(dFdx(v_location.z),dFdy(v_location.z)));
   bool district=max(abs(xy.x),abs(xy.y))<=2048.;
   vec3 street=district?texture(u_street,xy/4096.+.5).rgb:vec3(.86,0.,0.);
   float bankFilm=0.;
   if(grass+dirt>0.){
     vec3 lawn=texture(u_ground,xy/8.).rgb;
     vec3 patches=texture(u_ground,xy/73.).rgb;
     base=mix(vec3(.28,.224,.155),vec3(.19,.237,.092),grass);
     base*=pow(max(lawn*vec3(2.28,2.63,4.),.01),vec3(1.55))*pow(max(patches.g*2.6,.01),1.8);
     if(!district){
       vec2 st=clamp((xy+vec2(32768.,24576.))/vec2(65536.,73728.),.001,.999);
       float cover=texture(u_landcover,st).r;
       float canopy=smoothstep(.58,.98,cover);
       float leaf=texture(u_leaves,(xy+patches.rg*7.)/32.).g;
       vec3 growth=mix(vec3(.235,.247,.105),vec3(.045,.091,.034),canopy);
       growth*=clamp(.49+leaf*1.32+.41*(patches.g-.4),.42,1.25);
       base=mix(base,growth,max(.34*grass,.9*smoothstep(.09,.64,cover)));
     }
     if(grass>0. && d<55.){
       float sward=texture(u_leaves,xy/2.2).g;
       float blades=texture(u_ground,(xy.yx+.37*xy)/1.85).g;
       float blend=1.-smoothstep(22.,55.,d);
       vec3 turf=mix(vec3(.068,.093,.032),vec3(.165,.188,.062),smoothstep(.28,.58,sward));
       base=mix(base,turf*clamp(blades*2.6,.4,1.8),.52*blend);
       relief=(blades*.012+sward*.014)*blend;
     }
     float gravel=texture(u_road,xy/2.6).r;
     float margin=smoothstep(.15,.83,street.b*(1.+.74*(lawn.g-.4)+.31*(patches.g-.4)));
     float damp=bankDamp(street.b,u_wet);
     bankFilm=damp*damp*margin*clamp(.56+.8*(gravel-.2),.22,1.);
     vec3 soil=mix(vec3(.23,.166,.092),vec3(.073,.062,.036),damp);
     base=mix(base,soil*clamp(4.7*gravel,.32,1.75),margin);
     relief=mix(relief,gravel*.024,margin);
   }else if(pavement>0.){
     vec3 slab=texture(u_pavers,xy/3.4).rgb;
     relief=slab.g*.012;
     base=pow(slab,vec3(2.1))*vec3(1.13,1.04,.92)*(.5+texture(u_concrete,xy/11.).g);
   }else if(asphalt+paint>0.){
     float grit=texture(u_road,xy/4.7).g;
     float stain=texture(u_concrete,xy.yx/19.).g;
     float wear=texture(u_road,xy.yx/28.).r;
     relief=grit*.006;
     float edge=1.-smoothstep(.30,.84,street.r);
     base=mix(vec3(.098,.101,.107),vec3(.21,.176,.138),edge);
     base*=clamp(grit*4.8,.42,2.3)*clamp(1.55*stain+1.5*wear-.1,.49,1.6);
     float repaired=smoothstep(.56,.59,stain+.29*(wear-.18)+.09*(grit-.2));
     float dust=edge*smoothstep(.15,.36,grit+.24*wear);
     base*=1.-.27*repaired;
     base=mix(base,vec3(.27,.202,.143),dust*.53);
     relief+=.006*repaired+.009*dust;
     base=mix(base,vec3(.67,.62,.49)*(.45+stain),paint*smoothstep(.11,.26,grit+.15*stain-.055));
   }else if(c.g<.001 && c.r>.032 && c.b>.007){
     ${barkFragment}
   }else if(c.g>1.30*c.r && c.g>1.37*c.b){
     ${leafFragment}
   }else{
     float weathered=texture(u_concrete,uv/10.).g;
     float broad=texture(u_concrete,uv/45.).r;
     stucco=clamp(weathered*1.15+broad*.94-.14,.36,1.34);
     if(d<40.){
       float grain=texture(u_concrete,uv/1.18).g;
       float plaster=closeup*(1.-glass);
       stucco*=1.+plaster*clamp((grain-.52)*.84,-.25,.26);
       relief=plaster*(grain*.0026+weathered*.004);
     }
     base*=stucco;
     material.roughness=mix(.9,.19,glass);
   }
   vec3 roomLight=vec3(0.);
   if(sheet.y>9.){
    ${rollerFragment}
   }else{
    ${finishes}
   }
   if(d<32. && !hasAtlas){
     float metal=matches(c,vec3(191,149,81))+matches(c,vec3(184,176,155))
                +matches(c,vec3(102,95,81))+matches(c,vec3(120,127,125));
     material.roughness=mix(material.roughness,.29,metal);
     material.specular=mix(material.specular,c*.68,metal);
   }
   // Screen-space surface gradient in metres avoids a tangent attribute
   // on the compressed tiles. Fade the perturbation before undersampling.
   vec3 dpdx=dFdx(fsInput.attributes.positionEC);
   vec3 dpdy=dFdy(fsInput.attributes.positionEC);
   vec3 n=normalize(material.normalEC);
   vec3 rx=cross(dpdy,n);
   vec3 ry=cross(n,dpdx);
   float det=dot(dpdx,rx);
   vec3 slope=(rx*dFdx(relief)+ry*dFdy(relief))*sign(det)/max(abs(det),.000001);
   if(relief>0. && closeup>0.){
     material.normalEC=normalize(n-closeup*slope/max(1.,length(slope)*3.));
   }
   if(district && grass+dirt+asphalt+pavement+paint>0.){
     float occlusion=texture(u_shade,xy/4096.+.5).r;
     base*=.16+.84*occlusion;
   }
   if (district && grass+pavement+asphalt+paint>0. && d<54. && u_night<.1 && u_wet<.3){
     // Opaque tile casters have solid silhouettes. Approximate transmitted
     // light beneath foliage using projections at two crown heights.
     vec3 sun=u_enu*czm_inverseViewRotation*czm_sunDirectionEC;
     vec2 dir=sun.xy/max(.28,sun.z);
     vec2 crown=xy+dir*6.;
     vec2 field=vec2(textureLod(u_silhouette,crown/4096.+.5,0.).g,
       textureLod(u_silhouette,(xy+dir*10.)/4096.+.5,0.).g);
     vec2 cover=smoothstep(vec2(.04),vec2(.31),field)*(1.-smoothstep(vec2(.41),vec2(.62),field));
     float leaves=texture(u_leaves,crown/4.+.002*u_wind*sin(u_elapsed)).g;
     float spots=smoothstep(.48,.61,leaves)*max(cover.x,cover.y);
     material.emissive+=base*spots*1.23*smoothstep(.1,.47,sun.z)*(1.-smoothstep(31.,54.,d));
   }
   material.emissive+=lamp*u_night*vec3(3.,2.1,1.2);
   material.emissive+=base*street.g*u_night*vec3(1.25,.83,.42);
   // The sky is brightest at grazing angles on the tinted window panes.
   float incidence=abs(dot(normalize(material.normalEC),normalize(fsInput.attributes.positionEC)));
   // A diffuse sky sheen bridges damp soil and water at grazing angles.
   // Use existing grain and normals without another reflection trace.
   material.emissive+=bankFilm*(1.-incidence)*(1.-incidence)
      *mix(vec3(.018,.039,.05),vec3(.002,.004,.007),u_night);
   float reflection=.035+.24*pow(1.-min(1.,incidence),3.);
   material.emissive+=glass*(1.-u_night)*vec3(.46,.68,.94)*reflection;
   material.emissive+=roomLight*u_night;
   material.emissive+=base*mix(mix(vec3(.23,.235,.26),vec3(.155,.154,.216),u_warm),vec3(.042,.072,.145),u_night);
   // Subtract the camera on the CPU before converting to float. World
   // translations alone lose centimetres at this distance from Earth centre.
   vec3 streetPosition=u_eye+u_enu*(czm_inverseViewRotation*fsInput.attributes.positionEC);
   float streetFilm=(asphalt+pavement+paint)*u_wet;
   if(streetFilm>.01 && d<125.){
     float pond=texture(u_concrete,xy.yx/9.4).g;
     float pits=texture(u_road,xy*.46).g;
     float puddle=smoothstep(.55,.68,pond+.13*pits+.11*(1.-street.r))*smoothstep(.38,.95,u_wet);
     float film=mix(.06,.66,puddle)*u_wet*(1.-smoothstep(60.,125.,d));
     vec3 ray=u_enu*czm_inverseViewRotation*normalize(fsInput.attributes.positionEC);
     ray.z=abs(ray.z);
     ray.xy+=(pits-.19)*vec2(.021,-.037);
     // Spend the longer skyline trace on coherent puddles. A broken,
     // rough film reflects the diffuse sky between the individual stones.
     vec4 hit=vec4(0.);
     float fresnel=film*pow(1.-min(1.,incidence),2.);
     if(district && fresnel>.025 && u_trace>.5){
        hit=reflectedDistrict(u_silhouette,streetPosition,ray,1.-u_night,18.+28.*puddle);
        hit.a*=smoothstep(.025,.061,fresnel);
     }
     vec3 sky=mix(vec3(.19,.235,.27),vec3(.011,.02,.046),u_night);
     vec3 image=mix(sky,hit.rgb,hit.a);
     float lampTrail=district?texture(u_street,(xy+ray.xy*6.)/4096.+.5).g:0.;
     image+=lampTrail*u_night*vec3(.96,.54,.18);
     material.emissive+=image*fresnel;
     base*=1.-.34*u_wet;
     streetFilm*=.43+.57*puddle;
   }
   material.roughness=mix(material.roughness,.42,u_wet*(1.-glass));
   material.roughness=mix(material.roughness,.34,streetFilm);
   material.roughness=mix(material.roughness,.51,bankFilm);
   material.specular*=1.-.82*streetFilm;
   ${contactFragment}
   vec3 offset=streetPosition-u_contact;
   float contact=dot(offset.xy,offset.xy)*8.+offset.z*offset.z*16.;
   base*=1.-.64*max(0.,1.-contact*.25)*max(0.,1.-contact*.25);
   material.diffuse=base*(1.-u_wet*.24)*mix(vec3(1.),vec3(.035,.072,.16),u_night);
   float fog=extinction(d);
   material.diffuse*=1.-fog;
   material.emissive=mix(material.emissive,veil(),fog);
 }`,
  });
}
