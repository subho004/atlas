import { useMemo, useState } from "react";
import { inDistrict } from "../coverage";
import type { District } from "../data";
import { nearest } from "../engine/navigation/landing";
import { regions } from "./geography";

const markers = regions.flatMap(({ name, areas }) =>
  areas.map(([area, , x, y, landmark]) => ({
    area,
    region: name,
    landmark,
    x,
    y,
  })),
);
type Marker = (typeof markers)[number];

export function compass(degrees: number) {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    ((Math.round(degrees / 45) % 8) + 8) % 8
  ];
}

export function position(x: number, y: number, previous?: Marker) {
  let best = markers[0],
    d2 = Infinity;
  for (const marker of markers) {
    const n = (marker.x - x) ** 2 + (marker.y - y) ** 2;
    if (n < d2) {
      best = marker;
      d2 = n;
    }
  }
  // Keep a modest dead band on the bisector while walking between landmarks.
  if (
    previous &&
    previous !== best &&
    d2 > 35 ** 2 &&
    Math.hypot(previous.x - x, previous.y - y) < Math.sqrt(d2) + 30
  )
    best = previous;
  const dx = x - best.x,
    dy = y - best.y;
  const metres = Math.hypot(dx, dy);
  const direction = compass((Math.atan2(dx, dy) * 180) / Math.PI);
  const distance =
    metres < 1000
      ? Math.round(metres) + " m"
      : (metres / 1000).toFixed(1) + " km";
  const offset = metres < 15 ? "At" : distance + " " + direction + " of";
  return {
    distant: metres >= 1000,
    bearing: metres < 15 ? "Within 15 m" : distance + " " + direction,
    marker: best,
    offset,
    label:
      metres < 15
        ? best.area
        : metres < 1000
          ? "Near " + best.area
          : distance + " " + direction + " of " + best.area,
  };
}

export function usePosition(x: number, y: number) {
  const [last, setLast] = useState(() => position(x, y).marker);
  const here = useMemo(() => position(x, y, last), [x, y, last]);
  if (here.marker !== last) setLast(here.marker);
  return here;
}

type Roads = District["roads"];
// Only the core ships named road centrelines. Index once per loaded dataset.
const indexes = new WeakMap<Roads, Map<number, Roads>>();
const key = (east: number, north: number) => east * 1024 + north;
function index(roads: Roads) {
  const cells = new Map<number, Roads>();
  for (const road of roads) {
    if (!road.name.trim()) continue;
    const margin = road.width / 2 + 6;
    let west = Infinity,
      south = Infinity,
      east = -Infinity,
      north = -Infinity;
    for (const [x, y] of road.line) {
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, y);
      north = Math.max(north, y);
    }
    for (
      let i = Math.floor((west - margin) / 64);
      i <= Math.floor((east + margin) / 64);
      i++
    )
      for (
        let j = Math.floor((south - margin) / 64);
        j <= Math.floor((north + margin) / 64);
        j++
      ) {
        const id = key(i, j);
        const group = cells.get(id);
        if (group) group.push(road);
        else cells.set(id, [road]);
      }
  }
  indexes.set(roads, cells);
  return cells;
}

export function nearbyStreet(roads: Roads | undefined, x: number, y: number) {
  if (!roads || !inDistrict(x, y)) return;
  const cell = (indexes.get(roads) ?? index(roads)).get(
    key(Math.floor(x / 64), Math.floor(y / 64)),
  );
  if (!cell) return;
  let best = Infinity,
    name;
  const p = { x: 0, y: 0 };
  for (const road of cell) {
    for (let i = 1; i < road.line.length; i++) {
      nearest(x, y, road.line[i - 1], road.line[i], p);
      const distance = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (distance < best && distance <= (road.width / 2 + 6) ** 2) {
        best = distance;
        name = road.name;
      }
    }
  }
  return name;
}
