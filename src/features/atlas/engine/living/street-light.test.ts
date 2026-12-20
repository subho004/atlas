import { shopfronts } from "../shopfronts";
import { readFileSync } from "node:fs";
import * as C from "cesium";
import { it, expect } from "vitest";
import {
  streetLight,
  shopKeys,
  shopFalloff,
  beamFalloff,
} from "./street-light";
import type { Actor } from "./types";

const taxi: Actor = {
  kind: "taxi",
  id: 1,
  group: 0,
  x: 0,
  y: 0,
  z: 0,
  seed: 1,
  yaw: 0,
  travel: 1,
  speed: 2,
  turn: 0,
  pitch: 0,
  braking: false,
};
it("limits each light to the outward side and width of its generated counter", () => {
  expect(shopFalloff([0, 0, 2, 0], { x: 1, y: -1 })).toBeGreaterThan(0.9);
  expect(shopFalloff([0, 0, 2, 0], { x: 1, y: 1 })).toBe(0);
  expect(shopFalloff([0, 0, 0, 2], { x: 1, y: 0 })).toBeGreaterThan(0.9);
  for (const [x, y] of [
    [0, 9],
    [8, 0],
    [8, -8],
  ])
    expect(shopFalloff([0, 0, 0, 2], { x, y })).toBe(0);
  expect(shopFalloff([0, 0, 0, 0], taxi)).toBe(0);
});
it("projects moving headlights ahead of the bumper and turns the beam with the car", () => {
  expect(beamFalloff(taxi, { x: 0.6, y: 4 })).toBeGreaterThan(0.55);
  expect(beamFalloff(taxi, { x: 0, y: -4 })).toBe(0);
  expect(beamFalloff(taxi, { x: 4, y: 0.6 })).toBe(0);
  expect(
    beamFalloff({ ...taxi, yaw: -Math.PI / 2 }, { x: 4, y: 0.6 }),
  ).toBeGreaterThan(0.55);
});
function setup(extras: unknown) {
  const street = new C.CustomShader({
    uniforms: {
      ...Object.fromEntries(
        [...shopKeys, "u_shopGain"].map((k) => [
          k,
          { type: C.UniformType.VEC4, value: new C.Cartesian4() },
        ]),
      ),
      u_open: { type: C.UniformType.FLOAT, value: 1 },
    },
  });
  const target = new C.CustomShader({
    uniforms: {
      u_bounce: { type: C.UniformType.VEC3, value: new C.Cartesian3() },
    },
  });
  const light = streetLight(C, C.Matrix4.IDENTITY, street, shopfronts(extras));
  const sample = (a: Actor, day = 0, drivers: Actor[] = []) => {
    light.update(a, drivers, day, false);
    light.illuminate(a, target);
    const bounce = target.uniforms.u_bounce.value;
    if (!(bounce instanceof C.Cartesian3))
      throw Error("Missing light direction");
    return C.Cartesian3.clone(bounce);
  };
  return { sample, street, target };
}
it("lights passing actors from actual frontage coordinates, resetting at closing, daytime and relocation", () => {
  const extras = JSON.parse(
    readFileSync("public/atlas/tiles/tileset.json", "utf8"),
  ).extras;
  const { sample, street, target } = setup(extras);
  const [x, y, u, v] = extras.shopLights[0];
  const a = { ...taxi, x: x + v, y: y - u };
  expect(sample(a).z).toBeGreaterThan(0.1);
  expect(sample(a, 1)).toEqual(C.Cartesian3.ZERO);
  street.setUniform("u_open", 0);
  expect(sample(a)).toEqual(C.Cartesian3.ZERO);
  street.setUniform("u_open", 1);
  expect(sample({ ...a, x: 3000 })).toEqual(C.Cartesian3.ZERO);
  expect(street.uniforms.u_shop0.value).toEqual(C.Cartesian4.ZERO);
  street.destroy();
  target.destroy();
});
it("keeps headlights in districts without shop metadata and excludes a vehicle's own lights", () => {
  const { sample, street, target } = setup(undefined);
  const waiting = { ...taxi, x: 0.6, y: 4 };
  expect(sample(waiting, 0, [taxi])).toEqual(C.Cartesian3.ZERO);
  expect(sample({ ...waiting, id: 2 }, 0, [taxi]).y).toBeLessThan(-0.5);
  street.destroy();
  target.destroy();
});
it("does not blink out an entire light pool as the fourth and fifth shops trade places", () => {
  const { street, target } = setup({});
  const light = streetLight(
    C,
    C.Matrix4.IDENTITY,
    street,
    shopfronts({
      shopLights: [
        [-2, 1, 1, 0],
        [0, 1, 1, 0],
        [2, 1, 1, 0],
        [-7, 1, 1, 0],
        [7, 1, 1, 0],
      ],
    }),
  );
  const receiver = { ...taxi, x: 7, y: 0 };
  const read = (x: number) => {
    light.update({ x, y: 0 }, [], 0, false);
    light.illuminate(receiver, target);
    const spill = target.uniforms.u_bounce.value;
    if (!(spill instanceof C.Cartesian3)) throw Error("Missing direction");
    return spill.z;
  };
  expect(read(-2)).toBeLessThan(0.001);
  const first = read(-1.49);
  expect(Math.abs(read(0.05) - first)).toBeLessThan(0.08);
  expect(read(2)).toBeGreaterThan(0.6);
  street.destroy();
  target.destroy();
});
