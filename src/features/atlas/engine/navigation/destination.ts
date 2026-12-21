import type { StopCheck } from "../living/stop-clearance";
import { emit } from "../../missions/events";
import { planTrip, reachableStops } from "../living/trip";
import type { Network } from "../living/network";
import type { Rider } from "../living/routing";

type Stop = { x: number; y: number; name: string };
export type Destination = Stop & {
  remaining: number;
  arrived: boolean;
  offset: number;
  line: number[][];
};

function tags(name: string) {
  if (name === "Map pin") return ["map"];
  if (name === "Short ride" || /^Stop [2-4]$/.test(name)) return ["shortcut"];
  return [];
}
export function passengerRoute(exit?: StopCheck) {
  let destination: Destination | undefined;
  let suggested: Stop[] = [];
  let lastProbe = -Infinity;
  function cancel(car?: Rider, explicit = false) {
    if (car) delete car.trip;
    if (explicit && destination && !destination.arrived) emit("routeCancelled");
    destination = undefined;
    suggested = [];
    lastProbe = -Infinity;
  }
  function choose(
    net: Network,
    car: Rider,
    x: number,
    y: number,
    name: string,
  ) {
    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      Math.max(Math.abs(x), Math.abs(y)) > 2048
    )
      return "Choose a stop inside HSR Layout.";
    const trip = planTrip(net, car, { x, y }, exit);
    if (!trip)
      return "No reachable stop nearby. Try a different road or Short ride.";
    return set(trip, x, y, name);
  }
  function set(
    trip: NonNullable<Rider["trip"]>,
    x: number,
    y: number,
    name: string,
  ) {
    const changed =
      destination &&
      !destination.arrived &&
      Math.hypot(destination.x - x, destination.y - y) > 10;
    destination = {
      x,
      y,
      name,
      remaining: trip.total,
      arrived: false,
      offset: trip.gap,
      line: trip.path.map((p) => [p.x, p.y]),
    };
    emit("destination", { value: name, tags: tags(name) });
    if (changed) emit("driving", { value: "reroute" });
    return undefined;
  }
  function update(car: Rider) {
    if (!destination) return;
    const trip = car.trip;
    if (!trip) {
      cancel();
      return;
    }
    const remaining = Math.ceil(trip.remaining);
    if (
      destination.remaining === remaining &&
      destination.arrived === trip.arrived
    )
      return;
    const justArrived = !destination.arrived && trip.arrived;
    destination = {
      ...destination,
      remaining,
      arrived: trip.arrived,
      offset: justArrived
        ? Math.hypot(car.x - destination.x, car.y - destination.y)
        : destination.offset,
    };
    if (justArrived)
      emit("dropoff", {
        value: destination.name,
        amount: trip.total,
        tags: tags(destination.name),
      });
  }
  function stops(net: Network, car: Rider) {
    if (car.travel - lastProbe >= 12) {
      lastProbe = car.travel;
      suggested = reachableStops(net, car, exit).map(({ x, y }, i) => ({
        x,
        y,
        name: i ? "Stop " + (i + 1) : "Short ride",
      }));
    }
    return suggested;
  }
  return { cancel, set, choose, update, stops, current: () => destination };
}
