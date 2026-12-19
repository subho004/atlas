import { levels } from "../engine/navigation/lift";
import { useEffect } from "react";
import { patch, useAtlas, switchMode } from "../store";

export function useShortcuts() {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const s = useAtlas.getState();
      if (s.status || s.panel || e.metaKey || e.ctrlKey || e.altKey || e.repeat)
        return;
      if (
        e.target instanceof Element &&
        e.target.closest("input,select,textarea,dialog,[contenteditable]")
      )
        return;
      const key = e.key.toLowerCase();
      if (key === "v") void switchMode(!s.walk);
      else if (key === "j" && s.walk && s.ride) {
        if (s.ride.riding) s.ride.exit();
        else s.ride.enter();
      } else if (key === "b") patch({ thirdPerson: !s.thirdPerson });
      else if (!s.walk && key === "g") s.nav?.drop();
      else if (!s.walk && /^[1-4]$/.test(key))
        s.nav?.level(levels[Number(key) - 1]);
      else if (key === "h") patch({ hidden: !s.hidden });
      else if (key === "r" && !s.ride?.riding) {
        s.nav?.go(0, 0);
        patch({ selectedPlace: undefined, selection: "" });
      } else {
        const panel =
          key === "n"
            ? "Missions"
            : key === "m"
              ? "Places"
              : key === "p"
                ? "Settings"
                : key === "t"
                  ? "Environment"
                  : key === "?"
                    ? "Controls"
                    : null;
        if (!panel) return;
        if (document.pointerLockElement) document.exitPointerLock();
        patch({ panel, hidden: false });
      }
      e.preventDefault();
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
