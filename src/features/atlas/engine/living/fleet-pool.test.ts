import * as C from "cesium";
import { afterEach, it, expect, vi } from "vitest";
import { fleet } from "./fleet";
import type { Actor } from "./types";
const mock = (kind: string, id: number): Actor => ({
  group: 0,
  kind,
  id,
  seed: id,
  x: 0,
  y: 0,
  z: 0.08,
  pitch: 0,
  yaw: 0,
  turn: 0,
  travel: 0,
  braking: false,
  speed: 0,
});
function garage(sample?: Parameters<typeof fleet>[5]) {
  const cancel = new AbortController();
  const scene = {
    primitives: new C.PrimitiveCollection(),
    isDestroyed: () => false,
  };
  const draw = fleet(
    C,
    scene as C.Scene,
    C.Matrix4.IDENTITY,
    cancel.signal,
    () => 0.08,
    sample,
  );
  return { cancel, scene, draw };
}
afterEach(() => vi.restoreAllMocks());
it("never evicts pending cars on rapid changes of location", async () => {
  const deferred = Promise.withResolvers<C.Model>();
  const load = vi
    .spyOn(C.Model, "fromGltfAsync")
    .mockReturnValue(deferred.promise);
  const { draw, cancel, scene } = garage();
  for (let i = 0; i < 15; i++) {
    draw(
      Array.from({ length: 20 }, (_, j) =>
        mock(i % 2 ? "taxi" : "suv", i * 20 + j),
      ),
      i,
      1,
      false,
    );
  }
  cancel.abort();
  const destroy = vi.fn();
  deferred.resolve({ destroy } as unknown as C.Model);
  await Promise.resolve();
  expect(scene.primitives.length).toBe(0);
  expect(load).toHaveBeenCalledTimes(30);
  expect(destroy).toHaveBeenCalledTimes(30);
});
it("continues driving an available taxi when the second copy fails", async () => {
  const model = {
    show: false,
    ready: true,
    modelMatrix: new C.Matrix4(),
    destroy: vi.fn(),
    errorEvent: new C.Event(),
  };
  vi.spyOn(C.Model, "fromGltfAsync")
    .mockResolvedValueOnce(model as unknown as C.Model)
    .mockRejectedValue(Error("unavailable"));
  const { draw, cancel } = garage();
  const cars = [mock("taxi", 1), mock("taxi", 2)];
  draw(cars, 0, 1, false);
  await Promise.resolve();
  expect([...draw(cars, 0.1, 1, false)]).toEqual([1]);
  expect(model.show).toBe(true);
  cancel.abort();
  expect(model.destroy).toHaveBeenCalledOnce();
});
it("moves side-window rain with accumulated travel, keeping droplets continuous under braking", async () => {
  const load = vi.spyOn(C.Model, "fromGltfAsync").mockResolvedValue({
    show: false,
    ready: true,
    modelMatrix: new C.Matrix4(),
    destroy: vi.fn(),
    errorEvent: new C.Event(),
  } as unknown as C.Model);
  const { draw, cancel } = garage();
  const car = { ...mock("taxi", 2), travel: 215, speed: 4 };
  draw([car], 100, 1, true);
  await Promise.resolve();
  const shader = load.mock.calls[0][0].customShader;
  function position(time: number) {
    draw([car], time, 1, true);
    const drive = shader?.uniforms.u_drive.value;
    if (!(drive instanceof C.Cartesian4)) throw Error("Missing drive uniform");
    return drive.w;
  }
  const start = position(100.05);
  car.braking = true;
  car.speed = 3.825;
  car.travel += 0.1956;
  expect(position(100.1) - start).toBeCloseTo(0.1956);
  car.speed = 0;
  expect(position(101)).toBeCloseTo(start + 0.1956);
  cancel.abort();
});

