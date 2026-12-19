import { expect, it } from "vitest";
import { at, network } from "./network";

it("shares the geometry of opposite walks without reversing the input or the distance table", () => {
  const forward = [
    [0, 0],
    [3, 4],
    [3, 6],
  ];
  const reverse = structuredClone(forward).reverse();
  const { edges } = network([
    [1, 0, 1.2, forward, [1]],
    [1, 0, 1.2, reverse, [0]],
  ]);
  expect(edges[1].line[0]).toBe(edges[0].line[2]);
  expect(reverse[0]).not.toBe(forward[2]);
  expect(edges[0].ends).toEqual([0, 5, 7]);
  expect(edges[1].ends).toEqual([0, 2, 7]);
  expect(at(edges[1], 1)).toMatchObject({ x: 3, y: 5 });
});

it("keeps independent paths distinct and rejects malformed street geometry", () => {
  const lane = [
    [0, 0],
    [1, 2],
  ];
  const parallel = [
    [1, 2.01],
    [0, 0.01],
  ];
  const { edges } = network([
    [1, 0, 1, lane, []],
    [1, 0, 1, parallel, []],
  ]);
  expect(edges[1].line).toEqual(parallel);
  for (const point of [
    [1],
    [1, 2, 3],
    ["1", 2],
    [1, Infinity],
    [NaN, 1],
    [-2100.01, 1],
    [1, 2101],
    null,
  ]) {
    expect(() => network([[1, 0, 1, [...lane, point], []]])).toThrow();
  }
});
