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
// Existing meshes are single draws. Weight the neck ring between the
// jacket and helmet and apply identical rotations to visor normals.
void ride(inout vec3 p,inout vec3 normal){
 vec3 neck=vec3(0.,u_rider.xy);
 if(p.z>neck.z-.06 && abs(p.x)<.25 && abs(p.y-neck.y)<.24){
   float weight=smoothstep(-.06,.03,p.z-neck.z);
   mat2 gaze=hinge(u_rider.z*weight);
   mat2 balance=hinge(-u_rider.w*weight);
   mat2 nod=hinge(.7*u_bodyPose.y*weight);
   p-=neck;
   p.xy=gaze*p.xy;
   p.xz=balance*p.xz;
   p.yz=nod*p.yz;
   p+=neck;
   normal.xy=gaze*normal.xy;
   normal.xz=balance*normal.xz;
   normal.yz=nod*normal.yz;
 }else if(p.y>.2){
   // Ramp from elbows to grips. Below the yoke, steer around the
   // sloping fork through the front hub. Keep the fixed fairing close
   // to the frame as the bars, mirrors and hands follow the rack.
   float grip=smoothstep(.2,.37,p.y)*smoothstep(.89,1.,p.z);
   float fork=smoothstep(.4,.6,p.y)*(1.-smoothstep(.65,.8,p.z));
   float caster=mix(u_axles.z,.43,smoothstep(.28,1.,p.z));
   mat2 turn=hinge(clamp(u_wheelLock.x,-.46,.46)*max(grip,fork));
   p.xy=turn*(p.xy-vec2(0.,caster))+vec2(0.,caster);
   normal.xy=turn*normal.xy;
 }
}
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
   if(u_rider.y>1.) ride(p,v_spin);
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
      U.fromElements(p.heave, p.dive, p.sway, p.cg, vector),
    );
    if (p.rider)
      shader.setUniform(
        "u_rider",
        U.fromElements(
          p.rider.neckY,
          p.rider.neckZ,
          p.headYaw,
          -0.58 * p.bank,
          vector,
        ),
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
    const h = p.cg;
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
