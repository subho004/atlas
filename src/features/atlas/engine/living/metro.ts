import { asset } from "@/lib/assets";
import type { Matrix4, Model, Scene } from "cesium";
import type { Library } from "../environment";
import type { Frame } from "./types";
import {
  railService,
  trainAge,
  dwellSeconds,
  stopInterval,
  type Direction,
} from "./rail-service";

type TrackPoint = [number, number, number];
type Route = {
  tracks: TrackPoint[][];
  stations: [number, number, number, number][];
};

// Representative six-coach operation. Constant speed on the open viaduct,
// with a quadratic braking/acceleration ramp either side of each dwell.
export function railPath(points: TrackPoint[], stations: Route["stations"]) {
  const dist = [0];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    dist.push(
      dist[i - 1] + Math.hypot(x - points[i - 1][0], y - points[i - 1][1]),
    );
  }
  const length = dist[dist.length - 1];
  const stops = stations
    .map(([x, y]) => {
      let best = Infinity,
        at = 0;
      points.forEach(([a, b], i) => {
        const d = (a - x) ** 2 + (b - y) ** 2;
        if (d < best) {
          best = d;
          at = dist[i];
        }
      });
      return at;
    })
    .sort((a, b) => a - b);
  function position(s: number) {
    let i = 1,
      j = points.length - 1;
    while (i < j) {
      const mid = (i + j) >> 1;
      if (dist[mid] < s) i = mid + 1;
      else j = mid;
    }
    const [x, y, z] = points[i - 1],
      [a, b, c] = points[i];
    const t = (s - dist[i - 1]) / (dist[i] - dist[i - 1]);
    return { x: x + t * (a - x), y: y + t * (b - y), z: z + t * (c - z) };
  }
  const ramp = 16;
  // Two half-speed ramps and one dwell fit between the platform departures.
  const speed = (stops[1] - stops[0]) / (stopInterval - dwellSeconds - ramp);
  const brake = (speed * ramp) / 2;
  const lead = stops[0] / speed + ramp / 2 + dwellSeconds;
  function chainage(t: number) {
    for (const stop of stops) {
      const start = (stop - brake) / speed;
      if (t < start) break;
      if (t < start + ramp) return stop - brake * (1 - (t - start) / ramp) ** 2;
      if (t < start + ramp + dwellSeconds) return stop;
      if (t < start + 2 * ramp + dwellSeconds)
        return stop + brake * ((t - start - ramp - dwellSeconds) / ramp) ** 2;
      t -= ramp + dwellSeconds;
    }
    return t * speed;
  }
  return { length, stops, position, chainage, lead };
}

export function metro(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  route: Route,
) {
  const { Cartesian3: V, Matrix3: R, Matrix4: T } = C;
  const loaded: Model[] = [];
  const trains: {
    model: Model;
    path: ReturnType<typeof railPath>;
    direction: Direction;
  }[] = [];
  let deck: Model | undefined;
  async function load(name: string) {
    const model = await C.Model.fromGltfAsync({
      url: asset("/atlas/") + name + ".glb",
      upAxis: C.Axis.Z,
      forwardAxis: C.Axis.X,
      allowPicking: false,
      shadows: C.ShadowMode.ENABLED,
      modelMatrix: frame,
    });
    if (signal.aborted || scene.isDestroyed()) {
      model.destroy();
      return;
    }
    model.show = false;
    scene.primitives.add(model);
    loaded.push(model);
    return model;
  }
  let active = false;
  async function init() {
    if (signal.aborted) return;
    deck = await load("metro");
    if (!deck) return;
    await Promise.all(
      route.tracks.map(async (track, i) => {
        const model = await load("metro-train");
        if (model)
          trains.push({
            model,
            path: railPath(track, route.stations),
            direction: i ? 1 : 0,
          });
      }),
    );
  }
  signal.addEventListener(
    "abort",
    () => {
      if (!scene.isDestroyed())
        loaded.forEach((model) => scene.primitives.remove(model));
      loaded.length = 0;
      trains.length = 0;
    },
    { once: true },
  );
  return (viewer: Frame, daylight: number) => {
    if (signal.aborted) return;
    if (!active) {
      if (
        viewer.height < 68 &&
        !route.tracks.some((track) =>
          track.some(
            ([x, y]) => (x - viewer.x) ** 2 + (y - viewer.y) ** 2 < 790 ** 2,
          ),
        )
      )
        return;
      active = true;
      void init().catch(() => {
        /* The optional local rail layer may be unavailable offline. */
      });
    }
    if (!deck) return;
    deck.show = true;
    const power = daylight * 1.9 + 0.48;
    const light = new V(power, power, power);
    deck.lightColor = light;
    const service = railService(viewer.ms, viewer.profile);
    for (const { model, path, direction } of trains) {
      model.show = false;
      if (!model.ready || !service || viewer.density === 0) continue;
      const age = trainAge(service, viewer.ms, direction, path.lead);
      if (age === undefined) continue;
      const s = path.chainage(age);
      if (s < 60 || s > path.length - 60) continue;
      const center = path.position(s);
      if (Math.hypot(viewer.x - center.x, viewer.y - center.y) >= 3600)
        continue;
      model.show = true;
      model.lightColor = light;
      model.modelMatrix = T.multiplyByTranslation(
        frame,
        new V(center.x, center.y, center.z),
        new T(),
      );
      for (let i = 0; i < 6; i++) {
        const d = s + 50 - i * 20;
        const a = path.position(d - 7),
          b = path.position(d + 7);
        const yaw = Math.atan2(a.x - b.x, b.y - a.y) + (i === 5 ? Math.PI : 0);
        const pitch = Math.atan2(b.z - a.z, 14) * (i === 5 ? -1 : 1);
        const rot = R.multiply(
          R.fromRotationZ(yaw),
          R.fromRotationX(pitch),
          new R(),
        );
        const pos = new V(
          (a.x + b.x) / 2 - center.x,
          (a.y + b.y) / 2 - center.y,
          (a.z + b.z) / 2 - center.z,
        );
        const node = model.getNode("coach" + i);
        if (node) node.matrix = T.fromRotationTranslation(rot, pos);
      }
    }
  };
}
