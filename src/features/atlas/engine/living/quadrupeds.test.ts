import { readFileSync } from "node:fs";
import * as C from "cesium";
import { expect, it, vi, afterEach } from "vitest";
import { quadrupeds } from "./quadrupeds";
import { contacts } from "./contact";
import type { Actor, Frame } from "./types";

function cat(id: number, kind = "cat"): Actor {
  return {
    id,
    kind,
    x: 0,
    y: 0,
    z: 0,
    group: 0,
    seed: 9,
    speed: 1,
    travel: 1,
    turn: 0,
    braking: false,
    yaw: 0,
    pitch: 0,
  };
}
function setup() {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const cancel = new AbortController();
  const scene = {
    primitives: new C.PrimitiveCollection(),
    isDestroyed: () => false,
  };
  const update = quadrupeds(
    C,
    scene as C.Scene,
    C.Matrix4.IDENTITY,
    cancel.signal,
    () => 0,
  );
  return { update, scene, cancel };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("keeps a healthy skin available when a second request for that species fails", async () => {
  const buffer = readFileSync("public/atlas/cat.glb");
  const data: { nodes: { name: string; translation?: number[] }[] } =
    JSON.parse(buffer.toString("utf8", 20, 20 + buffer.readUInt32LE(12)));
  const model = {
    ready: true,
    show: false,
    modelMatrix: new C.Matrix4(),
    destroy: vi.fn(),
    getNode(name: string) {
      const node = data.nodes.find((n) => n.name === name);
      if (!node) throw Error(name);
      return {
        originalMatrix: C.Matrix4.fromTranslation(
          C.Cartesian3.fromArray(node.translation ?? [0, 0, 0]),
        ),
      };
    },
  };
  const loader = vi
    .spyOn(C.Model, "fromGltfAsync")
    .mockResolvedValueOnce(model as unknown as C.Model)
    .mockRejectedValue(new Error("network"));
  const { update, cancel, scene } = setup();
  update([cat(1)], 0, 1);
  await Promise.resolve();
  expect([...update([cat(1), cat(2)], 0.1, 1)]).toEqual([1]);
  await Promise.resolve();
  expect([...update([cat(1), cat(2)], 0.2, 1)]).toEqual([1]);
  expect(model.show).toBe(true);
  const marks = new Map<string, C.Cartesian4>();
  const shade = contacts(C, {
    setUniform: (key: string, v: C.Cartesian4) =>
      marks.set(key, C.Cartesian4.clone(v)),
  } as unknown as C.CustomShader);
  const camera = { x: 0, y: 0, height: 1.7 } as Frame;
  shade([], [cat(1)], camera, update.steps);
  expect(marks.get("u_feet0")!.w).toBeGreaterThan(0);
  expect(marks.get("u_feet1")!.w).toBeLessThanOrEqual(0);
  expect([...marks.values()].some((mark) => mark.w === -1)).toBe(true);
  expect(update.steps.size).toBe(1);
  update([], 0.25, 1);
  expect(update.steps.size).toBe(0);
  shade([], [], camera, update.steps);
  expect([...marks.values()].every((mark) => mark.w === 0)).toBe(true);
  expect(loader).toHaveBeenCalledTimes(2);
  cancel.abort();
  expect(scene.primitives.length).toBe(0);
  expect(model.destroy).toHaveBeenCalledOnce();
});
it("bounds pending model requests during replay scrubbing and discards late responses", async () => {
  let resolve!: (model: C.Model) => void;
  const pending = new Promise<C.Model>((done) => {
    resolve = done;
  });
  const loader = vi.spyOn(C.Model, "fromGltfAsync").mockReturnValue(pending);
  const { update, cancel, scene } = setup();
  for (let i = 0; i < 50; i++) {
    const actors = [0, 1, 2, 3].map((j) =>
      cat(4 * i + j, i % 2 ? "dog" : "cat"),
    );
    expect(update(actors, i, 1).size).toBe(0);
  }
  expect(loader).toHaveBeenCalledTimes(4);
  cancel.abort();
  const destroy = vi.fn();
  resolve({ destroy } as unknown as C.Model);
  await Promise.resolve();
  expect(destroy).toHaveBeenCalledTimes(4);
  expect(scene.primitives.length).toBe(0);
});
