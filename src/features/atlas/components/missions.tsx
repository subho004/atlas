import { MyMissions } from "./my-missions";
import { isCustom } from "../missions/session";
import { MissionBrowser } from "./mission-browser";
import { useState } from "react";
import { Flag, LockKeyhole, Medal } from "lucide-react";
import { missions } from "../missions/catalogue";
import { isUnlocked, points, useMissions } from "../missions/engine";
import { features } from "../missions/types";
import { MissionsCard } from "./missions-card";
import { MissionsProfile } from "./missions-profile";

type MissionsProps = { initialTab?: "mine" | "profile" };
export function Missions({ initialTab }: MissionsProps) {
  const [tab, setTab] = useState(
    () =>
      initialTab ??
      (isCustom(useMissions.getState().active ?? "") ? "mine" : "list"),
  );
  const [recent, setRecent] = useState(3);
  const state = useMissions();
  const { completed, unavailable, active, suggestion } = state;
  const available = missions.filter(
    (m) =>
      !unavailable.includes(m.id) &&
      !m.requires.some((f) => unavailable.includes(f)),
  );
  const pinned = available.find((m) => m.id === (active ?? suggestion));
  const remaining = available.filter(
    (m) => m !== pinned && !completed.includes(m.id),
  );
  const unlocked = remaining.filter((m) => isUnlocked(m, state));
  const hidden = remaining.length - unlocked.length;
  const done = missions
    .filter((m) => completed.includes(m.id) && m !== pinned)
    .sort((a, b) => completed.indexOf(b.id) - completed.indexOf(a.id));
  const total = Object.keys(features).length;
  if (!state.ready) return <p>Preparing missions…</p>;
  return (
    <div className="grid gap-4">
      <div>
        <div className="mb-2 flex justify-between text-xs font-medium">
          <span>
            {state.features.length} of {total} features discovered
          </span>
          <span className="text-sun">{points(state)} pts</span>
        </div>
        <p className="mb-2 text-xs text-mist">
          {completed.filter((id) => !isCustom(id)).length} of {missions.length}{" "}
          missions completed
        </p>
        <progress
          aria-label="Feature discovery"
          className="block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-white/10 accent-sun [&::-webkit-progress-bar]:bg-transparent [&::-webkit-progress-value]:bg-sun"
          value={state.features.length}
          max={total}
        />
      </div>
      <div className="flex rounded-xl bg-white/5 p-1 text-xs">
        <button
          className="tool flex-1"
          aria-pressed={tab === "list"}
          onClick={() => setTab("list")}
        >
          <Flag size={14} />
          Missions list
        </button>
        <button
          className="tool flex-1"
          aria-pressed={tab === "profile"}
          onClick={() => setTab("profile")}
        >
          <Medal size={15} />
          Discovery profile
        </button>
        <button
          className="tool flex-1"
          aria-pressed={tab === "mine"}
          onClick={() => setTab("mine")}
        >
          My missions
        </button>
      </div>
      {tab === "mine" ? (
        <MyMissions />
      ) : tab === "profile" ? (
        <MissionsProfile />
      ) : (
        <>
          {pinned && <MissionsCard key={pinned.id} mission={pinned} pinned />}
          {unlocked.length > 0 && <MissionBrowser pool={unlocked} />}
          {hidden > 0 && (
            <p className="flex items-start gap-2 text-xs leading-relaxed text-mist">
              <LockKeyhole className="mt-0.5" size={14} />
              {hidden} more to unlock. Complete missions to open each stage.
              Some expeditions also require First footsteps.
            </p>
          )}
          {done.length > 0 && (
            <section>
              <h3 className="font-semibold">Completed · {done.length}</h3>
              <div className="divide-y divide-white/10">
                {done.slice(0, recent).map((m) => (
                  <MissionsCard key={m.id} mission={m} />
                ))}
              </div>
              {done.length > recent && (
                <button
                  className="tool px-2 text-xs"
                  onClick={() => setRecent((n) => n + 8)}
                >
                  Show earlier completions
                </button>
              )}
            </section>
          )}
          {!available.length && (
            <p>Explore freely while mission features load.</p>
          )}
          <p className="border-t border-white/10 pt-3 text-xs text-mist">
            Missions are optional. Progress stays in this tab for this session.
          </p>
        </>
      )}
    </div>
  );
}
