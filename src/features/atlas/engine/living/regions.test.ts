import { expect, it, vi } from "vitest";
import { streetRegions } from "./regions";
import { prepareNetwork, network } from "./network";
import { simulation } from "./simulation";
const input = [
  [
    0,
    0,
    5,
    [
      [0, 0],
      [0, 10],
    ],
    [],
  ],
];
const regional = [
  [
    0,
    0,
    5,
    [
      [-3100, 0],
      [-3100, 10],
    ],
    [],
  ],
];
it("validates regional coordinates against their own halo without relaxing HSR", async () => {
  const { signal } = new AbortController();
  expect(() => network(regional)).toThrow();
  await expect(
    prepareNetwork(regional, signal, { x: -3072, y: 1024 }),
  ).resolves.toHaveProperty("edges");
  await expect(
    prepareNetwork(input, signal, { x: -3072, y: 1024 }),
  ).rejects.toThrow();
});
it("debounces flyovers, drops late arrivals and keeps home available", async () => {
  const home = simulation(network(input)),
    away = simulation(network(input));
  const delayed = Promise.withResolvers<typeof away>();
  const load = vi
    .fn<(i: number, j: number, signal: AbortSignal) => Promise<typeof away>>(
      async () => away,
    )
    .mockReturnValueOnce(delayed.promise);
  const app = new AbortController();
  const { current } = streetRegions(app.signal, load);
  const point = { x: -3100, y: 100 };
  const district = { x: 0, y: 0 };
  current(point, 0.1, home);
  expect(current(district, 0.1, home)).toBe(home);
  expect(load).not.toHaveBeenCalled();
  current(point, 0.1, home);
  current(point, 0.1, home);
  expect(load.mock.calls[0].slice(0, 2)).toEqual([-2, 0]);
  current(district, 0.1, home);
  expect(load.mock.calls[0][2].aborted).toBe(true);
  delayed.resolve(away);
  await delayed.promise;
  expect(current(point, 0.1, home)).toBeUndefined();
  current(point, 0.1, home);
  await Promise.resolve();
  expect(current(point, 0.1, home)).toBe(away);
  app.abort();
  expect(load.mock.calls[1][2].aborted).toBe(true);
});
it("reduces incidental demand on sparse regional streets while preserving district density", async () => {
  const graph = await prepareNetwork(regional, new AbortController().signal, {
    x: -3072,
    y: 1024,
  });
  expect(graph.settlement).toBeCloseTo(0.22);
  expect(network(input).settlement).toBe(1);
});

it("prefetches a passenger's next street graph and adopts it on arrival", async () => {
  const { hire, itinerary } = await import("./city-drive");
  const car = hire({ x: 2042, y: 0, heading: 90 });
  itinerary(car, [car, { x: 2150, y: 0 }], { x: 2150, y: 0 });
  const home = simulation(network(input)),
    away = simulation(network(input));
  const load = vi.fn(async () => away);
  const { current } = streetRegions(new AbortController().signal, load);
  const view = { x: 2042, y: 0, drive: { id: car.id, car, pedal: 0 } };
  expect(current(view, 0.05, home)).toBe(home);
  await Promise.resolve();
  expect(current({ ...view, x: 2050 }, 0.05, home)).toBe(away);
  expect(load).toHaveBeenCalledTimes(1);
});
