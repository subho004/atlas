import * as C from "cesium";
import { afterEach, expect, it, vi } from "vitest";
import { pilot } from "./pilot";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState(null, "", "/");
});

function setup(walking = true) {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  const abort = new AbortController();
  const load = vi.spyOn(C.Model, "fromGltfAsync");
  const body = { ready: false, errorEvent: new C.Event() } as C.Model;
  load.mockResolvedValue(body);
  const scene = {
    primitives: { add: vi.fn(), remove: vi.fn() },
  } as unknown as C.Scene;
  const show = pilot(
    C,
    scene,
    C.Matrix4.IDENTITY,
    abort.signal,
    {} as Parameters<typeof pilot>[4],
    walking,
  );
  return {
    abort,
    load,
    body,
    frame: () => show({} as Parameters<typeof show>[0], true, 0),
  };
}

it("keeps the rigid walker by default", async () => {
  const { frame, load } = setup();
  frame();
  await Promise.resolve();
  expect(load.mock.calls[0][0]).toMatchObject({
    url: "/atlas/walker.glb",
    // The winter cap. Not the trial rig's wardrobe.
    customShader: expect.any(C.CustomShader),
  });
});

it.each(["fetch", "texture"])(
  "falls back once when trial %s fails",
  async (reason) => {
    history.replaceState(null, "", "/?walker=skinned");
    const { frame, load, body, abort } = setup();
    if (reason === "fetch") load.mockRejectedValueOnce(Error("missing"));
    frame();
    await Promise.resolve();
    expect(load.mock.calls[0][0].url).toBe("/atlas/people-casual.glb");
    const shader = load.mock.calls[0][0].customShader;
    if (reason === "texture") body.errorEvent.raiseEvent(Error("failed"));
    frame();
    await Promise.resolve();
    expect(shader?.isDestroyed()).toBe(true);
    expect(load.mock.calls[1][0].url).toBe("/atlas/walker.glb");
    frame();
    expect(load).toHaveBeenCalledTimes(2);
    abort.abort();
  },
);
