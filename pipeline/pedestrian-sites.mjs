// Compact ENU anchors from the same pinned releases as search and the metro map.
// Coordinates describe stops / attractions. They are never spawn points.
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const anchors = new Set();
function add(kind, { x, y }) {
  if (!Number.isFinite(x) || !Number.isFinite(y))
    throw Error("Invalid pedestrian anchor");
  anchors.add(JSON.stringify([kind, Math.round(x), Math.round(y)]));
}
const metro = JSON.parse(
  readFileSync("public/atlas/metro-stations.json", "utf8"),
);
for (const station of metro.stations)
  for (const door of station.entrances.length ? station.entrances : [station])
    add(1, door);
for (const line of gunzipSync(readFileSync("data/places.ndjson.gz"))
  .toString()
  .split("\n")) {
  if (!line) continue;
  const p = JSON.parse(line);
  if (p.status?.endsWith("closed")) continue;
  const kind = p.subcategory || p.category;
  if (
    kind === "bus_station" &&
    /bus (stand|stop|station|terminus|terminal)|busstop/i.test(p.name) &&
    !/depot/i.test(p.name)
  )
    add(0, p);
  if (
    p.category === "train_station" &&
    /railway station/i.test(p.name) &&
    !/metro/i.test(p.name)
  )
    add(2, p);
  if (
    ["monument", "museum", "garden", "lake", "religious_landmark"].includes(
      kind,
    )
  )
    add(3, p);
}
writeFileSync(
  "src/features/atlas/engine/living/pedestrian-sites.json",
  "[\n" +
    [...anchors]
      .sort()
      .map((v) => "  " + v.replaceAll(",", ", "))
      .join(",\n") +
    "\n]\n",
);
