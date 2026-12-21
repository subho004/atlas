import { useEffect, useRef, useState } from "react";
import { LocateFixed } from "lucide-react";
import { markets, manual, nearest } from "../../radio/fm-guide";
import type { Receiver, RadioState } from "../../radio/receiver";
import { coordinates } from "../../data";
import { useAtlas } from "../../store";

type LocationProps = { radio: Receiver; state: RadioState };
export function FmLocation({ radio, state }: LocationProps) {
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const token = useRef(0);
  useEffect(
    () => () => {
      token.current++;
    },
    [],
  );
  const { market, khz } = state.dial;
  function locate() {
    if (!navigator.geolocation) {
      setNote("Location unavailable. Select your city manually.");
      return;
    }
    setPending(true);
    const id = ++token.current;
    setNote("Finding a nearby guide…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (token.current !== id) return;
        const next = nearest(coords.latitude, coords.longitude);
        radio.dial.select(radio.snapshot().dial.khz, next);
        setNote(
          next === manual
            ? "Outside the listed cities. Manual tuning is still available."
            : "Using the nearest guide. Your position was not saved.",
        );
        setPending(false);
      },
      () => {
        if (token.current !== id) return;
        setNote("Location unavailable. Select your city manually.");
        setPending(false);
      },
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 9000 },
    );
  }
  return (
    <div className="grid gap-1.5">
      <div className="flex gap-1">
        <select
          aria-label="FM city"
          value={market.city}
          className="field min-h-9 min-w-0 flex-1"
          disabled={pending}
          onChange={(e) => {
            radio.dial.select(
              khz,
              markets.find((m) => m.city === e.target.value) ?? manual,
            );
            setNote("");
          }}
        >
          {[...markets, manual].map((m) => (
            <option key={m.city}>{m.city}</option>
          ))}
        </select>
        <button
          className="tool bg-white/5 px-2"
          onClick={locate}
          disabled={pending}
          aria-label="Use my location"
        >
          <LocateFixed size={14} />
          Near me
        </button>
      </div>
      {(note || market.city !== "Bengaluru") && (
        <div className="flex items-center justify-between gap-1 text-[11px] text-mist">
          <span aria-live="polite">{note}</span>
          <button
            className="whitespace-nowrap text-sun"
            disabled={pending}
            onClick={() => {
              const { x, y } = useAtlas.getState();
              const [lat, lon] = coordinates(x, y);
              radio.dial.select(khz, nearest(Number(lat), Number(lon)));
              setNote("Using the guide nearest your map position.");
            }}
          >
            Use map
          </button>
        </div>
      )}
    </div>
  );
}
