import * as C from "cesium";
import { expect, it, vi } from "vitest";
import { crewPose } from "./crew";

it("preserves route placement while driving feet and alternating reaches", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  try {
    const pose = crewPose(C, C.Matrix4.IDENTITY);
    const elbow = {
      originalMatrix: C.Matrix4.IDENTITY,
      matrix: new C.Matrix4(),
    };
    const model = {
      modelMatrix: new C.Matrix4(),
      getNode: (id: string) => (id === "leftElbow" ? elbow : undefined),
    } as C.Model;
    const base = C.Matrix4.fromTranslation(new C.Cartesian3(3, 7, 15));
    const at = (t: number, speed: number) => {
      C.Matrix4.clone(base, model.modelMatrix);
      pose(model, 120 + t * speed, speed, t, true);
      expect(model.modelMatrix[13]).toBeCloseTo(7, 5);
      expect(model.modelMatrix[14]).toBeGreaterThan(15.74);
      expect(model.modelMatrix[14]).toBeLessThan(15.96);
      return elbow.matrix[5];
    };
    expect(at(0, 0)).not.toEqual(at(0.4, 0));
    expect(at(2, 1.2)).not.toEqual(at(2.5, 1.2));
  } finally {
    vi.unstubAllGlobals();
  }
});
