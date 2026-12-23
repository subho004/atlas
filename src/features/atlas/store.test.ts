import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { patch, useAtlas, useAtlasFields } from "./store";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));

function watch() {
  let renders = 0;
  const hook = renderHook(() => {
    renders++;
    return useAtlasFields("walk", "altitude");
  });
  return { ...hook, renders: () => renders };
}

it("returns only the requested fields", () => {
  const { result } = watch();
  expect(result.current).toStrictEqual({ walk: false, altitude: 0 });
});

it("does not re-render when another field changes", () => {
  const { renders } = watch();
  act(() => patch({ x: 12, heading: 90 }));
  expect(renders()).toBe(1);
});

it("re-renders with the new value when a requested field changes", () => {
  const { result, renders } = watch();
  act(() => patch({ altitude: 245 }));
  expect(renders()).toBe(2);
  expect(result.current).toStrictEqual({ walk: false, altitude: 245 });
});
