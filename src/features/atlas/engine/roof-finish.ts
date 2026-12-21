// Both tile writers use mesh_city.ROOFS. Match the linear bytes packed by
// mesh_glb, so pavement, terraces and wall paint need no new tile attribute.
const palette = [
  [194, 180, 157],
  [196, 185, 171],
  [219, 211, 197],
  [179, 164, 148],
  [219, 211, 186],
  [195, 187, 179],
  [167, 159, 151],
  [186, 167, 143],
  [224, 217, 201],
  [160, 151, 136],
  [168, 107, 81],
  [196, 148, 112],
  [231, 224, 214],
  [184, 178, 173],
];
const keys = palette.map((rgb) =>
  rgb.reduce(
    (n, channel) => n * 256 + Math.round(255 * (channel / 255) ** 2.2),
    0,
  ),
);

// Both projections stay in local metres. The second crosses the repeat of
// the existing 45 m stucco texture at an oblique angle. Integrate the narrow
// expansion joints over the pixel footprint before fading them out.
export const roofFinish = `
  if (!hasAtlas && c.r>.35 && c.r<.82 && c.r>c.g && d<1900.) {
    int roofKey=int(dot(floor(c*255.+.5),vec3(65536.,256.,1.)));
    if (${keys.map((key) => "roofKey==" + key).join(" || ")}) {
      vec2 slab=mat2(.8,.6,-.6,.8)*xy+v_location.z*vec2(1.34,-.83);
      float metres=czm_metersPerPixel(vec4(fsInput.attributes.positionEC,1.),max(1.,czm_pixelRatio));
      float scale=clamp(metres,.02,4.);
      float staining=textureLod(u_concrete,slab/89.,max(0.,log2(scale*float(textureSize(u_concrete,0).x)/89.))).g;
      float patina=smoothstep(.35,.66,staining+.18*(stucco-.86));
      float damp=(1.-patina)*u_wet;
      float border=0.;
      if(district){
        // Green is coverage, red is a dilated height and would leak past
        // the parapet. Fade before reaching the repeating texture boundary.
        float cover=textureLod(u_silhouette,xy/4096.+.5,0.).g;
        border=(1.-smoothstep(.44,1.,cover))*(1.-smoothstep(2044.,2048.,max(abs(xy.x),abs(xy.y))));
      }
      vec2 joint=abs(fract(slab/vec2(4.2,5.7)+.5)-.5)*vec2(4.2,5.7);
      float seam=(1.-smoothstep(.32,.92,scale))*(1.-smoothstep(0.,scale+.032,min(joint.x,joint.y)))*(.032/(scale+.032));
      float visibility=1.-smoothstep(980.,1900.,d);
      base*=mix(1.,.68+.39*patina-.29*border-.47*seam-.14*damp,visibility);
      material.roughness-=visibility*(.14*patina+.29*damp);
    }
  }
`;
