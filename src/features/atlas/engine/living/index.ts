import { asset } from "@/lib/assets";
import type { Shop } from "../shopfronts";
import { activitySummary } from "./outings";
import { streetRegions } from "./regions";
import type { Streetscape } from "./skyline";
import { isAnimal } from "./animals";
import type { Deck } from "../navigation/viaduct";
import type { CustomShader, Matrix4, Scene } from "cesium";
import type { Library } from "../environment";
import { prepareNetwork } from "./network";
import { renderer } from "./render";
import { simulation } from "./simulation";
import type { Frame, Point, Counts } from "./types";
import { metro } from "./metro";

export function cityLife(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  data: Streetscape & { fixtures: number[][] },
  signal: AbortSignal,
  deck: Deck,
  shader: CustomShader,
  panels: readonly Shop[],
) {
  const draw = renderer(C, scene, frame, signal, data, shader, panels);
  const trains = metro(C, scene, frame, signal, deck);
  let sim: ReturnType<typeof simulation> | undefined;
  let home: typeof sim;
  const regions = streetRegions(signal);
  let summary: Counts = {
    people: 0,
    motors: 0,
    near: 0,
    crossings: 0,
    queued: 0,
    atSignal: 0,
    pool: 0,
    phase: "Preparing streets",
    district: "",
    tickMs: 0,
    drawMs: 0,
    loaded: false,
  };
  async function init() {
    const response = await fetch(asset("/atlas/life.json"), { signal });
    if (!response.ok) throw Error("Street network unavailable");
    const input: unknown = await response.json();
    if (!signal.aborted)
      home = simulation(
        await prepareNetwork(input, signal),
        data.fixtures,
        panels,
      );
  }
  void init().catch((error: unknown) => {
    if (signal.aborted) return;
    summary = { ...summary, phase: "Street activity unavailable" };
    console.warn("Atlas could not prepare local paths", error);
  });
  let last = 0.4,
    tickCost = 0,
    drawCost = 0,
    drawCount = 0,
    tickCount = 0;
  function advance(elapsed: number, view: Frame) {
    const start = performance.now();
    sim = regions.current(view, elapsed, home);
    if (!sim) return;
    const traffic = sim.advance(view, elapsed);
    if (traffic.steps) {
      tickCost += performance.now() - start;
      tickCount += traffic.steps;
    }
    last += elapsed;
    return traffic;
  }
  function render(
    traffic: ReturnType<typeof advance>,
    view: Frame,
    day: number,
  ) {
    trains(view, day);
    if (!traffic || !sim) {
      if (summary.loaded) {
        draw([], 0, view, 0, day);
        summary = {
          ...summary,
          loaded: false,
          people: 0,
          motors: 0,
          crossings: 0,
          queued: 0,
          atSignal: 0,
          near: 0,
          pool: 0,
          district: "",
          phase: "Preparing streets",
        };
      }
      if (regions.failed() && summary.phase !== "Street activity unavailable")
        summary = { ...summary, phase: "Street activity unavailable" };
      return;
    }
    const { actors, plan, alpha, seconds, pool } = traffic;
    const start = performance.now();
    const near = draw(
      actors,
      alpha,
      view,
      seconds,
      day,
      traffic.flow?.vehicles,
    );
    drawCost += performance.now() - start;
    drawCount++;
    if (last > 0.35 || !summary.loaded) {
      let animals = 0,
        motors = 0,
        crossings = 0,
        queued = 0,
        atSignal = 0;
      for (const a of actors) {
        if (isAnimal(a.kind)) animals++;
        if (a.motor) {
          motors++;
          if (!a.exit && !a.pause && a.waiting > 0.5) {
            queued++;
            if (Number.isFinite(a.redGap)) atSignal++;
          }
        }
        if (a.edge.kind === 2) crossings++;
      }
      summary = {
        people: traffic.flow?.people ?? actors.length - motors - animals,
        motors: traffic.flow?.motors ?? motors,
        near,
        activities: view.walk ? activitySummary(actors, view) : undefined,
        crossings,
        queued,
        atSignal,
        phase: traffic.flow ? plan.name + " · Estimated" : plan.name,
        district: sim.district(view),
        pool,
        drawMs: drawCost / drawCount,
        tickMs: tickCount ? tickCost / tickCount : 0,
        loaded: true,
      };
      drawCost = drawCount = 0;
      last = tickCount = tickCost = 0;
    }
  }
  return {
    advance,
    render,
    blocks: (a: Point, b: Point) => sim?.blocks(a, b) ?? false,
    stats: () => summary,
  };
}
