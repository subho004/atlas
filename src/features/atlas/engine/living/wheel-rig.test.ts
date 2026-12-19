import * as C from "cesium";
import { it, expect } from "vitest";
import { wheelRig } from "./wheel-rig";
import { chassis } from "./chassis";
import type { Actor } from "./types";

it("keeps the three auto hubs unsprung and independent across repeated parent transforms", () => {
  const M = C.Matrix4,
    V = C.Cartesian3;
  const nodes = new Map(
    ["body", "frontWheel", "leftWheel", "rightWheel"].map((k, i) => {
      const originalMatrix = M.fromTranslation(
        new V([0, 0, -0.556, 0.556][i], i === 1 ? 1 : -0.88, 0.215),
      );
      const matrix = new M();
      return [
        k,
        {
          originalMatrix,
          get matrix() {
            return matrix;
          },
          set matrix(value) {
            M.clone(value, matrix);
          },
        },
      ];
    }),
  );
  const auto = { getNode: (name: string) => nodes.get(name) } as C.Model;
  const drive = wheelRig(C);
  const vehicle = {
    id: 0,
    seed: 2,
    x: 0,
    y: 0,
    yaw: 0,
    kind: "auto",
    travel: 0,
    speed: 0,
  } as Actor;
  const pose = chassis()(vehicle, 0, () => 0.08);
  for (const angle of [0.04, -0.08, 0, 0.04]) {
    pose.heave = 0.03;
    pose.dive = angle;
    pose.sway = -angle * 0.3;
    pose.lift[0] = 0.027;
    pose.lift[2] = -0.01;
    pose.lift[3] = 0.014;
    pose.steer[0] = 0.19;
    pose.spin[0] = 1.6;
    drive.rickshaw(auto, pose);
    const body = nodes.get("body")!;
    for (const [key, j] of [
      ["frontWheel", 0],
      ["leftWheel", 2],
      ["rightWheel", 3],
    ] as const) {
      const wheel = nodes.get(key)!;
      const hub = M.multiplyTransformation(body.matrix, wheel.matrix, new M());
      const expected = M.getTranslation(wheel.originalMatrix, new V());
      expected.z += pose.lift[j];
      expect(V.distance(M.getTranslation(hub, new V()), expected)).toBeLessThan(
        1e-9,
      );
      const axis = M.multiplyByPointAsVector(hub, V.UNIT_X, new V());
      expect(axis.y).toBeCloseTo(Math.sin(pose.steer[j]), 8);
    }
  }
});
