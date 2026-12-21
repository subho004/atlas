import { expect, it, vi } from "vitest";
import { createRide } from "./ride";
import { hire } from "../living/city-drive";
import { network } from "../living/network";
import { indexObstacles } from "./obstacles";

it("never rebinds a passenger to a reused serial during a blocked transfer", () => {
  const ground = Array.from({ length: 129 }, () => Array<number>(129).fill(0));
  const streets = indexObstacles({
    ground,
    roads: [],
    buildings: [],
    trunks: [],
    water: [],
  });
  const actor = (x: number) => {
    const car = hire({ x, y: 0, heading: 90 });
    car.id = 7;
    car.target = car.edge;
    return car;
  };
  const makeFrame = (x: number) => ({
    network: network([
      [
        0,
        0,
        5,
        [
          [0, 0],
          [0, 20],
        ],
        [],
      ],
    ]),
    alpha: 1,
    actors: [actor(x)],
  });
  const move = vi.fn();
  let blocked = true;
  const ride = createRide(
    streets,
    () => ({ x: 0, y: 0, heading: 0, pitch: 0, altitude: 1.7 }),
    move,
    undefined,
    {
      streets: () => streets,
      at: () => (blocked ? undefined : streets),
      ready: () => true,
    },
  );
  ride.observe(makeFrame(3), 0.1);
  ride.snapshot().enter();
  expect(ride.snapshot().riding).toBe(true);
  const next = makeFrame(700);
  ride.observe(next, 0.1);
  expect(ride.snapshot().notice).toMatch(/exit/);
  ride.observe(next, 0.1);
  expect(ride.snapshot().source?.x).toBe(3);
  expect(ride.drive(1)?.id).not.toBe(7);
  blocked = false;
  ride.observe(next, 0.1);
  expect(ride.snapshot().riding).toBe(false);
  expect(move.mock.lastCall?.[0].x).toBeLessThan(18);
});
