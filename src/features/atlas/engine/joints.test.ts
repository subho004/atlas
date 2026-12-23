import { expect, it, vi } from "vitest";
import { oneSolve, solveJoints } from "./joints";

// Mirrors the loop in the installed ModelSceneGraph.update.
function graph(nodes: string[]) {
  const log: string[] = [];
  return {
    log,
    update(_: unknown, animate: boolean) {
      for (const node of nodes) {
        log.push(node);
        if (animate) this.updateJointMatrices();
      }
    },
    updateJointMatrices: vi.fn(() => log.push("solve")),
  };
}

it("solves a skeleton once, after every node has its new transform", () => {
  const scene = graph(["hips", "spine", "head"]);
  solveJoints(scene);
  scene.update({}, true);
  expect(scene.log).toEqual(["hips", "spine", "head", "solve"]);
});

it("leaves an unanimated frame unsolved", () => {
  const scene = graph(["hips"]);
  solveJoints(scene);
  scene.update({}, false);
  expect(scene.updateJointMatrices).not.toHaveBeenCalled();
});

it("waits for a loading model to build its scene graph", () => {
  let ready = () => {};
  const model = {
    ready: false,
    _sceneGraph: undefined as ReturnType<typeof graph> | undefined,
    readyEvent: {
      addEventListener: (listener: () => void) => (ready = listener),
    },
  };
  oneSolve(model as unknown as Parameters<typeof oneSolve>[0]);
  const scene = graph(["hips", "head"]);
  model._sceneGraph = scene;
  ready();
  scene.update({}, true);
  expect(scene.updateJointMatrices).toHaveBeenCalledTimes(1);
});
