import type { Matrix4, Model, Scene } from "cesium";
import type { Library } from "../environment";
import type { Human } from "./biped";
import { umbrellas } from "./umbrellas";

// The hiker's hair is the only finish with this linear base colour, and its
// crown starts 19 cm above the head joint. See pipeline/walker.py.
const capShader = `
void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
  float z=fsInput.attributes.positionMC.z;
  if(u_winter<.5 || z<.19 ||
    distance(material.diffuse,vec3(.018,.011,.009))>.003) return;
  float rib=.88+.12*step(.5,fract(fsInput.attributes.positionMC.x*70.));
  material.diffuse=(z<.215?vec3(.55,.45,.25):vec3(.28,.035,.045))*rib;
  material.roughness=.92;
}`;

/** The walking character's own weather gear: a knitted cap and an umbrella. */
export function playerWear(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const shader = new C.CustomShader({
    uniforms: { u_winter: { type: C.UniformType.FLOAT, value: 0 } },
    fragmentShaderText: capShader,
  });
  signal.addEventListener("abort", () => shader.destroy(), { once: true });
  const shade = umbrellas(C, scene, frame, signal);
  function winter(on: boolean) {
    shader.setUniform("u_winter", on ? 1 : 0);
  }
  /** Call every frame. Pass nothing to put the umbrella away. */
  function umbrella(body?: Model, human?: Human) {
    shade.begin();
    if (!body?.show || !human) return;
    // The hiker's shoulders are wider than the walkers', so reach further out.
    shade.show(human, -1, human.scale, human.width * 1.2);
  }
  return { shader, winter, umbrella };
}
