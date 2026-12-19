import { shopOpening } from "./shop-hours";

// The 1024 x 512 entrance atlas uses its lower right quarter for four display
// crops. The outer two pixels of each crop are omitted in frontages.surface.
export const displayAtlas = {
  columns: 4,
  rows: 4,
  borderX: 2 / 256,
  borderY: 2 / 128,
};
const { columns, rows, borderX, borderY } = displayAtlas;

export const storefrontFunctions = `
const vec2 displayGrid=vec2(${columns}.,${rows}.);
const vec2 displayInset=vec2(${borderX},${borderY});

// Measure produce against the shelf height in metres. Fill a sloped crate
// back to front, so the fruit below obscures the bases of the rows above.
vec3 produce(vec2 bin,float lane,float aspect,vec3 behind){
  float shelf=floor(bin.y);
  float level=fract(bin.y);
  float binId=shelf+lane*3.;
  float variety=fract(binId*.728+.261);
  float divide=.28+.44*fract(.153+binId*.618);
  float kind=mod(binId+3.*step(divide,bin.x),5.);
  vec3 skin=kind<.5?vec3(.53,.045,.012):kind<1.5?vec3(.62,.181,.009):
            kind<2.5?vec3(.258,.328,.039):kind<3.5?vec3(.81,.455,.041):vec3(.17,.044,.064);
  float size=.195+.125*fract(kind*.618+.392);
  float mound=.34+.46*abs(bin.x-.5)+.07*sin(13.*bin.x+binId*1.57)+.086*variety;
  vec3 goods=mix(behind*.67,vec3(.036,.017,.009),smoothstep(mound-.11,mound,level));
  for(int i=3;i>=0;i--){
    float row=float(i);
    float x=bin.x*aspect/size+row*.522+variety;
    vec3 seed=fract(vec3(.669,.713,.367)*(floor(x)+row*31.+binId*53.));
    float y=.831-size*(.16+.69*row+.28*seed.y);
    if(y<mound-.123)continue;
    vec2 p=vec2(fract(x)-.5,(level-y)/size)*(.97+.2*seed.z);
    float r2=dot(p,p);
    if(r2>.25)continue;
    float arc=sqrt(.25-r2);
    float facing=max(0.,dot(vec3(p,arc),vec3(-.92,-1.36,1.42)));
    vec3 fruit=skin*(.22+.88*facing)*(.61+.49*seed.x-.069*row);
    fruit.g*=.74+.49*seed.y;
    fruit+=vec3(.24,.21,.19)*(1.-smoothstep(.023,.123,length(p+vec2(.196,.23))));
    fruit*=1.-.63*(1.-smoothstep(.01,.079,length(p+vec2(seed.x*.3-.15,.318))));
    goods=mix(goods,fruit,1.-smoothstep(.194,.25,r2));
  }
  float edge=min(min(bin.x,1.-bin.x),abs(divide-bin.x))*aspect;
  if(edge<.024 && level>.28)goods=vec3(.206,.112,.059)*(.43+.57*step(.014,edge));
  if(level>.795){
    float grain=.74+.12*sin(127.*level+4.*sin(9.*bin.x));
    goods=vec3(.214,.108,.052)*grain*(.62+.38*step(level,.967));
    if(level<.829)goods=vec3(.46,.291,.134);
    vec2 ticket=vec2((bin.x-.32-.37*variety)*aspect,level-.89);
    ticket.y+=ticket.x*(.3*variety-.1);
    if(abs(ticket.x)<.132 && abs(ticket.y)<.069){
      float ink=step(abs(ticket.y),.032)*step(abs(ticket.x),.085)*step(.47,fract(ticket.x*25.));
      goods=vec3(.71,.558,.314)*(1.-.82*ink);
    }
  }
  return goods;
}

vec3 merchandise(vec2 bin, float category, float lane, float aspect, vec3 behind) {
  if(category<1.5 && category>.5)return produce(bin,lane,aspect,behind);
  float shelf=floor(bin.y);
  float level=fract(bin.y);
  float wood=.7+.25*sin(bin.x*75.+1.5*sin(bin.y*38.));
  if(level>.86) {
    float lip=step(level,.906);
    return mix(vec3(.20,.092,.044)*wood,vec3(.52,.36,.21),lip);
  }
  vec3 goods=vec3(.025,.013,.009);
  // Coffee tins, books and bakery trays share a recessed display case.
  float count=category>2.5?4.:category>1.5?14.:7.;
  float seed=fract(floor(bin.x*count)*.617+lane*.58+shelf*.31);
  vec2 p=vec2(fract(bin.x*count),level);
  vec3 ink=mix(vec3(.025,.085,.094),vec3(.38,.086,.039),seed);
  ink=mix(ink,vec3(.53,.32,.149),step(.77,seed));
  float rim=abs(p.x-.5);
  if(category>6.5){
    // Sweets in shallow trays. Vary the rows of milk, nut and saffron pieces.
    vec2 square=fract(vec2(bin.x*aspect,level)*5.);
    float row=step(.45,level);
    vec3 fudge=mix(vec3(.89,.69,.428),vec3(.469,.175,.035),fract(lane*.47+shelf*.28+row*.51));
    vec2 edge=abs(square-.5);
    goods=mix(goods,fudge*(.75+.25*square.y),1.-smoothstep(.354,.461,max(edge.x,edge.y)));
    if(level>.752||level<.08)goods=vec3(.28,.265,.198);
  }else if(category>5.5){
    // Stacks of folded fabrics with woven contrasting borders.
    float fold=floor(level*5.);
    float strand=fract(fold*.664+seed);
    vec2 point=vec2(p.x-.5,fract(level*5.)-.5);
    vec3 cloth=mix(vec3(.033,.078,.14),vec3(.58,.097,.041),strand);
    cloth=mix(cloth,vec3(.714,.463,.158),.8*step(.31,abs(point.x))*step(abs(point.x),.366));
    goods=mix(goods,cloth*(.58+.42*cos(point.y*3.34)),1.-smoothstep(.399,.482,length(point*point)*2.1));
  }else if(category>4.5){
    // Tapered steel tea canisters with a brass lid and paper label.
    float radial=abs(fract(bin.x*6.)-.5);
    if(radial<.405 && level>.18+.1*seed){
      float sheen=.34+.51*exp(-pow(abs(radial-.178)*9.,2.));
      goods=vec3(.31,.306,.268)*sheen;
      if(level<.244+.1*seed)goods=vec3(.46,.286,.081)*sheen;
      if(abs(level-.54)<.1)goods=mix(vec3(.031,.103,.079),vec3(.416,.355,.229),step(radial,.171));
    }
  }else if(category>3.5){
    float bunch=fract(lane*.5+shelf*.361+floor(bin.x*5.)*.236);
    vec3 petals=mix(vec3(.69,.047,.093),vec3(.91,.518,.026),step(.48,bunch));
    petals=mix(petals,vec3(.83,.736,.58),step(.82,bunch));
    vec2 pot=vec2(fract(bin.x*5.)-.5,level-.37);
    if(abs(pot.x)<.47-.38*pot.y && level>.47)goods=vec3(.081,.134,.076)*(.74+pot.x*.4);
    vec2 bloom=fract(vec2(bin.x*aspect,level)*7.+vec2(sin(level*15.)*.17,0.))-.5;
    if(length(pot*vec2(.75,1.))<.326 && length(bloom)<.49)goods=petals*(.54+.43*cos(8.*length(bloom)));
  }else if(category>2.5){
    vec2 pastry=vec2(p.x-.5,(level-.84)*.94);
    float crust=smoothstep(.14,.49,-pastry.y);
    goods=mix(goods,mix(vec3(.55,.236,.067),vec3(.274,.069,.017),crust),1.-smoothstep(.417,.469,length(pastry)));
  } else if(rim<.455 && level>.052+.26*seed) {
    float label=step(.40,p.y)*step(p.y,.49);
    goods=mix(ink,vec3(.61,.478,.31),label)*(.99-.4*rim);
  }
  return goods*smoothstep(.0,.15,level)*(.84+.16*wood);
}

vec3 shopRoom(vec2 pane,vec2 cell,vec2 slope,vec2 span,float d,vec3 original,float secondary) {
  float depth=clamp(.84*span.y,1.48,2.37);
  vec2 leave=bayExit(pane,slope);
  float along=min(depth,min(leave.x,leave.y));
  vec2 hit=clamp(pane+along*slope,0.,1.);
  float stretch=along/depth;
  vec3 result=original;
  if(along>=depth) {
    // Reuse the active glTF texture in the locked Cesium material pipeline.
    // A primitive with textures disabled keeps its supplied material colour.
    #ifdef HAS_BASE_COLOR_TEXTURE
    vec2 crop=mix(vec2(.072,.164),vec2(.928,.924),hit);
    vec2 address=(cell+crop)/displayGrid;
    vec3 rear=czm_srgbToLinear(textureLod(u_baseColorTexture,address,clamp(log2(d*.17),0.,2.)).rgb);
    float value=dot(rear,vec3(.21,.71,.08));
    result=mix(rear,vec3(value),.23+.61*secondary)*(.52+.39*hit.y);
    #endif
  }else if(leave.y<leave.x) {
    vec2 tile=vec2(hit.x*span.x,along);
    if(slope.y>0.){
      vec2 joint=abs(fract(tile*2.)-.5);
      float seam=smoothstep(.472,.499,max(joint.x,joint.y));
      result=vec3(.272,.209,.163)*(.5+.5*stretch)*(1.-.51*seam);
    }else{
      vec2 fitting=abs(fract(vec2(hit.x*2.,stretch*2.))-.5);
      float strip=(1.-smoothstep(.18,.19,fitting.x))*(1.-smoothstep(.024,.043,fitting.y));
      result=vec3(.154,.113,.078)+vec3(1.,.796,.49)*strip;
    }
  }else{
    float panel=fract(along*4.);
    float wainscot=smoothstep(.62,.64,hit.y);
    vec3 plaster=vec3(.212,.138,.099);
    result=mix(plaster,vec3(.122,.061,.038)*(.53+.47*smoothstep(.0,.08,panel)),wainscot);
    result*=.56+.44*stretch;
  }
  // Counter at a separate depth behind the open centre aisle.
  float counterDepth=depth*.56;
  vec2 counter=pane+counterDepth*slope;
  if(along>counterDepth && counter.y>.646 && abs(counter.x-.5)<.238){
    float slat=fract(counter.x*span.x*10.);
    float shadow=smoothstep(.654,.721,counter.y)*(1.-smoothstep(.932,.956,counter.y));
    result=vec3(.207,.092,.039)*(.43+.57*smoothstep(.01,.09,slat))*shadow;
    if(counter.y<.68) result=vec3(.34,.301,.24)*(.57+.43*step(counter.y,.657));
  }
  if(d<30.){
    // Two pendant lights precede the counter, with the upper valance
    // occluding the wires at grazing angles.
    vec2 lamp=pane+slope*.72;
    vec2 bulb=vec2(abs(lamp.x-.5)-.27,lamp.y-.161)*span;
    if(along>.72 && bulb.y<.045) {
      if(abs(bulb.x)<.006 || (bulb.y>-.082 && abs(bulb.x)<.132+bulb.y)) result=vec3(.063,.041,.021);
      if(bulb.y>.012 && abs(bulb.x)<.112)result=vec3(1.42,1.053,.67);
    }
    // Tall shelves sit directly behind the two fixed shop windows.
    vec2 shelf=pane+slope*.265;
    float outboard=abs(shelf.x-.5);
    if(along>.265 && outboard>.198 && outboard<.477 && shelf.y>.348 && shelf.y<.923) {
      float category=cell.x-2.+2.*(cell.y-2.)+4.*secondary;
      vec2 bin=vec2((outboard-.198)/.279,(shelf.y-.348)*5.217);
      float aspect=.279*span.x*5.217/span.y;
      vec3 stock=merchandise(bin,category,step(.5,shelf.x),aspect,result);
      result=mix(result,stock,1.-smoothstep(20.,30.,d));
    }
  }
  float trim=min(min(pane.x,1.-pane.x),min(pane.y,1.-pane.y));
  return result*(.64+.36*smoothstep(.0,.041,trim));
}
`;

export const storefront = `
  float openFraction=${shopOpening};
  if(sheet.y>4.){
    vec2 fraction=fract(sheet);
    vec2 cell=floor(fraction*displayGrid);
    vec2 pane=clamp((fraction*displayGrid-cell-displayInset)/(1.-2.*displayInset),0.,1.);
    vec3 interiorLight=texel*.73;
    if(d<50. && u_trace>.5 && openFraction>.001){
      vec3 roomImage=shopRoom(pane,cell,oblique/span,span,d,texel,step(5.,sheet.y));
      interiorLight=mix(interiorLight,roomImage,1.-smoothstep(32.,50.,d));
    }
    interiorLight*=mix(.026,.70+.24*u_night,openFraction);
    glass=.59;
    base=vec3(.014,.019,.021)+interiorLight*.12;
    material.emissive+=glazing(interiorLight,sight,wall,pane,v_location,d);
    material.roughness=.17+.05*u_wet;
  }else{
    glass=0.;
    base=material.diffuse;
    material.emissive+=texel*(.281+u_night*1.10)*mix(.027,1.,openFraction);
    material.roughness=.65;
  }
`;
