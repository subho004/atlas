import { asset } from "@/lib/assets";
import { oneSolve } from "../joints";
import type { Illuminate } from "./street-light";
import type { Matrix4, Scene, Model, CustomShader } from "cesium";
import type { Library } from "../environment";
import { poses, type Motion } from "./poses";
import { wardrobe } from "./wardrobe";
import { appearance } from "./people-style";
import type { Actor } from "./types";
import { umbrellas } from "./umbrellas";
import { umbrellaHand, woolColour } from "./weather-wear";

type Look = ReturnType<typeof appearance>;
type Slot = Motion & {
  profile: string;
  shader: CustomShader;
  model?: Model;
  owner?: number;
  seed?: number;
  kind?: string;
  used: number;
  look: Look;
  winter?: boolean;
};

export function people(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  floor: (x: number, y: number) => number,
  illuminate: Illuminate,
) {
  const { Cartesian3: V } = C;
  const pool: Slot[] = [];
  const lightColour = new V();
  const animate = poses(C, frame, floor);
  const failed = new Set<string>();
  const shades = umbrellas(C, scene, frame, signal);
  let tick = 0;
  const displayed = new Set<number>();
  function dispose(slot: Slot) {
    if (slot.model && !scene.isDestroyed()) scene.primitives.remove(slot.model);
    if (!slot.shader.isDestroyed()) slot.shader.destroy();
  }
  signal.addEventListener(
    "abort",
    () => {
      pool.forEach(dispose);
      pool.length = 0;
    },
    { once: true },
  );
  async function load(slot: Slot) {
    try {
      const body = await C.Model.fromGltfAsync({
        url: asset("/atlas/people-") + slot.profile + ".glb",
        customShader: slot.shader,
        upAxis: C.Axis.Z,
        forwardAxis: C.Axis.X,
        allowPicking: false,
        shadows: C.ShadowMode.ENABLED,
      });
      if (signal.aborted || scene.isDestroyed()) {
        body.destroy();
        return;
      }
      oneSolve(body);
      body.show = false;
      slot.model = scene.primitives.add(body);
    } catch {
      if (signal.aborted) return;
      failed.add(slot.profile);
      pool.splice(pool.indexOf(slot), 1);
      dispose(slot);
    }
  }
  function assign(a: Actor) {
    const look = appearance(a.seed, a.kind);
    if (failed.has(look.profile)) return;
    let slot = pool.find((p) => p.used !== tick && p.profile === look.profile);
    if (!slot) {
      if (pool.length >= 26) {
        const oldest = pool
          .filter((p) => p.model && p.used !== tick)
          .sort((x, y) => x.used - y.used)[0];
        if (!oldest) return;
        dispose(oldest);
        pool.splice(pool.indexOf(oldest), 1);
      }
      slot = {
        profile: look.profile,
        look,
        shader: wardrobe(C, look.pack),
        used: tick,
      };
      pool.push(slot);
      void load(slot);
    }
    slot.owner = a.id;
    slot.seed = a.seed;
    slot.kind = a.kind;
    dress(slot, a, look);
    return slot;
  }
  function dress(slot: Slot, a: Actor, look: Look) {
    slot.look = look;
    slot.winter = a.winter;
    slot.shader.setUniform("u_wool", a.winter ? 1 : 0);
    const kit = look.accessories;
    slot.shader.setUniform(
      "u_kit",
      kit
        ? new C.Cartesian4(+kit.badge, +kit.glasses, +kit.laptop, +kit.tie)
        : new C.Cartesian4(),
    );
    if (look.pack) slot.shader.setUniform("u_company", look.kit?.channel ?? 0);
    const [weave, repeat, ink] = look.fabric;
    // A knitted layer hides the print. Courier jerseys keep their colours.
    const knit = a.winter && !look.kit;
    slot.shader.setUniform("u_fabric", new V(weave, repeat, knit ? 0 : ink));
    const stubble = ["office", "casual", "delivery"].includes(look.profile);
    slot.shader.setUniform(
      "u_style",
      new C.Cartesian4(
        look.sweep,
        ((a.seed >>> 4) & 31) / 31,
        stubble ? ((a.seed >>> 12) & 7) / 7 : 0,
        look.profile === "shopper" ? 0.54 : 0,
      ),
    );
    slot.shader.setUniform("u_shape", new V(...look.shape));
    const dye = (hex: string) =>
      new V(
        ...[1, 3, 5].map(
          (i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2,
        ),
      );
    if (kit) slot.shader.setUniform("u_cord", dye(kit.cord));
    for (const key of ["top", "skin", "bottom", "accent", "hair"] as const)
      slot.shader.setUniform("u_" + key, dye(look[key]));
    if (knit) slot.shader.setUniform("u_top", dye(woolColour(a.seed)));
  }
  const owns = (slot: Slot, a: Actor) =>
    slot.owner === a.id && slot.seed === a.seed && slot.kind === a.kind;
  return (
    actors: readonly Actor[],
    seconds: number,
    daylight: number,
    rain: boolean,
  ): ReadonlySet<number> => {
    displayed.clear();
    if (signal.aborted) return displayed;
    tick++;
    shades.begin();
    // Reserve returning actors first so a distance-sort change won't reload them.
    for (const slot of pool) {
      if (slot.model) slot.model.show = false;
      if (actors.some((a) => owns(slot, a))) slot.used = tick;
    }
    let loads = 0;
    const shadows = scene.shadowMap;
    const scatter = shadows.enabled ? daylight * (1 - shadows.darkness) : 0;
    for (const a of actors) {
      let slot = pool.find((p) => owns(p, a));
      if (!slot && loads < 3) {
        slot = assign(a);
        if (slot && !slot.model) loads++;
      }
      if (!slot) continue;
      slot.used = tick;
      if (slot.winter !== a.winter) dress(slot, a, slot.look);
      const body = slot.model;
      if (!body?.ready) continue;
      const light = 0.55 + daylight * 2;
      body.lightColor = V.fromElements(light, light, light, lightColour);
      slot.shader.setUniform("u_fill", 0.025 + 0.185 * daylight);
      slot.shader.setUniform("u_scatter", scatter);
      const partner = a.group
        ? actors.find((b) => b.group === a.group && b.id !== a.id)
        : undefined;
      illuminate(a, slot.shader);
      animate(body, slot, a, seconds, rain, partner);
      body.show = true;
      if (a.umbrella)
        shades.show(
          a,
          umbrellaHand(a.seed, slot.look.profile),
          slot.look.height / 1.755,
          slot.look.build,
        );
      displayed.add(a.id);
    }
    return displayed;
  };
}
