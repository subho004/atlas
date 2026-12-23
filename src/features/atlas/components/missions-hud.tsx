import { Pickup } from "./pickup";
import { ArrowUp, Check, Flag, Lightbulb, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { MissionTravel } from "./mission-travel";
import { MissionTimer } from "./mission-timer";
import { isCustom, registry } from "../missions/session";
import {
  clearNotice,
  dismissSuggestion,
  startMission,
  useMissions,
} from "../missions/engine";
import { patch, useAtlasFields, useAtlas } from "../store";

export function MissionsHud() {
  const state = useMissions();
  const { active, step, suggestion, notice } = state;
  const {
    x,
    y,
    heading,
    status,
    panel,
    ride,
    selectedPlace,
    immersion,
    walk,
    switching,
  } = useAtlasFields(
    "x",
    "y",
    "heading",
    "status",
    "panel",
    "ride",
    "selectedPlace",
    "immersion",
    "walk",
    "switching",
  );
  useEffect(() => {
    if (!suggestion || active) return;
    const origin = useAtlas.getState();
    return useAtlas.subscribe((position) => {
      if (
        Math.hypot(position.x - origin.x, position.y - origin.y) >= 5 &&
        useMissions.getState().suggestion === suggestion
      )
        dismissSuggestion();
    });
  }, [active, suggestion]);
  const [hint, setHint] = useState("");
  const mission = registry.get(active ?? suggestion ?? "");
  const objective = mission?.steps[step];
  const target = objective?.target;
  const camera = objective?.any.some((r) => r.event === "camera");
  const pendingCamera = camera && (switching || ride?.riding);
  const distance = target && Math.hypot(target.x - x, target.y - y);
  const key = mission?.id + "-" + step;
  const travel = objective?.any.find(
    (r) =>
      r.min && ["walk", "listen", "journey", "rideDistance"].includes(r.event),
  );
  const metres =
    travel?.event === "journey" || travel?.event === "rideDistance"
      ? state.rideMetres
      : state.metres;
  const open = () => patch({ panel: "Missions" });
  useEffect(() => {
    if (!notice || panel || status) return;
    const t = setTimeout(clearNotice, 5500);
    return () => clearTimeout(t);
  }, [notice, panel, status]);
  if (panel || status || !state.ready || (!notice && !mission)) return null;
  return (
    <div
      data-busy={Boolean(selectedPlace)}
      data-swim={immersion > 0}
      data-riding={walk}
      data-mission-active={active}
      data-objective-ready={!!active && !state.verifying && !pendingCamera}
      className="pointer-events-auto absolute top-32 left-1/2 w-max max-w-[calc(100%-7rem)] -translate-x-1/2 surface text-xs max-lg:group-has-[[data-radio-open]]/world:hidden max-lg:data-[busy=true]:hidden max-sm:group-has-[[data-active=true]]/world:top-60 max-sm:data-[riding=true]:top-46 sm:top-14 sm:max-w-64 sm:data-[swim=true]:top-26 sm:max-lg:group-has-[[data-active=true]]/world:top-30 sm:max-lg:data-[riding=true]:top-30 lg:max-w-80 [@media(max-height:480px)]:hidden"
    >
      {notice ? (
        <div className="flex items-center p-1">
          <button onClick={open} className="tool gap-2 px-2 text-left text-sun">
            <Check size={16} />
            <span aria-live="polite">{notice}</span>
          </button>
          <button
            className="tool"
            aria-label="Dismiss notification"
            onClick={() => clearNotice()}
          >
            <X size={14} />
          </button>
        </div>
      ) : mission && !active ? (
        <div className="flex flex-wrap items-center justify-center gap-1 p-1">
          <button className="tool min-w-0 flex-1 px-2 text-left" onClick={open}>
            <Sparkles size={15} className="text-sun" />
            {mission.title}
          </button>
          <button
            aria-label={`Start ${mission.title}`}
            className="tool bg-sun px-2 text-ink hover:bg-snow hover:text-ink"
            onClick={() => startMission(mission.id)}
          >
            Start
          </button>
          <button
            className="tool"
            aria-label="Dismiss suggestion"
            onClick={() => dismissSuggestion()}
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        mission &&
        objective && (
          <div className="p-2.5">
            <div className="flex items-center gap-2">
              <button
                className="flex min-h-8 flex-1 flex-col justify-center gap-1 text-left"
                onClick={open}
              >
                <span className="flex items-center gap-1.5 font-medium text-sun">
                  <Flag size={13} />
                  {mission.title} · {step + 1}/{mission.steps.length}
                </span>
                <span aria-live="polite">
                  {objective.optional && "Optional · "}
                  {pendingCamera
                    ? ride?.riding
                      ? "Exit the vehicle to switch perspective"
                      : "Waiting for camera…"
                    : objective.text}
                </span>
              </button>
              {objective.hint && (
                <button
                  className="tool"
                  aria-label="Mission hint"
                  aria-pressed={hint === key}
                  onClick={() => setHint(hint === key ? "" : key)}
                >
                  <Lightbulb size={16} />
                </button>
              )}
            </div>
            {objective.any.some((rule) => rule.event === "pickup") && (
              <Pickup />
            )}
            {state.travel && state.travel !== "Visits only" && (
              <p className="text-mist">This run · {state.travel}</p>
            )}
            {state.deadline && <MissionTimer deadline={state.deadline} />}
            {state.verifying ? (
              <p>Checking saved places…</p>
            ) : (
              target &&
              isCustom(mission.id) &&
              (objective.any.some((r) => r.event === "visit") ||
                (distance ?? 0) > target.radius) &&
              !ride?.riding && <MissionTravel key={key} target={target} />
            )}
            {travel?.min && (
              <p className="mt-1.5 text-mist tabular-nums">
                {Math.floor(metres)} / {travel.min} m
              </p>
            )}
            {!travel?.min && ride?.riding && state.rideMetres > 0 && (
              <p className="mt-1 text-mist tabular-nums">
                {Math.floor(state.rideMetres)} m on board
              </p>
            )}
            {target && distance !== undefined && (
              <p className="mt-1.5 flex items-center gap-1 text-mist tabular-nums">
                <ArrowUp
                  size={14}
                  className="text-sun"
                  style={{
                    transform: `rotate(${(Math.atan2(target.x - x, target.y - y) * 180) / Math.PI - heading}deg)`,
                  }}
                />
                {target.name} · {Math.round(distance)} m
              </p>
            )}
            {hint === key && objective.hint && (
              <p className="mt-2 border-t border-white/15 pt-2 leading-relaxed text-mist">
                {objective.hint}
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}
