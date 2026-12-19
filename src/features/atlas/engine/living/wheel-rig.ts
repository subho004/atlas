import { wiperVertex } from "./wipers";
export { wiperShader } from "./wipers";
import type { CustomShader, Model } from "cesium";
import type { Library } from "../environment";
import type { ChassisPose } from "./chassis";

// Vertex tags in the fleet GLBs identify each hub by its longitudinal
// coordinate and tyre radius. A single opaque draw includes all four wheels.
export const wheels = `
mat2 hinge(float angle){
 float c=cos(angle),s=sin(angle);
 return mat2(c,s,-s,c);
}
${wiperVertex}
void vertexMain(VertexInput vsInput,inout czm_modelVertexOutput vsOutput){
 vec2 pivot=vsInput.attributes.texCoord_0;
 v_spin=vsInput.attributes.normalMC;
 v_rest=vsOutput.positionMC;
 vec3 p=v_rest;
 if(pivot.y>0.1){
   bool front=pivot.x>0.;
   float halfTrack=front?u_axles.x:u_axles.y;
   bool rightSide=halfTrack>.01&&p.x>0.;
   int wheel=(front?0:2)+(rightSide?1:0);
   vec3 hub=vec3((rightSide?1.:-1.)*halfTrack,pivot);
   p-=hub;
   mat2 spin=hinge(u_spinAngle[wheel]);
   mat2 steer=hinge(u_wheelLock[wheel]);
   p.yz=spin*p.yz;
   p.xy=steer*p.xy;
   v_spin.yz=spin*v_spin.yz;
   v_spin.xy=steer*v_spin.xy;
   p+=hub;
   p.z+=u_compression[wheel];
 }else{
   if(pivot.y<-.5 && u_lights.w>.5) sweepBlade(p,v_spin,pivot);
   // A supported shell can rotate around its centre of mass without
   // taking its unsprung wheels through the surface.
   mat2 roll=hinge(-u_bodyPose.z);
   mat2 pitch=hinge(u_bodyPose.y);
   p.z-=u_bodyPose.w;
   p.xz=roll*p.xz;
   p.yz=pitch*p.yz;
   p.z+=u_bodyPose.w+u_bodyPose.x;
   v_spin.xz=roll*v_spin.xz;
   v_spin.yz=pitch*v_spin.yz;
 }
 vsOutput.positionMC=p;
}`;

export function wheelRig(C: Library) {
  const { Matrix3: R, Matrix4: T, Cartesian3: V, Cartesian4: U } = C;
  const vector = new U(),
    lift = new V(),
    one = new R(),
    two = new R();
  const body = new T(),
    inverse = new T(),
    local = new T(),
    nodeMatrix = new T();
  const names = ["frontWheel", "leftWheel", "rightWheel"];
  function apply(shader: CustomShader, p: ChassisPose) {
    shader.setUniform(
      "u_axles",
      U.fromElements(
        p.singleFront ? 0 : p.track,
        p.track,
        p.front,
        p.rear,
        vector,
      ),
    );
    shader.setUniform(
      "u_bodyPose",
      U.fromElements(p.heave, p.dive, p.sway, p.radius * 1.85, vector),
    );
    shader.setUniform("u_wheelLock", U.fromArray(p.steer, 0, vector));
    shader.setUniform("u_spinAngle", U.fromArray(p.spin, 0, vector));
    shader.setUniform("u_compression", U.fromArray(p.lift, 0, vector));
  }
  // The auto uses genuine wheel nodes below a sprung body. Undo the body
  // transform in each child before applying its own lift, lock and spin.
  function rickshaw(model: Model, p: ChassisPose) {
    const shell = model.getNode("body");
    if (!shell) return;
    R.multiply(R.fromRotationX(p.dive, one), R.fromRotationY(p.sway, two), one);
    const h = p.radius * 2.6;
    V.fromElements(-one[6] * h, -one[7] * h, p.heave + h * (1 - one[8]), lift);
    T.fromRotationTranslation(one, lift, body);
    shell.matrix = body;
    T.inverseTransformation(body, inverse);
    for (let i = 0; i < names.length; i++) {
      const wheel = model.getNode(names[i]);
      if (!wheel) continue;
      const j = i === 0 ? 0 : i + 1;
      R.multiply(
        R.fromRotationZ(p.steer[j], one),
        R.fromRotationX(p.spin[j], two),
        one,
      );
      T.getTranslation(wheel.originalMatrix, lift);
      lift.z += p.lift[j];
      T.fromRotationTranslation(one, lift, local);
      wheel.matrix = T.multiplyTransformation(inverse, local, nodeMatrix);
    }
  }
  return { apply, rickshaw };
}
