import { useEffect, useState } from "react";
import {
  accuracyKey,
  locateRoof,
  roofEvidence,
  heightLabel,
} from "../accuracy";
import { loadWalkCell } from "../engine/navigation/regional-walk";
import { useAtlas } from "../store";
import { useAccuracy } from "./use-accuracy";

type PlaceAccuracyProps = { x: number; y: number; building?: string };

export function PlaceAccuracy({ x, y, building }: PlaceAccuracyProps) {
  const data = useAtlas((s) => s.data);
  const { accuracy, failed } = useAccuracy();
  const key = accuracyKey(x, y);
  const [result, setResult] = useState<{
    x: number;
    y: number;
    roof: ReturnType<typeof locateRoof> | null;
  }>();
  const roof = result?.x === x && result.y === y ? result.roof : undefined;
  useEffect(() => {
    if (!data) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(12000),
    ]);
    const cell =
      key === "hsr"
        ? Promise.resolve(data)
        : loadWalkCell(x, y, data.ground, signal);
    void cell
      .then(({ buildings }) => {
        if (!controller.signal.aborted)
          setResult({ x, y, roof: locateRoof(buildings, x, y) });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ x, y, roof: null });
      });
    return () => controller.abort();
  }, [data, key, x, y]);
  if (!data) return null;
  const { change: edit, flag: origin } =
    roof?.index === undefined
      ? {}
      : roofEvidence(accuracy, key)(roof.index, roof.flag);
  return (
    <section
      aria-label="Building accuracy"
      className="mt-2 rounded-lg bg-white/5 p-2"
    >
      <strong>Building accuracy</strong>
      {!roof ? (
        <p>{roof === null ? "Geometry unavailable" : "Checking footprint…"}</p>
      ) : roof.index === undefined ? (
        <p className="text-heat-mid">
          Pin outside mapped buildings.
          {Number.isFinite(roof.distance) &&
            " Nearest footprint in this tile · " +
              roof.distance.toFixed(1) +
              " m away."}
        </p>
      ) : (
        <p>
          {building && building === roof.id
            ? "Linked building"
            : "Footprint at pin · identity unconfirmed"}{" "}
          · {roof.height} m · {heightLabel(origin)}
        </p>
      )}
      {edit && (
        <p className="text-roof-mid">
          Updated {edit[2]} · OSM {edit[1]}
        </p>
      )}
      {accuracy ? (
        <p className="text-mist">
          Overture {accuracy.sourceDate} · OSM check {accuracy.osmDate}
        </p>
      ) : (
        failed && <p>Update history unavailable</p>
      )}
    </section>
  );
}
