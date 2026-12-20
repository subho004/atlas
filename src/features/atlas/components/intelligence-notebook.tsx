import { useState } from "react";
import { IntelligenceObservation } from "./intelligence-observation";
import {
  capacity,
  comparisonView,
  identity,
  readNotes,
  recordSample,
  writeNotes,
} from "../field-notes";
import {
  cell,
  intel,
  layers,
  reading,
  useIntel,
  type Grid,
} from "../intelligence";
import { useMissions } from "../missions/engine";
import { useAtlas, patch } from "../store";
import { regions } from "./geography";

const anchors = regions.flatMap((r) => r.areas);
function capture(grid: Grid, layer: number, x: number, y: number) {
  const { now, heading, altitude } = useAtlas.getState();
  const distance = (a: (typeof anchors)[number]) =>
    Math.hypot(a[2] - x, a[3] - y);
  const [anchor] = anchors.reduce((a, b) =>
    distance(a) <= distance(b) ? a : b,
  );
  return recordSample(grid, layer, { x, y, now, heading, altitude, anchor });
}

export function IntelligenceNotebook({ grid }: { grid: Grid }) {
  const [book, setBook] = useState(readNotes);
  const [index, select] = useState(0);
  const [error, report] = useState("");
  const layer = useIntel((s) => s.layer);
  const probe = useIntel((s) => s.probe);
  const mission = useMissions((s) => s.active);
  const fly = useAtlas(
    (s) => !s.walk && !s.switching && !s.ride?.riding && !!s.nav,
  );
  if (!book)
    return (
      <p role="alert">
        Notebook unavailable. Check browser storage. Existing observations are
        untouched.
      </p>
    );
  const { items } = book;
  const note = items[index];
  const savedLayer = note
    ? layers.findIndex(([name]) => name === note.name)
    : -1;
  const canSave =
    probe && reading(grid, cell(probe.x, probe.y), layer) !== undefined;
  function update(action: "save" | "remove") {
    if (!book || (action === "save" && !probe)) return;
    try {
      const next =
        action === "save" && probe
          ? [capture(grid, layer, probe.x, probe.y), ...items]
          : items.filter((item) => item !== note);
      setBook(writeNotes(book, next));
      select(0);
      report("");
    } catch (e) {
      report(e instanceof Error ? e.message : "Could not update notebook.");
    }
  }
  function revisit() {
    const { nav, walk, switching, ride } = useAtlas.getState();
    if (
      !nav ||
      walk ||
      switching ||
      ride?.riding ||
      useMissions.getState().active ||
      savedLayer < 0
    )
      return;
    patch({ selectedPlace: undefined, selection: "" });
    intel({
      layer: savedLayer,
      minimum: 1,
      probe: {
        x: note.x,
        y: note.y,
        coverage: "Click the surface again for building details.",
      },
    });
    nav.scenic(comparisonView(note));
  }
  return (
    <section
      aria-label="Field notebook"
      className="grid min-w-0 grid-cols-1 gap-1.5 border-t border-white/15 pt-2"
    >
      <div className="flex flex-wrap items-center justify-between">
        <strong>
          Field notebook · {items.length}/{capacity}
        </strong>
        {canSave && (
          <button className="tool px-2 text-sun" onClick={() => update("save")}>
            Save observation
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!note ? (
        <span className="text-mist">
          Save inspected map readings in this browser.
        </span>
      ) : (
        <>
          <select
            aria-label="Saved observation"
            className="field w-full min-w-0"
            value={index}
            onChange={(e) => {
              select(Number(e.target.value));
              report("");
            }}
          >
            {items.map((item, i) => (
              <option key={identity(item)} value={i}>
                {i + 1} · {item.anchor} · {item.name} ·{" "}
                {item.scene.replace("T", " ")}
              </option>
            ))}
          </select>
          <IntelligenceObservation
            key={identity(note)}
            note={note}
            grid={grid}
            layer={savedLayer}
          />
          <div className="flex justify-between">
            <button
              className="tool px-2 text-sun"
              disabled={!fly || !!mission || savedLayer < 0}
              onClick={revisit}
            >
              Revisit
            </button>
            <button className="tool px-2" onClick={() => update("remove")}>
              Remove
            </button>
          </div>
          <span className="text-mist">
            {mission
              ? "Finish your mission to revisit."
              : !fly
                ? "Switch to Fly to revisit."
                : "Revisit centres the cell and keeps scene time."}
          </span>
        </>
      )}
    </section>
  );
}
