import { asset } from "@/lib/assets";
import { solarTracker } from "./solar";
import { shadowDistance } from "./quality";
import { dayType, openingMotion } from "./shop-hours";
import { atmosphere, daylightProfile } from "./atmosphere";
import { surfaces } from "./surfaces";
import type { CesiumWidget, Matrix4 } from "cesium";
import type { Conditions } from "../store";
import type { District } from "../data";
import { waterLevel } from "./hydrology";
import { lakeShader } from "./lake-shader";
import { weatherDynamics, type WaterMotion } from "./weather-dynamics";

export type Library = typeof import("cesium");
type Settings = Conditions & {
  walk: boolean;
  preferences: { profile: import("./living/types").Profile };
};

function lake(
  C: Library,
  widget: CesiumWidget,
  frame: Matrix4,
  data: District,
) {
  const geometryInstances = data.water.map((ring) => {
    const level = waterLevel(data.ground, ring);
    const positions = ring.map(([x, y]) =>
      C.Matrix4.multiplyByPoint(
        frame,
        new C.Cartesian3(x, y, level),
        new C.Cartesian3(),
      ),
    );
    return new C.GeometryInstance({
      geometry: C.PolygonGeometry.fromPositions({
        positions,
        perPositionHeight: true,
        vertexFormat:
          C.MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
      }),
    });
  });
  const material = new C.Material({
    translucent: false,
    fabric: {
      type: "AtlasLake",
      uniforms: {
        banks: asset("/atlas/street.jpg"),
        ripples: asset("/cesium/Assets/Textures/waterNormals.jpg"),
        localUp: C.Matrix4.multiplyByPointAsVector(
          frame,
          C.Cartesian3.UNIT_Z,
          new C.Cartesian3(),
        ),
        phase: 0,
        seconds: 0,
        drift: 0,
        cameraLocal: new C.Cartesian3(),
        silhouette: asset("/atlas/skyline.webp"),
        twilight: 0,
        direct: 0,
        traceRange: 0,
        rainfall: 0,
        walker: new C.Cartesian3(),
        strength: 0.12,
        daylight: 1,
        overcast: 0,
      },
      source: lakeShader,
    },
  });
  const water = new C.Primitive({
    geometryInstances,
    appearance: new C.MaterialAppearance({
      material,
      translucent: false,
      faceForward: true,
    }),
    allowPicking: false,
    shadows: C.ShadowMode.RECEIVE_ONLY,
  });
  widget.scene.primitives.add(water);
  return { water, material };
}

