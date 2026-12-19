import { courierKit, services } from "./courier";
import { animalKey, drawAnimal, frameScale } from "./animal-sprite";
import { animalScale, coat, isAnimal } from "./animals";
import { frameHeight } from "./sprite-painter";
import type { Matrix4, Scene, Billboard } from "cesium";
import type { Library } from "../environment";
import type { Actor } from "./types";
import { cardAspect } from "./pedestrian-sprites";
import { crowdBatch } from "./crowd-batch";
import { fleetStyle } from "./fleet-style";

const paint = [
  "#ebebe5",
  "#7c8b92",
  "#932d29",
  "#283849",
  "#318377",
  "#eaa939",
  "#4778ab",
  "#603e5d",
];
function tint(hex: string) {
  let best = Infinity,
    index = 0;
  for (let i = 0; i < paint.length; i++) {
    let cost = 0;
    for (let k = 1; k < 7; k += 2)
      cost +=
        (parseInt(paint[i].slice(k, k + 2), 16) -
          parseInt(hex.slice(k, k + 2), 16)) **
        2;
    if (cost < best) {
      best = cost;
      index = i;
    }
  }
  return index;
}
function sprite(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  return ctx;
}
function motor(
  color: number,
  kind: string,
  angle: number,
  high: boolean,
  dark: boolean,
) {
  const ctx = sprite(72, 48);
  const front = Math.cos(angle) > 0,
    side = Math.abs(Math.sin(angle));
  const auto = kind === "auto",
    bus = kind === "bus",
    courier = kind === "courier",
    bike = kind === "bike" || courier;
  const body = courier ? services[color].color : paint[color];
  const light = front ? (dark ? "#fff1c6" : "#c5c7bf") : "#e92f22";
  const box = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  if (high && courier) {
    box(2, 18, 68, 12, "#23262a");
    box(7, 9, 17, 30, body);
    box(11, 9, 2, 30, "#e2dfd5");
    box(28, 5, 16, 38, body);
    box(33, 13, 11, 22, "#151920");
  } else if (high) {
    box(3, 3, 66, 42, body);
    box(11, 6, 48, 36, "#263237");
    box(19, 5, bus ? 47 : 31, 38, auto ? "#eeb831" : body);
    box(65, 6, 5, 8, "#fff3ca");
    box(65, 34, 5, 8, "#fff3ca");
    box(2, 6, 4, 8, "#bf1b1a");
    box(2, 34, 4, 8, "#bf1b1a");
  } else {
    ctx.translate(Math.sin(angle) > 0 ? 0 : 72, 0);
    if (Math.sin(angle) <= 0) ctx.scale(-1, 1);
    for (const x of [10, 56]) box(x - 4, 34, 11, 13, "#1a2124");
    if (bike) {
      box(6, 24, 57, 14, courier ? "#343843" : body);
      box(19, 9, 32, 17, courier ? body : "#394858");
      if (courier && (!front || side > 0.42)) {
        const x = front ? 4 : 13 - 9 * side,
          w = 17 + 29 * (1 - side);
        box(x, 12, w, 15, body);
        box(x, 13, w, 1, "#202328");
        box(x, 23, w, 1, "#e2dfd5");
      }
      box(25, 1, 22, 11, "#151920");
      box(52, 23, 13, 7, light);
    } else {
      const cut = bus || auto ? 1 : side * 12;
      box(2, 22, 68, 18, body);
      box(3 + cut, 2, 66 - 2 * cut, 25, auto ? "#edaf27" : body);
      box(6 + cut, 7, 60 - 2 * cut, 14, "#243543");
      if (bus) for (let k = 14; k < 60; k += 10) box(k, 7, 2, 15, "#4b5257");
      box(6 + side * 37, 7, 3, 16, body);
      box(2, 35, 68, 4, "#22282d");
      box(3, 25, 9, 6, side > 0.84 ? "#b02a14" : light);
      box(58, 25, 10, 6, light);
      if (side < 0.7) box(28, 31, 16, 5, "#ddbd63");
    }
  }
  return ctx.canvas;
}
function drawMotor(id: string) {
  const [kind, color, bucket, high, dark] = id.split("-");
  return motor(
    Number(color),
    kind,
    (Number(bucket) * Math.PI) / 6,
    high === "1",
    dark === "1",
  );
}

