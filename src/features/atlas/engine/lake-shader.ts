import { reflections } from "./reflections";
// pipeline/occlusion.py encodes proximity on both sides of the mapped
// boundary. A rain-darkened fringe is visual only, never a new water level.
export const bankProfile = `
float bankDamp(float proximity,float rain){
  return smoothstep(mix(.49,.18,clamp(rain,0.,1.)),.93,proximity);
}
`;

// Positions are reconstructed from eye-relative vectors to preserve precision
// at the shoreline. All wave lengths and the disturbance radius are in metres.
export const lakeShader = `
${reflections}
${bankProfile}
czm_material czm_getMaterial(czm_materialInput inputData){
  czm_material m=czm_getDefaultMaterial(inputData);
  vec3 eye=normalize(inputData.positionToEyeEC);
  vec3 east=normalize(cross(vec3(0.,0.,1.),localUp));
  mat3 tangentToEye=czm_viewRotation*mat3(east,cross(localUp,east),localUp);
  vec3 localPosition=cameraLocal-inputData.positionToEyeEC*tangentToEye;
  vec2 xy=localPosition.xy;
  float bankMask=texture(banks,xy/4096.+.5).b;
  float margin=smoothstep(.12,.94,bankMask);
  float damp=bankDamp(bankMask,rainfall);
  vec2 advected=xy-vec2(drift,0.);
  float d=length(inputData.positionToEyeEC);
  vec2 fine=czm_getWaterNoise(ripples,advected*43.,phase*.21,.27).xy;
  vec2 chop=czm_getWaterNoise(ripples,advected*5.,phase*.08,.2).xy;
  vec2 swell=czm_getWaterNoise(ripples,advected*.74,phase*.04,-.3).xy;
  // Angular frequencies follow approximately sqrt(g * wave number).
  float longWave=cos(dot(advected,vec2(.78,.17))-phase);
  float crossWave=cos(dot(advected,vec2(2.3,-.9))-phase*1.76);
  vec2 slope=strength*(swell*.75+chop*(1.-.8*smoothstep(15.,240.,d)));
  slope+=strength*(longWave*vec2(.16,.035)+crossWave*vec2(.084,-.032))*(1.-smoothstep(120.,600.,d));

  slope*=.45-.26*margin;
  slope+=fine*strength*.17*(1.-smoothstep(8.,100.,d));
  if(rainfall>.0 && d<45.){
    vec2 tile=xy*2.1;
    vec2 seed=fract(sin(mat2(12.83,38.24,67.1,17.72)*floor(tile))*4387.35);
    vec2 offset=fract(tile)-(.22+.56*seed);
    float life=fract(seconds*1.6+seed.x*9.);
    float r=length(offset);
    float pulse=sin(88.*r-25.*life)*(1.-smoothstep(.015,.07,abs(r-.28*life)));
    slope+=offset/max(.01,r)*pulse*(1.-life)*.14*rainfall*(1.-smoothstep(13.,45.,d));
  }
  vec2 delta=xy-walker.xy;
  float radius=length(delta);
  float ripple=0.;
  if(walker.z>.003 && radius<4.5){
    float envelope=walker.z*(1.-smoothstep(.24,4.5,radius));
    float wave=radius*10.-seconds*9.8+dot(chop,vec2(1.3,.7))+longWave*.75;
    ripple=(sin(wave)*.63+sin(wave*1.51+crossWave)*.37)*envelope;
    slope+=delta/max(.12,radius)*ripple*.21;
  }
  vec3 n=normalize(tangentToEye*vec3(slope,1.));
  float fresnel=.021+.979*pow(1.-clamp(abs(dot(n,eye)),0.,1.),5.);
  vec3 reflected=reflect(-eye,n);
  float skyHeight=max(0.,dot(reflected,tangentToEye[2]));
  vec3 sky=mix(vec3(.74,.84,.89),vec3(.28,.56,.86),sqrt(skyHeight));
  sky=mix(sky,vec3(.54,.59,.64),overcast);
  float sunlight=max(0.,dot(reflected,czm_sunDirectionEC));
  sky=mix(sky,vec3(1.,.47,.19)*(.65+sunlight*.74),twilight*(1.-skyHeight));
  vec4 shore=reflectedDistrict(silhouette,localPosition,reflected*tangentToEye,daylight,traceRange);
  vec3 body=vec3(.053,.113,.088)+swell.y*.055;
  vec3 silt=vec3(.143,.151,.083)*(.96+.15*longWave+.24*chop.x);
  // Let the final strip pick up the tone of saturated earth. Keep a
  // little wave variation rather than drawing a uniform border.
  silt=mix(silt,vec3(.086,.078,.047)*(.98+.12*chop.x),.7*damp);
  body=mix(body,silt,margin);
  fresnel*=1.-.47*margin-.21*damp;
  float light=pow(sunlight,340.)*(1.-shore.a);
  fresnel=clamp(.09+.91*fresnel,0.,1.);
  m.emission=mix(body,sky,fresnel)*mix(.1,1.,daylight);
  m.emission=mix(m.emission,shore.rgb,shore.a*min(.98,fresnel+.13));
  m.emission+=light*direct*(1.-overcast)*mix(vec3(2.,1.9,1.6),vec3(2.9,1.21,.33),twilight);
  m.emission+=max(0.,ripple)*vec3(.13,.16,.17)*mix(.12,1.,daylight);
  m.diffuse=body*.22;
  m.normal=faceforward(n,-eye,n);
  return m;
}`;
