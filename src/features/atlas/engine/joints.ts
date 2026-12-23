import type { Model } from "cesium";

// CesiumJS 1.148 calls updateJointMatrices() inside the node loop of
// ModelSceneGraph.update, so every skeleton is solved once per node each frame.
// Only the result after the last node is drawn. Solve it once, after the loop.
type Graph = {
  update(frameState: unknown, animate: boolean): void;
  updateJointMatrices(): void;
};

export function solveJoints(graph: Graph) {
  const update = graph.update;
  graph.update = function (frameState, animate) {
    update.call(this, frameState, false);
    if (animate) this.updateJointMatrices();
  };
}

/** Applies the fix when the model's private scene graph exists. */
export function oneSolve(model: Model) {
  function apply() {
    const graph = (model as unknown as { _sceneGraph?: Partial<Graph> })
      ._sceneGraph;
    if (graph?.update && graph.updateJointMatrices) solveJoints(graph as Graph);
  }
  if (model.ready) apply();
  else model.readyEvent?.addEventListener(apply);
}
