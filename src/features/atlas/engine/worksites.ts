import { asset } from "@/lib/assets";
import { oneSolve } from "./joints";
import type { Matrix4, Model, Scene } from "cesium";
import {
  delivery,
  liftCycle,
  patrol,
  phases,
  shift,
  yards,
  type Yard,
} from "../construction";
import { emit } from "../missions/events";
import { crewPose } from "./crew";
import type { Library } from "./environment";
import { lacquer } from "./living/fleet-shader";
import { rig } from "./rig";

type Slot = { model?: Model; wanted: boolean; failed?: boolean };
type View = {
  x: number;
  y: number;
  height: number;
  ms: number;
  rain: boolean;
  eco: boolean;
  compact: boolean;
  heading: number;
  pitch: number;
  stable: boolean;
  walk: boolean;
  density: number;
};

export function siteInView(
  v: Pick<View, "pitch" | "stable" | "height" | "walk">,
  d: number,
  dx: number,
  dy: number,
  angle: number,
) {
  const range = Math.hypot(dx, dy);
  const elevation = (Math.atan2(4 - v.height, range) * 180) / Math.PI;
  return (
    v.stable &&
    d < 90 &&
    (v.walk || v.height >= 15) &&
    Math.abs(elevation - v.pitch) < 22 &&
    dx * Math.sin(angle) + dy * Math.cos(angle) > 0.9 * range
  );
}

function constructionFinish(C: Library) {
  return new C.CustomShader({
    uniforms: { u_rain: { type: C.UniformType.FLOAT, value: 0 } },
    fragmentShaderText: `
 float yardHash(vec2 p) {
   vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   v+=dot(v,v.yzx+33.33);
   return fract((v.x+v.y)*v.z);
 }
 float mottling(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(yardHash(i),yardHash(i+vec2(1.,0.)),f.x),
              mix(yardHash(i+vec2(0.,1.)),yardHash(i+1.),f.x),f.y);
 }
 void fragmentMain(FragmentInput fsInput,inout czm_modelMaterial material){
   vec3 p=fsInput.attributes.positionMC;
   vec2 uv=p.xy+vec2(.23,1.)*p.z;
   float grit=mottling(uv*15.);
   float stains=mottling(uv*.42)*.6+mottling(uv*1.9)*.4;
   float dirt=1.-smoothstep(.02,1.2,p.z);
   float wet=u_rain*dirt*smoothstep(.28,.76,stains);
   float closeUp=1.-smoothstep(15.,75.,length(fsInput.attributes.positionEC));
   // Break up the exposed clay infill with staggered mortar courses.
   if(material.diffuse.r>material.diffuse.g*2.7 && material.diffuse.b<.12 && p.z>.5){
     vec2 wall=vec2((p.x+p.y)/.32,p.z/.12);
     wall.x+=.5*mod(floor(wall.y),2.);
     vec2 edge=abs(fract(wall)-.5);
     float joint=smoothstep(.44,.49,max(edge.x,edge.y));
     material.diffuse=mix(material.diffuse*(.8+.35*yardHash(floor(wall))),vec3(.24,.21,.17),joint*.84*closeUp);
   }
   material.diffuse*=.76+.38*stains+.26*(grit-.5)*closeUp;
   material.diffuse*=1.-.14*dirt-.31*wet;
   material.roughness=mix(material.roughness,.25,wet);
 }`,
  });
}

