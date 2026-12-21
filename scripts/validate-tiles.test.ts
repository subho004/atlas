import { expect, it } from "vitest";
import { validateTiles } from "./validate-tiles";
const box = [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 10];
function tree(uri: string, bounds = box) {
  return {
    root: {
      boundingVolume: { box },
      geometricError: 1,
      children: [
        {
          boundingVolume: { box: bounds },
          geometricError: 0,
          content: { uri },
        },
      ],
    },
  };
}
it.each(["../bad.glb", "https://bad.invalid/x.glb", "absent.glb", "%2f.glb"])(
  "rejects invalid or missing content %s",
  (uri) => {
    expect(() => validateTiles("public/atlas/tiles", tree(uri))).toThrow();
  },
);
it.each([
  [0, 1],
  [3, -1],
  [7, 0],
  [10, 5],
  [11, Infinity],
])("rejects escaped or invalid axis at %i", (i, value) => {
  const bounds = [...box];
  bounds[i] = value;
  expect(() =>
    validateTiles("public/atlas/tiles", tree("0-0.glb", bounds)),
  ).toThrow(/bounds/);
});
it("accepts the deployed tilesets", () => {
  for (const name of ["tiles", "regions"])
    expect(validateTiles("public/atlas/" + name)).toBeGreaterThan(0);
});
