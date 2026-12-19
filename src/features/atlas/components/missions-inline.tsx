import { useMissions } from "../missions/engine";
import { missions } from "../missions/catalogue";

export function MissionsInline() {
  const objective = useMissions(
    (s) =>
      s.notice ?? missions.find((m) => m.id === s.active)?.steps[s.step]?.text,
  );
  return objective ? (
    <p
      aria-live="polite"
      className="my-2 border-l-2 border-sun pl-2 text-sun lg:hidden"
    >
      {objective}
    </p>
  ) : null;
}
