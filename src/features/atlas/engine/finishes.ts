import { roofFinish } from "./roof-finish";
import { interior, interiorFunctions } from "./interior";
import { storefront, storefrontFunctions } from "./storefront";

export const frontageFunctions = interiorFunctions + storefrontFunctions;

// The facade atlas spans eight storeys. The separate entrance sheet spans two.
// Recover UV scale from local height so the ground-floor finishes stay aligned
// across different storey heights, headings and camera positions.
export const finishes = `
  ${roofFinish}
  if (hasAtlas && sheet.y<6. && d<180.) {
    float visibility=1.-smoothstep(95.,180.,d);
    vec2 bay=fract(sheet*8.);
    vec2 panel=fract(sheet*vec2(4.,2.));
    vec3 texel=clamp(material.diffuse/max(c,vec3(.001)),0.,1.);
    vec3 sight=u_enu*(czm_inverseViewRotation*normalize(fsInput.attributes.positionEC));
    vec3 wall=u_enu*(czm_inverseViewRotation*normalize(material.normalEC));
    vec2 right=vec2(-wall.y,wall.x);
    vec2 oblique=vec2(dot(right,sight.xy),-sight.z)/max(.02,abs(dot(sight,wall)));
    vec2 cellRate=sheet.y>4.?displayGrid/(1.-2.*displayInset):vec2(8.);
    // Differentiate in eye-relative metres. District coordinates can lose
    // enough precision up close to make neighbouring pixels disagree.
    vec3 nearPoint=u_enu*(czm_inverseViewRotation*fsInput.attributes.positionEC);
    vec2 span=bayMetres(sheet*cellRate,nearPoint,right);
    if (sheet.y>1.5){
      ${storefront}
    }else if(portal){
      // The entrance plate sits between the projecting trim and the handle.
      // Ribs and inset panels follow the exact 256px door leaf patterns.
      vec2 px=panel*256.;
      bool timber=sheet.x>.25 && sheet.y<.5;
      bool fluted=sheet.x<.25 && sheet.y>.5;
      vec2 grainUV=panel*(timber?vec2(5.1,.53):vec2(1.72,.74));
      float grain=texture(u_concrete,grainUV).g;
      float scuff=texture(u_road,panel*2.).g;
      float fibre=sin(panel.x*414.+grain*8.+sin(panel.y*14.));
      float worn=smoothstep(.77,1.,panel.y)*smoothstep(.12,.36,scuff);
      float jamb=smoothstep(.0,.078,min(panel.x,1.-panel.x));
      float under=smoothstep(.0,.063,panel.y);
      float face=smoothstep(44.,49.,px.y)*(1.-smoothstep(244.,249.,px.y));
      float wing=mod(px.x-7.,124.);
      face*=smoothstep(.0,5.,wing)*(1.-smoothstep(111.,116.,wing));
      float bevel=0.;
      if(timber){
        float y=px.y-(px.y<156.?51.:159.);
        float edge=min(min(wing-6.,111.-wing),min(y,(px.y<156.?102.:83.)-y));
        bevel=smoothstep(.0,2.,edge)*(1.-smoothstep(3.,7.,edge));
      }else{
        float rib=fluted?fract((wing-5.)/9.):fract((px.y-49.)/10.);
        bevel=smoothstep(.0,.21,rib)*(1.-smoothstep(.62,.87,rib));
      }
      float stain=timber?(grain-.48)*.75+.092*fibre*closeup:(grain-.48)*.28;
      base*=(1.22+stain)*(.68+.32*jamb*under);
      base=mix(base,vec3(.19,.15,.102),worn*.39);
      float drip=smoothstep(.58,.91,panel.y)*u_wet;
      relief+=closeup*(.008*face*bevel+.0011*grain);
      base*=1.-.17*drip;
      material.roughness=(timber?.57:.48)-.22*drip;
      material.specular=vec3(timber?.041:.061);
      // Daylight above the grille recedes behind dark iron bars.
      if(px.y>7. && px.y<40.){
        float gaps=step(.54,fract(px.x*.25));
        base=mix(base,vec3(.019,.027,.024),gaps*.88);
        material.emissive+=gaps*vec3(.076,.045,.022)*u_night;
      }
    }else{
      // Select a finish from the enduring wall tint. Vertex AO varies with
      // height, so use colour ratios rather than brightness.
      vec3 tint=c/max(c.r+c.g+c.b,.001);
      float cool=smoothstep(.30,.36,tint.b);
      float warm=smoothstep(.375,.45,tint.r);
      float stone=smoothstep(.32,.34,tint.g)*(1.-cool);
      float plaster=smoothstep(.48,.87,texel.g);
      float stripe=1.-smoothstep(.099,.11,min(bay.x,1.-bay.x));
      float band=1.-smoothstep(.078,.09,bay.y);
      vec3 finish=mix(vec3(.78,.86,.94),vec3(1.17,1.1,.96),warm);
      vec3 trim=mix(vec3(.29,.36,.39),vec3(.59,.29,.17),warm);
      float accent=max(stripe*stone,band*(.28+.72*cool));
      base*=mix(vec3(1.),mix(finish,trim,accent),plaster*visibility);
      // Staggered stone joints and local staining beneath the sill.
      vec2 blocks=bay*vec2(4.,12.);
      blocks.x+=.5*mod(floor(blocks.y),2.);
      vec2 border=abs(fract(blocks)-.5);
      float mortar=smoothstep(.464,.49,max(border.y,border.x));
      float cladding=stone*stripe*plaster*closeup;
      base*=1.-.37*cladding*mortar;
      relief+=.006*cladding*(1.-mortar);
      float streak=texture(u_concrete,vec2(sheet.x*34.,sheet.y*1.3)).g;
      base*=1.-plaster*.36*smoothstep(.68,.98,bay.y)*smoothstep(.38,.71,streak);
      // Ground-floor gates outside the main opening keep their existing
      // position. Pick out the slat ridges and edge channels at close range.
      float column=floor(fract(sheet.x)*8.);
      if(sheet.y>.875 && mod(column,2.)==0. && d<40.){
        float rail=1.-smoothstep(.017,.024,min(abs(bay.x-.5),min(bay.x,1.-bay.x)));
        float ledge=smoothstep(.186,.23,bay.y)*(1.-smoothstep(.92,.97,bay.y));
        float rib=.5+.5*cos((bay.y*64.-15.)*2.0944);
        float facing=ledge*closeup;
        base*=1.+facing*(.34+.3*rib);
        base=mix(base,vec3(.085,.073,.064),rail*facing);
        relief+=.011*facing*(rib+.9*rail);
      }
      float windowGlass=smoothstep(.006,.044,texel.b-texel.r)*(1.-plaster);

      // The unwrapped atlas address identifies a bay on this wall. Camera
      // derivatives determine parallax only, never which rooms are lit.
      vec2 address=floor(sheet*8.);
      vec2 pixelSpan=fwidth(sheet)*512.;
      float distant=smoothstep(1.6,5.7,max(pixelSpan.x,pixelSpan.y));
      float aperture=bayAperture(bay,address,pixelSpan);
      glass=mix(glass,windowGlass,visibility);
      float transmission=mix(windowGlass,aperture*.73,distant);
      float unitId=floor(v_surfaceId+.5);
      float room=.5+.5*sin(unitId*1.213+dot(address,vec2(1.846,2.341)));
      // mesh_glb.bay bakes a condenser into two recurring atlas columns.
      // Keep a subset of the units, restore plaster on the rest and pick
      // out the vent and fan guard where the old fan was a flat circle.
      float col=mod(address.x,8.);
      if(address.y<7. && ((col==2. && mod(address.y,3.)==0.) || (col==6. && mod(address.y,2.)==1.))){
        vec2 px=bay*64.;
        float cover=smoothstep(26.,28.,px.x)*(1.-smoothstep(58.,60.,px.x))*
                    smoothstep(45.,46.,px.y)*(1.-smoothstep(62.8,64.,px.y));
        if(room<.54) {
          vec3 undercoat=c*stucco*mix(finish,trim,accent);
          undercoat*=1.-.36*smoothstep(.68,.98,bay.y)*smoothstep(.38,.71,streak);
          base=mix(base,undercoat,cover*visibility);
        }
        else{
          float fan=length(px-vec2(36.5,53.5));
          float ring=.5+.5*cos(fan*6.2);
          float grille=(1.-smoothstep(5.8,6.6,fan))*smoothstep(.7,1.6,fan);
          base+=vec3(.084,.082,.078)*grille*ring*closeup;
        }
      }
      if(col==7. && address.y<7.){
        float holes=1.-smoothstep(.052,.18,texel.r);
        float patterned=smoothstep(.2,.24,bay.x)*(1.-smoothstep(.75,.8,bay.x));
        vec3 clay=mix(vec3(.24,.34,.36),vec3(.68,.42,.24),step(.48,room));
        base*=mix(vec3(1.),clay*1.58,visibility*patterned*(1.-holes)*step(.2,bay.y)*step(bay.y,.85));
      }
      float slat=.5+.5*cos(156.*bay.y);
      float blind=(1.-smoothstep(.27+.51*room,.28+.51*room,bay.y))*step(.48,room);
      // Gathered cloth leaves a gap of varying width and casts a soft shadow.
      float hem=.026*sin(bay.y*5.1+room*3.);
      float opening=.39+.22*room+hem;
      float panelEdge=abs(bay.x-opening)-(.032+.42*room);
      float foldPhase=bay.x*(92.+46.*room)+8.*hem+sin(36.*bay.x+room*9.);
      float fold=.5+.5*sin(foldPhase);
      float drape=smoothstep(-.009,.008,panelEdge)*step(room,.43);
      vec3 fabric=mix(vec3(.28,.22,.16),vec3(.19,.275,.27),.45*cool+.55*smoothstep(.2,.33,room));
      vec3 inside=mix(vec3(.036,.061,.079),fabric*(.49+.42*fold+.09*sin(2.*foldPhase)),drape);
      inside=mix(inside,vec3(.29,.275,.23)*(.69+.31*slat),blind);
      ${interior}
      base=mix(base,inside,glass*visibility*(.49+.51*closeup));
      float tenancy=.5+.5*cos(unitId*.823+dot(address,vec2(2.213,1.627)));
      // Stable household schedules. Night spans midnight without a discontinuity.
      float bedtime=21.+3.65*room;
      float wake=4.5+2.8*fract(tenancy*17.);
      float nightHour=mod(u_hour+12.,24.)+12.;
      float asleep=smoothstep(bedtime,bedtime+.3,nightHour)
                   *(1.-smoothstep(24.+wake,24.25+wake,nightHour));
      float lit=step(.47,tenancy)*transmission*visibility*mix(1.,step(.987,tenancy),asleep);
      vec3 lampTint=mix(vec3(.92,.48,.16),vec3(.55,.67,.78),step(.89,tenancy));
      roomLight=lampTint*roomShade*lit*(.48+.53*room)*(1.-(.59-.26*fold)*drape-(.38-.19*slat)*blind);
      material.roughness=mix(material.roughness,.18,glass);
    }
  }
`;
