// @vitest-environment node
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const load = require("./rapier-wasm-loader.cjs") as (source: string) => string;
const DIST = "node_modules/@dimforge/rapier3d-compat/dist";

describe("rapier wasm loader", () => {
  it("replaces the inline copy with the file that holds the same bytes", async () => {
    const source = await readFile(`${DIST}/rapier.mjs`, "utf8");
    const inline = /\.toByteArray\("([A-Za-z0-9+/=]{100000,})"\)/.exec(source);
    const file = await readFile(`${DIST}/rapier_wasm3d_bg.wasm`);
    expect(Buffer.from(inline?.[1] ?? "", "base64").equals(file)).toBe(true);
    const output = load(source);
    expect(output).toContain('new URL("./rapier_wasm3d_bg.wasm"');
    expect(output.length).toBeLessThan(source.length / 4);
  });

  it("fails loudly when an upgrade changes the shape", () => {
    expect(() => load("export const nothing = 1;")).toThrow("not found");
  });
});
