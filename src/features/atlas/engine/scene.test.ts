import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadDistrict } from "../data";
import { useAtlas } from "../store";
import { environment, type Library } from "./environment";
import { viaduct } from "./navigation/viaduct";
import { start } from "./scene";

vi.mock("../data", () => ({ loadDistrict: vi.fn() }));
vi.mock("./navigation/viaduct", () => ({ viaduct: vi.fn() }));
vi.mock("./environment", () => ({ environment: vi.fn() }));
vi.mock("./terrain", () => ({ attachTerrain: vi.fn(), ground: vi.fn() }));

type Tileset = { destroy: ReturnType<typeof vi.fn> };
type Request = {
  url: string;
  resolve: (tileset: Tileset) => void;
  reject: (error: Error) => void;
};

let hidden = false;
let requests: Request[];
let events: string[];
let stops: (() => void)[];

function show(visible: boolean) {
  hidden = !visible;
  document.dispatchEvent(new Event("visibilitychange"));
}

// Just enough of Cesium to reach the tileset requests.
function library() {
  const canvas = Object.assign(document.createElement("canvas"), {
    getContext: () => null,
  });
  class CesiumWidget {
    canvas = canvas;
    scene = {
      screenSpaceCameraController: {},
      postProcessStages: { fxaa: {} },
      renderError: { addEventListener: vi.fn() },
    };
    camera = { frustum: {} };
    destroy = () => events.push("widget");
  }
  return {
    CesiumWidget,
    Credit: class {},
    CreditDisplay: {},
    SkyAtmosphere: class {},
    ShadowMode: {},
    Cartesian3: { fromDegrees: vi.fn() },
    Transforms: { eastNorthUpToFixedFrame: vi.fn() },
    Cesium3DTileset: {
      fromUrl: (url: string) =>
        new Promise<Tileset>((resolve, reject) =>
          requests.push({ url, resolve, reject }),
        ),
    },
  } as unknown as Library;
}

function run() {
  const stop = start(document.createElement("div"), library());
  stops.push(stop);
  return stop;
}

const tileset = (): Tileset => ({ destroy: vi.fn() });
const settle = () => vi.advanceTimersByTimeAsync(0);
const failed = () => useAtlas.getState().failed;

beforeEach(() => {
  vi.useFakeTimers();
  hidden = false;
  requests = [];
  events = [];
  stops = [];
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    body: { pipeThrough: () => null },
  }));
  vi.stubGlobal("DecompressionStream", class {});
  vi.stubGlobal(
    "Response",
    class {
      arrayBuffer = async () => new ArrayBuffer(0);
    },
  );
  vi.mocked(loadDistrict).mockResolvedValue({ ground: [] } as never);
  vi.mocked(viaduct).mockResolvedValue({} as never);
  vi.mocked(environment).mockReturnValue({
    shader: { destroy: () => events.push("release") },
  } as never);
});
afterEach(() => {
  stops.forEach((stop) => stop());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("startup watchdog", () => {
  beforeEach(() => {
    vi.mocked(loadDistrict).mockReturnValue(new Promise(() => {}));
  });

  it("fails a visible tab at 45 seconds", () => {
    run();
    vi.advanceTimersByTime(44999);
    expect(failed()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(failed()).toBe(true);
  });

  it("does not count hidden time and restarts the deadline", () => {
    run();
    vi.advanceTimersByTime(30000);
    show(false);
    vi.advanceTimersByTime(120000);
    expect(failed()).toBe(false);
    show(true);
    vi.advanceTimersByTime(44999);
    expect(failed()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(failed()).toBe(true);
  });

  it("starts no timer in a hidden tab", () => {
    hidden = true;
    run();
    expect(vi.getTimerCount()).toBe(0);
    show(true);
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe("tileset loading", () => {
  it("requests both tilesets before either arrives", async () => {
    run();
    await settle();
    expect(requests.map((r) => r.url)).toEqual([
      "/atlas/tiles/tileset.json",
      "/atlas/regions/tileset.json",
    ]);
  });

  it.each([
    ["tiles", 0, "rejection first"],
    ["tiles", 0, "success first"],
    ["regions", 1, "rejection first"],
    ["regions", 1, "success first"],
  ])("destroys the survivor when %s fails (%i, %s)", async (_, bad, order) => {
    run();
    await settle();
    const survivor = tileset();
    const steps = [
      () => requests[bad].reject(Error("offline")),
      () => requests[1 - bad].resolve(survivor),
    ];
    if (order === "success first") steps.reverse();
    for (const step of steps) {
      step();
      await settle();
    }
    expect(survivor.destroy).toHaveBeenCalledTimes(1);
    expect(failed()).toBe(true);
  });

  it("destroys both when stopped before they arrive", async () => {
    const stop = run();
    await settle();
    stop();
    const loaded = [tileset(), tileset()];
    requests.forEach((r, i) => r.resolve(loaded[i]));
    await settle();
    for (const layer of loaded) expect(layer.destroy).toHaveBeenCalledTimes(1);
    expect(failed()).toBe(false);
  });
});

describe("teardown", () => {
  it("releases layers before the widget and resets the store", async () => {
    const stop = run();
    await settle();
    expect(useAtlas.getState().status).toBe("Preparing city tiles");
    stop();
    expect(events).toEqual(["release", "widget"]);
    expect(useAtlas.getState()).toEqual(useAtlas.getInitialState());
    expect(vi.getTimerCount()).toBe(0);
  });
});
