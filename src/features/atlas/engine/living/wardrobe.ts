import { bounce } from "./street-light";
import type { Library } from "../environment";

// UV0 holds the panel ID and baked occlusion. UV1 stays in bind space for
// cloth, or addresses the head atlas and the eye's own tangent plane.
export function wardrobe(C: Library) {
  const colour = () => ({
    type: C.UniformType.VEC3,
    value: new C.Cartesian3(),
  });
  return new C.CustomShader({
    uniforms: {
      u_bounce: colour(),
      u_top: colour(),
      u_bottom: colour(),
      u_skin: colour(),
      u_accent: colour(),
      u_hair: colour(),
      u_style: colour(),
      u_shape: colour(),
      u_faceBasis: { type: C.UniformType.MAT3, value: new C.Matrix3() },
      u_gaze: { type: C.UniformType.FLOAT, value: 0 },
      u_smile: { type: C.UniformType.FLOAT, value: 0 },
      u_blink: { type: C.UniformType.FLOAT, value: 0 },
      u_fill: { type: C.UniformType.FLOAT, value: 0 },
    },
    vertexShaderText: `
void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
  if(abs(vsInput.attributes.texCoord_0.x-10.)<.01){
    vec2 delta=(vsInput.attributes.texCoord_2*65535.-32768.)*.0000005;
    vec2 st=vsInput.attributes.texCoord_1;
    float weight=st.x<.28?u_blink:u_smile;
    vec2 uv=vec2(.6875+.625*st.x,.640625-.3125*st.y);
    float x=.483-uv.y;
    float ax=abs(x);
    float cheek=smoothstep(.852,.88,uv.x)*(1.-smoothstep(.9,.933,uv.x));
    float jaw=smoothstep(.9,.933,uv.x)*(1.-smoothstep(.945,.966,uv.x));
    float nose=(1.-smoothstep(.004,.024,ax))*(1.-smoothstep(.012,.034,abs(uv.x-.874)));
    float side=(u_shape.x*cheek*.004+u_shape.y*jaw*.006)*sign(x)*
      smoothstep(.018,.049,ax)*(1.-smoothstep(.076,.089,ax));
    float depth=weight*delta.y+u_shape.z*nose*.004;
    vsOutput.positionMC+=u_faceBasis*vec3(side,depth,weight*delta.x*.94);
  }
}`,
    fragmentShaderText: `
float fleck(vec2 p) {
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}

vec3 faceColour(vec2 st,vec3 albedo){
 vec2 uv=vec2(.6875+.625*st.x,.640625-.3125*st.y);
 float x=abs(uv.y-.483);
 float cheek=smoothstep(.006,.04,x)*(1.-smoothstep(.05,.089,x));
 float t=clamp((x-.013)/.043,0.,1.);
 float centre=.824-.006*sin(t*3.4)+.001*t+u_style.y*.002;
 float width=(.0018+.0017*u_style.y)*(1.-.65*t);
 float aa=max(.00055,fwidth(uv.x));
 float brow=(1.-smoothstep(width-aa,width+aa,abs(uv.x-centre)))*
     smoothstep(.009,.016,x)*(1.-smoothstep(.047,.059,x));
 vec3 colour=u_skin*clamp(albedo/vec3(.685,.424,.304),vec3(.04),vec3(1.52));
 float grain=fleck(floor(st*vec2(910.,455.)));
 float socket=length(vec2((uv.x-.844)*1.2,x-.037));
 float orbit=1.-smoothstep(.011,.023,socket);
 float cheekbone=cheek*(1.-smoothstep(.009,.041,abs(uv.x-.879)));
 float bloom=cheekbone*(.7+.26*u_shape.x)+.4*(1.-smoothstep(.006,.021,length(vec2(uv.x-.877,x))));
 colour*=mix(vec3(1.),vec3(1.095,.927,.892),bloom);
 colour*=1.-vec3(.065,.118,.136)*orbit;
 // Keep pore contrast quiet when a pixel spans several texels.
 float grainMask=1.-smoothstep(.001,.003,aa);
 colour*=1.+grainMask*(.104*(grain-.5)+.3*(albedo.r-.61));
 float lip=1.-smoothstep(.005,.012,length(vec2(uv.x-.919,x*.36)));
 colour*=mix(vec3(1.),vec3(1.08,.87,.91),lip);
 colour*=1.-.35*(1.-smoothstep(.0004,.0027+aa,abs(uv.x-.919-.0014*sin(x*208.))))*
    (1.-smoothstep(.008,.021,x));
 float beard=smoothstep(.892,.929,uv.x+grain*.009+x*.48)*(1.-smoothstep(.056,.089,x))*
   smoothstep(.004,.021,length(vec2(uv.x-.919,x*.62)));
 colour*=1.-u_style.z*beard*(.35+.62*grain);
 colour*=vec3(1.,.97,.96)+vec3(.035,-.015,-.01)*cheek;
 float edge=.782+.019*smoothstep(.041,.087,x)+.003*(grain-.5)+.002*sin(uv.y*182.);
 colour*=1.-.16*(1.-smoothstep(.0,.02,uv.x-edge));
 colour=mix(colour,u_hair,smoothstep(.0,.024,edge-uv.x));
 return mix(colour,u_hair*.75,brow*(.68+.29*grain));
}

vec3 eyes(vec2 st){
 vec2 p=st-.5;
 p-=vec2(u_gaze,.022);
 float d=length(p);
 float aa=clamp(fwidth(d),.008,.09);
 float iris=1.-smoothstep(.142-aa,.157+aa,d);
 vec3 brown=mix(vec3(.007,.004,.003),vec3(.084,.037,.013),smoothstep(.058,.11,d));
 float limbus=smoothstep(.095,.145,d);
 brown*=1.-.68*limbus;
 float edge=smoothstep(.13,.32,abs(st.x-.5));
 vec3 white=mix(vec3(.44,.397,.361),vec3(.28,.168,.128),edge);
 vec3 eye=mix(white,brown,iris);
 float glint=1.-smoothstep(.006,.031+aa*.38,length(p-vec2(.041,.051)));
 eye+=vec3(1.04,1.11,1.18)*glint*(1.-smoothstep(.06,.09,aa));
 eye*=.82-.32*smoothstep(-.04,.119,p.y);
 float lid=smoothstep(.124-u_blink*.25,.156-u_blink*.25,p.y+.20*p.x*p.x);
 return mix(eye,u_skin*.75,lid);
}

vec3 cloth(vec2 uv,float panel){
 vec2 p=(uv-.5)*vec2(1.,2.);
 float pixel=max(fwidth(p.x),fwidth(p.y));
 float visible=1.-smoothstep(.002,.018,pixel);
 p.y+=.006*sin(p.x*25.+p.y*21.);
 p.x+=.004*sin(p.y*42.+p.x*27.);
 vec3 base=panel<.5?u_top:u_bottom;
 float yarn=fleck(floor(p*390.))-.5;
 float gathering=exp(-abs(p.y-.09)*10.)+.47*exp(-abs(p.y+.46)*17.);
 float crease=sin(p.y*121.+sin(p.x*19.)*2.+p.x*13.);
 float dye=.96+.19*yarn*visible+(.026+.138*gathering)*crease;
 if(panel<.5 && visible>0.){
   vec2 grid=abs(fract(p*vec2(26.,23.))-.5);
   float print=0.;
   if(u_style.x>2.5){
     float petal=length(grid)-.147+.035*cos(atan(grid.y,grid.x)*4.);
     print=(1.-smoothstep(.017,.09,abs(petal)))*.35;
   }else if(u_style.x>1.5){
     print=(1.-smoothstep(.013,.085,min(grid.x,grid.y)))*.25;
     dye-=.15*visible*step(.25,grid.x);
   }else if(u_style.x>.5){
     print=(1.-smoothstep(.014,.07,grid.y))*.16;
   }
   base=mix(base,u_accent,print*visible);
 }
 return base*dye;
}

void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
 vec2 tag=fsInput.attributes.texCoord_0;
 vec2 st=fsInput.attributes.texCoord_1;
 float m=tag.x;
 vec3 tint;
 float strand=1.;
 if(m>12.5){
   // Fade fine hair into the forehead. The crown faces the sky so it
   // keeps the actual hair colour rather than picking up skin tones.
   strand=.68+fract(st.x*2.)*.46;
   float fade=st.x<.5?.14+.61*smoothstep(.18,1.,st.y):.0;
   tint=mix(u_hair*strand,u_skin,fade);
 }else if(m>11.5){
   if(material.diffuse.r<.14) discard;
   // UV0.y carries a map-specific midtone for the authored lock texture.
   float source=pow(max(.0005,material.diffuse.g),.45455);
   strand=clamp(1.+(source-tag.y)*(.93/(tag.y+.046)),.39,1.86);
   tint=u_hair*strand;
   tag.y=.94;
 }else if(m>10.5) tint=eyes(st);
 else if(m>9.5) tint=faceColour(st,material.diffuse);
 else if(m<1.5) tint=cloth(st,m);
 else tint=m<2.5?u_skin:m<3.5?u_accent:m<4.5?u_hair:
   m<5.5?vec3(.044,.033,.028):m<6.5?vec3(.70,.68,.62):m<7.5?vec3(.138,.064,.034):
   m<8.5?vec3(.012,.011,.009):vec3(.022,.055,.07);
 vec3 n=normalize(material.normalEC);
 vec3 eye=normalize(fsInput.attributes.positionEC);
 vec3 up=normalize(czm_viewRotation*czm_model[2].xyz);
 float sky=clamp(.5+.5*dot(n,up),0.,1.);
 float rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
 bool skin=abs(m-2.)<.5||abs(m-10.)<.5;
 bool hair=m>11.5;
 float fibre=m<1.5?.19:hair?.3:.04;
 material.diffuse=tint*tag.y*(1.+rim*fibre);
 material.specular=m<1.5?vec3(.009):hair?vec3(.003):vec3(.029);
 // Soft skylight on upward-facing planes and warmer bounce under the chin.
 vec3 ambient=mix(vec3(.69,.58,.51),vec3(1.71,1.92,2.13),sky);
 if(hair) ambient=mix(vec3(.71,.64,.59),vec3(1.81,1.83,1.87),sky);
 if(skin){
   float incidence=dot(n,czm_sunDirectionEC);
   float wrap=max(0.,1.-abs(incidence+.06)*1.82);
   ambient+=vec3(.48,.28,.19)*wrap+vec3(.13,.11,.1);
   material.diffuse*=.95;
 }
 material.emissive=material.diffuse*u_fill*ambient;
 ${bounce}
 if(hair||abs(m-11.)<.5){
   float reflectedSky=smoothstep(-.08,.77,dot(reflect(eye,n),up));
   float reflection=.042+.107*rim;
   if(hair){
     // Shift the sheen along the locally combed direction. The half-vector
     // lobe travels over the locks when either the head or the camera turns.
     vec3 comb=normalize(czm_normal*(u_faceBasis*vec3(.1,-.78,.63)));
     vec3 tangent=comb-n*dot(comb,n);
     tangent/=max(.001,length(tangent));
     vec3 halfRay=normalize(czm_sunDirectionEC-eye+.0001*up);
     float across=dot(tangent,halfRay)+.16+.17*(strand-1.);
     float sheen=exp(-12.*across*across)*max(0.,dot(n,halfRay));
     reflection=strand*(.025+.047*rim+.15*sheen)*(m>12.5?.52:1.);
     reflectedSky=.26+.74*reflectedSky;
   }
   // A broad secondary lobe returns through the hair pigment. Keep the
   // sharper corneal reflection separate from this strand response.
   vec3 highlight=hair?mix(vec3(1.),normalize(u_hair)*1.55,.36):vec3(.94,.97,1.);
   material.emissive+=highlight*u_fill*reflectedSky*reflection*tag.y;
 }
 material.roughness=hair?.78:m>10.5?.27:m>9.5?.61:m>8.5?.22:.89;
}`,
  });
}
