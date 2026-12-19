import { readFileSync } from "node:fs";
import * as C from "cesium";
import { afterEach, expect, it, vi } from "vitest";
import { birds } from "./birds";
import type { Frame } from "./types";

const view: Frame = {
  x: 0,
  y: -4,
  height: 1.7,
  walk: true,
  heading: 0,
  ms: 0,
  profile: "Weekday",
  rain: false,
  density: 100,
  compact: false,
  eco: false,
  replay: 0,
};

function setup(n: number) {
  const matrix = C.Matrix4.IDENTITY;
  const cancel = new AbortController();
  const scene = {
    primitives: new C.PrimitiveCollection(),
    isDestroyed: () => false,
  };
  const ground = Array.from({ length: 129 }, () => Array<number>(129).fill(0));
  const rows = Array.from({ length: n }, (_, i) => [i + 9, i, 0, 0, i, 5, 1.1]);
  const request = vi
    .fn()
    .mockResolvedValue({ ok: true, json: async () => rows });
  vi.stubGlobal("fetch", request);
  const update = birds(C, scene as C.Scene, matrix, cancel.signal, {
    ground,
    buildings: [],
    sizes: new Uint8Array(),
    trunks: [],
  });
  return { scene, cancel, request, update };
}

function skin() {
  const bytes = readFileSync("public/atlas/bird-pigeon.glb");
  const data: { nodes: { name: string; translation?: number[] }[] } =
    JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12)));
  const bones = new Map(
    data.nodes.map((n) => [
      n.name,
      {
        originalMatrix: C.Matrix4.fromTranslation(
          C.Cartesian3.fromArray(n.translation ?? [0, 0, 0]),
        ),
        matrix: new C.Matrix4(),
      },
    ]),
  );
  const model = {
    ready: true,
    show: false,
    modelMatrix: new C.Matrix4(),
    getNode: (name: string) => bones.get(name),
    destroy: vi.fn(),
  };
  return { model, bones };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("waits for low-altitude daylight, reuses a live rig on replay and removes it on scene abort", async () => {
  const { scene, cancel, request, update } = setup(1);
  const { model, bones } = skin();
  const load = vi
    .spyOn(C.Model, "fromGltfAsync")
    .mockResolvedValue(model as unknown as C.Model);
  update([], view, 0, 0);
  update([], { ...view, height: 110 }, 0, 1);
  expect(request).not.toHaveBeenCalled();
  update([], view, 0, 1);
  await Promise.resolve();
  await Promise.resolve();
  update([], view, 0.1, 1);
  await Promise.resolve();
  expect(update([], view, 0.3, 1)).toBe(1);
  const first = C.Matrix4.clone(model.modelMatrix);
  expect(bones.get("leftWing")?.matrix[15]).toBe(1);
  expect(scene.primitives.length).toBe(1);
  expect(update([], view, 1, 0)).toBe(0);
  expect(model.show).toBe(false);
  update([], { ...view, replay: 1 }, 0.1, 1);
  expect(update([], { ...view, replay: 1 }, 0.3, 1)).toBe(1);
  expect(model.modelMatrix).toEqual(first);
  expect(request).toHaveBeenCalledOnce();
  expect(load).toHaveBeenCalledOnce();
  cancel.abort();
  expect(model.destroy).toHaveBeenCalledOnce();
  expect(scene.primitives.length).toBe(0);
  expect(update([], view, 2, 1)).toBe(0);
});

it("bounds pending loads during rapid camera changes and releases late models", async () => {
  const { scene, cancel, update } = setup(36);
  let finish: ((model: C.Model) => void) | undefined;
  const pending = new Promise<C.Model>((resolve) => {
    finish = resolve;
  });
  const load = vi.spyOn(C.Model, "fromGltfAsync").mockReturnValue(pending);
  update([], view, 0, 1);
  await Promise.resolve();
  await Promise.resolve();
  for (let i = 0; i < 100; i++)
    update([], { ...view, x: i % 36, replay: i }, 0.1, 1);
  const n = load.mock.calls.length;
  expect(n).toBeGreaterThanOrEqual(6);
  expect(n).toBeLessThanOrEqual(12);
  cancel.abort();
  const destroy = vi.fn();
  finish?.({ destroy } as unknown as C.Model);
  await Promise.resolve();
  expect(destroy).toHaveBeenCalledTimes(n);
  expect(scene.primitives.length).toBe(0);
});

it("does not disable an already loaded bird when another request for the same species fails", async () => {
  const { cancel, update } = setup(3);
  const { model } = skin();
  vi.spyOn(C.Model, "fromGltfAsync")
    .mockResolvedValueOnce(model as unknown as C.Model)
    .mockRejectedValue(new Error("unavailable"));
  update([], view, 0, 1);
  await Promise.resolve();
  await Promise.resolve();
  update([], view, 0.1, 1);
  await Promise.resolve();
  expect(update([], view, 0.3, 1)).toBe(1);
  cancel.abort();
});
