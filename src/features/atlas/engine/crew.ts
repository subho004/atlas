import type { Matrix4, Model } from "cesium";
import type { Library } from "./environment";
import { humanPoses } from "./living/poses";
import { rig } from "./rig";

// Drive foot contact in a straight local lane. The caller supplies a fresh
// world transform at the feet each tick, including route heading and size.
export function crewPose(C: Library, frame: Matrix4) {
  const T = C.Matrix4;
  const animate = humanPoses(C, T.IDENTITY);
  const skeleton = rig(C, frame);
  const base = new T();
  const shift = new C.Cartesian3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    model: Model,
    distance: number,
    speed: number,
    seconds: number,
    working: boolean,
  ) => {
    T.clone(model.modelMatrix, base);
    animate(
      model,
      {
        x: 0,
        y: distance,
        z: 0,
        yaw: 0,
        scale: 1,
        width: 1,
        kind: "casual",
        speed,
        travel: distance,
        seed: 7,
        turn: 0,
        id: 1,
      },
      seconds,
      {},
    );
    const local = model.modelMatrix;
    T.getTranslation(local, shift);
    shift.y -= distance;
    T.setTranslation(local, shift, local);
    T.multiplyTransformation(base, local, local);
    if (working && speed < 0.15) {
      const reach = reduced
        ? 0
        : Math.sin(seconds * 2.1 + 0.36 * Math.sin(seconds));
      skeleton.rotate(model, "chest", -0.24 - 0.07 * reach, 0, 0.085 * reach);
      skeleton.rotate(model, "head", -0.13, 0, 0.14 * reach);
      for (const side of ["left", "right"]) {
        const sign = side === "left" ? -1 : 1;
        skeleton.rotate(
          model,
          side + "Arm",
          0.71 + sign * 0.17 * reach,
          -sign * 0.07,
        );
        skeleton.rotate(model, side + "Elbow", 0.84 - sign * 0.32 * reach);
        skeleton.rotate(model, side + "Wrist", -0.25, 0, sign * 0.32);
      }
    }
  };
}