export function environment(
  C: Library,
  widget: CesiumWidget,
  frame: Matrix4,
  data: District,
) {
  const { scene } = widget;
  const { water, material } = lake(C, widget, frame, data);
  const light = new C.SunLight();
  scene.light = light;
  scene.shadowMap.maximumDistance = 540;
  scene.shadowMap.size = 2048;
  scene.shadowMap.softShadows = true;
  scene.shadowMap.darkness = 0.56;
  const shader = surfaces(C, frame);
  const sky = atmosphere(C, scene, material.uniforms.localUp);
  let sun = { elevation: 0, azimuth: 0, precise: false };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const nightSky = new C.Color(0.045, 0.075, 0.15);
  const daySky = new C.Color(0.65, 0.79, 0.86);
  const instant = new C.JulianDate();
  const date = new Date(0);
  let previous: Settings | undefined;
  let previousTime = NaN,
    day = 0,
    cloud = 0;
  const dynamics = weatherDynamics();
  const open = openingMotion();
  let hour = 0;
  const toLocal = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const track = solarTracker(C, toLocal);
  const camera = new C.Cartesian3();
  const contact = new C.Cartesian3();
  function sync(
    state: Settings,
    ms: number,
    dt: number,
    motion: WaterMotion & { feetZ: number },
  ) {
    updateLighting(state, ms);
    const fx = dynamics(
      dt,
      state.wind,
      state.weather === "Rain",
      day * (1 - cloud),
      motion,
    );
    sky(
      sun.elevation,
      state.weather,
      state.wind,
      fx.elapsed,
      fx.drift,
      state.quality === "High",
    );
    shader.setUniform(
      "u_contact",
      C.Cartesian3.fromElements(motion.x, motion.y, motion.feetZ, contact),
    );
    shader.setUniform("u_wet", fx.wet);
    shader.setUniform("u_elapsed", fx.elapsed);
    shader.setUniform(
      "u_open",
      open(hour, dt, dayType(ms, state.preferences.profile)),
    );
    C.Matrix4.multiplyByPoint(toLocal, scene.camera.positionWC, camera);
    shader.setUniform("u_eye", camera);
    if (state.water) {
      const uniforms = material.uniforms;
      C.Cartesian3.clone(camera, uniforms.cameraLocal);
      C.Cartesian3.fromElements(motion.x, motion.y, fx.wake, uniforms.walker);
      uniforms.phase = fx.phase;
      uniforms.seconds = fx.elapsed;
      uniforms.drift = fx.drift;
    }
    return sun;
  }
  function updateLighting(state: Settings, ms: number) {
    const refresh =
      !previous ||
      previous.weather !== state.weather ||
      previous.water !== state.water ||
      previous.shadows !== state.shadows ||
      previous.walk !== state.walk ||
      previous.wind !== state.wind ||
      previous.quality !== state.quality ||
      previous.lean !== state.lean;
    if (ms === previousTime && sun.precise && !refresh) return;
    previousTime = ms;
    date.setTime(ms);
    C.JulianDate.fromDate(date, instant);
    widget.clock.currentTime = instant;
    sun = track(instant);
    const { elevation } = sun;
    const profile = daylightProfile(elevation, state.weather);
    day = profile.day;
    cloud = profile.cover;
    const warm = profile.gold;
    material.uniforms.twilight = warm;
    hour = ((((ms + 19800000) % 86400000) + 86400000) % 86400000) / 3600000;
    shader.setUniform("u_hour", hour);
    shader.setUniform("u_warm", warm);
    material.uniforms.direct = Math.max(0, Math.min(1, elevation / 4));
    light.intensity = (0.22 + day * (2.55 - 0.88 * warm)) * (1 - cloud);
    light.color.green = 1 - 0.34 * warm;
    light.color.blue = 1 - 0.69 * warm;
    shader.setUniform("u_night", 1 - day);
    scene.shadowMap.enabled = state.shadows && elevation > 0 && cloud < 0.74;
    material.uniforms.daylight = day;
    material.uniforms.overcast = cloud;
    C.Color.lerp(nightSky, daySky, day, scene.backgroundColor);
    if (refresh) applySettings(state);
  }
  function applySettings(state: Settings) {
    previous = state;
    material.uniforms.traceRange =
      state.quality === "Eco" ? 0 : state.walk ? 210 : 85;
    material.uniforms.rainfall = state.weather === "Rain" ? 1 : 0;
    shader.setUniform("u_trace", state.quality === "Eco" ? 0 : 1);
    scene.shadowMap.maximumDistance = shadowDistance(state.walk, state.quality);
    scene.shadowMap.darkness = 0.48 + 0.35 * cloud;
    scene.shadowMap.softShadows = state.quality !== "Eco";
    shader.setUniform("u_wind", reduced.matches ? 0 : state.wind * 1.3);
    shader.setUniform("u_rain", Number(state.weather === "Rain"));
    shader.setUniform(
      "u_fog",
      0.00013 + cloud * 0.00062 + (state.weather === "Haze" ? 0.00046 : 0),
    );

    scene.shadowMap.size = state.quality === "Eco" || state.lean ? 1024 : 2048;
    water.show = state.water;
    material.uniforms.strength =
      0.09 +
      Math.sqrt(state.wind) * 0.115 +
      (state.weather === "Rain" ? 0.11 : 0);
    if (scene.skyAtmosphere) {
      scene.atmosphere.dynamicLighting =
        C.DynamicAtmosphereLightingType.SUNLIGHT;
      scene.skyAtmosphere.saturationShift = -cloud;
      scene.skyAtmosphere.brightnessShift = -cloud * 0.3;
    }
  }
  return { sync, shader };
}
