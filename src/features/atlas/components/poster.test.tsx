import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { Poster, posterName } from "./poster";

it("picks the light by the hour", () => {
  const at = (hour: number) =>
    posterName(new Date(2026, 11, 18, hour).getTime());
  expect([at(5), at(7), at(17), at(19)]).toEqual([
    "night",
    "day",
    "day",
    "night",
  ]);
});

it("draws a decorative still for the current hour", () => {
  vi.setSystemTime(new Date(2026, 11, 18, 21));
  const { container } = render(<Poster />);
  const image = container.querySelector("img");
  expect(image?.getAttribute("src")).toBe("/poster/night.webp");
  expect(image?.getAttribute("alt")).toBe("");
  vi.useRealTimers();
});
