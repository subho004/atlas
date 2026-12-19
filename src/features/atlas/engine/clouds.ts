// Sampled in the sky pass so the two layers never enter translucent sorting.
export const clouds = `
float hazeHash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
float veil(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hazeHash(i),hazeHash(i+vec2(1.,0.)),f.x),
    mix(hazeHash(i+vec2(0.,1.)),hazeHash(i+1.),f.x),f.y);
}
float cloudDensity(vec2 p){
  return .54*veil(p)+.26*veil(p*2.7)+.14*veil(p*6.3)+.06*veil(p*16.);
}
`;
