import { describe, it, expect } from "vitest";
import { weatherDynamics } from "./weather-dynamics";
describe("wind and water dynamics", () => {
  it("drifts east at two percent of wind and wets at the same rate at any frame rate", () => {
    const one = weatherDynamics()(1, 10, true, 1);
    const step = weatherDynamics();
    const fine = Array.from({ length: 60 }, () => step(1 / 60, 10, true, 1)).at(
      -1,
    );
    expect(one.drift).toBeCloseTo(0.2);
    expect(fine?.wet).toBeCloseTo(one.wet);
    expect(fine?.phase).toBeCloseTo(one.phase);
  });
  it("dries faster with wind and sunlight", () => {
    const dry = (wind: number, sun: number) => {
      const step = weatherDynamics();
      step(5, 0, true, 0);
      return step(2, wind, false, sun).wet;
    };
    expect(dry(10, 1)).toBeLessThan(dry(0, 1));
    expect(dry(0, 1)).toBeLessThan(dry(0, 0));
  });
  it("leaves a decaying wake only when moving through water", () => {
    const step = weatherDynamics();
    const person = { x: 0, y: 0, speed: 1, immersion: 0 };
    expect(step(1, 0, false, 1, person).wake).toBe(0);
    person.immersion = 0.8;
    const peak = step(1, 0, false, 1, person).wake;
    expect(peak).toBeGreaterThan(0.5);
    person.speed = 0;
    expect(step(0.2, 0, false, 1, person).wake).toBeLessThan(peak);
    expect(step(4, 0, false, 1, person).wake).toBeCloseTo(0);
  });
});
