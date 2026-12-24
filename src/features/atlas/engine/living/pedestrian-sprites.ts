import {
  painter,
  type Point,
  type Stroke,
  width,
  height,
  frameHeight,
} from "./sprite-painter";
import { armSwing } from "./biped";
import { gait, strideReach } from "./stride";
import type { Actor } from "./types";
import { appearance } from "./people-style";
import { woolColour } from "./weather-wear";

// 8 cuts × 8 views × (6 gait samples + rest) = 448 possible atlas entries.
// Stature, build and the pigments are independent per instance.
const profiles = [
  "casual",
  "office",
  "kurta",
  "student",
  "shopper",
  "runner",
  "senior",
  "delivery",
];
const directions = 8;
const phases = 6;
export const pedestrianFrames = profiles.length * directions * (phases + 1);

export const cardAspect = width / height;
export const cardHeight = frameHeight / 1.755;

export function distantLook(a: Actor) {
  const wear = appearance(a.seed, a.kind);
  // Keep the broad bag in jersey dye for both courier cuts. Rain and
  // service walkers use the smaller, trouser-coloured day pack.
  const cut = wear.pack ? (wear.kit ? "delivery" : "student") : wear.profile;
  const style = Math.max(0, profiles.indexOf(cut));
  const stride = (strideReach(a.kind, a.seed) * 4 * wear.height) / 1.755;
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return {
    style,
    seed: a.seed,
    kind: a.kind,
    stride,
    height: wear.height,
    build: wear.build,
    skin: rgb(wear.skin),
    hair: rgb(wear.hair),
    winter: a.winter,
    top: rgb(a.winter && !wear.kit ? woolColour(a.seed) : wear.top),
    bottom: rgb(wear.bottom),
  };
}

export function pedestrianKey(
  a: Actor,
  look: ReturnType<typeof distantLook>,
  bearing: number,
) {
  const angle = ((a.yaw + bearing + Math.PI) * directions) / (2 * Math.PI);
  const view = ((Math.round(angle) % directions) + directions) % directions;
  const step = a.travel / look.stride + (a.seed & 255) / 256;
  const phase = a.speed < 0.2 ? phases : Math.round(step * phases) % phases;
  return (look.style * directions + view) * (phases + 1) + phase;
}

function shift([x, y, z]: Point, dx: number, dy: number, dz: number): Point {
  return [x + dx, y + dy, z + dz];
}

function swing(p: Point, angle: number, length: number, offset = 0) {
  return shift(p, offset, Math.sin(angle) * length, -Math.cos(angle) * length);
}

// Store weights, not RGB albedo. Linear sampling at fabric boundaries
// then mixes only the pigments actually visible on either side.
const skin = 0xff0000;
const cotton = 0x00ea00;
const pants = 0x0000ff;

// Approximate the fitted cards' forward reach, top and radius in the same
// hip-local frame as the skinned heads. Braid and ponytail hang separately.
const crowns: Record<string, Point> = {
  casual: [0.13, 0.807, 0.112],
  office: [0.136, 0.795, 0.098],
  kurta: [0.124, 0.788, 0.101],
  student: [0.133, 0.784, 0.092],
  shopper: [0.122, 0.787, 0.105],
  runner: [0.114, 0.79, 0.09],
  senior: [0.112, 0.78, 0.084],
  delivery: [0.117, 0.799, 0.089],
};

function head(draw: Stroke, neck: Point, style: string) {
  const hair = 0;
  const face = shift(neck, 0, 0.038, 0.119);
  draw(neck, shift(face, 0, -0.023, -0.031), 0.056, 0.054, skin);
  draw(
    shift(face, 0, 0.027, -0.037),
    shift(face, 0, 0, 0.037),
    0.068,
    0.088,
    skin,
    1.08,
  );
  draw(
    shift(face, 0, 0.111, -0.002),
    shift(face, 0, 0.098, 0.027),
    0.015,
    0.012,
    skin,
  );
  const [front, top, radius] = crowns[style];
  draw(
    shift(neck, 0, -0.015, 0.15),
    shift(neck, 0, front - radius, top - 0.507 - radius),
    0.082,
    radius,
    hair,
  );
  for (const s of [-1, 1]) {
    draw(
      shift(face, s * 0.033, 0.088, 0.027),
      shift(face, s * 0.058, 0.078, 0.025),
      0.012,
      0.008,
      0x330000,
    );
    draw(
      shift(face, s * 0.081, 0.005, 0),
      shift(face, s * 0.08, 0.005, 0.019),
      0.015,
      0.014,
      skin,
    );
  }
  if (style === "kurta") {
    const tie = shift(neck, 0.018, -0.111, -0.012);
    draw(shift(face, 0, -0.092, 0.028), tie, 0.054, 0.032, hair);
    draw(tie, shift(neck, 0.034, -0.163, -0.263), 0.032, 0.016, hair);
  }
  if (style === "runner") {
    const tie = shift(neck, 0, -0.119, 0.126);
    draw(shift(face, 0, -0.089, 0.057), tie, 0.045, 0.04, hair);
    draw(tie, shift(neck, 0, -0.171, -0.06), 0.04, 0.019, hair);
  }
  if (style === "shopper")
    draw(
      shift(face, 0, -0.035, 0.046),
      shift(neck, 0, -0.033, 0.049),
      0.09,
      0.078,
      hair,
    );
}