export function impostors(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const layer = scene.primitives.add(
    new C.BillboardCollection({ modelMatrix: frame }),
  ) as import("cesium").BillboardCollection;
  const slots: { card: Billboard; key: string }[] = [];
  const position = new C.Cartesian3();
  const light = new C.Color();
  const pedestrians = crowdBatch(C, scene, frame, signal);
  const worldToLocal = C.Matrix4.inverseTransformation(frame, new C.Matrix4());
  const eye = new C.Cartesian3();
  const fleet = new WeakMap<
    Actor,
    {
      seed: number;
      kind: string;
      color: number;
      width: number;
      length: number;
      height: number;
    }
  >();
  let used = 0,
    started = false;
  function show(
    a: Actor,
    drive: boolean,
    heading: number,
    height: number,
    day: number,
  ) {
    if (!started) {
      C.Matrix4.multiplyByPoint(worldToLocal, scene.camera.positionWC, eye);
      started = true;
    }
    const brightness = 0.23 + 0.49 * day;
    if (!drive && !isAnimal(a.kind)) {
      const dx = a.x - eye.x,
        dy = a.y - eye.y;
      const horizontal = Math.hypot(dx, dy);
      const cosPitch =
        horizontal / Math.max(0.01, Math.hypot(horizontal, eye.z - a.z));
      pedestrians.show(a, Math.atan2(dx, dy), cosPitch, brightness);
      return;
    }
    const index = used++;
    if (!slots[index])
      slots.push({
        card: layer.add({ position: new C.Cartesian3(), sizeInMeters: true }),
        key: "",
      });
    const slot = slots[index],
      card = slot.card;
    let key: string,
      w: number,
      h: number,
      rotation = 0,
      z: number;
    light.red = light.green = light.blue = brightness;
    if (drive) {
      let style = fleet.get(a);
      if (!style || style.seed !== a.seed || style.kind !== a.kind) {
        const paint = fleetStyle(a.kind, a.seed);
        style = {
          ...paint,
          seed: a.seed,
          kind: a.kind,
          color:
            a.kind === "courier"
              ? courierKit(a.seed).channel - 1
              : tint(paint.color),
        };
        fleet.set(a, style);
      }
      const color = style.color;
      const kind =
        style.width < 1
          ? a.kind === "courier"
            ? "courier"
            : "bike"
          : style.length > 5
            ? "bus"
            : a.kind.includes("auto")
              ? "auto"
              : "car";
      const high = height > 80;
      const angle = a.yaw + heading + Math.PI;
      const side = Math.abs(Math.sin(angle));
      const bucket = high
        ? 0
        : ((Math.round((angle * 6) / Math.PI) % 12) + 12) % 12;
      key =
        kind +
        "-" +
        color +
        "-" +
        bucket +
        "-" +
        Number(high) +
        "-" +
        Number(day < 0.35);
      rotation = high ? angle - Math.PI / 2 : 0;
      w = high
        ? style.length
        : style.width * Math.abs(Math.cos(angle)) + side * style.length;
      h = high ? style.width : style.height;
      z = a.z + style.height * 0.52;
    } else if (isAnimal(a.kind)) {
      const scale = animalScale(a.kind, a.seed);
      const [r, g, b] = coat(a.kind, a.seed);
      key = animalKey(a.kind, a, scale, Math.atan2(a.x - eye.x, a.y - eye.y));
      h = frameHeight * frameScale(a.kind) * scale;
      w = h * cardAspect;
      z = a.z + h * 0.5;
      light.red *= r;
      light.green *= g;
      light.blue *= b;
    } else return;
    if (slot.key !== key) {
      // The atlas resolves each ID once. Let it release the source canvas
      // after uploading instead of keeping a separate cache of vehicle images.
      card.setImage(key, drive ? drawMotor : drawAnimal);
      slot.key = key;
    }
    card.show = true;
    card.width = Math.round(w * 100);
    card.height = Math.round(h * 100);
    card.scale = 0.01;
    card.rotation = rotation;
    card.position = C.Cartesian3.fromElements(a.x, a.y, z, position);
    card.color = light;
  }
  function end() {
    for (let i = used; i < slots.length; i++) slots[i].card.show = false;
    used = 0;
    started = false;
    pedestrians.end();
  }
  return { show, end };
}
