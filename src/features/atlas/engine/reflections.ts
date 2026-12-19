// March against the highest local roof / tree at each two-metre cell. Use
// explicit LOD so neighbouring screen pixels can terminate independently.
export const reflections = `
vec4 reflectedDistrict(sampler2D skylineMap, vec3 origin, vec3 ray, float daylightAmount, float reach){
  vec4 result=vec4(0.);
  if(ray.z>.88 || reach<=0.) return result;
  float distanceAlong=1.5;
  for (int i=0;i<21;i++){
    vec3 p=origin+ray*distanceAlong;
    vec2 lookup=p.xy/4096.+.5;
    if (distanceAlong>reach || p.z>85. || any(greaterThan(abs(lookup-.5),vec2(.499)))) break;
    vec3 hit=textureLod(skylineMap,lookup,0.).rgb;
    float cover=smoothstep(.06,.32,hit.g)*smoothstep(-.7,.75,hit.r*127.5-32.-p.z);
    float building=smoothstep(.46,.78,hit.g);
    float crown=hit.r*127.5-32.-p.z;
    float branch=sin(dot(p,vec3(3.76,4.38,1.9)))+sin(dot(p.xy,vec2(6.9,-2.4)));
    float foliage=(1.-smoothstep(2.,5.1,crown+.81*branch))*(.73+.13*branch);
    cover*=mix(foliage,1.,building);
    if(cover>.075){
      vec3 tint=mix(vec3(.065,.103,.043),vec3(.51,.44,.365),building)*hit.b;
      float pane=step(.58,fract(p.z*.326))*step(.48,fract(dot(p.xy,vec2(.31,.29))));
      vec3 dusk=vec3(.94,.51,.19)*pane*building*step(.64,hit.b);
      result.rgb=mix(tint*.11+dusk,tint*(1.-.43*pane*building),daylightAmount);
      result.a=cover*(1.-smoothstep(.54*reach,reach,distanceAlong));
      break;
    }
    distanceAlong+=1.4+.189*distanceAlong;
  }
  return result;
}
`;
