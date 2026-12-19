import { expect, it } from "vitest";
import * as C from "cesium";
import { surfaces } from "./surfaces";

it("keeps leaf cutouts in Cesium's opaque sun pass without changing plain casters", () => {
  const shader = surfaces(C, C.Matrix4.IDENTITY);
  try {
    const { hasClippingForShadowCast: clips } = Reflect.get(
      C,
      "ShadowMapShader",
    );
    expect(clips({ defines: [], sources: [shader.fragmentShaderText] })).toBe(
      true,
    );
    expect(clips({ defines: [], sources: ["void main() {}"] })).toBe(false);
    expect(clips({ defines: ["HAS_CLIPPING_PLANES"], sources: [] })).toBe(true);
  } finally {
    shader.destroy();
  }
});
