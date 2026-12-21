import { nearShore } from "./shore";
import { recommend } from "./discovery";
import { useAtlas } from "../store";
import { tours } from "../quick-tours";
import { ist } from "../climate";
import { channels, authorised } from "../radio/catalogue";
import {
  isUnlocked,
  suggest,
  availability,
  track,
  useMissions,
} from "./engine";
import { missions } from "./catalogue";
import { registry } from "./session";
import { emit } from "./events";
import { arrive } from "./arrival";
import { audible } from "./sound";

type World = ReturnType<typeof useAtlas.getState>;
export function missing(s: World, pick: boolean) {
  const disabled: string[] = [];
  if (!pick) disabled.push("architecture");
  if (!s.data?.water.length) disabled.push("water");
  if (
    !channels.some(
      (c) => c.provider === "original" && authorised(c, Date.now()),
    )
  )
    disabled.push("radio");
  if (!s.data) disabled.push("parks");
  else {
    const known = new Set([...s.data.places, ...tours].map((p) => p.name));
    for (const m of missions) {
      if (
        m.steps.some(
          (step) =>
            step.target && !step.optional && !known.has(step.target.name),
        )
      )
        disabled.push(m.id);
    }
  }
  if (
    !s.preferences.density ||
    s.activity?.phase === "Street activity unavailable"
  )
    disabled.push(
      "traffic",
      "life",
      "animals",
      "ride",
      "activity",
      "interaction",
    );
  return disabled;
}
function hour(s: World) {
  return Number(ist(s.now).slice(11, 13));
}
function environment(s: World, old: World) {
  if (s.walk !== old.walk) emit("relocate", { value: "mode" });
  if (
    s.thirdPerson !== old.thirdPerson &&
    !s.switching &&
    !s.ride?.riding &&
    !old.ride?.riding
  )
    emit("camera", { value: s.thirdPerson ? "third" : "first" });
  if (s.falling !== old.falling && !s.walk && !s.switching)
    emit("gravity", { value: s.falling ? "fall" : "hover" });
  if (s.clock?.rate !== old.clock?.rate && s.clock) {
    if (s.clock.rate >= 600) emit("pace", { value: "fast" });
    if (s.clock.rate === 0 && old.clock?.rate) emit("pace", { value: "pause" });
  }
  if (s.shadows !== old.shadows)
    emit("shadows", { value: s.shadows ? "on" : "off" });
  if (s.wind !== old.wind && (s.wind <= 1 || s.wind >= 9))
    emit("wind", { value: s.wind <= 1 ? "calm" : "strong" });
  if (s.season !== old.season) emit("season", { value: s.season });
  if (s.weather !== old.weather) emit("weather", { value: s.weather });
  if (s.preferences.profile !== old.preferences.profile)
    emit("activity", { value: s.preferences.profile });
  if (s.clock !== old.clock && s.now !== old.now) {
    if (ist(s.now).slice(0, 10) !== ist(old.now).slice(0, 10)) emit("date");
    if (ist(s.now).slice(11) !== ist(old.now).slice(11)) {
      const h = hour(s);
      emit("time", {
        tags: [ist(s.now).slice(11, 16)],
        value: h >= 19 || h < 6 ? "night" : h < 7 || h >= 17 ? "golden" : "day",
      });
    }
  }
}

