import { useState } from "react";
import { coordinates } from "../data";
import { summary, type Observation } from "../field-notes";
import {
  cell,
  describe,
  provenance,
  reading,
  type Grid,
} from "../intelligence";

type IntelligenceObservationProps = {
  note: Observation;
  layer: number;
  grid: Grid;
};

export function IntelligenceObservation({
  note,
  layer,
  grid,
}: IntelligenceObservationProps) {
  const [error, report] = useState(false);
  const [busy, setBusy] = useState(false);
  const matches = layer >= 0 && note.source === provenance(layer);
  async function download() {
    report(false);
    setBusy(true);
    try {
      const url = URL.createObjectURL(
        new Blob([await summary(note)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "atlas-reading.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      report(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        Nearest marker · {note.anchor}
        <br />
        {coordinates(note.x, note.y).join("° · ")}°
      </p>
      <p>
        Saved · {note.value}
        <br />
        <span className="text-mist">{note.source}</span>
      </p>
      <p className="text-mist">
        Scene · {note.scene.replace("T", " ")} IST · {Math.round(note.altitude)}{" "}
        m · {Math.round(note.heading)}°
      </p>
      {layer < 0 ? (
        <p>Layer unavailable.</p>
      ) : (
        <>
          {!matches && (
            <p className="text-sun">
              <strong>Source or release changed</strong>
              <br />
              {provenance(layer)}
            </p>
          )}
          <p>
            Current map ·{" "}
            {describe(layer, reading(grid, cell(note.x, note.y), layer))}
          </p>
        </>
      )}
      <div className="flex items-center gap-2">
        <button
          className="tool shrink-0 px-2"
          disabled={busy || !matches}
          onClick={download}
        >
          Export reading
        </button>
        <span className="text-mist">
          {matches
            ? "Omits location and scene time."
            : "Export requires matching source credits."}
        </span>
      </div>
      {error && (
        <p role="alert">
          Could not export with data credits. Retry when online.
        </p>
      )}
    </>
  );
}
