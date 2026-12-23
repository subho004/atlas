import { shopfronts } from "./shopfronts";
import { intelOverlay } from "./intel-overlay";
import { worksites } from "./worksites";
import { perimeter } from "../construction";
import { discover } from "../missions/world";
import { browserTime, clockTime, lastInstant } from "../clock";
import { cityLife } from "./living";
import { viaduct } from "./navigation/viaduct";
import { createTelemetry } from "./telemetry";
import { pilot } from "./pilot";
import { readPreferences } from "../preferences";
import { highlight, viewport } from "./place-marker";
import { picking } from "./pick";
import { foliage } from "./foliage";
import { climate } from "../climate";
import { loadDistrict } from "../data";
import { patch, useAtlas } from "../store";
import { steady } from "../steady";
import { environment, type Library } from "./environment";
import { streetDetail } from "./street-detail";
import { roofLayer } from "./roof-layer";
import { createNavigation } from "./navigation";
import { vehicleCamera } from "./navigation/ride";
import { governor } from "./quality";
import { readSignals, startingTier } from "./capability";
import { pacer } from "./pacer";
import { attachTerrain, ground } from "./terrain";

export function start(element: HTMLElement, C: Library) {
  const controller = new AbortController();
  const { signal } = controller;
  const now = browserTime();
  patch({ ...climate(now), now, preferences: readPreferences() });
  C.CreditDisplay.cesiumCredit = new C.Credit("");
  const widget = new C.CesiumWidget(element, {
    creditContainer: document.createElement("div"),
    baseLayer: false,
    globe: false,
    skyAtmosphere: new C.SkyAtmosphere(),
    scene3DOnly: true,
    useDefaultRenderLoop: false,
    showRenderLoopErrors: false,
    shouldAnimate: false,
    orderIndependentTranslucency: false,
    msaaSamples: 1,
  });
  const { scene, canvas, camera } = widget;
  scene.screenSpaceCameraController.enableInputs = false;
  scene.highDynamicRange = false;
  scene.postProcessStages.fxaa.enabled = true;
  canvas.tabIndex = -1;
  camera.frustum.near = 0.12;
  const frame = C.Transforms.eastNorthUpToFixedFrame(
    C.Cartesian3.fromDegrees(77.64, 12.915, 900),
  );
  const narrow = matchMedia("(max-width: 900px)");
  const sample = governor(narrow.matches, startingTier(readSignals(canvas)));
  let animation = 0,
    release = () => {};
  function fail() {
    if (!signal.aborted)
      patch({
        failed: true,
        status: "The 3D view stopped. Check WebGL 2 and your connection.",
      });
  }
  // A hidden tab draws no frames, so it must not count against the startup
  // deadline or the frame rate that steers quality.
  let watchdog = 0,
    deadline = 45000,
    initialized = false,
    resumed = false;
  function arm(delay = deadline) {
    deadline = delay;
    clearTimeout(watchdog);
    if (!document.hidden) watchdog = window.setTimeout(fail, delay);
  }
  arm();
  document.addEventListener(
    "visibilitychange",
    () => {
      resumed = true;
      if (initialized) return;
      if (document.hidden) clearTimeout(watchdog);
      else arm();
    },
    { signal },
  );
  canvas.addEventListener("webglcontextlost", fail, { signal });
  scene.renderError.addEventListener((_: unknown, error: unknown) => {
    console.error("Atlas scene rendering failed", error);
    fail();
  });
  async function mount() {
    const [data, deck, heights] = await Promise.all([
      loadDistrict(signal),
      viaduct(signal),
      fetch("/atlas/regional-height.bin", { signal }).then((r) => {
        if (!r.ok || !r.body) throw Error("Missing elevation");
        return new Response(
          r.body.pipeThrough(new DecompressionStream("gzip")),
        ).arrayBuffer();
      }),
    ]);
    if (signal.aborted) return;
    attachTerrain(data.ground, heights);
    patch({ data, status: "Preparing city tiles" });
    const env = environment(C, widget, frame, data);
    release = () => env.shader.destroy();
    const options = {
      modelMatrix: frame,
      shadows: C.ShadowMode.ENABLED,
      dynamicScreenSpaceError: true,
      dynamicScreenSpaceErrorDensity: 0.0016,
      dynamicScreenSpaceErrorFactor: 16,
      maximumScreenSpaceError: 12,
      cacheBytes: 64 * 1048576,
      maximumCacheOverflowBytes: 16 * 1048576,
    };
    // The two tilesets are independent, so request them together.
    const loaded = await Promise.allSettled(
      ["tiles", "regions"].map((layer) =>
        C.Cesium3DTileset.fromUrl("/atlas/" + layer + "/tileset.json", options),
      ),
    );
    const [tiles, region] = loaded.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    const rejected = loaded.find((result) => result.status === "rejected");
    if (signal.aborted || rejected) {
      tiles?.destroy();
      region?.destroy();
      if (rejected && !signal.aborted) throw rejected.reason;
      return;
    }
    scene.primitives.add(tiles);
    tiles.customShader = region.customShader = env.shader;
    const skylight = new C.Cartesian2();
    scene.primitives.add(region);
    let tileError = false;
    for (const layer of [tiles, region])
      layer.tileFailed.addEventListener(() => {
        if (!initialized && !tileError) {
          tileError = true;
          arm(5000);
        }
        if (initialized)
          patch({
            selection: "Some city tiles could not load. Reload to retry.",
          });
      });
    const stats = createTelemetry();
    let visible = false;
    region.tileVisible.addEventListener(stats.visible);
    tiles.tileVisible.addEventListener(
      (tile: import("cesium").Cesium3DTile) => {
        stats.visible(tile);
        visible = true;
      },
    );
    const shops = shopfronts(tiles.extras);
    const life = cityLife(
      C,
      scene,
      frame,
      data,
      signal,
      deck,
      env.shader,
      shops,
    );
    let previousView = false;
    const detail = streetDetail(C, scene, frame, data.ground);
    const roofs = roofLayer(C, scene, frame, data, tiles, region);
    const nav = createNavigation(
      canvas,
      { ...data, shops, buildings: [...data.buildings, ...perimeter], deck },
      {
        x: -726,
        y: -399,
        altitude: 245,
        heading: 79,
        pitch: -27,
      },
      life.blocks,
      (ride, { x, y, heading }) => {
        const current = useAtlas.getState();
        if (ride.riding) previousView = current.thirdPerson;
        patch({
          ride,
          x,
          y,
          heading,
          thirdPerson: ride.riding
            ? true
            : current.ride?.riding
              ? previousView
              : current.thirdPerson,
        });
      },
      detail.load,
    );
    const follow = pilot(C, scene, frame, signal, nav, true);
    const chase = pilot(C, scene, frame, signal, nav);
    const intelligence = intelOverlay(C, scene, frame, data, signal);
    picking(C, scene, frame, data, signal, intelligence.inspect);
    highlight(C, scene, frame, data, signal);
    const bounds = viewport(C, scene, frame);
    const construction = worksites(C, scene, frame, signal);
    const leaves = foliage(C, scene, frame, data, nav.occupied);
    patch({ nav, ride: nav.ride.snapshot() });
    const sampleDiscovery = discover(signal, scene.pickPositionSupported);
    release = () => {
      nav.destroy();
      detail.destroy();
      roofs.destroy();
      env.shader.destroy();
    };
    let travel = 0;
    let last = performance.now(),
      start = last,
      count = 0,
      report = last,
      quality = sample(40, "Auto"),
      target = options.maximumScreenSpaceError,
      budget = 0;
    const ready = pacer();
    function render(timestamp: number) {
      try {
        tick(timestamp);
      } catch (error) {
        console.error("Atlas scene update failed", error);
        fail();
      }
    }
    function tick(timestamp: number) {
      if (signal.aborted || useAtlas.getState().failed) return;
      if (!ready(timestamp, quality.rate)) {
        animation = requestAnimationFrame(render);
        return;
      }
      let elapsed = timestamp - last;
      last = timestamp;
      if (resumed) {
        resumed = false;
        elapsed = 1000 / quality.rate;
        stats.report();
        start = timestamp;
        count = 0;
      }
      const state = useAtlas.getState();
      const ms = clockTime(
        state.clock,
        timestamp,
        state.clock ? 0 : browserTime(),
      );
      nav.configure(state.preferences);
      nav.chase(state.thirdPerson);
      nav.weather(state.water, state.wind);
      if (camera.frustum instanceof C.PerspectiveFrustum) {
        camera.frustum.fov = C.Math.toRadians(
          state.walk ? state.preferences.fov : 60,
        );
      }
      nav.ride.selecting(state.panel === "Places");
      let motion = nav.update(elapsed / 1000);
      travel += motion.travel;
      const activity = {
        x: motion.x,
        y: motion.y,
        height: motion.z - ground(data.ground, motion.x, motion.y),
        heading: motion.heading + (state.thirdPerson ? motion.orbit : 0),
        walk: state.walk && !motion.transitioning,
        drive: motion.drive,
        footBlocked: nav.footBlocked,
        ms,
        profile: state.preferences.profile,
        season: state.season,
        rain: state.weather === "Rain",
        density: state.preferences.density,
        compact: narrow.matches,
        eco: state.quality === "Eco" || !!state.lean,
        replay: state.replay,
      };
      // Resolve the car and camera against the same interpolated frame,
      // including at low frame rates and after traffic is regenerated.
      detail.update(activity, nav.districtAccess);
      const traffic = life.advance(elapsed / 1000, activity);
      if (traffic) nav.ride.observe(traffic, elapsed / 1000);
      if (motion.drive) motion = nav.update(0);
      const { x, y, z, blocked, falling } = motion;
      const walkVisible =
        state.thirdPerson &&
        state.walk &&
        !motion.transitioning &&
        !motion.drive;
      const walkingView = follow(motion, walkVisible, timestamp);
      const flyingView = chase(
        motion,
        state.thirdPerson && !state.walk && !motion.transitioning,
        timestamp,
      );
      const view = motion.drive
        ? vehicleCamera(motion, state.thirdPerson, nav.ride.cameraBlocked)
        : state.walk
          ? walkingView
          : flyingView;
      roofs.update(
        view.x,
        view.y,
        activity.height,
        activity.eco || activity.compact,
        Number(activity.rain),
        view.heading,
        view.pitch,
      );
      const destination = C.Matrix4.multiplyByPoint(
        frame,
        new C.Cartesian3(view.x, view.y, view.z),
        new C.Cartesian3(),
      );
      camera.setView({
        destination,
        orientation: {
          heading: C.Math.toRadians(view.heading),
          pitch: C.Math.toRadians(view.pitch),
          roll: 0,
        },
      });
      const { elevation: sun, azimuth } = env.sync(
        state,
        ms,
        Math.min(0.1, elapsed / 1000),
        {
          ...motion,
          feetZ: walkVisible ? motion.feetZ : -999,
        },
      );
      // The environment probe retains daylight through abrupt clock changes.
      // Attenuate indirect light separately so wet streets reflect local lamps.
      const daylight = Math.min(1, Math.max(0, (sun + 7) / 12));
      tiles.imageBasedLighting.imageBasedLightingFactor =
        C.Cartesian2.fromElements(
          0.12 + 0.88 * daylight,
          (0.025 + 0.975 * daylight) * (state.weather === "Rain" ? 0.58 : 1),
          skylight,
        );
      region.imageBasedLighting.imageBasedLightingFactor = skylight;
      const height = z - ground(data.ground, x, y);
      life.render(
        traffic,
        {
          ...activity,
          x,
          y,
          height,
          heading: view.heading,
          camera: walkVisible || motion.drive ? view : undefined,
          seatedAuto:
            !state.thirdPerson && motion.drive?.seatHeading !== undefined
              ? motion.drive.id
              : undefined,
        },
        daylight,
      );
      const compactGrass =
        state.quality === "Auto" && (narrow.matches || quality.scale < 1);
      leaves(
        x,
        y,
        height,
        sun,
        state.season,
        state.wind,
        compactGrass ? "Eco" : state.quality,
        state.weather,
      );
      const worksite = construction(
        {
          ...activity,
          heading: view.heading,
          pitch: view.pitch,
          stable: !motion.transitioning && !motion.drive,
        },
        daylight,
        timestamp,
      );
      widget.resize();
      intelligence.update(x, y, timestamp, traffic?.actors);
      stats.begin(elapsed);
      widget.render();
      if (visible && !initialized) {
        clearTimeout(watchdog);
        patch({
          status: "",
          selection: tileError
            ? "Some city tiles could not load. Reload to retry."
            : "",
        });
        initialized = true;
        // Judge performance on finished frames only.
        start = timestamp;
        count = 0;
        stats.report();
      }
      count++;
      if (timestamp - report >= 160) {
        sampleDiscovery(x, y, height, motion.transitioning, travel);
        travel = 0;
        report = timestamp;
        const shown = useAtlas.getState();
        patch({
          x,
          y,
          worksite,
          heading: view.heading,
          viewBounds: steady(
            shown.viewBounds,
            bounds(
              view.x,
              view.y,
              view.z - ground(data.ground, view.x, view.y),
            ),
          ),
          blocked,
          falling,
          now: ms,
          ...(ms === lastInstant && state.clock?.rate
            ? { clock: { instant: ms, started: timestamp, rate: 0 as const } }
            : {}),
          sun,
          azimuth,
          immersion: motion.immersion,
          activity: steady(shown.activity, life.stats()),
          ride: steady(shown.ride, nav.ride.snapshot()),
          altitude: height,
        });
      }
      if (timestamp - start >= 1000) {
        const fps = Math.round((count * 1000) / (timestamp - start));
        const telemetry = stats.report();
        // Loading stalls say nothing about how the finished scene will run.
        // A chosen High or Eco preference still applies straight away.
        if (initialized || state.quality !== "Auto")
          quality = sample(fps, state.quality, telemetry.p95, narrow.matches);
        widget.resolutionScale = Math.min(
          quality.scale,
          Math.sqrt(
            3700000 / Math.max(1, canvas.clientWidth * canvas.clientHeight),
          ),
        );
        // Writing either setting also resets the error Cesium raised to stay
        // within its memory limit, so only write real changes.
        if (quality.error !== target)
          tiles.maximumScreenSpaceError =
            region.maximumScreenSpaceError =
            target =
              quality.error;
        const share =
          Math.round(
            20 *
              Math.max(
                0.15,
                Math.min(
                  0.85,
                  (3000 - Math.max(Math.abs(x), Math.abs(y))) / 2000,
                ),
              ),
          ) / 20;
        const bytes = Math.round(quality.bytes * share);
        if (bytes + quality.bytes !== budget) {
          budget = bytes + quality.bytes;
          tiles.cacheBytes = bytes;
          region.cacheBytes = quality.bytes - bytes;
        }
        patch({
          fps,
          telemetry,
          lean: quality.lean,
          scale: widget.resolutionScale,
          memory: Math.round(
            (region.totalMemoryUsageInBytes + tiles.totalMemoryUsageInBytes) /
              1048576,
          ),
        });
        start = timestamp;
        count = 0;
      }
      animation = requestAnimationFrame(render);
    }
    animation = requestAnimationFrame(render);
  }
  mount().catch(fail);
  return () => {
    clearTimeout(watchdog);
    controller.abort();
    cancelAnimationFrame(animation);
    // Layers remove their primitives from the scene, so release them first.
    release();
    widget.destroy();
    useAtlas.setState(useAtlas.getInitialState(), true);
  };
}
