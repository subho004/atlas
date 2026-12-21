import { useEffect, useRef, useState } from "react";
import { clampNorth, inDistrict } from "../coverage";
import { useMissions } from "../missions/engine";
import type { Step } from "../missions/types";
import { patch, switchMode, useAtlas } from "../store";

type MissionTravelProps = { target: NonNullable<Step["target"]> };

export function MissionTravel({ target }: MissionTravelProps) {
  const request = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => request.current?.abort(), []);

  async function go() {
    const { nav, switching, ride } = useAtlas.getState();
    if (!nav || switching || ride?.riding || pending) return;
    const run = useMissions.getState();
    const { signal } = (request.current = new AbortController());
    const { x, y } = target;
    const current = () => {
      const world = useAtlas.getState();
      const mission = useMissions.getState();
      return (
        !signal.aborted &&
        nav === world.nav &&
        !world.panel &&
        !world.switching &&
        !world.ride?.riding &&
        mission.active === run.active &&
        mission.step === run.step
      );
    };
    setError("");
    setPending(true);
    try {
      if (!inDistrict(x, y)) {
        await nav.destination?.prepare(x, y, signal);
        if (!current()) return;
        if (useAtlas.getState().walk) await switchMode(false);
      }
      if (!current()) return;
      if (useAtlas.getState().walk) {
        const landing = nav.go(x, y, 0);
        // Some pins sit in lakes or large footprints. A legal pavement
        // landing can be well outside the requested visit.
        if (Math.hypot(landing.x - x, landing.y - y) > target.radius) {
          await switchMode(false);
          if (!current()) return;
          if (useAtlas.getState().walk) throw Error("No suitable pavement");
        }
      }
      if (!useAtlas.getState().walk)
        nav.scenic({
          x,
          y: clampNorth(y - 25),
          altitude: 60,
          heading: 0,
          pitch: -67,
        });
      patch({ selectedPlace: undefined, selection: "" });
    } catch {
      if (current()) setError("Cannot reach this stop. Try Fly or retry.");
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-2">
        <button className="tool px-2 text-sun" onClick={go} disabled={pending}>
          {pending ? "Loading terrain…" : "Go to stop"}
        </button>
        <span className="text-mist">Assisted travel</span>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
