import type { CustomShader, Matrix4, Model } from "cesium";
import type { Library } from "../environment";
import { rig } from "../rig";
import { armSwing, biped, type Action, type Human } from "./biped";
import type { appearance } from "./people-style";
import { supports } from "./support";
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

export function humanPoses(C: Library, frame: Matrix4) {
  const skeleton = rig(C, frame);
  const tail = new C.Cartesian3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const states = new WeakMap<Model, ReturnType<typeof supports>>();
  return (body: Model, a: Human, seconds: number, options: Options) => {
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
    const low = action?.low ?? 0,
      wet = action?.wet ?? 0;
    const load = options.load ?? 0;
    const lean =
      0.035 +
      load * (0.038 + 0.045 * move) +
      0.047 * move +
      0.128 * run +
      0.52 * low +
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
    const blinkPhase = time % (3.6 + (a.seed & 15) * 0.124);
    const lookAhead =
      Math.tanh(6 * Math.sin(time * 1.67)) * Math.sin(time * 0.64);
    shader?.setUniform(
      "u_blink",
      reduced ? 0 : Math.max(0, 1 - Math.abs(blinkPhase - 0.094) / 0.087),
    );
    shader?.setUniform("u_smile", smile * (partner ? 0.72 : 0.26));
    shader?.setUniform(
      "u_gaze",
      reduced
        ? 0
        : -0.047 * Math.tanh(turn * 2 + glance * 3) - 0.019 * lookAhead,
    );

    // The pelvis leads the step. Split counter-rotation between the lumbar
    // and thoracic joints and keep the line of sight stable through impact.
    const chestYaw =
      -(0.094 - 0.024 * load) * Math.cos(phase - 0.19) * move + 0.18 * turn;
    const chestRoll =
      (0.024 - 0.009 * load) * move * Math.sin(phase - 0.33) -
      turn * 0.076 * run;
    const nod = partner ? 0.04 * smile * Math.sin(7.1 * time) : 0;
    const headPitch =
      lean * 0.77 - 0.045 + 0.009 * breath + nod + (action?.pitch ?? 0) * 0.45;
    const headYaw = turn * 0.82 + glance - chestYaw * 0.87;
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
    for (let s = -1; s <= 1; s += 2) {
      const name = s < 0 ? "left" : "right";
      const leg = s < 0 ? pose.left : pose.right;
      skeleton.leg(body, name, leg);
      const arm = armSwing(
        pose,
        s,
        a.seed,
        !!options.carry && s === 1,
        !!partner && !reduced,
        action,
      );
      if (shader) {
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
          arm.wrist,
          s * 0.063,
          -s * arm.wrist * 0.8,
        );
        skeleton.rotate(body, name + "Fingers", 0, arm.curl);
      }
      skeleton.rotate(
        body,
        name + "Arm",
        lean + arm.shoulder,
        arm.spread - s * 0.045 * load,
        -s * 0.052 * move,
      );
      skeleton.rotate(body, name + "Elbow", arm.elbow);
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
        tiedHair: look.profile === "kurta" || look.profile === "runner",
      },
    );
  };
}
