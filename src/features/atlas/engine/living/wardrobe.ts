import { packColour, printShader, printUniforms } from "./courier-print";
import { bounce } from "./street-light";
import type { Library } from "../environment";

// UV0 holds the panel ID and baked occlusion. UV1 stays in bind space for
// cloth, or addresses the head atlas and the eye's own tangent plane.
export function wardrobe(C: Library, pack = false) {
  const colour = () => ({
    type: C.UniformType.VEC3,
    value: new C.Cartesian3(),
  });
  return new C.CustomShader({
    uniforms: {
      ...(pack ? printUniforms(C) : {}),
      u_kit: { type: C.UniformType.VEC4, value: new C.Cartesian4() },
      u_cord: colour(),
      u_swing: { type: C.UniformType.FLOAT, value: 0 },
      u_bounce: colour(),
      u_top: colour(),
      u_bottom: colour(),
      u_skin: colour(),
      u_accent: colour(),
      u_hair: colour(),
      u_tail: colour(),
      u_fabric: colour(),
      u_style: { type: C.UniformType.VEC4, value: new C.Cartesian4() },
      u_shape: colour(),
      u_faceBasis: { type: C.UniformType.MAT3, value: new C.Matrix3() },
      u_checking: { type: C.UniformType.FLOAT, value: 0 },
      u_wool: { type: C.UniformType.FLOAT, value: 0 },
      u_gaze: { type: C.UniformType.FLOAT, value: 0 },
      u_smile: { type: C.UniformType.FLOAT, value: 0 },
      u_blink: { type: C.UniformType.FLOAT, value: 0 },
      u_fill: { type: C.UniformType.FLOAT, value: 0 },
      u_scatter: { type: C.UniformType.FLOAT, value: 0 },
    },
    vertexShaderText: `
void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
  float panel=vsInput.attributes.texCoord_0.x;
  if(panel>26.5){
    if(u_checking<.09) vsOutput.positionMC=vec3(0.);
    return;
  }
  if(panel>13.5){
    // Collapse the entire optional component, including its shadow triangles.
    float visible=panel<15.5?u_kit.x:panel<16.5?u_kit.y:panel<17.5?u_kit.z:panel<18.5?u_kit.w:1.;
    ${
      pack
        ? `if(panel>18.5){
      bool dayPack=panel>22.5 && panel<25.5;
      bool cooler=panel<19.5 || (panel>20.5 && panel<22.5);
      if(dayPack) visible=1.-step(.5,u_company);
      if(cooler) visible=step(.5,u_company);
    }`
        : ""
    }
    if(visible<.5) vsOutput.positionMC=vec3(0.);
    else if(panel<15.5||abs(panel-18.)<.5){
      float z=2.*(vsInput.attributes.texCoord_1.y-.5);
      float drop=panel<15.5?1.-smoothstep(.25,.45,z):1.-smoothstep(.015,.41,z);
      vsOutput.positionMC.xy+=drop*vec2(u_swing,.24*abs(u_swing));
    }
    return;
  }
  if(u_wool>.5){
    // Skin and top panels carry bind positions, so sleeves need no new mesh.
    vec2 bind=vsInput.attributes.texCoord_1;
    bool sleeve=abs(panel-2.)<.5 && abs(bind.x-.5)>.14 && bind.y>.453;
    if(panel<.5||sleeve) vsOutput.positionMC+=normalize(vsInput.attributes.normalMC)*.008;
  }
  if(panel>11.5){
    vec2 crown=(vsInput.attributes.texCoord_2*65535.-32768.)/32767.;
    vec3 cut=vec3(u_style.x*.014,u_shape.y*.006,.007+u_shape.x*.007);
    vsOutput.positionMC+=u_faceBasis*(cut*max(0.,crown.x)-vec3(0.,0.,.009*u_style.x*crown.y));
    vsOutput.positionMC+=u_tail*max(0.,-crown.x);
  }else if(abs(panel-10.)<.01){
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
${pack ? printShader : ""}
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
 float tilt=(uv.y-.483)*u_shape.x;
 float centre=.824-.006*sin(t*3.4)+.001*t+u_style.y*.002+.032*tilt;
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
 float beard=smoothstep(.892,.929,uv.x+grainMask*(grain-.5)*.006+x*.48)*(1.-smoothstep(.056,.089,x))*
   smoothstep(.004,.021,length(vec2(uv.x-.919,x*.62)));
 float moustache=1.-smoothstep(.004,.009,length(vec2(uv.x-.908-.002*sin(97.*x),x*.27)));
 float bristle=.54+.32*grainMask*(grain-.5);
 colour=mix(colour,u_hair,u_style.z*max(beard,.78*moustache)*bristle);
 colour*=vec3(1.,.97,.96)+vec3(.035,-.015,-.01)*cheek;
 float edge=.782+.021*smoothstep(.041,.087,x)+.002*sin(uv.y*182.);
 edge+=.0035*u_shape.z+.003*grainMask*(grain-.5)-.003*sin(uv.y*97.+u_shape.y);
 colour*=1.-.16*(1.-smoothstep(.0,.02,uv.x-edge));
 colour=mix(colour,u_hair,smoothstep(.0,.024,edge-uv.x));
 float browFibre=sin(uv.y*1940.+uv.x*837.+grain*2.);
 colour=mix(colour,u_hair*.75,brow*(.79+.15*grainMask*browFibre));
 // The neck and ear islands end outside the facial crop.
 return mix(u_skin,colour,smoothstep(.001,.014,length(st-vec2(.465,.25))));
}

vec3 eyes(vec2 st){
 // Match the 40 mm tangent patch authored in portraits.py. Only the
 // iris follows the gaze. Upper-lid occlusion stays on the socket.
 vec2 p=st-.5-vec2(u_gaze,.014-.071*u_checking);
 float d=length(p);
 float aa=clamp(fwidth(d),.007,.09);
 float iris=1.-smoothstep(.134-aa,.15+aa,d);
 float pupil=smoothstep(.052-aa,.065+aa,d);
 float spoke=sin(atan(p.y,p.x+.0001)*37.+d*23.);
 float fibre=1.+.16*spoke*(1.-smoothstep(.008,.034,aa));
 float ring=1.-.72*smoothstep(.105,.146,d);
 vec3 brown=vec3(.082,.035,.014)*(.86+.23*u_shape.z)*ring*fibre;
 brown=mix(vec3(.005,.002,.001),brown,pupil);
 float corner=smoothstep(.145,.32,abs(st.x-.5));
 vec3 white=mix(vec3(.34,.3,.26),vec3(.22,.125,.108),corner);
 vec3 eye=mix(white,brown,iris);
 float height=st.y-.5+.28*(st.x-.5)*(st.x-.5)+u_blink*.222;
 eye*=.86-.44*smoothstep(-.06,.104,height);
 float glint=1.-smoothstep(.002,.022+aa*.2,length(p-vec2(.035,.047)));
 eye+=vec3(.57,.56,.52)*glint*(1.-smoothstep(.026,.071,aa));
 return mix(eye,u_skin*.66,smoothstep(.10,.142,height));
}

float pattern(vec2 p, float pixel) {
 float kind=u_fabric.x;
 vec2 grid=p*u_fabric.y;
 float aa=clamp(pixel*u_fabric.y*.5,.012,.22);
 vec2 cell=fract(grid)-.5;
 vec2 d=abs(cell);
 if(kind<.5) return 0.;
 if(kind<1.5) {
   float band=1.-smoothstep(.073-aa,.073+aa,d.y);
   return band+.42*(1.-smoothstep(.022-aa,.022+aa,abs(d.y-.165)));
 }
 if(kind<2.5){
   vec2 warp=1.-smoothstep(vec2(.13-aa),vec2(.13+aa),d);
   float pin=1.-smoothstep(.019-aa,.019+aa,abs(min(d.x,d.y)-.23));
   return .55*(warp.x+warp.y)+.64*pin;
 }
 if(kind>3.5 && kind<4.5) return 1.-smoothstep(.04-aa,.04+aa,d.x);
 // Stagger the printed rows. Keep signed coordinates for the petal shapes.
 cell.x=fract(grid.x+.5*mod(floor(grid.y),2.))-.5;
 if(kind<3.5){
   float r=length(cell);
   float petals=.17+.068*cos(6.*atan(cell.y,cell.x+.00001));
   float ink=1.-smoothstep(.033-aa,.033+aa,abs(r-petals));
   return max(ink,1.-smoothstep(.063-aa,.063+aa,r));
 }
 cell.x*=mix(-1.,1.,mod(floor(grid.y),2.));
 vec2 leaf=mat2(.8,-.6,.6,.8)*cell;
 float edge=abs(leaf.x)+.25*abs(leaf.y)+.75*leaf.y*leaf.y;
 float vein=smoothstep(.012-aa,.012+aa,abs(leaf.x));
 return (1.-smoothstep(.146-aa,.146+aa,edge))*(.24+.76*vein);
}

vec3 cloth(vec2 uv,float panel){
 vec2 p=(uv-.5)*vec2(1.,2.);
 float pixel=max(fwidth(p.x),fwidth(p.y));
 float visible=1.-smoothstep(.001,.005,pixel);
 p.y+=.003*sin(p.x*25.+p.y*21.);
 p.x+=.002*sin(p.y*42.+p.x*27.);
 vec3 base=panel<.5?u_top:u_bottom;
 vec2 thread=p*340.;
 float yarn=fleck(floor(thread))-.5;
 float weave=cos(3.14159*thread.x)*cos(3.14159*thread.y);
 float gathering=exp(-abs(p.y-.09)*10.)+.47*exp(-abs(p.y+.46)*17.);
 float crease=sin(p.y*121.+sin(p.x*19.)*2.+p.x*13.);
 float dye=.97+(.18*yarn+.076*weave)*visible+(.02+.117*gathering)*crease;
 float ink=1.-smoothstep(.085,.34,pixel*u_fabric.y);
 if(panel<.5 && ink>0.){
   base=mix(base,u_accent,pattern(p,pixel)*ink*u_fabric.z);
 }
 return base*dye;
}

float hairFibres(vec2 st){
 // The broad cards of the parted bob run diagonally in the source atlas.
 float u=(st.x-.5)*2.;
 float comb=u-u_style.w*st.y*(1.-smoothstep(.68,.78,u));
 comb+=.003*sin(st.y*21.+u*11.)+.001*sin(st.y*37.-u*7.);
 float width=fwidth(comb);
 float bands=fleck(vec2(floor(comb*79.),21.))-.5;
 float fine=fleck(vec2(floor(comb*315.),7.))-.5;
 float strength=.36+u_style.w;
 return 1.+strength*(.28*bands*(1.-smoothstep(.005,.016,width))
          +.66*fine*(1.-smoothstep(.001,.005,width)));
}

void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
 vec2 tag=fsInput.attributes.texCoord_0;
 vec2 st=fsInput.attributes.texCoord_1;
 float m=tag.x;
 vec3 tint;
 float strand=1.;
 if(m>26.5) tint=m>27.5?vec3(.05,.091,.13):vec3(.017,.02,.023);
 else ${pack ? packColour : ""}
 if(m>13.5){
   tint=m<14.5?u_cord:m<15.5?vec3(.78,.8,.77):m<16.5?vec3(.012,.009,.008):
     m<17.5?vec3(.013,.022,.035)+.071*u_bottom:u_cord*(.73+.24*smoothstep(.71,.86,fract(54.*(st.y-st.x*.3))));
 }else if(m>12.5){
   strand=.68+fract(st.x*2.)*.46;
   float fade=st.x<.5?.025+.21*smoothstep(.12,.95,st.y):.0;
   tint=mix(u_hair*strand,u_skin,fade);
 }else if(m>11.5){
   float textureDetail=hairFibres(st);
   if(material.diffuse.r<.14) discard;
   // UV0.y carries a map-specific midtone for the authored lock texture.
   float source=pow(max(.0005,material.diffuse.g),.45455);
   strand=textureDetail*clamp(1.+(source-tag.y)*(1.11/(tag.y+.046)),.37,1.91);
   tint=u_hair*strand;
   tag.y=.94;
 }else if(m>10.5) tint=eyes(st);
 else if(m>9.5) tint=faceColour(st,material.diffuse);
 else if(m<1.5) tint=cloth(st,m);
 else tint=m<2.5?u_skin:m<3.5?u_accent:m<4.5?u_hair:
   m<5.5?vec3(.044,.033,.028):m<6.5?vec3(.70,.68,.62):m<7.5?vec3(.138,.064,.034):
   m<8.5?vec3(.012,.011,.009):vec3(.022,.055,.07);
 bool covered=false;
 if(u_wool>.5 && abs(m-2.)<.5){
   // UV1 is (.5+x, .5+.5z) on bare skin, in hips-space metres.
   float side=abs(st.x-.5), z=2.*st.y-1.;
   covered=true;
   if(z>.455 && z<.545 && side<.09) tint=u_accent*(.8+.2*step(.5,fract(z*55.)));
   else if(z>-.095 && z<=.455) tint=u_top*.9;
   else if(z<-.02 && side<.17) tint=u_bottom;
   else covered=false;
 }
 vec3 n=normalize(material.normalEC);
 vec3 eye=normalize(fsInput.attributes.positionEC);
 vec3 up=normalize(czm_viewRotation*czm_model[2].xyz);
 float sky=clamp(.5+.5*dot(n,up),0.,1.);
 float rim=pow(max(0.,1.-abs(dot(n,eye))),3.);
 bool skin=(abs(m-2.)<.5&&!covered)||abs(m-10.)<.5;
 bool hair=m>11.5&&m<13.5;
 float fibre=m<1.5?.08:hair?.3:.04;
 material.diffuse=tint*tag.y*(1.+rim*fibre);
 if(m<1.5) material.diffuse+=sqrt(tint)*(.085*rim*tag.y);
 material.specular=m<1.5?vec3(.009):hair?vec3(.003):vec3(.029);
 // Soft skylight on upward-facing planes and warmer bounce under the chin.
 vec3 ambient=mix(vec3(.69,.58,.51),vec3(1.71,1.92,2.13),sky);
 if(hair) ambient=mix(vec3(.71,.64,.59),vec3(1.81,1.83,1.87),sky);
 if(skin){
   float incidence=dot(n,czm_lightDirectionEC);
   float wrap=clamp((incidence+.42)/1.42,0.,1.);
   float scatter=smoothstep(0.,.26,wrap)*(1.-smoothstep(.26,.66,wrap));
   ambient+=vec3(.6,.34,.23)*scatter+vec3(.24,.23,.22);
   // Cesium also attenuates ambient fill by the primitive's 0.05-wide
   // normal shading ramp. Broaden that lobe on skin without sampling or
   // overriding the scene's depth visibility or changing direct light.
   float ramp=max(1.-u_scatter,clamp(incidence/.05,0.,1.));
   float soft=1.-u_scatter*(1.-smoothstep(-.49,.25,incidence));
   ambient*=mix(1.,soft/max(.35,ramp),.84);
   material.diffuse*=.92;
   material.specular=vec3(.022);
 }
 material.emissive=material.diffuse*u_fill*ambient;
 if(m>27.5) material.emissive+=vec3(.041,.063,.081)*u_checking;
 ${bounce}
 if(hair||abs(m-11.)<.5){
   float reflectedSky=smoothstep(-.08,.77,dot(reflect(eye,n),up));
   float reflection=.011+.034*rim;
   material.specular=vec3(.012);
   if(hair){
     material.specular=vec3(.003);
     // Shift the sheen along the locally combed direction. The half-vector
     // lobe travels over the locks when either the head or the camera turns.
     vec3 comb=normalize(czm_normal*(u_faceBasis*vec3(.1,-.78,.63)));
     vec3 tangent=comb-n*dot(comb,n);
     tangent/=max(.001,length(tangent));
     vec3 halfRay=normalize(czm_sunDirectionEC-eye+.0001*up);
     float across=dot(tangent,halfRay)+.16+.17*(strand-1.);
     float sheen=exp(-16.*across*across)*max(0.,dot(n,halfRay));
     reflection=strand*(.019+.038*rim+.117*sheen)*(m>12.5?.37:1.);
     reflectedSky=.26+.74*reflectedSky;
   }
   // A broad secondary lobe returns through the hair pigment. Keep the
   // sharper corneal reflection separate from this strand response.
   vec3 highlight=hair?mix(vec3(1.),normalize(u_hair)*1.55,.36):vec3(.94,.97,1.);
   material.emissive+=highlight*u_fill*reflectedSky*reflection*tag.y;
 }
 material.roughness=m>13.5?(abs(m-16.)<.5?.23:.8):hair?.78:m>10.5?.42:m>9.5?.61:m>8.5?.22:.89;
}`,
  });
}
