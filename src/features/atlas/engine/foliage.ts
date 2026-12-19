import type { Billboard, Matrix4, Scene } from "cesium";
import type { Library } from "./environment";
import { ground } from "./terrain";
import type { loadDistrict } from "../data";

import { habits, profile, spray, sprayPose, tuft } from "./botanical";
import { meadow } from "./meadow";
import { lawn, palette, type Occupied } from "./understory";
import type { Season, Weather } from "../climate";

export function foliage(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: Awaited<ReturnType<typeof loadDistrict>>,
  occupied: Occupied,
) {
  const images = habits.map((_, i) => spray(i));
  const flowers = spray(2, true);
  const shrubs = [tuft(true), tuft(true, 1)];
  const grasses = [tuft(false), tuft(false, 1), tuft(false, 2)];
  const plant = lawn(data, occupied);
  const field = meadow(C, scene, frame, data.ground, plant);
  const low = new C.NearFarScalar(26, 1, 78, 0);
  const blades = new C.NearFarScalar(8, 1, 16, 0);
  const breeze = new Map<Billboard, { phase: number; angle: number }>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let lastBreeze = 0;
  let tinting = palette("Winter"),
    lastSeason: Season = "Winter",
    closeGrass = false,
    lastEco = false;

  const twigs = new C.NearFarScalar(28, 1, 88, 0);
  const crowns = new C.NearFarScalar(180, 1, 475, 0);
  let lastX = Infinity,
    lastY = Infinity,
    lastLight = -1;

  const layer = new C.BillboardCollection({ modelMatrix: frame });
  scene.primitives.add(layer);

  const visible = new Map<number, Billboard>();
  let detailed = false;
  function grow(
    key: number,
    x: number,
    y: number,
    height: number,
    light: number,
    bush: boolean,
    keep: Set<number>,
    kind = 0,
  ) {
    keep.add(key);
    if (visible.has(key)) return;
    const shade = light * ((bush ? 0.81 : 0.94) + 0.14 * Math.sin(key));
    const size = bush ? low : blades;
    const card = layer.add({
      position: new C.Cartesian3(x, y, ground(data.ground, x, y) + 0.025),
      verticalOrigin: C.VerticalOrigin.BOTTOM,
      // Cesium packs image dimensions as integers. Supply centimetres and
      // scale back to metres so short grasses retain their height.
      width: Math.round(
        100 *
          (bush
            ? height * (1.12 + 0.41 * Math.sin(key))
            : 0.66 + 0.22 * Math.sin(key)),
      ),
      height: Math.round(100 * height),
      scale: 0.01,
      sizeInMeters: true,
      color: new C.Color(
        shade * tinting[0],
        shade * tinting[1],
        shade * tinting[2],
      ),
      translucencyByDistance: size,
    });
    if (bush) card.setImage("shrub" + kind, shrubs[kind]);
    else card.setImage("tuft" + kind, grasses[kind]);
    visible.set(key, card);
  }
  function sway(wind: number) {
    const time = performance.now() * 0.001;
    if (time - lastBreeze < 0.055) return;
    lastBreeze = time;
    const strength = reduced.matches ? 0 : Math.min(0.09, wind * 0.005);
    for (const [card, { angle, phase }] of breeze) {
      card.rotation =
        angle +
        strength *
          (Math.sin(time * 1.84 - phase) +
            0.35 * Math.sin(time * 4.7 - 2 * phase));
    }
  }
  function draw(
    i: number,
    light: number,
    close: boolean,
    distance: number,
    keep: Set<number>,
    clear: ReturnType<typeof plant.area>["clear"],
  ) {
    const [x, y] = data.trunks[i];
    const h = data.sizes[2 * i] / 20,
      r = data.sizes[2 * i + 1] / 20;
    let z: number | undefined;
    const tree = profile(x, y);
    const { index, habit, heading } = tree;
    if (distance < 65 ** 2) {
      const bush = i % 4 === 1;
      for (let n = 0; n < (bush ? 2 : 1); n++) {
        const a = heading + n * 2.1;
        const px = x + 0.68 * Math.sin(a),
          py = y + 0.68 * Math.cos(a);
        const shrub = bush && !n;
        const size = shrub
          ? 0.66 + 0.32 * Math.sin(i * 13)
          : 0.29 + 0.12 * Math.sin(i);
        if (clear(px, py, shrub ? 0.36 : 0.2))
          grow(
            i * 16 + 13 + n,
            px,
            py,
            size,
            light,
            shrub,
            keep,
            shrub ? (i % 3 === 0 ? 1 : 0) : i % 3,
          );
      }
    }
    const tint = 0.99 + 0.14 * Math.sin(i * 31);
    const count = close ? Math.min(12, habit.lobes.length * 3) : 0;
    for (let j = 0; j <= count; j++) {
      const key = i * 16 + j;
      keep.add(key);
      const move = j > 0 && distance < 34 ** 2 && breeze.size < 90;
      const cached = visible.get(key);
      if (cached && !move) continue;
      const pose = j
        ? sprayPose(x, y, h, r, j, tree)
        : {
            x,
            y,
            z: h * 0.72,
            w: r * (index === 4 ? 0.71 : 1.46),
            h: h * (index === 4 ? 0.69 : 0.37),
            angle: 0.11 * Math.sin(i),
            shade: 0.81,
          };
      const { angle } = pose;
      const phase = x * 0.23 + y * 0.12 + j * 0.27;
      if (cached) {
        breeze.set(cached, { phase, angle });
        continue;
      }
      z ??= ground(data.ground, x, y);
      const shade = light * pose.shade;
      const card = layer.add({
        position: new C.Cartesian3(pose.x, pose.y, z + pose.z),
        width: Math.round(100 * pose.w),
        height: Math.round(100 * pose.h),
        scale: 0.01,
        sizeInMeters: true,
        rotation: angle,
        translucencyByDistance: j ? twigs : crowns,
        color: new C.Color(
          shade * tint * tinting[0],
          shade * tinting[1],
          shade * (1.23 - tint * 0.18) * tinting[2],
          j ? 1 : 0.93,
        ),
      });
      visible.set(key, card);
      if (move) breeze.set(card, { phase, angle });
      const bloom = index === 2 && lastSeason === "Summer" && j % 3 === 0;
      card.setImage(
        bloom ? "blossoms" : "leaves" + index,
        bloom ? flowers : images[index],
      );
    }
  }
  return (
    x: number,
    y: number,
    altitude: number,
    sun: number,
    season: Season = "Winter",
    wind = 3,
    quality: "Eco" | "Auto" | "High" = "Auto",
    weather: Weather = "Clear",
  ) => {
    layer.show = altitude < 535;
    const daylight = Math.round(C.Math.clamp((sun + 10) / 26, 0, 1) * 10) / 10;
    const sky = weather === "Rain" ? 0.65 : weather === "Cloudy" ? 0.82 : 1;
    const light = 0.25 + daylight * (sky - 0.25);
    const eco = quality === "Eco";
    const budget = eco ? 1350 : 2400;
    const nearLimit = eco ? 48 : 106;
    const turf = altitude < 10;
    if (season !== lastSeason && layer.show) tinting = palette(season);
    field(x, y, turf, reduced.matches ? 0 : wind, light, tinting, eco);
    if (!layer.show) return;
    if (altitude < 40 && !eco) sway(wind);
    const shouldDetail = altitude < 115;
    if (
      Math.hypot(x - lastX, y - lastY) < (turf ? 4 : 15) &&
      closeGrass === turf &&
      lastEco === eco &&
      season === lastSeason &&
      light === lastLight &&
      detailed === shouldDetail
    )
      return;
    detailed = shouldDetail;
    closeGrass = turf;
    lastEco = eco;
    breeze.clear();
    if (light !== lastLight || season !== lastSeason) {
      lastSeason = season;
      visible.clear();
      layer.removeAll();
    }
    lastX = x;
    lastY = y;
    lastLight = light;
    const nearby: { i: number; d: number }[] = [];
    data.trunks.forEach(([tx, ty], i) => {
      const d = (tx - x) ** 2 + (ty - y) ** 2;
      if (d < 500 ** 2) nearby.push({ i, d });
    });
    nearby.sort((a, b) => a.d - b.d);
    const keep = new Set<number>();
    if (turf) {
      for (const tuft of plant(x, y, eco ? 10 : 14))
        grow(
          tuft.key,
          tuft.x,
          tuft.y,
          tuft.height,
          light,
          false,
          keep,
          tuft.kind,
        );
    }
    const { clear } = plant.area(x, y, 67);
    for (const [rank, { i, d }] of nearby.entries()) {
      if (keep.size >= budget - 15) break;
      draw(
        i,
        light,
        detailed && d < 110 ** 2 && rank < nearLimit,
        d,
        keep,
        clear,
      );
    }
    for (const [key, card] of visible) {
      if (!keep.has(key)) {
        layer.remove(card);
        visible.delete(key);
      }
    }
  };
}
