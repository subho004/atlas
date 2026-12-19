import { spawn } from "./population";
import { schedule } from "./schedule";
import { it, expect } from "vitest";
import { network } from "./network";
import { localAccess } from "./access";

it("rules out long blind approaches for large vehicles while keeping through traffic", () => {
  const graph = network([
    [
      0,
      5,
      9,
      [
        [0, -150],
        [0, -15],
      ],
      [1],
    ],
    [
      0,
      5,
      9,
      [
        [0, -12],
        [0, -5],
      ],
      [2],
    ],
    [
      0,
      5,
      5.6,
      [
        [0, 0],
        [0, 140],
      ],
      [],
    ],
  ]);
  const plans = localAccess(graph);
  plans.focus({ x: 0, y: 0 });
  expect(plans.remaining(8, 0)).toBe(0);
  expect(plans.remaining(5.6, 0)).toBeGreaterThan(250);
  plans.focus({ x: 0, y: -136 });
  expect(plans.remaining(8, 0)).toBe(135 + 7);
});

it("does not direct pedestrians onto a zebra where the opposite verge was removed", () => {
  const graph = network([
    [
      1,
      1,
      1.2,
      [
        [0, 0],
        [0, 18],
      ],
      [1],
    ],
    [
      2,
      1,
      2,
      [
        [0, 18],
        [8, 18],
      ],
      [],
    ],
  ]);
  const plan = schedule({
    ms: 0,
    density: 100,
    rain: false,
    profile: "Weekday",
  });
  const walker = spawn(
    { edge: graph.edges[0], s: 1, d: 0, seed: 1, group: 0, member: 0, lane: 1 },
    plan,
    1,
    graph,
  );
  expect(walker.target).toBeUndefined();
});
