import { useMissions } from "../missions/engine";
import { registry } from "../missions/session";

export function MissionsInline() {
  const objective = useMissions(
    (s) => s.notice ?? registry.get(s.active ?? "")?.steps[s.step]?.text,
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
