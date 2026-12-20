import { registry } from "../missions/session";
import { Check, Medal } from "lucide-react";
import { missions } from "../missions/catalogue";
import { useMissions } from "../missions/engine";
import { features } from "../missions/types";

export function MissionsProfile() {
  const state = useMissions();
  const done = missions
    .filter((m) => state.completed.includes(m.id))
    .sort(
      (a, b) => state.completed.indexOf(b.id) - state.completed.indexOf(a.id),
    );
  const categories = Array.from(new Set(missions.map((m) => m.category)));
  return (
    <>
      <section className="grid grid-cols-3 gap-1 text-center text-xs text-mist">
        {[
          ["Missions", done.length],
          ["Locations", state.locations.length],
          ["Categories", new Set(done.map((m) => m.category)).size],
        ].map(([label, value]) => (
          <p key={label} className="rounded-lg bg-white/5 px-1 py-3">
            <strong className="block text-xl text-snow tabular-nums">
              {value}
            </strong>
            {label}
          </p>
        ))}
      </section>
      {state.history.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-medium text-sun">
            Recent mission history
          </summary>
          <ol className="mt-2 grid gap-2">
            {state.history.map((entry, i) => (
              <li
                key={
                  state.history.length - i + "-" + entry.id + "-" + entry.action
                }
                className="flex justify-between gap-2"
              >
                <span>{registry.get(entry.id)?.title}</span>
                <span className="text-right text-mist">
                  {entry.action}
                  {entry.travel && " · " + entry.travel}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}
      <section>
        <h3 className="mb-2 font-semibold">Badges earned · newest first</h3>
        {done.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {done.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-1.5 rounded-full bg-sun/10 px-2.5 py-1.5 text-xs text-sun"
              >
                <Medal size={14} />
                {m.badge}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-mist">
            Complete a mission to earn your first badge.
          </p>
        )}
      </section>
      <section>
        <h3 className="mb-2 font-semibold">Feature discovery</h3>
        <ul className="grid grid-cols-2 gap-2 text-xs">
          {Object.entries(features).map(([id, name]) => {
            const seen = state.features.includes(id);
            return (
              <li key={id} className="flex items-center gap-2 text-mist">
                {seen ? (
                  <Check
                    aria-label="Discovered"
                    size={16}
                    className="text-sun"
                  />
                ) : (
                  <span className="size-4 rounded-full border border-white/20" />
                )}
                {name}
                {state.unavailable.includes(id) && " (unavailable)"}
              </li>
            );
          })}
        </ul>
      </section>
      <section>
        <h3 className="font-semibold">Mission categories</h3>
        {categories.map((category) => {
          const total = missions.filter((m) => m.category === category).length;
          const count = done.filter((m) => m.category === category).length;
          return (
            <div
              key={category}
              className="mt-2 flex items-center gap-2 text-xs"
            >
              <span className="mr-auto">{category}</span>
              {total === count && <Check size={14} className="text-sun" />}
              <span className="text-mist tabular-nums">
                {count} / {total}
              </span>
            </div>
          );
        })}
      </section>
      <p className="text-xs text-mist">
        This tab only. Start a fresh session to explore again.
      </p>
    </>
  );
}
