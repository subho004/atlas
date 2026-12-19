// The near layer shares the facade draw. UVs give each shutter a travel
// length in metres and its distance below the head box. Each blade disappears
// into the box in turn, while the pull and stiff bottom bar travel as one.
export const rollerVertex = `
   vec2 hardware=vsInput.attributes.texCoord_0;
   if(hardware.y>9.){
     float travel=mod(hardware.x,10.)*u_open;
     float rise=hardware.y>19.?travel:min(hardware.y-10.,travel);
     v_location.z+=rise;
     vsOutput.positionMC.y+=rise/length(czm_model[1].xyz);
   }`;
export const rollerFragment = `
   bool bar=sheet.y>19.;
   float below=sheet.y-(bar?20.:10.);
   float dust=smoothstep(1.35,2.36,below);
   vec2 metalUV=vec2(dot(xy,vec2(.63,.88)),below);
   float wear=texture(u_concrete,metalUV*vec2(1.5,.16)).g;
   float oxide=smoothstep(.51,.81,wear)*dust;
   base=mix(c*(.71+wear*.76),vec3(.19,.073,.034),oxide*.61);
   base*=.56+.44*smoothstep(.0,.23,below);
   material.roughness=mix(.59,.35,float(bar))+.22*oxide;
   material.specular=vec3(.075);
   glass=0.;`;
