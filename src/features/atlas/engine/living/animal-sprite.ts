import {
  painter,
  height,
  width,
  frameHeight,
  type Point,
  type Stroke,
} from "./sprite-painter";
import { animalPhase, pawCycle, trotWeight } from "./quadruped-gait";
import { isAnimal, species, type Species } from "./animals";
import type { Actor } from "./types";

const directions = 8,
  steps = 6,
  poses = 2 * steps + 1;
export function animalKey(
  kind: Species,
  a: Actor,
  scale: number,
  bearing: number,
) {
  const heading = ((a.yaw + bearing + Math.PI) * directions) / (2 * Math.PI);
  const angle = ((Math.round(heading) % directions) + directions) % directions;
  const phase =
    a.speed < 0.2
      ? 2 * steps
      : steps * Number(trotWeight(kind, a.speed, scale) >= 0.5) +
        (Math.round(steps * animalPhase(kind, a.travel, a.seed, scale)) %
          steps);
  return kind + "-" + (angle * poses + phase);
}
export const frameScale = (kind: Species) =>
  species[kind].span / ((frameHeight * width) / height);

function pet(draw: Stroke, cat: boolean, fur: number) {
  const face = cat ? 0x806249 : 0xb5764e;
  draw([0, -0.211, 0.421], [0, 0.155, 0.396], 0.09, 0.123, fur);
  draw([0, 0.16, 0.4], [0, 0.34, 0.57], 0.108, 0.083, fur);
  draw(
    [0, 0.34, 0.56],
    [0, cat ? 0.415 : 0.47, 0.523],
    cat ? 0.108 : 0.08,
    0.044,
    face,
  );
  draw(
    [0, cat ? 0.424 : 0.445, 0.536],
    [0, cat ? 0.45 : 0.5, 0.536],
    0.037,
    0.023,
    0x422820,
  );
  draw([0, -0.25, 0.45], [0, -0.4, 0.51], 0.031, 0.022, fur);
  draw([0, -0.4, 0.51], [0, cat ? -0.53 : -0.412, 0.63], 0.022, 0.018, fur);
  draw(
    [0, cat ? -0.53 : -0.412, 0.63],
    [0, cat ? -0.59 : -0.32, cat ? 0.81 : 0.647],
    0.018,
    0.009,
    cat ? 0x372823 : 0xcda389,
  );
  for (const side of [-1, 1]) {
    draw(
      [side * 0.045, 0.34, 0.59],
      [side * 0.068, 0.305, 0.695],
      0.033,
      0.006,
      0x68432c,
    );
    if (cat)
      for (let i = 0; i < 4; i++)
        draw(
          [0.074 * side, -0.18 + i * 0.074, 0.478],
          [0.102 * side, -0.16 + i * 0.074, 0.395],
          0.014,
          0.009,
          0x533f36,
        );
  }
}

function bovid(draw: Stroke, cow: boolean, fur: number) {
  const dark = 0x513728,
    head = cow ? 0xa8a08f : dark;
  draw([0, -0.52, 0.924], [0, 0.33, 0.92], 0.3, 0.35, fur, 1.1);
  draw(
    [0, 0.34, 0.95],
    [0, cow ? 0.96 : 0.82, cow ? 1.16 : 1.4],
    0.29,
    0.154,
    fur,
  );
  const y = cow ? 1.04 : 0.87,
    z = cow ? 1.18 : 1.42;
  draw([0, y, z], [0, y + 0.256, z - 0.249], 0.17, 0.108, head);
  draw([0, y + 0.24, z - 0.219], [0, y + 0.267, z - 0.259], 0.092, 0.079, dark);
  if (cow) {
    draw([0, 0.24, 1.08], [0, 0.49, 1.139], 0.16, 0.193, fur);
    draw([0, -0.74, 1.0], [0, -0.83, 0.33], 0.045, 0.026, fur);
    draw([0, -0.83, 0.33], [0, -0.86, 0.2], 0.047, 0.02, dark);
  } else {
    draw([0, -0.15, 0.93], [0, -0.08, 1], 0.31, 0.25, dark);
    draw([0, -0.58, 1.06], [0, -0.85, 1.26], 0.08, 0.034, fur);
  }
  for (const side of [-1, 1]) {
    draw(
      [side * 0.09, y, z + 0.01],
      [side * 0.279, y + 0.04, z - 0.082],
      0.042,
      0.059,
      head,
    );
    draw(
      [side * 0.068, y, z + 0.09],
      [side * 0.175, y - 0.12, z + 0.32],
      0.042,
      0.008,
      0x605746,
    );
  }
}
export function paintAnimal(key: string, pixels: Uint8ClampedArray) {
  const [kind, value] = key.split("-");
  if (!isAnimal(kind)) throw Error("Unknown animal pose");
  const code = Number(value),
    phase = code % poses;
  const angle = (Math.floor(code / poses) * 2 * Math.PI) / directions;
  const { draw } = painter(angle, pixels);
  const { centre, height: hip } = species[kind];
  const hoof = kind === "cow" || kind === "goat",
    cow = kind === "cow";
  const unit = hip / (hoof ? 1 : 0.43);
  const fit = 1 / frameScale(kind);
  const toCard = ([x, y, z]: Point): Point => [
    x * fit,
    (y - centre) * fit,
    z * fit,
  ];
  const shape: Stroke = (a, b, r, s, d, depth) =>
    draw(toCard(a), toCard(b), r * fit, s * fit, d, depth);
  const size = ([x, y, z]: Point): Point => [x * unit, y * unit, z * unit];
  const scaled: Stroke = (a, b, r, s, d, depth) =>
    shape(size(a), size(b), r * unit, s * unit, d, depth);
  const fur = cow
    ? 0xcac3ae
    : hoof
      ? 0xe2d5b9
      : kind === "cat"
        ? 0x94775c
        : 0xbd8055;
  if (hoof) bovid(scaled, cow, fur);
  else pet(scaled, kind === "cat", fur);
  for (const side of [-1, 1])
    for (const front of [true, false]) {
      const step = pawCycle(
        kind,
        (phase % steps) / steps,
        front,
        side,
        phase >= steps ? 1 : 0,
        phase === 2 * steps ? 0 : 1,
      );
      const x = side * hip * (hoof ? 0.174 : 0.147);
      const y = (front ? 0.5 : -0.51) * hip;
      const knee = y + (front ? -0.12 : 0.11) * hip + step.forward * 0.56;
      const bend: Point = [x, knee, hip * 0.49 + step.lift];
      const foot: Point = [x, y + step.forward, hip * 0.075 + step.lift];
      shape([x, y, 0.87 * hip], bend, 0.119 * hip, 0.063 * hip, fur);
      shape(bend, foot, 0.062 * hip, 0.043 * hip, fur);
      shape(
        foot,
        [x, foot[1] + hip * 0.067, 0.051 * hip + step.lift],
        0.056 * hip,
        0.05 * hip,
        hoof ? 0x382c26 : 0xdec5a2,
      );
    }
}
export function drawAnimal(key: string) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const image = ctx.createImageData(width, height);
  paintAnimal(key, image.data);
  ctx.putImageData(image, 0, 0);
  return canvas;
}
