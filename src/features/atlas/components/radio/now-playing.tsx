import { CarFront } from "lucide-react";
import { credit, personal, stationId } from "../../radio/catalogue";
import { position, type Receiver, type RadioState } from "../../radio/receiver";
import { useAtlas } from "../../store";
import { StationArt } from "./station-art";

type NowPlayingProps = { state: RadioState; radio: Receiver };
export function NowPlaying({ state, radio }: NowPlayingProps) {
  const { current: a } = state;
  const world = useAtlas();
  const { cabin, distance } = world.ride?.source ? position(world) : noRide;
  if (!a) return <p>No current stations available.</p>;
  const own = personal(a);
  return (
    <div className="grid gap-2">
      <div className="flex items-center gap-3">
        <div className="size-16 shrink-0 overflow-hidden rounded-xl">
          <StationArt id={own ? undefined : stationId(a)} />
        </div>
        <div className="min-w-0">
          <span
            aria-live="polite"
            data-playback={state.status}
            className="text-[10px] font-semibold tracking-widest text-sun uppercase"
          >
            {state.status === "off" ? "Radio off" : state.status}
          </span>
          <p className="truncate text-lg font-semibold tracking-tight">
            {own ? a.title : a.station}
          </p>
          {own ? (
            <p className="text-mist">
              {a.provider === "fm"
                ? "Local USB receiver"
                : (a.provider === "file" ? "Local file" : "Personal stream") +
                  " · Unverified"}
            </p>
          ) : (
            <div className="text-[11px] text-mist">
              <a
                href={a.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                {credit(a)}
              </a>
              {" · "}
              <a
                className="underline underline-offset-2"
                href={a.licenceUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {a.licence}
              </a>
            </div>
          )}
        </div>
      </div>
      {!own && a.attributionRequired && (
        <p className="text-[11px] text-mist">{a.changes}</p>
      )}
      {state.message && (
        <p role="alert" className="text-sun">
          {state.message}
        </p>
      )}
      {(cabin || distance > 0) && (
        <div className="flex items-center gap-2 text-mist">
          <CarFront size={16} />
          {cabin
            ? "In vehicle · Route assist"
            : "Vehicle · " + Math.round(distance) + " m"}
          {!cabin && (
            <button
              onClick={radio.portable}
              className="ml-auto text-sun underline"
            >
              Take radio with me
            </button>
          )}
        </div>
      )}
    </div>
  );
}
const noRide = { distance: 0, cabin: false, pan: 0 };
