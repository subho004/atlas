import type { CustomShader, Matrix4, Model } from "cesium";
import type { Library } from "../environment";
import { solveChain } from "../gait";
import { rig } from "../rig";
import { armSwing, biped, type Action, type Human } from "./biped";
import type { appearance } from "./people-style";
import { supports } from "./support";
import { umbrellaHand } from "./weather-wear";
import type { Actor } from "./types";

export type Motion = {
  look: ReturnType<typeof appearance>;
  shader: CustomShader;
};

type Options = {
  shader?: CustomShader;
  tiedHair?: boolean;
  rain?: boolean;
  partner?: Actor;
  carry?: boolean;
  /** Hand holding an umbrella: -1 left, 1 right. */
  umbrella?: -1 | 1;
  load?: number;
  neckwear?: boolean;
  action?: Action;
};

// Follow the shoulder reversal with a short delay. The free end of the
// plait trails on a turn and settles as the stride amplitude goes to zero.
export function hairSway(
  phase: number,
  move: number,
  run: number,
  turn: number,
) {
  const trailing = Math.sin(phase - 0.65) * (0.011 + 0.006 * run);
  return move * (trailing - 0.009 * turn);
}

// Lateral travel in metres. The strap trails the shoulder, reaching the
// largest deflection as the upper body changes direction.
export function badgeSway(phase: number, move: number, turn: number) {
  return move * (0.012 * Math.sin(phase - 0.48) - 0.013 * turn);
}

type Signals = {
  attention?: number;
  talk?: number;
  checking?: number;
  hail?: number;
  stretch?: number;
  cameraLift?: number;
  rest?: number;
};

// A short close and a slower reopening. The conversational envelope comes
// from the simulation. Silence between syllables allows the lips to meet.
export function faceMotion(
  time: number,
  seed: number,
  turn: number,
  glance: number,
  attention: number,
  talk: number,
  checking: number,
  reduced: boolean,
) {
  if (reduced) return { yaw: 0, blink: 0, gaze: 0, jaw: 0, nod: 0 };
  const cycle = 3.6 + (seed & 15) * 0.124;
  const beat = ((time % cycle) + cycle) % cycle;
  const close = Math.min(1, beat / 0.062, Math.max(0, (0.196 - beat) / 0.118));
  const syllable = Math.sin(time * 19.3 + 0.83 * Math.sin(time * 7.1));
  const opening = Math.max(
    0,
    0.32 + 0.52 * syllable + 0.16 * Math.sin(time * 12.4),
  );
  const focus = Math.max(0, 1 - Math.abs(attention)) * (1 - checking);
  const yaw = attention * 0.76 + glance * focus;
  const scan = Math.tanh(6 * Math.sin(time * 1.67)) * Math.sin(time * 0.64);
  return {
    yaw,
    blink: close * close * (3 - 2 * close),
    gaze: -0.059 * Math.tanh(turn * 2 + yaw * 2.6) - 0.017 * scan * focus,
    jaw: -0.088 * talk * opening,
    nod: 0.047 * talk * Math.sin(time * 6.7) - 0.44 * checking,
  };
}

// The pitch of the two links brings the palm to chest height. Turn the
// screen back toward the face and relax the fingers against the casing.
export function phoneGrip(arm: ReturnType<typeof armSwing>, check: number) {
  const free = 1 - check;
  return {
    shoulder: arm.shoulder * free + 0.46 * check,
    elbow: arm.elbow * free + 1.87 * check,
    roll: -arm.wrist * 0.8 * free - 1.21 * check,
    curl: arm.curl * free - 0.28 * check,
  };
}

// Sagittal projection of the published shoulder and thigh chains.
// Let the elbow follow the current thigh instead of fixing its angle.
export function seatedArm(hip: number, lean: number) {
  const shoulder =
    0.095 + 0.146 * Math.cos(lean * 0.43) + 0.18 * Math.cos(lean);
  const thigh = -0.43 * Math.cos(hip) * 0.74;
  const reach = 0.279 - 0.246 * Math.sin(lean);
  return solveChain(reach, shoulder - thigh - 0.124, 0.29, 0.238, -1);
}

