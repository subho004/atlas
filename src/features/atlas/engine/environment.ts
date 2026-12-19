import { shadowDistance } from "./quality";
import { openingMotion } from "./shop-hours";
import { atmosphere, daylightProfile } from "./atmosphere";
import { surfaces } from "./surfaces";
import type { CesiumWidget, Matrix4 } from "cesium";
import type { Conditions } from "../store";
import type { District } from "../data";
import { waterLevel } from "./hydrology";
import { lakeShader } from "./lake-shader";
import { weatherDynamics, type WaterMotion } from "./weather-dynamics";

export type Library = typeof import("cesium");

export function solarElevation(C: Library, time: Date) {
  const jd = C.JulianDate.fromDate(time);
  const vector =
    C.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(jd);
  const rotation =
    C.Transforms.computeIcrfToFixedMatrix(jd) ??
    C.Transforms.computeTemeToPseudoFixedMatrix(jd);
  const sun = C.Matrix3.multiplyByVector(rotation, vector, vector);
  const up = C.Cartesian3.fromDegrees(77.64, 12.915);
  return 90 - C.Math.toDegrees(C.Cartesian3.angleBetween(up, sun));
}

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
        banks: "/atlas/street.jpg",
        ripples: "/cesium/Assets/Textures/waterNormals.jpg",
        localUp: C.Matrix4.multiplyByPointAsVector(
          frame,
          C.Cartesian3.UNIT_Z,
          new C.Cartesian3(),
        ),
        phase: 0,
        seconds: 0,
        drift: 0,
        cameraLocal: new C.Cartesian3(),
        silhouette: "/atlas/skyline.png",
        twilight: 0,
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
  scene.shadowMap.softShadows = false;
  scene.shadowMap.darkness = 0.56;
  const shader = surfaces(C, frame);
  const sky = atmosphere(C, scene, material.uniforms.localUp);
  let elevation = 0,
    previous = "",
    day = 0,
    cloud = 0;
  const dynamics = weatherDynamics();
  const open = openingMotion();
  let hour = 0;
  const toLocal = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const camera = new C.Cartesian3();
  const contact = new C.Cartesian3();
  function sync(
    state: Conditions & { walk: boolean },
    dt: number,
    motion: WaterMotion & { feetZ: number },
  ) {
    updateLighting(state);
    const fx = dynamics(
      dt,
      state.wind,
      state.weather === "Rain",
      day * (1 - cloud),
      motion,
    );
    sky(
      elevation,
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
    shader.setUniform("u_open", open(hour, dt));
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
    return elevation;
  }
  function updateLighting(state: Conditions & { walk: boolean }) {
    const ms = state.time ?? state.now;
    const id = [
      ms,
      state.weather,
      state.water,
      state.shadows,
      state.walk,
      state.wind,
      state.quality,
    ].join();
    if (id === previous) return;
    previous = id;
    const date = new Date(ms);
    widget.clock.currentTime = C.JulianDate.fromDate(date);
    elevation = solarElevation(C, date);
    const profile = daylightProfile(elevation, state.weather);
    day = profile.day;
    cloud = profile.cover;
    const warm = profile.gold;
    material.uniforms.twilight = warm;
    material.uniforms.traceRange =
      state.quality === "Eco" ? 0 : state.walk ? 210 : 85;
    material.uniforms.rainfall = state.weather === "Rain" ? 1 : 0;
    hour = (((ms / 3600000 + 5.5) % 24) + 24) % 24;
    shader.setUniform("u_hour", hour);
    shader.setUniform("u_warm", warm);
    shader.setUniform("u_trace", state.quality === "Eco" ? 0 : 1);
    scene.shadowMap.maximumDistance = shadowDistance(state.walk, state.quality);
    scene.shadowMap.darkness = 0.48 + 0.35 * cloud;
    scene.shadowMap.softShadows = state.quality === "High";
    light.intensity = (0.22 + day * (2.55 - 0.88 * warm)) * (1 - cloud);
    light.color = new C.Color(1, 1 - 0.34 * warm, 1 - 0.69 * warm);
    shader.setUniform("u_night", 1 - day);
    shader.setUniform(
      "u_wind",
      matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : state.wind * 1.3,
    );
    shader.setUniform(
      "u_fog",
      0.00013 + cloud * 0.00062 + (state.weather === "Haze" ? 0.00046 : 0),
    );

    scene.shadowMap.enabled = state.shadows && elevation > 0 && cloud < 0.74;
    scene.shadowMap.size = state.quality === "Eco" ? 1024 : 2048;
    water.show = state.water;
    material.uniforms.strength =
      0.09 +
      Math.sqrt(state.wind) * 0.115 +
      (state.weather === "Rain" ? 0.11 : 0);
    material.uniforms.daylight = day;
    material.uniforms.overcast = cloud;
    scene.backgroundColor = C.Color.lerp(
      new C.Color(0.045, 0.075, 0.15),
      new C.Color(0.65, 0.79, 0.86),
      day,
      new C.Color(),
    );
    if (scene.skyAtmosphere) {
      scene.atmosphere.dynamicLighting =
        C.DynamicAtmosphereLightingType.SUNLIGHT;
      scene.skyAtmosphere.saturationShift = -cloud;
      scene.skyAtmosphere.brightnessShift = -cloud * 0.3;
    }
  }
  return { sync, shader };
}
