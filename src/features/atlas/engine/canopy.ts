// Vertex colours are stored in linear space. The grass and plaster palettes
// fall below this ratio even at the darkest baked ambient occlusion level.
export const leafVertex = `
   if (c.g>1.30*c.r && c.g>1.37*c.b) {
     float t = u_elapsed * (1.4+.026*u_wind);
     float phase = dot(v_location.xy,vec2(.23,.12));
     float gust = .42 + .46*sin(t-phase) + .22*sin(2.7*t-phase*2.);
     float flex = smoothstep(.025,.27,c.g);
     vsOutput.positionMC.x += u_wind * gust * (.38+.62*flex);
     vsOutput.positionMC.y += u_wind * .1 * flex * sin(t*4.1-phase+v_location.z);
   }
`;

// Keep coarse variation as the fine leaf texture mips out. Thin the crown
// near grazing angles so the triangle edges don't form an opaque silhouette.
export const leafFragment = `
   // Rotate from the camera to east, north, up before blending three
   // projections. A twig seen from underneath still has fine leaf detail.
   vec3 facingENU=abs(u_enu*(czm_inverseViewRotation*normalize(material.normalEC)));
   vec3 weights=pow(facingENU,vec3(4.));
   weights/=max(dot(weights,vec3(1.)),.001);
   vec3 q=v_location/3.4;
   float leaf=dot(weights,vec3(texture(u_leaves,q.yz).g,
                               texture(u_leaves,q.zx).g,
                               texture(u_leaves,q.xy).g));
   float cluster=texture(u_leaves,(xy.yx-vec2(.87,.42)*v_location.z)/28.).g;
   float facing = abs(dot(normalize(material.normalEC),normalize(fsInput.attributes.positionEC)));
   float rim = 1.-smoothstep(.04,.73,facing);
   float distanceMix = smoothstep(32.,180.,d);
   float density = (leaf-.51)*mix(.72,.30,distanceMix)
                 + (cluster-.51)*mix(.45,.95,distanceMix);
   if (density < mix(.015,-.043,distanceMix)+.085*rim) discard;
   base = mix(base,vec3(.074,.097,.024),.15);
   float sunThrough = max(0.,dot(normalize(fsInput.attributes.positionEC),czm_sunDirectionEC));
   material.emissive += base*(1.-u_night)*(.06+.46*sunThrough*sunThrough*rim);
   base *= mix(1.,.41,u_night);
   base *= clamp(.88+5.2*density+1.9*(cluster-.51),.26,2.);
`;

// The zero-green palette in arbor.py marks wood. Project the one-metre
// bark sample in district space so grain follows a limb across ring seams.
export const barkFragment = `
     float warmth=clamp(c.b/max(.01,c.r),.18,.76);
     base=c.r*mix(vec3(1.,.63,.37),vec3(.77,.67,.53),warmth);
     if(d<43.){
       vec3 nLocal=u_enu*(czm_inverseViewRotation*normalize(material.normalEC));
       vec3 w=pow(abs(nLocal),vec3(5.));
       w/=max(dot(w,vec3(1.)),.001);
       vec3 p=v_location;
       vec3 bark=texture(u_bark,p.yz).rgb*w.x + texture(u_bark,p.xz).rgb*w.y
                 + texture(u_bark,p.xy).rgb*w.z;
       float groove=dot(bark,vec3(.28,.59,.13));
       vec3 fibre=pow(max(bark,.001),vec3(2.1));
       base=mix(base,fibre*mix(.54,1.2,smoothstep(.04,.165,c.r)),closeup*.91);
       relief=groove*.018;
     }
     material.roughness=.98;
`;

// Cesium 1.148 skips the fragment stage of opaque sun casters unless they
// clip. Opt in only the district shader, retaining Cesium's own cache key.
// Guard the private hook so a changed engine can still draw the scene.
type Source = { sources: string[] };
const installed = new WeakSet<object>();
export function canopyShadows(library: object) {
  const engine = Reflect.get(library, "ShadowMapShader") as
    | {
        hasClippingForShadowCast?: (source: Source) => boolean;
      }
    | undefined;
  const clips = engine?.hasClippingForShadowCast;
  if (!engine || !clips || installed.has(engine)) return;
  engine.hasClippingForShadowCast = (source) =>
    clips(source) ||
    source.sources.some((part) => part.includes("ATLAS_CANOPY_CUTOUT"));
  installed.add(engine);
}

// Only the cast fragment shader defines SHADOW_MAP. Sample in tree space
// so gaps stay on the same twigs when the camera moves between cascades.
export const canopyCutout = `
#ifdef SHADOW_MAP
   #define ATLAS_CANOPY_CUTOUT
   if(c.g>1.30*c.r && c.g>1.37*c.b){
     vec2 branch = v_location.xy - vec2(.42,.87)*v_location.z;
     float mass = textureLod(u_leaves,branch.yx/28.,2.).g;
     vec3 p = v_location/3.4;
     float spray = textureLod(u_leaves,p.xy,3.).g
                 + textureLod(u_leaves,p.yz,3.).g
                 + textureLod(u_leaves,p.zx,3.).g;
     float edge = 1.-abs(normalize(material.normalEC).z);
     if (.31*mass+.23*spray < .509+.038*edge) discard;
   }
   return;
#endif
`;
