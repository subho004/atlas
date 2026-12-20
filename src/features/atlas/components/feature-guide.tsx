import { intel } from "../intelligence";
import { enterLake, patch, switchMode, useAtlas } from "../store";
import type { FeatureAction } from "./feature-catalogue";
import { Features } from "./features";

export function FeatureGuide() {
  const walk = useAtlas((s) => s.walk);
  const ready = useAtlas((s) => Boolean(s.nav) && !s.switching);
  const riding = useAtlas((s) => s.ride?.riding);
  const nearby = useAtlas((s) => s.ride?.available);
  const canRoute = useAtlas((s) => !!s.ride?.routeTo);

  function unavailable(action: FeatureAction) {
    if (action === "Destination")
      return riding && canRoute
        ? undefined
        : "Board a vehicle with route support first.";
    if (action === "Places" && riding)
      return "Exit your ride to explore places.";
    if (!["Walk", "Fly", "Ride", "Swim", "Camera"].includes(action)) return;
    if (!ready) return "Wait for the camera to settle.";
    if (action === "Camera") return;
    if (riding) return "Exit your ride first.";
    if (action === "Ride" && (!walk || !nearby))
      return "Walk close to a car or auto first.";
    if ((action === "Walk" && walk) || (action === "Fly" && !walk))
      return "Current mode";
  }

  function launch(action: FeatureAction) {
    if (unavailable(action)) return;
    switch (action) {
      case "Radio":
      case "FM":
      case "Personal":
        patch({
          panel: null,
          radioOpen: true,
          radioTab: action === "Radio" ? "Stations" : action,
        });
        return;
      case "Intelligence":
        patch({
          panel: null,
          selectedPlace: undefined,
          selection: "",
          radioOpen: false,
        });
        intel({ active: true, fold: false, error: undefined });
        return;
      case "Camera":
        patch((s) => ({ panel: null, thirdPerson: !s.thirdPerson }));
        break;
      case "Walk":
      case "Fly":
        void switchMode(action === "Walk");
        break;
      case "Swim":
        void enterLake();
        break;
      case "Ride":
        patch({ panel: null });
        useAtlas.getState().ride?.enter();
        break;
      default:
        patch({ panel: action === "Destination" ? "Places" : action });
        return;
    }
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLCanvasElement>("main canvas")
        ?.focus({ preventScroll: true }),
    );
  }

  return <Features unavailable={unavailable} onAction={launch} />;
}
