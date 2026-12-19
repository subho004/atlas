import type { Matrix3, Matrix4, Model } from "cesium";
import type { Library } from "./environment";

// Bind offsets live in the GLB. Each artist-authored joint is rotated relative
// to its parent. Never compound the previous frame's deformation.
export function rig(C: Library, frame: Matrix4) {
  const { Matrix3: R, Matrix4: T, Cartesian3: V } = C;
  const v = new V(),
    root = new T(),
    local = new T(),
    result = new T();
  const rot = new R(),
    axis = new R(),
    basis = new R(),
    pelvis = new R(),
    chain = new R();
  function place(
    body: Model,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    width = 1,
  ) {
    T.fromRotationTranslation(
      R.fromRotationZ(yaw, rot),
      V.fromElements(x, y, z, v),
      root,
    );
    T.multiplyByScale(
      root,
      V.fromElements(scale * width, scale, scale, v),
      root,
    );
    T.multiplyTransformation(frame, root, body.modelMatrix);
  }
  function write(body: Model, name: string, matrix: Matrix3, size = 1) {
    const node = body.getNode(name);
    if (!node) return;
    T.fromRotationTranslation(matrix, V.ZERO, local);
    T.multiplyTransformation(node.originalMatrix, local, result);
    node.matrix =
      size === 1 ? result : T.multiplyByUniformScale(result, size, result);
  }
  function rotate(
    body: Model,
    name: string,
    x: number,
    y = 0,
    z = 0,
    size = 1,
  ) {
    R.fromRotationZ(z, rot);
    R.multiply(rot, R.fromRotationY(y, axis), rot);
    R.multiply(rot, R.fromRotationX(x, axis), rot);
    write(body, name, rot, size);
  }
  function bend(
    body: Model,
    name: string,
    pitch: number,
    dy: number,
    dz: number,
  ) {
    const node = body.getNode(name);
    if (!node) return;
    T.fromRotationTranslation(
      R.fromRotationX(pitch, rot),
      V.fromElements(0, dy, dz, v),
      local,
    );
    node.matrix = T.multiplyTransformation(node.originalMatrix, local, result);
  }
  function trunk(body: Model, name: string, x: number, y = 0, z = 0, size = 1) {
    rotate(body, name, x, y, z, size);
    if (name === "hips") {
      R.clone(rot, pelvis);
      R.clone(rot, basis);
    } else R.multiply(basis, rot, basis);
    if (size !== 1) R.multiplyByUniformScale(basis, size, basis);
    return basis;
  }
  // Upper leg orientation is solved in actor space. Remove the animated
  // pelvis from it and undo the abduction before applying shoe roll.
  function leg(
    body: Model,
    side: string,
    angles: {
      hip: number;
      knee: number;
      roll: number;
      pitch: number;
      hock?: number;
    },
    frontPitch?: number,
  ) {
    R.fromRotationY(angles.roll, chain);
    R.multiply(chain, R.fromRotationX(angles.hip, axis), chain);
    const quadruped = frontPitch !== undefined;
    if (quadruped) R.fromRotationX(frontPitch, pelvis);
    R.multiply(R.transpose(pelvis, axis), chain, rot);
    write(body, side + (quadruped ? "Upper" : "Leg"), rot);
    rotate(body, side + (quadruped ? "Lower" : "Knee"), angles.knee);
    R.multiply(chain, rot, chain);
    if (angles.hock !== undefined && side.endsWith("Rear")) {
      rotate(body, side + "Hock", angles.hock);
      R.multiply(chain, rot, chain);
    }
    R.multiply(
      R.transpose(chain, axis),
      R.fromRotationX(angles.pitch, rot),
      rot,
    );
    write(body, side + (quadruped ? "Paw" : "Foot"), rot);
  }
  return { place, rotate, trunk, leg, bend };
}
