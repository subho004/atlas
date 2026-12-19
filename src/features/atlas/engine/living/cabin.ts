import { passengerCars, tallAxles } from "./fleet-style";
// Metres in the fleet mesh frame. A taxi sign counts towards the published
// vehicle height but is above the roof. Keep eye and sill heights separate.
export function cabinLayout(kind: string, height: number) {
  if (!passengerCars.has(kind)) return;
  const roof =
    height -
    (kind === "taxi" || kind === "cab"
      ? 0.1
      : tallAxles.has(kind)
        ? 0.04
        : 0.006);
  return { seat: 0.18, head: roof - 0.256, sill: height * 0.595 };
}

// The ray starts on the actual glass. In model space +Y is forward and the
// driver sits on +X. Approximate the cabin inside the opaque vehicle pass.
export const cabin = `
float seatHit(vec3 p,vec3 d,vec3 r) {
  vec3 o=p/r, v=d/r;
  float b=dot(o,v), a=dot(v,v);
  float disc=b*b-a*(dot(o,o)-1.);
  return disc>0.&&b<0.?(-b-sqrt(disc))/a:20.;
}
vec3 cabinColour(vec3 p,vec3 d){
  // Trace to the opposite window. Its B pillar and belt line shift at
  // different rates than the two rows of headrests as the viewer moves.
  vec3 safe=vec3(d.xy+mix(vec2(-.0001),vec2(.0001),step(vec2(0.),d.xy)),d.z);
  vec2 farWall=vec2(d.x>0.?.76:-.76,d.y>0.?.91:-1.28);
  vec2 distances=(farWall-p.xy)/safe.xy;
  float t=min(distances.x,distances.y);
  vec3 opposite=p+t*d;
  float top=u_seat.y+.17;
  float opening=smoothstep(u_seat.z+.012,u_seat.z+.062,opposite.z)
     *(1.-smoothstep(top-.065,top,opposite.z));
  if(distances.x<distances.y){
    opening*=smoothstep(.043,.064,abs(opposite.y+.19))*
      (1.-smoothstep(.97,1.15,abs(opposite.y+.16)));
  }
  vec3 interior=mix(vec3(.012,.014,.018),vec3(.143,.172,.191),opening);
  float nearest=min(10.,max(t,.2));
  for(int i=0;i<4;i++){
    vec3 rest=vec3((i==0||i==2)?.368:-.368,u_seat.x-.158-(i>=2?.75:0.),u_seat.y-.067);
    float objectT=min(seatHit(p-rest,d,vec3(.124,.077,.098)),
     seatHit(p-rest+vec3(0.,-.026,.331),d,vec3(.236,.108,.265)));
    if(objectT<nearest){
      nearest=objectT;
      vec3 q=p+d*objectT-rest;
      interior=vec3(.029,.031,.035)*(.63+.55*smoothstep(-.067,.104,q.z)+.32*abs(q.x)*5.);
    }
  }
  vec3 driver=vec3(.368,u_seat.x,u_seat.y);
  float torso=seatHit(p-driver+vec3(0.,.019,.307),d,vec3(.231,.132,.227));
  if(torso<nearest){
    interior=.024+.14*u_cloth;
    nearest=torso;
  }
  float head=seatHit(p-driver,d,vec3(.091,.112,.131));
  if(head<nearest){
    vec3 q=p+d*head-driver;
    float skin=(1.-smoothstep(.039,.063,q.z-.22*q.y))*smoothstep(-.074,.031,q.y);
    // Readable profile at a distance without brightening the entire head.
    float shadow=.54+.46*smoothstep(-.123,.076,q.z);
    float brow=1.-.55*(1.-smoothstep(.004,.023,abs(q.z-.009)));
    vec3 face=vec3(.118,.068,.045)*shadow*brow*(.79+q.x*1.8);
    interior=mix(vec3(.012,.011,.012),face,skin);
  }
  if(d.y<-.15){
    vec3 rim=p+d*((.493-p.y)/d.y)-vec3(.368,.493,u_seat.z-.019);
    if(p.y>.493&&abs(length(rim.xz)-.176)<.017)interior=vec3(.008);
  }
  // Recessed dashboard and the darker top of the windscreen.
  float dash=(1.-smoothstep(.01,.048,p.z-u_seat.z))*smoothstep(.48,.9,p.y);
  interior=mix(interior,vec3(.016,.019,.02),dash);
  float edge=min(p.z-u_seat.z,top+.036-p.z);
  float shade=.48+.52*smoothstep(.0,.093,edge);
  return interior*shade;
}
`;