function stride(style: string, phase: number) {
  const running = style === "runner";
  const reach = strideReach(style, 0);
  const speed = phase === phases ? 0 : running ? 2.85 : 1.3;
  const travel = (4 * reach * phase) / phases;
  return gait({ kind: style, seed: 0, speed, travel }, 1.755);
}
type Pose = ReturnType<typeof gait>;

function legs(draw: Stroke, hip: Point, pose: Pose, running: boolean) {
  for (const s of [-1, 1]) {
    const leg = pose.leg(s);
    const origin = shift(hip, 0.091 * s, 0, -0.016);
    const knee = swing(origin, leg.hip, 0.414);
    const ankle = swing(knee, leg.hip + leg.knee, 0.415);
    const toe = swing(
      ankle,
      leg.hip + leg.knee + leg.ankle + Math.PI / 2,
      0.144,
    );
    draw(origin, knee, 0.094, 0.063, running ? skin : pants);
    if (running)
      draw(origin, swing(origin, leg.hip, 0.165), 0.097, 0.087, pants);
    draw(knee, ankle, 0.065, 0.044, running ? skin : pants);
    draw(
      shift(ankle, 0, -0.023, -0.042),
      shift(toe, 0, 0, -0.047),
      0.057,
      0.04,
      0, // The zero mask below the knees represents dark shoes.
    );
  }
}

function figure(
  { draw, fabric }: ReturnType<typeof painter>,
  style: string,
  phase: number,
) {
  const running = style === "runner";
  const pose = stride(style, phase);
  const lean =
    0.035 +
    0.052 * pose.move +
    0.125 * pose.run +
    (style === "senior" ? 0.083 : 0);
  const hip: Point = [0.022 * pose.sway, 0, pose.hip];
  const chest = swing(hip, -lean, -0.352);
  const neck = swing(hip, -lean, -0.507);
  const long = style === "kurta";

  draw(
    shift(hip, 0, 0, -0.052),
    shift(hip, 0, 0, -0.026),
    0.112,
    0.141,
    pants,
    0.68,
  );
  legs(draw, hip, pose, running);
  fabric(hip, lean, long, running);
  if (style === "student" || style === "delivery")
    draw(
      shift(hip, 0, style === "delivery" ? -0.24 : -0.17, 0.124),
      shift(chest, 0, style === "delivery" ? -0.24 : -0.169, -0.022),
      style === "delivery" ? 0.175 : 0.137,
      style === "delivery" ? 0.165 : 0.126,
      style === "delivery" ? 0x009600 : 0x0e0085,
      0.81,
    );
  if (style === "office") {
    for (const s of [-1, 1])
      draw(
        shift(neck, s * 0.074, 0.07, -0.027),
        shift(hip, 0, 0.166, 0.225),
        0.009,
        0.01,
        0x150078,
      );
  }
  head(draw, neck, style);
  for (const s of [-1, 1]) {
    const arm = armSwing(
      {
        phase: pose.cycle * 2 * Math.PI,
        move: pose.move,
        run: pose.run,
        breath: 0,
        time: 0,
      },
      s,
      0,
      false,
      false,
    );
    const shoulder = shift(
      hip,
      0.189 * s,
      chest[1] - 0.018 * pose.wave * pose.move * s,
      0.411,
    );
    const angle = arm.shoulder;
    const elbow = swing(shoulder, angle, 0.29, s * 0.032);
    const hand = swing(elbow, angle + arm.elbow, 0.32, s * 0.027);
    draw(shoulder, elbow, 0.058, 0.042, skin);
    draw(elbow, hand, 0.048, 0.028, skin);
    const sleeves = long || style === "office" || style === "shopper";
    draw(
      shoulder,
      swing(shoulder, angle, sleeves ? 0.29 : 0.147, s * 0.027),
      0.073,
      0.061,
      cotton,
    );
    if (sleeves)
      draw(elbow, swing(elbow, angle + 0.36, 0.105), 0.058, 0.054, cotton);
  }
}

export function paintPedestrian(index: number, pixels: Uint8ClampedArray) {
  const frame = Math.floor(index / (phases + 1));
  figure(
    painter(((frame % directions) * 2 * Math.PI) / directions, pixels),
    profiles[Math.floor(frame / directions)],
    index % (phases + 1),
  );
}

/** One extra atlas cell, tinted per walker through the shirt channel. */
export function paintUmbrella(pixels: Uint8ClampedArray) {
  const { draw } = painter(0, pixels);
  for (let i = 0; i <= 8; i++) {
    const z = 0.4 + i * 0.022;
    const r = 0.052 - i * 0.005;
    draw([-0.34 + i * 0.038, 0, z], [0.34 - i * 0.038, 0, z], r, r, 0x00ff00);
  }
}
