// Match pipeline/car_panels.greenhouse and pipeline/wipers. The negative
// UV tag stores the spindle and radial distance along each arm or blade.
const screen = `
float sillAt(float q){
 return u_seat.z+.031-.056*q-.17*pow(max(0.,(q-.485)/.515),1.64);
}
float wiperSpan(){
 return length(vec2(.327*u_axles.z/.646+.041,u_seat.y+.160-sillAt(.519)));
}
float wiperPhase(){return mod(u_drive.z*5.026548,6.2831853);}
`;

export const wiperVertex = `
${screen}
vec3 wiperPoint(float anchor,float radius,float angle){
 float w=u_axles.y/.918, l=u_axles.z/.646;
 float x=anchor*w-radius*cos(angle), t=.038+radius*sin(angle)/wiperSpan();
 float f=x/(w*(.91-.116*t-.053*t*t));
 float q=.519-.327*t*(.82+.18*t);
 return vec3(x,l*q+(.101-.041*t)*(1.-f*f),
   mix(sillAt(q),u_seat.y+.138,t)+(.025+.022*t)*(1.-f*f));
}
vec3 rotateWiper(vec3 d,float angle){
 vec3 axis=normalize(vec3(0.,.65,.76));
 return d*cos(angle)+cross(axis,d)*sin(angle)+axis*dot(axis,d)*(1.-cos(angle));
}
void sweepBlade(inout vec3 p,inout vec3 normal,vec2 tag){
 float r=-1.-tag.y;
 float a=.84-.76*cos(wiperPhase());
 vec3 base=wiperPoint(tag.x,r,.08);
 p=wiperPoint(tag.x,r,a)+rotateWiper(p-base,a-.08);
 normal=rotateWiper(normal,a-.08);
}
`;

export const wiperShader = `
${screen}
// Time since either the outward or return stroke at this point. Water
// gradually collects again while the blade traverses the other side.
float wipedBlade(vec2 d,float reach,float phase){
 float r=length(d);
 if(r<.08||r>reach+.006)return 0.;
 float a=atan(d.y,d.x);
 float extent=smoothstep(.09,.10,r)*(1.-smoothstep(reach-.006,reach+.006,r))
  *smoothstep(.06,.10,a)*(1.-smoothstep(1.58,1.62,a));
 float struck=acos(clamp((.84-a)/.76,-1.,1.));
 float age=min(mod(phase-struck,6.2831853),mod(phase+struck,6.2831853));
 return extent*(.98-.062*age);
}
float wiperMask(vec3 local){
 float w=u_axles.y/.918,l=u_axles.z/.646;
 float t=clamp((.519*l+.08-local.y)/(.327*l+.038),0.,1.);
 for(int i=0;i<2;i++){
   float f=local.x/(w*(.91-.116*t-.053*t*t));
   float u=(.519-(local.y-(1.-f*f)*(.101-.041*t))/l)/.327;
   t=(sqrt(max(.001,.6724+.72*u))-.82)/.36;
 }
 float span=wiperSpan(),rise=(t-.038)*span,phase=wiperPhase();
 return max(wipedBlade(vec2(-.09*w-local.x,rise),min(.696*w,.89*span),phase),
            wipedBlade(vec2(.60*w-local.x,rise),min(.75*w,.89*span),phase));
}
`;
