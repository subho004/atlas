import { asset } from "@/lib/assets";
import { oneSolve } from "../joints";
import { animalLight } from "./animal-light";
import type { Model, Scene, Matrix4 } from "cesium";
import type { Library } from "../environment";
import { rig } from "../rig";
import type { Actor } from "./types";
import { supports } from "./support";
import { quadrupedPose, anatomy } from "./quadruped-gait";
import { animalScale, coat, isAnimal, species, type Species } from "./animals";

const legNames = ["leftFront", "rightFront", "leftRear", "rightRear"];
type Slot = {
  kind: Species;
  bind?: ReturnType<typeof anatomy>;
  model?: Model;
  taken: boolean;
  owner?: number;
  feet: ReturnType<typeof supports>;
};

export function quadrupeds(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  floor: (x: number, y: number) => number,
) {
  const skeleton = rig(C, frame);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slots: Slot[] = [];
  const shader = animalLight(C);
  const detailed = new Set<number>();
  const steps = new Map<number, ReturnType<typeof quadrupedPose>["legs"]>();
  const light = new C.Cartesian3();
  const unavailable = new Set<Species>();
  signal.addEventListener(
    "abort",
    () => {
      if (!scene.isDestroyed())
        for (const slot of slots)
          if (slot.model) scene.primitives.remove(slot.model);
      slots.length = 0;
      shader.destroy();
    },
    { once: true },
  );
  function reject(slot: Slot) {
    const i = slots.indexOf(slot);
    if (i < 0) return;
    slots.splice(i, 1);
    unavailable.add(slot.kind);
    if (slot.model && !scene.isDestroyed()) scene.primitives.remove(slot.model);
  }
  async function load(slot: Slot) {
    try {
      const body = await C.Model.fromGltfAsync({
        url: asset("/atlas/") + species[slot.kind].asset + ".glb",
        upAxis: C.Axis.Z,
        customShader: shader,
        forwardAxis: C.Axis.X,
        shadows: C.ShadowMode.ENABLED,
        allowPicking: false,
        colorBlendMode: C.ColorBlendMode.HIGHLIGHT,
      });
      if (signal.aborted || scene.isDestroyed() || !slots.includes(slot)) {
        body.destroy();
        return;
      }
      oneSolve(body);
      body.show = false;
      slot.model = scene.primitives.add(body);
    } catch {
      reject(slot);
    }
  }
  function animate(slot: Slot, a: Actor, seconds: number, day: number) {
    const body = slot.model;
    if (!body?.ready) return;
    const kind = slot.kind;
    if (!slot.bind) {
      try {
        slot.bind = anatomy(kind, (name) => {
          const m = body.getNode(name).originalMatrix;
          return { x: m[12], y: m[13], z: m[14] };
        });
      } catch {
        reject(slot);
        return;
      }
    }
    const bind = slot.bind;
    if (slot.owner !== a.id) {
      const [r, g, b] = coat(kind, a.seed);
      body.color = new C.Color(r, g, b, 1);
      slot.owner = a.id;
    }
    const scale = animalScale(kind, a.seed);
    const offset = species[kind].centre * scale;
    const x = a.x + Math.sin(a.yaw) * offset,
      y = a.y - Math.cos(a.yaw) * offset;
    const z = a.z + floor(x, y) - floor(a.x, a.y);
    const actor = { ...a, x, y, z, scale, width: 1, floor };
    const pose = quadrupedPose(
      bind,
      actor,
      slot.feet(a.id, seconds, actor),
      seconds,
      reduced,
    );
    const { hip, chest, shift } = pose;
    const intensity = 0.61 + day * 2.06;
    body.lightColor = C.Cartesian3.fromElements(
      intensity,
      intensity,
      intensity,
      light,
    );
    skeleton.place(
      body,
      x + shift * scale * Math.cos(a.yaw),
      y + shift * scale * Math.sin(a.yaw),
      z + scale * hip,
      a.yaw,
      scale,
    );
    expression(kind, body, pose, a.turn, a.attention ?? 0);
    for (let i = 0; i < 4; i++)
      skeleton.leg(body, legNames[i], pose.legs[i], i < 2 ? chest : 0);
    body.show = true;
    detailed.add(a.id);
    steps.set(a.id, pose.legs);
  }
  function expression(
    kind: Species,
    body: Model,
    pose: ReturnType<typeof quadrupedPose>,
    turn: number,
    attention: number,
  ) {
    const { chest, t, move, time, sniff, wag } = pose;
    const cat = kind === "cat",
      cow = kind === "cow",
      goat = kind === "goat";
    const glance = reduced
      ? 0
      : 0.26 * Math.sin(time * 1.53) * Math.max(0, Math.cos(time * 0.98));
    const look =
      (cat ? 1.4 : cow ? 0.58 : 1) * glance * (1 - pose.alert) +
      (cow ? 0.28 : 0.6) * turn +
      (reduced ? 0 : attention * (cow ? 0.48 : 0.76));
    const nod =
      move * (cat ? 0.026 : cow ? 0.067 : 0.053) * Math.sin(2 * t - 0.95);
    skeleton.bend(body, "chest", chest, pose.chestY, pose.chestZ);
    skeleton.rotate(
      body,
      "neck",
      nod - 0.73 * sniff + 0.135 * pose.alert - 0.27 * chest,
      0,
      look * 0.44,
    );
    skeleton.rotate(
      body,
      "head",
      -0.68 * chest - 0.63 * nod - 0.41 * sniff,
      0,
      look * 0.56,
    );
    const tail = move * (cow ? 0.035 : cat ? 0.058 : 0.11) * Math.sin(t - 0.33);
    const swish = cow
      ? wag * (0.36 + 1.7 * Math.max(0, Math.sin(time * 1.24)) ** 4)
      : wag;
    skeleton.rotate(
      body,
      "tail",
      tail + 0.66 * pose.sit,
      cow ? swish : 0,
      cow ? 0 : swish,
    );
    skeleton.rotate(
      body,
      "tailMid",
      tail * 0.54,
      cow ? swish * 0.53 : -wag * 0.4,
      (goat ? 0.16 : 0.11) * move * Math.sin(t - 1.2),
    );
    skeleton.rotate(
      body,
      "tailTip",
      -0.13 * sniff,
      cow ? swish * 0.29 : -wag * 0.47,
      (cat ? 0.24 : 0.14) * move * Math.sin(t - 2.1),
    );
    for (let i = 0; i < 2; i++) {
      const flick = reduced
        ? 0
        : Math.max(0, Math.sin(time * 2.61 + 4 * i)) ** 18;
      skeleton.rotate(
        body,
        i === 0 ? "leftEar" : "rightEar",
        0.065 * move * Math.cos(2 * t) - 0.23 * flick,
        (i === 0 ? -1 : 1) * (0.11 * flick + 0.07 * look + 0.21 * pose.alert),
      );
    }
  }
  function update(actors: readonly Actor[], seconds: number, day: number) {
    detailed.clear();
    steps.clear();
    if (signal.aborted) return detailed;
    shader.setUniform("u_fill", 0.019 + 0.19 * day);
    // Reserve existing owners before allocating. A new coat can reuse the
    // same skin, but a different family must load its own bind matrices.
    for (const slot of slots) {
      if (slot.model) slot.model.show = false;
      slot.taken = actors.some(
        (a) => a.id === slot.owner && a.kind === slot.kind,
      );
    }
    for (const a of actors) {
      const kind = a.kind;
      if (!isAnimal(kind)) continue;
      let slot =
        slots.find((s) => s.kind === kind && s.owner === a.id) ??
        slots.find((s) => s.kind === kind && !s.taken);
      if (!slot) {
        if (unavailable.has(kind)) continue;
        if (slots.length >= 4) {
          const i = slots.findIndex(
            (s) =>
              s.model && !s.taken && !actors.some((p) => p.kind === s.kind),
          );
          const index =
            i >= 0 ? i : slots.findIndex((s) => s.model && !s.taken);
          if (index < 0) continue;
          const [prev] = slots.splice(index, 1);
          if (prev.model) scene.primitives.remove(prev.model);
        }
        slot = { kind, feet: supports(4), taken: true };
        slots.push(slot);
        void load(slot);
      }
      slot.taken = true;
      animate(slot, a, seconds, day);
    }
    return detailed;
  }
  return Object.assign(update, { steps });
}
