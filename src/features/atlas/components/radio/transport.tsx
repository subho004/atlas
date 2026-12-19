import { SkipBack, Pause, Play, SkipForward } from "lucide-react";
import { active, type Receiver, type RadioState } from "../../radio/receiver";

type TransportProps = { radio: Receiver; state: RadioState; mini?: boolean };
export function Transport({ radio, state, mini }: TransportProps) {
  const playing = active(state.status);
  const Icon = playing ? Pause : Play;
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
        onClick={() => radio.step(-1)}
      >
        <SkipBack size={15} fill="currentColor" />
      </button>
      <button
        disabled={!state.current}
        aria-label={playing ? "Pause radio" : "Play radio"}
        title="Play or pause (K)"
        className={
          mini
            ? "tool text-sun"
            : "tool size-10 rounded-full bg-sun text-ink hover:bg-sun/90 hover:text-ink"
        }
        onClick={radio.toggle}
      >
        <Icon size={mini ? 16 : 18} fill="currentColor" />
      </button>
      <button
        aria-label="Next station"
        title="Next station (])"
        className="tool"
        onClick={() => radio.step(1)}
      >
        <SkipForward size={15} fill="currentColor" />
      </button>
    </div>
  );
}
