import { useState } from "react";
import {
  Shuffle,
  SkipBack,
  SkipForward,
  History,
  ListMusic,
} from "lucide-react";
import { personal } from "../../radio/catalogue";
import type { Receiver, RadioState } from "../../radio/receiver";

type PlaylistProps = { radio: Receiver; state: RadioState };

export function Playlist({ radio, state }: PlaylistProps) {
  const [view, setView] = useState<"tracks" | "recent">();
  const item = state.current;
  const station =
    item && !personal(item) && !state.onDial && item.kind === "track"
      ? item.station
      : undefined;
  const tracks = station
    ? state.stations.filter((t) => t.station === station && t.kind === "track")
    : [];
  const recent = state.recent.flatMap((id) =>
    state.stations.filter((t) => t.id === id),
  );
  const list = view === "recent" ? recent : tracks;
  const showing = view === "recent" || (view === "tracks" && !!station);
  return (
    <div className="grid gap-1 rounded-xl bg-white/5 px-2 py-1">
      <div className="flex items-center justify-between">
        {station && (
          <>
            <button
              title="Station playlist"
              className="tool px-1 aria-expanded:text-sun"
              aria-label="Station playlist"
              aria-expanded={view === "tracks"}
              onClick={() => setView(view === "tracks" ? undefined : "tracks")}
            >
              <ListMusic size={16} />
              <span className="max-[355px]:hidden pointer-coarse:hidden">
                Tracks
              </span>
              {tracks.length}
            </button>
            <button
              className="tool disabled:opacity-40"
              aria-label="Previous track"
              title="Previous track"
              disabled={tracks.length < 2}
              onClick={() => radio.track(-1)}
            >
              <SkipBack size={15} />
            </button>
            <button
              className="tool disabled:opacity-40"
              aria-label="Next track"
              title="Next track"
              disabled={tracks.length < 2}
              onClick={() => radio.track(1)}
            >
              <SkipForward size={15} />
            </button>
            <button
              className="tool"
              aria-label="Shuffle tracks"
              title="Shuffle tracks"
              aria-pressed={state.shuffle}
              onClick={() => radio.save({ shuffle: !state.shuffle })}
            >
              <Shuffle size={15} />
            </button>
          </>
        )}
        <button
          title="Recently played"
          className="tool px-1 aria-expanded:text-sun"
          aria-label="Recently played"
          aria-expanded={view === "recent"}
          onClick={() => setView(view === "recent" ? undefined : "recent")}
        >
          <History size={15} />
          <span className="hidden sm:inline pointer-coarse:sm:hidden">
            Recent
          </span>
        </button>
      </div>
      {showing && (
        <div className="grid gap-1 border-t border-white/10 py-1">
          <h3 className="font-medium text-sun">
            {view === "recent" ? "Recently played" : station + " playlist"}
          </h3>
          {!list.length && (
            <p className="text-mist">Play a station to start your history.</p>
          )}
          {list.map((track) => (
            <button
              key={track.id}
              aria-label={`Play ${track.title} on ${track.station} by ${track.artist}`}
              className="grid min-h-11 min-w-0 content-center rounded-md px-1 text-left hover:bg-white/5 aria-current:text-sun"
              aria-current={item === track || undefined}
              onClick={() => radio.select(track)}
            >
              <span className="truncate font-medium">{track.title}</span>
              <span className="truncate text-mist">
                {track.station} · {track.artist}
              </span>
            </button>
          ))}
        </div>
      )}
      <label className="flex min-h-8 cursor-pointer items-center gap-2 px-1 text-mist">
        <input
          type="checkbox"
          className="accent-sun"
          checked={state.duringShots}
          onChange={(e) => radio.save({ duringShots: e.currentTarget.checked })}
        />
        Music during camera replays
      </label>
    </div>
  );
}