export function discover(signal: AbortSignal, pick: boolean) {
  let pos = { x: 0, y: 0 },
    transition = true;
  const stop = track(() => {
    const s = useAtlas.getState();
    return {
      ...pos,
      weather: s.weather,
      blocked: !!(
        s.status ||
        s.panel ||
        s.switching ||
        transition ||
        document.hidden
      ),
    };
  });
  const initial = useAtlas.getState();
  availability(missing(initial, pick));
  const parks = initial.data?.places.filter((p) => /park/i.test(p.name)) ?? [];
  const landmarks = initial.data?.places ?? [];
  let scan = 0;
  let next = 0,
    first = true,
    searching = false;
  const unsubscribe = useAtlas.subscribe((s, old) => {
    if (
      (old.panel === "Places" && !s.panel) ||
      s.switching !== old.switching ||
      s.ride?.riding !== old.ride?.riding ||
      s.walk !== old.walk
    )
      transition = true;
    if (
      s.preferences.density !== old.preferences.density ||
      (s.activity?.phase === "Street activity unavailable") !==
        (old.activity?.phase === "Street activity unavailable")
    )
      availability(missing(s, pick));
    if (s.status || s.failed) return;
    if (old.panel === "Places" && !s.panel && !s.selectedPlace)
      searching = true;
    if (s.selectedPlace) searching = false;
    environment(s, old);
  });
  signal.addEventListener(
    "abort",
    () => {
      unsubscribe();
      stop();
    },
    { once: true },
  );
  return function sample(
    x: number,
    y: number,
    altitude: number,
    moving: boolean,
    travel: number,
  ) {
    const s = useAtlas.getState();
    const distance = Math.hypot(x - pos.x, y - pos.y);
    const dz = Math.abs(altitude - s.altitude);
    const stable =
      !transition &&
      !moving &&
      !s.switching &&
      !s.status &&
      !s.failed &&
      !document.hidden;
    transition = moving || s.switching || !!s.status;
    pos = { x, y };
    if (!stable) return;
    arrive(pos, s.selectedPlace);
    if (s.panel) return;
    if (s.immersion > 0.25) emit("swim");
    if (distance < 110 && dz < 100) {
      if (s.walk && !s.ride?.riding && s.immersion < 0.1 && travel > 0.015) {
        const tags = [s.thirdPerson ? "third" : "first", s.weather];
        if (
          useMissions.getState().active === "city-dawn" &&
          s.data &&
          hour(s) === 6 &&
          nearShore(s.data.water, x, y)
        )
          tags.push("dawn-bank");
        if (
          useMissions.getState().active === "city-basket" &&
          x >= 1293 &&
          x < 1299 &&
          Math.abs(y + 561.6) < 3
        )
          tags.push("back-at-pavement");
        emit("walk", {
          amount: travel,
          tags,
        });
      }
      if (!s.walk && (dz > 0.2 || travel > 0.18))
        emit("fly", {
          amount: altitude,
          tags: [
            s.thirdPerson ? "third" : "first",
            altitude <= 70 ? "low" : "high",
            s.weather,
          ],
        });
      const listeningDistance = s.ride?.riding ? distance : travel;
      if (audible() && listeningDistance > 0.015)
        emit("listen", { amount: listeningDistance });
    }
    const p = useMissions.getState();
    const target = p.active
      ? registry.get(p.active)?.steps[p.step]?.target
      : undefined;
    if (target && Math.hypot(target.x - x, target.y - y) <= target.radius)
      emit("visit", { x, y, value: target.name });
    if (s.walk && performance.now() >= scan) {
      scan = performance.now() + 1500;
      // One nearest named landmark per scan, even without an active task.
      let nearest,
        range = 25;
      for (const place of landmarks) {
        if (Math.abs(place.x - x) > range || Math.abs(place.y - y) > range)
          continue;
        const d = Math.hypot(place.x - x, place.y - y);
        if (d < range) {
          nearest = place;
          range = d;
        }
      }
      if (nearest && !p.locations.includes(nearest.name) && !target)
        emit("visit", { x, y, value: nearest.name });
    }
    if (p.suggestion) next = performance.now() + 30000;
    if (p.active || p.notice || performance.now() < next || s.hidden) return;
    const park = parks.some(
      (point) => Math.hypot(point.x - x, point.y - y) < 125,
    );
    const ids: string[] = [];
    if (s.ride?.riding && !s.ride.destination) ids.push("dropoff");
    if (s.ride?.available && !s.ride.riding) ids.push("ride");
    if (searching && !p.features.includes("places")) ids.push("find");
    if (park) ids.push(s.walk ? "wildlife" : "gardens");
    if (first) ids.push(s.walk ? "steps" : "skyline");
    if (s.walk) ids.push("steps", "neighbours", "junction");
    if (!p.features.includes("time") && hour(s) >= 16) ids.push("dusk");
    if (s.weather === "Rain") ids.push("airwaves");
    if (p.locations.length >= 2) ids.push("gardens");
    if (!p.features.includes("places")) ids.push("find");
    if (!p.features.includes("time")) ids.push("dusk");
    ids.push(s.walk ? "wildlife" : "facade", "lens");
    first = false;
    next = performance.now() + 12000;
    const pool = missions.filter(
      (m) =>
        !p.completed.includes(m.id) &&
        !p.shown.includes(m.id) &&
        isUnlocked(m, p),
    );
    const ranked = recommend(pool, {
      x,
      y,
      walk: s.walk,
      riding: !!s.ride?.riding,
      features: p.features,
      shown: p.shown,
      previous: registry.get(p.completed.at(-1) ?? "")?.category,
    });
    suggest([...ids, ...ranked.map((m) => m.id)]);
  };
}
