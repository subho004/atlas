import { broadcastControls } from "./fm-sources";
import {
  SkipBack,
  Pause,
  Play,
  SkipForward,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { active, type Receiver, type RadioState } from "../../radio/receiver";

type TransportProps = {
  radio: Receiver;
  state: RadioState;
  mini?: boolean;
  filtered?: boolean;
};
export function Transport({ radio, state, mini, filtered }: TransportProps) {
  const controls = filtered ? broadcastControls(radio) : undefined;
  const step = controls?.step ?? radio.step;
  const playing = active(state.status);
  const Icon = playing ? Pause : Play;
  const Back = mini ? SkipBack : ChevronLeft;
  const Ahead = mini ? SkipForward : ChevronRight;
  return (
    <div
      className={
        mini ? "flex items-center" : "flex items-center justify-center gap-4"
      }
    >
      <button
        aria-label="Previous station"
        title="Previous station ([)"
        className="tool"
        disabled={controls?.empty}
        onClick={() => step(-1)}
      >
        <Back size={15} />
        {!mini && "Station"}
      </button>
      <button
        disabled={!state.current || controls?.disabled}
        aria-label={playing ? "Pause radio" : "Play radio"}
        title="Play or pause (K)"
        className={
          mini
            ? "tool text-sun"
            : "tool size-10 rounded-full bg-sun text-ink hover:bg-sun/90 hover:text-ink"
        }
        onClick={controls?.toggle ?? radio.toggle}
      >
        <Icon size={mini ? 16 : 18} fill="currentColor" />
      </button>
      <button
        aria-label="Next station"
        title="Next station (])"
        className="tool"
        disabled={controls?.empty}
        onClick={() => step(1)}
      >
        {!mini && "Station"}
        <Ahead size={15} />
      </button>
    </div>
  );
}
