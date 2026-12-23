import { asset } from "@/lib/assets";
import { courierKit } from "./courier";
import type { Illuminate } from "./street-light";
import { probe, type cityHorizon } from "./skyline";
import { chassis } from "./chassis";
import { wheelRig } from "./wheel-rig";
import { cabinLayout } from "./cabin";
import type { Matrix4, Model, Scene } from "cesium";
import type { Library } from "../environment";
import type { Actor } from "./types";
import { fleetStyle, isAuto, fleetAsset, riderColor } from "./fleet-style";
import { lacquer } from "./fleet-shader";

type Slot = {
  horizon: ReturnType<typeof probe>;
  suspension: ReturnType<typeof chassis>;
  model?: Model;
  asset: string;
  owner: number;
  seed: number;
  shader: ReturnType<typeof lacquer>;
  last: number;
};
export const fleetLimit = 20;
const maxPool = 30;

export function fleet(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  floor: (x: number, y: number) => number,
  sample?: ReturnType<typeof cityHorizon>,
  illuminate?: Illuminate,
) {
  const { Matrix3: M, Matrix4: T, Cartesian3: V, Cartesian4: U } = C;
  const slots: Slot[] = [];
  const drawing = new Set<number>();
  const failed = new Set<string>();
  let tick = 0;
  const rotation = new M(),
    other = new M(),
    position = new V();
  const local = new T(),
    rig = wheelRig(C);
  const lights = new U();
  const dye = (hex: string) =>
    new V(
      ...[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2),
    );

  function release(slot: Slot) {
    if (slot.model && !scene.isDestroyed()) scene.primitives.remove(slot.model);
    if (!slot.shader.isDestroyed()) slot.shader.destroy();
  }
  signal.addEventListener(
    "abort",
    () => {
      for (const slot of slots) release(slot);
      slots.length = 0;
    },
    { once: true },
  );

  function discard(slot: Slot) {
    const index = slots.indexOf(slot);
    if (index < 0 || signal.aborted) return;
    failed.add(slot.asset);
    slots.splice(index, 1);
    release(slot);
  }
  async function load(slot: Slot) {
    const name = fleetAsset(slot.asset);
    try {
      const body = await C.Model.fromGltfAsync({
        url: asset("/atlas/") + name + ".glb",
        upAxis: C.Axis.Z,
        forwardAxis: C.Axis.X,
        customShader: slot.shader,
        allowPicking: false,
        shadows: C.ShadowMode.ENABLED,
        show: false,
      });
      if (signal.aborted || !slots.includes(slot)) {
        body.destroy();
        return;
      }
      slot.model = body;
      body.errorEvent.addEventListener(() =>
        queueMicrotask(() => discard(slot)),
      );
      scene.primitives.add(body);
    } catch {
      discard(slot);
    }
  }
  function reserve(a: Actor, asset: string) {
    let slot = slots.find((s) => s.asset === asset && s.owner === a.id);
    if (!slot) slot = slots.find((s) => s.asset === asset && s.last !== tick);
    if (!slot) {
      if (failed.has(asset)) return;
      if (slots.length >= maxPool) {
        let oldest: Slot | undefined;
        for (const s of slots)
          if (s.model && s.last !== tick && (!oldest || s.last < oldest.last))
            oldest = s;
        if (!oldest) return;
        release(oldest);
        slots.splice(slots.indexOf(oldest), 1);
      }
      slot = {
        asset,
        suspension: chassis(),
        horizon: probe(C, sample),
        shader: lacquer(C, isAuto(asset), asset === "courier"),
        last: tick,
        owner: a.id,
        seed: NaN,
      };
      slots.push(slot);
      void load(slot);
    }
    if (slot.owner !== a.id || slot.seed !== a.seed) {
      slot.owner = a.id;
      slot.seed = a.seed;
      const { length, width, height, color } = fleetStyle(a.kind, a.seed);
      slot.shader.setUniform("u_paint", dye(color));
      const cabin = cabinLayout(a.kind, height);
      const head = width < 1 ? 0 : Math.min(height * 0.631, 1.813);
      slot.shader.setUniform(
        "u_seat",
        cabin
          ? new V(cabin.seat, cabin.head, cabin.sill)
          : a.kind === "pickup"
            ? new V(0.99, 1.52, 0)
            : new V(length / 2 - 0.79, head, 0),
      );
      const kit = asset === "courier" ? courierKit(a.seed) : undefined;
      if (kit) slot.shader.setUniform("u_company", kit.channel);
      slot.shader.setUniform("u_cloth", dye(kit?.color ?? riderColor(a.seed)));
    }
    slot.last = tick;
    return slot;
  }
  function move(
    slot: Slot,
    a: Actor,
    seconds: number,
    day: number,
    rain: boolean,
  ) {
    const body = slot.model;
    if (!body) return;
    const pose = slot.suspension(a, seconds, floor);
    M.fromRotationZ(a.yaw, rotation);
    M.multiply(rotation, M.fromRotationX(pose.pitch, other), rotation);
    M.multiply(rotation, M.fromRotationY(pose.bank, other), rotation);
    V.fromElements(a.x, a.y, pose.z, position);
    T.fromRotationTranslation(rotation, position, local);
    T.multiplyTransformation(frame, local, body.modelMatrix);
    body.show = true;
    if (!body.ready) return;
    illuminate?.(a, slot.shader);
    const turn =
      Math.abs(a.turn) > 0.084 && Math.sin(seconds * 9.6) > 0
        ? Math.sign(a.turn)
        : 0;
    slot.shader.setUniform(
      "u_lights",
      U.fromElements(day, Number(a.braking), turn, Number(rain), lights),
    );
    slot.shader.setUniform(
      "u_drive",
      U.fromElements(
        Math.cos(a.yaw),
        Math.sin(a.yaw),
        (seconds % 3600) + ((a.seed >>> 0) % 137),
        a.travel,
        lights,
      ),
    );
    slot.shader.setUniform("u_horizon", slot.horizon(a, seconds));
    if (isAuto(slot.asset)) rig.rickshaw(body, pose);
    else rig.apply(slot.shader, pose);
    drawing.add(a.id);
  }
  return (
    actors: readonly Actor[],
    seconds: number,
    daylight: number,
    rain: boolean,
    seatedAuto?: number,
  ): ReadonlySet<number> => {
    drawing.clear();
    if (signal.aborted) return drawing;
    tick++;
    const count = Math.min(actors.length, fleetLimit);
    for (const slot of slots) {
      if (slot.model) slot.model.show = false;
      for (let i = 0; i < count; i++)
        if (actors[i].id === slot.owner) slot.last = tick;
    }
    for (let i = 0; i < count; i++) {
      const a = actors[i];
      const slot = reserve(a, a.kind);
      if (slot) {
        if (isAuto(a.kind))
          slot.shader.setUniform("u_cutaway", Number(a.id === seatedAuto));
        move(slot, a, seconds, daylight, rain);
      }
    }
    return drawing;
  };
}
