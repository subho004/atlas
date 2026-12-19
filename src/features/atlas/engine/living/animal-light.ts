import type { Library } from "../environment";

// Keep coat pigmentation legible under tree crowns and the metro deck.
// The same world-space sky gradient is shared by every animal slot.
export function animalLight(C: Library) {
  return new C.CustomShader({
    uniforms: { u_fill: { type: C.UniformType.FLOAT, value: 0 } },
    fragmentShaderText: `
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
  vec3 normal=normalize(material.normalEC);
  vec3 up=normalize(czm_viewRotation*czm_model[2].xyz);
  float sky=clamp(.5+.5*dot(up,normal),0.,1.);
  vec3 indirect=mix(vec3(.79,.67,.56),vec3(1.47,1.68,1.87),sky);
  float edge=1.-abs(dot(normal,normalize(fsInput.attributes.positionEC)));
  material.emissive+=material.diffuse*indirect*u_fill*(1.+.23*edge*edge);
  material.roughness=.89;
}`,
  });
}
