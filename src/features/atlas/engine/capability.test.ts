import { expect, it } from "vitest";
import { startingTier } from "./capability";

const laptop = {
  renderer: "ANGLE (Apple, ANGLE Metal Renderer: Apple M4)",
  cores: 10,
  memory: 16,
  maxTexture: 16384,
};

it("starts capable and unreported hardware at the middle tier", () => {
  expect(startingTier(laptop)).toBe(1);
  expect(startingTier({ renderer: "", maxTexture: 16384 })).toBe(1);
});

it.each([
  { renderer: "Google SwiftShader" },
  { renderer: "llvmpipe (LLVM 17)" },
  { cores: 4 },
  { memory: 4 },
  { maxTexture: 4096 },
])("starts constrained hardware low: %o", (limit) => {
  expect(startingTier({ ...laptop, ...limit })).toBe(0);
});