it("moves the same helmet rig through sunset, with separate brake lamps and body pose", async () => {
  const model = {
    show: false,
    ready: true,
    modelMatrix: new C.Matrix4(),
    destroy: vi.fn(),
    errorEvent: new C.Event(),
  };
  const load = vi
    .spyOn(C.Model, "fromGltfAsync")
    .mockResolvedValue(model as unknown as C.Model);
  const { draw, cancel } = garage();
  const bike = { ...mock("sport", 42), speed: 5, turn: 1 };
  draw([bike], 0, 1, false);
  await Promise.resolve();
  const shader = load.mock.calls[0][0].customShader;
  function uniform(name: string) {
    const u = shader?.uniforms[name].value;
    if (!(u instanceof C.Cartesian4)) throw Error("Missing uniform " + name);
    return C.Cartesian4.clone(u);
  }
  let day = 1;
  for (let i = 0; i <= 32; i++) {
    bike.travel = i * 0.08;
    bike.yaw = 0.14 * bike.travel;
    bike.braking = i >= 30;
    if (bike.braking) bike.speed -= 0.08;
    if (i > 27) day = 0;
    draw([bike], i / 60, day, false);
    const neck = uniform("u_rider");
    expect(neck.y).toBeCloseTo(1.317);
    if (i > 25) {
      expect(neck.z).toBeGreaterThan(0.1);
      expect(neck.w).toBeGreaterThan(0.12);
    }
    const lights = uniform("u_lights");
    expect(lights.x).toBe(day);
    expect(lights.y).toBe(Number(bike.braking));
    expect(uniform("u_bodyPose").w).toBeCloseTo(0.68);
  }
  cancel.abort();
});

it.each(["auto", "eauto"])(
  "exposes the street horizon to %s glass and paint in vehicle coordinates",
  async (kind) => {
    const load = vi.spyOn(C.Model, "fromGltfAsync").mockResolvedValue({
      show: false,
      ready: true,
      modelMatrix: new C.Matrix4(),
      destroy: vi.fn(),
      errorEvent: new C.Event(),
      getNode: () => undefined,
    } as unknown as C.Model);
    const { draw, cancel } = garage((_, field) => {
      field[0] = 0.71;
      field[4] = -0.49;
    });
    const auto = { ...mock(kind, 4), yaw: Math.PI / 2 };
    draw([auto], 0, 1, false);
    await Promise.resolve();
    draw([auto], 0.1, 1, false);
    const shader = load.mock.calls[0][0].customShader;
    const heading = shader?.uniforms.u_drive.value;
    const map = shader?.uniforms.u_horizon.value;
    if (!(map instanceof C.Matrix4) || !(heading instanceof C.Cartesian4))
      throw Error("Missing horizon input");
    expect(heading.x).toBeCloseTo(0);
    expect(heading.y).toBeCloseTo(1);
    expect(map[0]).toBeCloseTo(0.71);
    expect(map[4]).toBeCloseTo(-0.49);
    cancel.abort();
  },
);

it.each(["auto", "eauto"])(
  "restores %s canopy on chase and on reuse",
  async (kind) => {
    const load = vi
      .spyOn(C.Model, "fromGltfAsync")
      .mockReturnValue(new Promise<C.Model>(() => {}));
    const { draw, cancel } = garage();
    const cars = [mock(kind, 1), mock(kind, 2)];
    draw(cars, 0, 1, false, 1);
    const mask = () =>
      load.mock.calls.map(
        ([options]) => options.customShader?.uniforms.u_cutaway.value,
      );
    expect(mask()).toEqual([1, 0]);
    draw(cars, 0.1, 1, false);
    expect(mask()).toEqual([0, 0]);
    draw(cars, 0.2, 1, false, 2);
    expect(mask()).toEqual([0, 1]);
    draw([mock(kind, 3), mock(kind, 4)], 0.3, 1, false);
    expect(mask()).toEqual([0, 0]);
    cancel.abort();
  },
);
