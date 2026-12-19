import { useState } from "react";
import { Flag, LockKeyhole, Medal } from "lucide-react";
import { missions } from "../missions/catalogue";
import { isUnlocked, points, useMissions } from "../missions/engine";
import { features } from "../missions/types";
import { MissionsCard } from "./missions-card";
import { MissionsProfile } from "./missions-profile";

export function Missions() {
  const [profile, setProfile] = useState(false);
  const [category, setCategory] = useState("");
  const state = useMissions();
  const { completed, unavailable, active, suggestion } = state;
  const available = missions.filter(
    (m) => !m.requires.some((f) => unavailable.includes(f)),
  );
  const pinned = available.find((m) => m.id === (active ?? suggestion));
  const remaining = available.filter(
    (m) => m !== pinned && !completed.includes(m.id),
  );
  const unlocked = remaining.filter((m) => isUnlocked(m, state));
  const hidden = remaining.length - unlocked.length;
  const done = missions.filter((m) => completed.includes(m.id) && m !== pinned);
  const total = Object.keys(features).length;
  const categories = Array.from(new Set(unlocked.map((m) => m.category)));
  const filter = unlocked.length > 5 && categories.length > 1;
  const shown =
    filter && categories.includes(category)
      ? unlocked.filter((m) => m.category === category)
      : unlocked;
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
          aria-pressed={!profile}
          onClick={() => setProfile(false)}
        >
          <Flag size={14} />
          Missions list
        </button>
        <button
          className="tool flex-1"
          aria-pressed={profile}
          onClick={() => setProfile(true)}
        >
          <Medal size={15} />
          Discovery profile
        </button>
      </div>
      {profile ? (
        <MissionsProfile />
      ) : (
        <>
          {pinned && <MissionsCard key={pinned.id} mission={pinned} pinned />}
          {unlocked.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">
                  Available{" "}
                  <span className="text-xs font-normal text-mist">
                    · {shown.length}
                  </span>
                </h3>
                {filter && (
                  <select
                    aria-label="Mission category"
                    className="field text-xs"
                    value={categories.includes(category) ? category : ""}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="divide-y divide-white/10">
                {shown.map((m) => (
                  <MissionsCard key={m.id} mission={m} />
                ))}
              </div>
            </section>
          )}
          {hidden > 0 && (
            <p className="flex items-start gap-2 text-xs leading-relaxed text-mist">
              <LockKeyhole className="mt-0.5" size={14} />
              {hidden} more to unlock. Finish a mission or try a new feature as
              you explore.
            </p>
          )}
          {done.length > 0 && (
            <section>
              <h3 className="font-semibold">Completed · {done.length}</h3>
              <div className="divide-y divide-white/10">
                {done.map((m) => (
                  <MissionsCard key={m.id} mission={m} />
                ))}
              </div>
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
