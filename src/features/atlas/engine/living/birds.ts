import { asset } from "@/lib/assets";
import { oneSolve } from "../joints";
import type { Matrix4, Model, Scene } from "cesium";
import type { Library } from "../environment";
import type { Rider } from "./routing";
import type { Streetscape } from "./skyline";
import type { Frame } from "./types";
import { rig } from "../rig";
import { ground } from "../terrain";
import { animalLight } from "./animal-light";
import { availablePerch, habitats, shortlist } from "./birds-sites";
import { bird, moveBird, sampleBird } from "./birds-flight";
import { animate } from "./birds-pose";

type Slot = {
  crow: boolean;
  owner: number;
  updated: number;
  wanted: boolean;
  model?: Model;
};

export function birds(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
  data: Streetscape,
  observed?: (position: ReturnType<typeof sampleBird>, crow: boolean) => void,
) {
  const floor = (x: number, y: number) => ground(data.ground, x, y);
  const skeleton = rig(C, frame);
  const shader = animalLight(C);
  const light = new C.Cartesian3();
  const slots: Slot[] = [];
  const active = new Map<number, ReturnType<typeof bird>>();
  const failed = new Set<boolean>();
  let sites: ReturnType<typeof habitats> | undefined;
  let requested = false;
  let last = -1,
    replay = -1,
    selected = -1;

  function discard(slot: Slot) {
    if (slot.model && !scene.isDestroyed()) scene.primitives.remove(slot.model);
    const i = slots.indexOf(slot);
    if (i >= 0) slots.splice(i, 1);
  }
  signal.addEventListener(
    "abort",
    () => {
      for (const slot of [...slots]) discard(slot);
      active.clear();
      sites = undefined;
      shader.destroy();
    },
    { once: true },
  );

  async function index() {
    requested = true;
    try {
      const res = await fetch(asset("/atlas/bird-sites.json"), { signal });
      if (!res.ok) return;
      const raw: unknown = await res.json();
      if (!signal.aborted) sites = habitats(raw, floor);
    } catch {
      // No unvalidated fallback positions on unrecognised district releases.
      sites = undefined;
    }
  }

  async function load(slot: Slot) {
    try {
      const model = await C.Model.fromGltfAsync({
        url: slot.crow
          ? asset("/atlas/bird-crow.glb")
          : asset("/atlas/bird-pigeon.glb"),
        upAxis: C.Axis.Z,
        forwardAxis: C.Axis.X,
        shadows: C.ShadowMode.ENABLED,
        customShader: shader,
        allowPicking: false,
      });
      if (signal.aborted || scene.isDestroyed() || !slots.includes(slot)) {
        model.destroy();
        return;
      }
      oneSolve(model);
      model.show = false;
      slot.model = scene.primitives.add(model);
    } catch {
      failed.add(slot.crow);
      discard(slot);
    }
  }

  function acquire(crow: boolean, owner: number) {
    let slot =
      slots.find((s) => s.crow === crow && !s.wanted && s.owner === owner) ??
      slots.find((s) => s.crow === crow && !s.wanted);
    if (!slot) {
      if (failed.has(crow)) return;
      slot = { crow, owner, updated: -1, wanted: true };
      slots.push(slot);
      void load(slot);
    }
    if (slot.owner !== owner) slot.updated = -1;
    slot.owner = owner;
    slot.wanted = true;
    return slot;
  }

  function draw(q: ReturnType<typeof bird>, view: Frame, t: number) {
    const { id, crow, scale } = q.site;
    const s = sampleBird(q, t);
    const eye = view.camera ?? view;
    const dx = s.x - eye.x,
      dy = s.y - eye.y;
    const d = Math.hypot(dx, dy, view.height);
    const yaw = (view.heading * Math.PI) / 180;
    if (view.walk && d > 4 && dx * Math.sin(yaw) + dy * Math.cos(yaw) < -1)
      return 0;
    const slot = acquire(crow, id);
    if (!slot) return 0;
    const body = slot.model;
    if (!body?.ready) return 0;
    const interval = d < 13 ? 0 : q.flight ? 1 / 30 : d < 23 ? 1 / 15 : 1 / 8;
    if (!body.show || t - slot.updated >= interval || t < slot.updated) {
      slot.updated = t;
      skeleton.place(body, s.x, s.y, s.z, s.yaw, scale);
      body.lightColor = light;
      animate(skeleton, body, q, s, t);
      body.show = true;
    }
    observed?.(s, crow);
    return 1;
  }

  function focus(
    view: Frame,
    t: number,
    day: number,
    actors: readonly Rider[],
  ) {
    if (!sites) return;
    const nearest = shortlist(sites, view, day).filter((site) =>
      availablePerch(site, actors),
    );
    for (const id of active.keys())
      if (!nearest.some((q) => q.id === id)) active.delete(id);
    for (const site of nearest)
      if (!active.has(site.id)) active.set(site.id, bird(site, t, view.rain));
    selected = t;
  }

  return (actors: readonly Rider[], view: Frame, t: number, day: number) => {
    if (signal.aborted) return 0;
    if (!requested && view.height < 48 && day > 0.07 && view.density)
      void index();
    if (!sites) return 0;
    if (view.replay !== replay || t < last) {
      active.clear();
      replay = view.replay;
      selected = -1;
    }
    if (t - selected > 0.18 || view.height > 45 || day <= 0.07 || !view.density)
      focus(view, t, day, actors);
    last = t;
    for (const slot of slots) slot.wanted = false;
    const intensity = 0.61 + day * 2.06;
    C.Cartesian3.fromElements(intensity, intensity, intensity, light);
    shader.setUniform("u_fill", 0.019 + 0.19 * day);
    let visible = 0;
    for (const q of active.values()) {
      moveBird(q, t, view, actors, view.rain);
      visible += draw(q, view, t);
    }
    for (const slot of slots)
      if (!slot.wanted && slot.model) slot.model.show = false;
    return visible;
  };
}