export function humanPoses(C: Library, frame: Matrix4) {
  const skeleton = rig(C, frame);
  const tail = new C.Cartesian3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const states = new WeakMap<Model, ReturnType<typeof supports>>();
  return (
    body: Model,
    a: Human & Signals,
    seconds: number,
    options: Options,
  ) => {
    let slots = states.get(body);
    if (!slots) {
      slots = supports(2);
      states.set(body, slots);
    }
    const { shader, partner, action } = options;
    const pose = biped(a, slots(a.id, seconds, a), seconds, reduced, action);
    const { hip, shift, yaw, roll, time, phase, breath, move, run } = pose;
    const sway = shift * a.scale * a.width;
    skeleton.place(
      body,
      a.x + sway * Math.cos(a.yaw),
      a.y + sway * Math.sin(a.yaw),
      a.z + a.scale * hip,
      a.yaw,
      a.scale,
      a.width,
    );
    const rest = shader ? (a.rest ?? 0) : 0;
    const low = action?.low ?? 0,
      wet = action?.wet ?? 0;
    const load = options.load ?? 0;
    const lean =
      0.035 +
      load * (0.038 + 0.045 * move) +
      0.047 * move +
      0.128 * run +
      0.52 * low +
      rest * 0.86 +
      (a.seated ? 0.12 + 0.064 * Math.sin(a.seed * 0.53) + 0.043 * breath : 0) +
      0.12 * wet +
      (options.rain ? 0.041 : 0) +
      (a.kind === "senior" ? 0.083 : 0) -
      0.012 * breath;
    const turn = Math.max(-0.51, Math.min(0.51, a.turn));
    if (options.neckwear)
      shader?.setUniform("u_swing", reduced ? 0 : badgeSway(phase, move, turn));
    const glance = reduced
      ? 0
      : partner
        ? Math.tanh(
            2 *
              ((a.x - partner.x) * Math.cos(a.yaw) +
                (a.y - partner.y) * Math.sin(a.yaw)),
          ) *
          0.52 *
          Math.max(0, Math.sin(time * 0.84)) ** 2
        : 0.185 *
          Math.sin(time * 0.52) *
          Math.max(0, Math.cos(time * 1.18)) ** 2;
    const smile = reduced
      ? 0
      : Math.max(0, Math.sin(time * 0.87) * Math.sin(time * 0.43));
    const checking =
      shader && !reduced && !options.carry && options.umbrella !== 1
        ? (a.checking ?? 0)
        : 0;
    const camera = Math.min(checking, a.cameraLift ?? 0);
    const stretch = reduced ? 0 : (a.stretch ?? 0);
    const hail = reduced ? 0 : (a.hail ?? 0);
    const talk = a.talk ?? 0;
    const face = faceMotion(
      time,
      a.seed,
      turn,
      glance,
      a.attention ?? 0,
      talk,
      checking - camera,
      reduced,
    );
    shader?.setUniform("u_blink", face.blink);
    shader?.setUniform("u_smile", smile * (partner ? 0.72 : 0.26));
    shader?.setUniform("u_gaze", face.gaze);
    shader?.setUniform("u_checking", checking);

    // The pelvis leads the step. Split counter-rotation between the lumbar
    // and thoracic joints and keep the line of sight stable through impact.
    const chestYaw =
      -(0.094 - 0.024 * load) * Math.cos(phase - 0.19) * move + 0.18 * turn;
    const chestRoll =
      (0.024 - 0.009 * load) * move * Math.sin(phase - 0.33) -
      turn * 0.076 * run;
    const nod =
      face.nod -
      0.61 * rest +
      (partner ? 0.025 * smile * Math.sin(7.1 * time) : 0);
    const headPitch =
      lean * 0.77 - 0.045 + 0.009 * breath + nod + (action?.pitch ?? 0) * 0.45;
    const headYaw = turn * 0.82 + face.yaw - chestYaw * 0.87;
    const spine = shader ? 0.43 : 0,
      neck = shader ? 0.36 : 0;
    skeleton.trunk(body, "hips", 0, roll, yaw);
    if (shader)
      skeleton.trunk(
        body,
        "spine",
        -lean * spine,
        (chestRoll - roll) * spine,
        (chestYaw - yaw) * spine,
      );
    const chest = skeleton.trunk(
      body,
      "chest",
      -lean * (1 - spine),
      (chestRoll - roll) * (1 - spine),
      (chestYaw - yaw) * (1 - spine),
      shader ? 1 + breath * 0.005 : 1,
    );
    if (shader && options.tiedHair && !reduced) {
      const swing = hairSway(phase, move, run, turn);
      C.Cartesian3.fromElements(swing, -Math.abs(swing) * 0.28, 0, tail);
      shader.setUniform(
        "u_tail",
        C.Matrix3.multiplyByVector(chest, tail, tail),
      );
    }
    if (shader)
      skeleton.trunk(
        body,
        "neck",
        headPitch * neck,
        -chestRoll * neck,
        headYaw * neck,
      );
    const basis = skeleton.trunk(
      body,
      "head",
      headPitch * (1 - neck),
      -0.85 * chestRoll * (1 - neck),
      headYaw * (1 - neck),
      a.kind === "child" ? 1.16 : 1,
    );
    shader?.setUniform("u_faceBasis", basis);
    if (shader) skeleton.rotate(body, "jaw", face.jaw);
    for (let s = -1; s <= 1; s += 2) {
      const name = s < 0 ? "left" : "right";
      const leg = s < 0 ? pose.left : pose.right;
      skeleton.leg(body, name, leg);
      const arm = armSwing(
        pose,
        s,
        a.seed,
        !!options.carry && s === 1,
        (!!partner || talk > 0.05) && !reduced,
        action,
      );
      const check = s === 1 ? checking : 0;
      const grip = phoneGrip(arm, check);
      // Shift the same handset from reading height to the sightline.
      if (s === 1) {
        grip.shoulder += 0.95 * camera;
        grip.elbow -= 0.71 * camera;
      }
      if (s === (options.carry || options.umbrella === 1 ? -1 : 1)) {
        grip.shoulder += 1.65 * hail;
        grip.elbow += 0.44 * hail;
      }
      grip.shoulder += stretch * (1.94 + 0.12 * s);
      grip.elbow += 0.36 * stretch;
      // Turn the palms down onto the thighs. Release the gesturing
      // hand during a conversation and keep the handset unconstrained.
      const lap = a.seated ? (1 - check) * (s === 1 ? 1 - talk * 0.8 : 1) : 0;
      if (a.seated) {
        const reach = seatedArm(leg.hip, lean);
        const gesture = 1 - check - lap;
        grip.shoulder += (reach.upper - grip.shoulder) * lap + 0.28 * gesture;
        grip.elbow += (reach.lower - grip.elbow) * lap + 1.02 * gesture;
        grip.roll += 1.25 * lap;
        grip.curl *= 1 - 0.7 * lap;
      }
      if (rest > 0) {
        // Keep one hand low beyond the knee and counterbalance with the other.
        const reaching = s > 0;
        grip.shoulder += (reaching ? 0.52 : -0.93) * rest;
        grip.elbow += (reaching ? -0.34 : 0.47) * rest;
        grip.curl *= reaching ? 1 - rest : 1;
      }
      // Hold the umbrella steady, whatever the stride does.
      const holding = options.umbrella === s;
      if (holding) {
        grip.shoulder = 0.2 - lean;
        grip.elbow = 2;
        grip.roll = 0;
        grip.curl = -0.9;
      }
      if (shader) {
        skeleton.rotate(body, name + "Patella", leg.knee * 0.5);
        skeleton.rotate(body, name + "ElbowFold", grip.elbow * 0.5);
        skeleton.rotate(body, name + "Toe", Math.max(0, -leg.pitch));
        skeleton.rotate(
          body,
          name + "Clavicle",
          0,
          -s * arm.clavicle * 0.46,
          s * arm.clavicle,
        );
        skeleton.rotate(
          body,
          name + "Wrist",
          arm.wrist * (1 - lap),
          s * (0.063 + 0.09 * lap),
          s * grip.roll,
        );
        skeleton.rotate(body, name + "Fingers", 0, grip.curl);
        const flex = arm.curl * (1 - check) * (1 - lap * 0.66);
        skeleton.rotate(body, name + "Index", 0, flex * 0.34 - 0.14 * check);
        skeleton.rotate(body, name + "Middle", 0, flex * 0.51 - 0.09 * check);
        skeleton.rotate(body, name + "Ring", 0, flex * 0.62 - 0.09 * check);
        skeleton.rotate(body, name + "Little", 0, flex * 0.78 - 0.06 * check);
        skeleton.rotate(
          body,
          name + "Thumb",
          0.08 * breath - 0.27 * check,
          flex * 0.23 + 0.14 * check,
          0.09 * check * Math.sin(5.6 * time),
        );
      }
      skeleton.rotate(
        body,
        name + "Arm",
        lean + grip.shoulder,
        holding ? 0.02 : (arm.spread - s * 0.045 * load) * (1 - check),
        -s * 0.052 * move + 0.32 * check + s * 0.38 * lap,
      );
      skeleton.rotate(body, name + "Elbow", grip.elbow);
    }
  };
}

export function poses(
  C: Library,
  frame: Matrix4,
  floor: (x: number, y: number) => number,
) {
  const pose = humanPoses(C, frame);
  return (
    body: Model,
    slot: Motion,
    a: Actor,
    seconds: number,
    rain: boolean,
    partner?: Actor,
  ) => {
    const { look, shader } = slot;
    pose(
      body,
      { ...a, scale: look.height / 1.755, width: look.build, floor },
      seconds,
      {
        shader,
        rain,
        partner,
        neckwear: look.accessories?.badge || look.accessories?.tie,
        load: look.load,
        carry: look.profile === "shopper",
        umbrella: a.umbrella ? umbrellaHand(a.seed, look.profile) : undefined,
        tiedHair: look.profile === "kurta" || look.profile === "runner",
      },
    );
  };
}