export function worksites(
  C: Library,
  scene: Scene,
  frame: Matrix4,
  signal: AbortSignal,
) {
  const skeleton = rig(C, frame);
  const pose = crewPose(C, frame);
  const slots = new Map<string, Slot>();
  let paint: ReturnType<typeof lacquer> | undefined;
  const scale = new C.Cartesian3(1, 1, 1);
  const vector = new C.Cartesian4();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let last = -Infinity;
  let observed = -Infinity;
  let surface: ReturnType<typeof constructionFinish> | undefined;
  function discard(key: string, slot: Slot) {
    slots.delete(key);
    if (slot.model && !scene.isDestroyed()) scene.primitives.remove(slot.model);
  }
  function clear() {
    for (const [key, slot] of slots) discard(key, slot);
    surface?.destroy();
    surface = undefined;
    paint?.destroy();
    paint = undefined;
  }
  signal.addEventListener("abort", clear, { once: true });
  async function load(key: string, file: string, slot: Slot) {
    try {
      if (file === "fleet-tipper" && !paint) {
        paint = lacquer(C, false);
        paint.setUniform("u_paint", new C.Cartesian3(0.68, 0.235, 0.041));
        paint.setUniform("u_axles", new C.Cartesian4(1.025, 1.025, 0, 0));
        paint.setUniform("u_seat", new C.Cartesian3(2.49, 1.81, 0));
      }
      if (file === "site-yard" || /^site-[0-3]$/.test(file))
        surface ??= constructionFinish(C);
      const model = await C.Model.fromGltfAsync({
        url: asset("/atlas/") + file + ".glb",
        upAxis: C.Axis.Z,
        forwardAxis: C.Axis.X,
        allowPicking: false,
        show: false,
        shadows: C.ShadowMode.ENABLED,
        customShader:
          file === "fleet-tipper"
            ? paint
            : file === "site-yard" || /^site-[0-3]$/.test(file)
              ? surface
              : undefined,
      });
      if (signal.aborted || slots.get(key) !== slot) {
        model.destroy();
        return;
      }
      oneSolve(model);
      model.errorEvent.addEventListener(() => {
        slot.failed = true;
      });
      slot.model = scene.primitives.add(model);
    } catch {
      slot.failed = true;
    }
  }
  function item(
    site: Yard,
    file: string,
    x = 0,
    y = 0,
    z = 0,
    yaw = 0,
    key = file,
    size = 1,
  ) {
    let slot = slots.get(key);
    if (!slot) {
      slot = { wanted: true };
      slots.set(key, slot);
      void load(key, file, slot);
    }
    slot.wanted = true;
    const body = slot.model;
    if (!body || slot.failed) return;
    skeleton.place(body, site.x + x, site.y + y, site.z + z, yaw, size);
    body.show = true;
    if (body.ready) return body;
  }
  function crane(site: Yard, t: number, phase: number) {
    const jib = item(site, "site-crane", -5, 24);
    if (!jib) return;
    const { x, y, z, angle } = liftCycle(t, phase);
    skeleton.rotate(jib, "jib", 0, 0, angle);
    const cable = item(site, "site-line", x, y, z + 2);
    if (cable) {
      scale.z = 21 - z;
      C.Matrix4.multiplyByScale(cable.modelMatrix, scale, cable.modelMatrix);
    }
    item(site, "site-load", x, y, z);
  }
  function plant(
    site: Yard,
    t: number,
    day: number,
    rain: boolean,
    phase: number,
  ) {
    const digger = phase === 0 && item(site, "site-digger", 5, 10);
    if (digger) {
      const stroke = (t * Math.PI) / 10;
      skeleton.rotate(digger, "turret", 0, 0, 0.39 * Math.sin(stroke));
      skeleton.rotate(digger, "boom", 0.12 * (1 - Math.cos(stroke * 2)));
      skeleton.rotate(digger, "stick", 0.11 * Math.sin(stroke * 2 - 0.6));
    }
    const mixer = item(site, "site-mixer", 3, 5);
    if (mixer) skeleton.rotate(mixer, "drum", 0, t * 1.7);
    const y = delivery(t);
    const truck = item(site, "fleet-tipper", 12, y, 0.024, Math.PI);
    if (truck && paint) {
      const spin = y / 0.407;
      paint.setUniform(
        "u_spinAngle",
        C.Cartesian4.fromElements(spin, spin, spin, spin, vector),
      );
      paint.setUniform(
        "u_lights",
        C.Cartesian4.fromElements(day, Number(y > 19), 0, Number(rain), vector),
      );
      paint.setUniform(
        "u_drive",
        C.Cartesian4.fromElements(-1, 0, t % 3600, -y, vector),
      );
    }
  }
  function workers(site: Yard, t: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = patrol(t, i);
      const x = i === 0 ? p.distance - 13 : i === 1 ? 17 : -17;
      const y = i === 0 ? 3 : i === 1 ? 6 + p.distance : 9 + p.distance;
      const body = item(
        site,
        "crew",
        x,
        y,
        0.006,
        p.yaw - (i === 0 ? Math.PI / 2 : 0),
        "worker" + i,
        1 - 0.035 * i,
      );
      if (body) pose(body, p.travel, p.speed, t + i, p.working);
    }
  }
  function draw(site: Yard, d: number, v: View, day: number, stamp: number) {
    const { phase, working, preview } = shift(site, v.ms);
    const active = working && !v.rain;
    const t =
      active && !reduced.matches ? (v.ms % 86400000) / 1000 + site.x : 0;
    const yard = item(site, "site-yard");
    const core = item(site, "site-" + phase);
    if (phase < 3) {
      crane(site, t, phase);
      if (d < 310) plant(site, t, day, v.rain, phase);
      if (d < 145 && active && v.density > 0)
        workers(site, t, v.compact || v.eco ? 1 : 3);
    }
    if (!yard || !core) return "Loading";
    surface?.setUniform("u_rain", v.rain ? 1 : 0);
    const angle = (v.heading * Math.PI) / 180;
    const dx = site.x - 6 - v.x,
      dy = site.y + 14 - v.y;
    if (stamp - observed >= 750 && siteInView(v, d, dx, dy, angle)) {
      observed = stamp;
      emit("worksite", { value: v.walk ? "street" : "aerial" });
    }
    if (preview) return "Foundation preview";
    return (
      phases[phase] +
      (phase === 3
        ? ""
        : active
          ? " · Day shift"
          : v.rain
            ? " · Rain hold"
            : " · Off shift")
    );
  }
  return (v: View, day: number, stamp: number) => {
    const site = yards.find(
      (s) => Math.hypot(v.x - s.x, v.y - s.y - 17, v.height) < 820,
    );
    if (!site) {
      if (slots.size) clear();
      return;
    }
    const d = Math.hypot(v.x - site.x, v.y - site.y - 17, v.height);
    if (d > 140 && stamp - last < 100) return;
    last = stamp;
    for (const s of slots.values()) s.wanted = false;
    const status = draw(site, d, v, day, stamp);
    for (const [key, s] of slots) if (!s.wanted) discard(key, s);
    if (d < 135) {
      for (const s of slots.values()) if (s.failed) return "Model unavailable";
      return status;
    }
  };
}
