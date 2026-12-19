import { expect, it } from "vitest";
import { anchor, support, supports } from "./support";
it("holds the same ground point through a turn, then releases during swing", () => {
  const foot = anchor();
  const body = {
    x: 10,
    y: 5,
    z: 4,
    scale: 0.68,
    width: 1.16,
    yaw: 0,
    floor: (x: number, y: number) => 0.03 * (x + y),
  };
  support(body, foot, 0.09, 0.25, 0, 1);
  const next = { ...body, x: 10.019, y: 5.088, yaw: 0.19 };
  const p = support(next, foot, 0.09, 0.119, 0, 1);
  const dx = p.right * body.width,
    c = Math.cos(next.yaw),
    s = Math.sin(next.yaw);
  const x = next.x + body.scale * (dx * c - p.forward * s);
  const y = next.y + body.scale * (dx * s + p.forward * c);
  expect(x).toBeCloseTo(10 + 0.09 * 0.68 * 1.16, 6);
  expect(y).toBeCloseTo(5 + 0.25 * 0.68, 6);
  expect(p.ground * 0.68).toBeCloseTo(
    body.floor(x, y) - body.floor(next.x, next.y),
    6,
  );
  expect(support(next, foot, 0.09, 0.119, 0.8, 1).forward).toBe(0.119);
});
it("drops old contact after a slot changes hands, replay or teleport", () => {
  const get = supports(4);
  const body = { x: 0, y: 0 };
  for (const [id, t, x] of [
    [2, 5, 0],
    [3, 5.02, 0],
    [3, 0, 0],
    [3, 0.02, 42],
    [3, 5, 42],
  ]) {
    body.x = x;
    const state = get(id, t, body);
    expect(state.every((f) => !f.contact && f.dx === 0)).toBe(true);
    state[2].contact = true;
    state[2].dx = 0.4;
  }
});
