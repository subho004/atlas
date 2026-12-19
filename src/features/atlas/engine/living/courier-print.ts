import type { Library } from "../environment";
import { services } from "./courier";

const width = 128,
  height = 32;
let pixels: Uint8Array | undefined;

// One locally typeset name per channel. Cesium uploads typed arrays with
// flipY off, so put the baseline in the lower rows in texture coordinates.
function labels() {
  if (pixels) return pixels;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.font = "800 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mask = new Uint8Array(width * height * 4);
  for (const { name, channel } of services) {
    ctx.clearRect(0, 0, width, height);
    ctx.fillText(name, width / 2, height / 2, width - 8);
    const data = ctx.getImageData(0, 0, width, height).data;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        mask[(y * width + x) * 4 + channel - 1] =
          data[((height - 1 - y) * width + x) * 4 + 3];
  }
  pixels = mask;
  return mask;
}

export function printUniforms(C: Library) {
  return {
    u_company: { type: C.UniformType.FLOAT, value: 0 },
    u_names: {
      type: C.UniformType.SAMPLER_2D,
      value: new C.TextureUniform({
        typedArray: labels(),
        width,
        height,
        repeat: false,
        minificationFilter: C.TextureMinificationFilter.LINEAR_MIPMAP_LINEAR,
      }),
    },
  };
}

export const printShader = `
vec3 dispatchPrint(vec2 uv,vec3 dye){
  if(u_company<.5) return dye;
  float pixel=max(fwidth(uv.x),fwidth(uv.y));
  vec4 mask=texture(u_names,uv);
  float ink=u_company<1.5?mask.r:u_company<2.5?mask.g:u_company<3.5?mask.b:mask.a;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.5) ink=0.;
  vec3 pigment=abs(u_company-3.)<.5?vec3(.004,.047,.023):vec3(.94,.95,.93);
  return mix(dye,pigment,ink*(1.-smoothstep(.16,.52,pixel)));
}
`;

// Panel tags match workwear.py. Only the two backpack rigs have these panels.
export const packColour = `if(m>20.5){
   tint=m<21.5?vec3(.008,.01,.012):m<22.5?vec3(.73,.76,.74):
     m<23.5?u_bottom:m<24.5?u_top:m<25.5?u_accent:vec3(.013,.018,.021)+.06*u_bottom;
 }else if(m>19.5){
   vec2 printUV=vec2(.5-(st.x-.5)/.174,.5+((st.y-.5)*2.-.294)/.05);
   tint=dispatchPrint(printUV,cloth(st,0.));
 }else if(m>18.5){
   vec2 printUV=vec2(.5+(fract(st.x*4.+.5)-.5)*1.32,.5+(st.y-.238)/.083);
   tint=dispatchPrint(printUV,u_top);
 }else`;

// Bind-space side panels and chest stay registered through suspension
// compression and banking. Fade the fine weave as its period approaches a pixel.
export const riderShader = `
vec3 riderUniform(vec3 p) {
  bool cargo=p.y<-.438;
  float x=abs(p.x);
  float across=x>.248?sign(p.x)*(p.y+.681):p.x;
  vec2 label=cargo?vec2(across/.417,(p.z-1.039)/.108):
    vec2((p.y>.02?-p.x:p.x)/.233,(p.z-1.21)/.065);
  vec3 surface=dispatchPrint(label+.5,u_cloth);
  vec2 grain=vec2(p.x+p.y,p.z)*332.;
  float fade=1.-smoothstep(.21,.71,max(fwidth(grain.x),fwidth(grain.y)));
  float weave=sin(3.14*grain.x)*cos(3.14*grain.y);
  if(!cargo){
    float lean=smoothstep(.99,1.21,p.z);
    float side=abs(p.y+.14-.17*lean);
    float width=fwidth(side)+.0015;
    float taper=1.-smoothstep(1.14,1.31,p.z);
    float seam=side-.006-.011*taper;
    float inset=smoothstep(.092,.134,x)*(1.-smoothstep(-width,width,seam));
    float piping=1.-smoothstep(.001,.002+width,abs(seam-.004));
    float hem=1.-smoothstep(.003,.009,abs(p.z-.899));
    float crease=sin(p.z*117.+sin(33.*p.y)+p.x*21.);
    float gather=exp(-abs(p.z-.957)*9.)+.42*exp(-abs(p.y-.138)*15.);
    surface*=.93+.14*gather*crease-.2*hem;
    surface=mix(surface,vec3(.016,.022,.032),inset*.82);
    surface+=piping*taper*vec3(.073,.072,.066);
  }
  return surface*(1.+.102*fade*weave);
}
`;
