// The atlas maps whole floors, not individual glass panes. Measure each bay in
// district metres before computing the wall depth traversed by a camera ray.
// This also works on sloping, quantized shopfronts with non-square UV crops.
export const interiorFunctions = `
vec2 bayMetres(vec2 uv, vec3 atWall, vec2 across) {
  vec2 us=vec2(dFdx(uv.x),dFdy(uv.x));
  vec2 vs=vec2(dFdx(uv.y),dFdy(uv.y));
  vec3 dx=dFdx(atWall),dy=dFdy(atWall);
  float w=dot(us,vec2(dot(dx.xy,across),dot(dy.xy,across)))/max(1.e-12,dot(us,us));
  float h=-dot(vs,vec2(dx.z,dy.z))/max(1.e-12,dot(vs,vs));
  return clamp(abs(vec2(w,h)),vec2(.75,1.05),vec2(8.,5.));
}

// Match the eight columns of pipeline/mesh_glb.py. When a pane shrinks
// below a few texels, the filtered facade colour includes plaster, blinds
// and the grille. Use the opening dimensions to preserve its light coverage.
float bayAperture(vec2 bay,vec2 address,vec2 footprint){
  int column=int(mod(address.x,8.));
  int row=int(address.y);
  bool ground=row==7;
  if(ground && column!=1 && column!=5 && column!=7)return 0.;
  if(!ground && column==7)return 0.;
  bool full=!ground&&column==0;
  bool narrow=!ground&&column==1;
  bool tall=!ground&&column==3;
  bool triple=ground?column==7:column==4;
  float inset=full?4.:narrow?20.:tall?13.:triple?8.:column==2&&mod(float(row),3.)!=0.?15.:11.;
  float top=tall||triple||full?10.:16.;
  float sill=full||tall?58.:narrow?49.:44.;
  vec2 at=bay*64.;
  vec2 edge=vec2(min(at.x,64.-at.x)-inset-1.,min(at.y-top,sill-at.y));
  vec2 width=clamp(.57*footprint,vec2(.55),vec2(12.));
  vec2 mask=smoothstep(-width,width,edge);
  return mask.x*mask.y;
}

// Tangent-space metres of depth to the left/right wall and ceiling/floor.
// Rays exactly normal to the pane go straight through to the rear.
vec2 bayExit(vec2 pane,vec2 slope){
  return mix(pane,1.-pane,step(vec2(0.),slope))/max(abs(slope),vec2(.00001));
}

vec3 glazing(vec3 interiorLight,vec3 sight,vec3 wall,vec2 uv,vec3 pos,float d){
  vec3 ray=reflect(sight,wall);
  float day=1.-u_night;
  float angle=clamp(abs(dot(sight,wall)),0.,1.);
  float edge=1.-angle;
  float power=.084+.62*edge*edge*edge*edge+.065*u_wet;
  vec3 sky=mix(vec3(.027,.045,.087),vec3(.42,.59,.72),day);
  vec3 seen=mix(vec3(.08,.077,.065)*day,sky,smoothstep(-.22,.32,ray.z));
  if(d<28. && u_trace>.5){
    float fade=1.-smoothstep(18.,28.,d);
    if(u_wet>.01) {
      // Drainage paths stay fixed in window coordinates while rain beads move.
      vec2 drip=vec2(uv.x*7.,uv.y*.65-.052*u_elapsed);
      vec2 water=textureLod(u_concrete,drip,1.).rg;
      float streak=smoothstep(.49,.66,water.y)*u_wet*fade;
      ray.xy+=(water-.48)*streak*.108;
      power+=.085*streak;
    }
    vec4 hit=reflectedDistrict(u_silhouette,pos+wall*.78,ray,day,38.);
    seen=mix(seen,hit.rgb,hit.a*fade);
  }
  return mix(interiorLight*vec3(.96,.99,1.),seen,power);
}
`;

export const interior = `
float roomShade=1.;
if(max(glass,transmission)>.02 && d<66.){
  float depth=1.65+1.14*room;
  vec2 slope=oblique/span;
  vec2 range=bayExit(bay,slope);
  float along=min(depth,min(range.x,range.y));
  vec2 hit=clamp(bay+along*slope,0.,1.);
  float rear=step(depth,along);
  float overhead=step(range.y,along)*step(slope.y,0.);
  float plane=mix(along/depth,hit.x,rear);
  float opening=mix(.27,.73,step(.5,room));
  float door=rear*step(.19,hit.y)*step(abs(hit.x-opening),.146);
  float frame=rear*step(.18,hit.y)*step(abs(hit.x-opening),.164)-door;
  float skirting=step(.93,hit.y)*(1.-step(range.y,along));
  float trim=1.-smoothstep(.008,.019,abs(hit.y-.146));
  float corners=smoothstep(.0,.115,min(plane,1.-plane));
  float light=overhead*(1.-smoothstep(.93,1.05,length((vec2(hit.x,along/depth)-.5)*vec2(6.,18.))));
  float level=.65+.24*rear+.52*overhead-.72*door-.48*frame-.35*skirting-.19*trim;
  level*=.66+.34*corners;
  vec3 plasterTint=mix(vec3(.165,.119,.084),vec3(.085,.116,.146),room);
  vec3 back=plasterTint*max(.055,level);
  // A timber cabinet on the wall opposite the doorway. Its front and shelves
  // occlude the rear wall as the viewer heads down the street.
  vec2 unit=bay+slope*(depth*.63);
  vec2 item=vec2(unit.x-(1.-opening),unit.y);
  if(along>depth*.63 && abs(item.x)<.176 && item.y>.39 && item.y<.92){
    float slats=fract(item.y*7.56);
    float spine=fract(item.x*68.);
    vec3 book=mix(vec3(.027,.04,.049),vec3(.127,.074,.034),fract(floor(item.x*68.)*.402));
    back=mix(book*step(.12,spine),vec3(.132,.081,.058),step(.84,slats));
    level=.21+.42*slats;
  }
  float reveal=(1.-smoothstep(30.,66.,d))*(1.-.86*max(drape,blind));
  // Maintain diffuse bounce across the opening. Crossing a projected
  // doorway or shelf should not extinguish the entire visible pane.
  roomShade=mix(1.,.42+.58*max(.06,level)+1.4*light,reveal);
  inside=mix(inside,back,.89*reveal);
  inside=glazing(inside,sight,wall,bay,v_location,d);
}
`;
