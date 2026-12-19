import { afterEach, expect, it, vi } from "vitest";
import { defaults, readPreferences, savePreferences } from "./preferences";

afterEach(() => {
  vi.unstubAllGlobals();
});
it("round trips movement and view settings and rejects invalid saved speeds", () => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (key: string, value: string) => items.set(key, value),
    getItem: (key: string) => items.get(key),
  });
  const settings = {
    ...defaults,
    walkSpeed: 4.2,
    crosshair: false,
    sensitivity: 0.75,
  };
  savePreferences(settings);
  expect(readPreferences()).toEqual(settings);
  savePreferences({ ...settings, walkSpeed: 100 });
  expect(readPreferences()).toEqual(defaults);
});
it("falls back safely when storage access is denied", () => {
  const deny = () => {
    throw new Error("Storage disabled");
  };
  vi.stubGlobal("localStorage", { getItem: deny, setItem: deny });
  expect(readPreferences()).toEqual(defaults);
  expect(() => savePreferences(defaults)).not.toThrow();
});
