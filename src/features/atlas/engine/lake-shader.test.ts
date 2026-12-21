import { expect, it } from "vitest";
import * as C from "cesium";
import { surfaces } from "./surfaces";
import { lakeShader, bankProfile } from "./lake-shader";

it("uses the same shore falloff on both sides of the mapped water edge", () => {
  const ground = surfaces(C, C.Matrix4.IDENTITY);
  try {
    expect(ground.fragmentShaderText).toContain(bankProfile);
    expect(lakeShader).toContain(bankProfile);
    expect(ground.fragmentShaderText).toContain("bankDamp(street.b,u_wet)");
    expect(lakeShader).toContain("bankDamp(bankMask,rainfall)");
    expect(lakeShader.match(/texture\(banks,/g)).toHaveLength(1);
  } finally {
    ground.destroy();
  }
});
