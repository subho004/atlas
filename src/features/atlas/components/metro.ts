import { asset } from "@/lib/assets";
import { useEffect, useState } from "react";
import { z } from "zod";
import type { SearchPlace } from "../search/contracts";
import { inCoverage } from "../coverage";

export const lines = { Purple: "#dc9cff", Green: "#38df99", Yellow: "#ffdd54" };
const line = z.enum(["Purple", "Green", "Yellow"]);
const mapped = z.object({ x: z.number(), y: z.number(), source: z.string() });
export const metroSchema = z.object({
  stations: z.array(
    mapped.extend({
      code: z.string(),
      name: z.string(),
      placeId: z.string(),
      lines: z.array(line),
      entrances: z.array(mapped.extend({ ref: z.string() })),
    }),
  ),
  routes: z.array(
    z.object({
      source: z.string(),
      line,
      points: z.array(z.tuple([z.number(), z.number()])).min(2),
    }),
  ),
});
export type MapData = z.infer<typeof metroSchema>;
type Station = MapData["stations"][number];
let loading: Promise<MapData> | undefined;
async function readMetro() {
  const res = await fetch(asset("/atlas/metro-stations.json"), {
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error("Station map unavailable");
  return metroSchema.parse(await res.json());
}
export function useMetro(enabled: boolean) {
  const [map, setMap] = useState<MapData>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    loading ??= readMetro();
    const request = loading;
    void request
      .then((data) => {
        if (current) setMap(data);
      })
      .catch(() => {
        if (loading === request) loading = undefined;
      });
    return () => {
      current = false;
    };
  }, [enabled]);
  return enabled ? map : undefined;
}
export function metroPlace(
  station: Station,
  origin: { x: number; y: number },
  door?: Station["entrances"][number],
): SearchPlace {
  const { x, y, source } = door ?? station;
  return {
    x,
    y,
    id: door ? door.source : station.placeId,
    name:
      station.name +
      (door
        ? door.ref
          ? " · Entrance " + door.ref
          : " · Unlabelled entrance"
        : " Metro Station"),
    category: door ? "metro_entrance" : "metro_station",
    address: station.lines.join(" + ") + " Line",
    locality: "Bengaluru",
    aliases: [],
    sources: ["OpenStreetMap/" + source],
    inScene: inCoverage(x, y),
    distance: Math.hypot(origin.x - x, origin.y - y),
    score: 0,
    reason: "Metro map",
  };
}
