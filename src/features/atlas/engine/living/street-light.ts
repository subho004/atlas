import { z } from "zod";
import type { CustomShader, Matrix4 } from "cesium";
import type { Library } from "../environment";
import type { Actor, Point } from "./types";
import { fleetStyle } from "./fleet-style";

const finite = z.number().finite();
const shops = z.object({
  shopLights: z.array(z.tuple([finite, finite, finite, finite])),
});
type Shop = z.infer<typeof shops>["shopLights"][number];
export const shopKeys = ["u_shop0", "u_shop1", "u_shop2", "u_shop3"];
export const beamCount = 5;

// Keep the signed half-span. For a counterclockwise facade the outside
// normal is the clockwise perpendicular. A lamp never lights its own rear.
export function shopFalloff([x, y, u, v]: Shop, p: Point) {
  const half = Math.sqrt(u * u + v * v);
  if (half < 0.01) return 0;
  const forward = ((p.x - x) * v - (p.y - y) * u) / half;
  if (forward < 0 || forward >= 7) return 0;
  const end = Math.max(
    0,
    Math.abs(((p.x - x) * u + (p.y - y) * v) / half) - half,
  );
  const r = 1 - (forward * forward + end * end * 2.8) / 49;
  return Math.max(0, r) ** 3;
}
export function beamFalloff(a: Actor, p: Point) {
  const dx = p.x - a.x,
    dy = p.y - a.y;
  if (dx * dx + dy * dy > 400) return 0;
  const { length, width } = fleetStyle(a.kind, a.seed);
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw);
  const front = dy * c - dx * s - length * 0.5;
  if (front < 0 || front >= 14) return 0;
  const lateral = Math.abs(dx * c + dy * s) - (width < 1 ? 0 : width * 0.32);
  const r = lateral / (0.43 + 0.196 * front);
  return Math.max(0, 1 - r * r) * (1 - front / 14) ** 2;
}

export function streetLight(
  C: Library,
  frame: Matrix4,
  shader: CustomShader,
  extras: unknown,
) {
  const result = shops.safeParse(extras);
  const panels = result.success ? result.data.shopLights : [];
  const nearby: Shop[] = [];
  const strength = shopKeys.map(() => 0);
  const gains = new C.Cartesian4();
  let cx = Infinity,
    cy = Infinity;
  const light = new C.Cartesian3(),
    value = new C.Cartesian4();
  let x = Infinity,
    y = Infinity,
    glow = 0,
    beams = 0;
  let cars: readonly Actor[] = [];
  function distance(q: Shop) {
    return (q[0] - x) ** 2 + (q[1] - y) ** 2;
  }
  function update(
    view: Point,
    drivers: readonly Actor[],
    day: number,
    rain: boolean,
  ) {
    cars = drivers;
    glow = (1 - day) * Number(shader.uniforms.u_open.value);
    beams = Math.max(1 - day, rain ? 0.37 : 0);
    if (glow <= 0.001 || (x === view.x && y === view.y)) return;
    x = view.x;
    y = view.y;
    // Cache candidates, not the four winners. Reevaluate the boundary as
    // the viewer moves and bring both sides of each exchange to zero.
    if ((x - cx) ** 2 + (y - cy) ** 2 > 36) {
      cx = x;
      cy = y;
      nearby.length = 0;
      for (const q of panels) if (distance(q) < 42 ** 2) nearby.push(q);
    }
    nearby.sort((a, b) => distance(a) - distance(b));
    const spare = nearby[shopKeys.length];
    const cutoff = spare ? Math.min(36, Math.sqrt(distance(spare))) : 36;
    for (let i = 0; i < shopKeys.length; i++) {
      const lamp = nearby[i];
      const f = lamp
        ? Math.max(0, Math.min(1, (cutoff - Math.sqrt(distance(lamp))) / 3))
        : 0;
      strength[i] = f * f * (3 - 2 * f);
      shader.setUniform(
        shopKeys[i],
        lamp ? C.Cartesian4.fromArray(lamp, 0, value) : C.Cartesian4.ZERO,
      );
    }
    shader.setUniform("u_shopGain", C.Cartesian4.fromArray(strength, 0, gains));
  }
  // Accumulate a warm diffuse light vector in world space. The receiving
  // normal changes with the actual animated clothing or sprung body.
  function illuminate(a: Actor, target: CustomShader) {
    let east = 0,
      north = 0,
      up = 0;
    if (glow > 0.001)
      for (let i = 0; i < Math.min(nearby.length, shopKeys.length); i++) {
        const shop = nearby[i];
        const e = shop[0] - a.x,
          n = shop[1] - a.y;
        const power =
          (glow * strength[i] * shopFalloff(shop, a)) /
          Math.sqrt(e * e + n * n + 1);
        east += e * power;
        north += n * power;
        up += power;
      }
    if (beams > 0.01)
      for (let i = 0; i < Math.min(beamCount, cars.length); i++) {
        const car = cars[i];
        if (a.id === car.id) continue;
        const factor = beams * beamFalloff(car, a);
        if (factor <= 0) continue;
        const e = car.x - a.x,
          n = car.y - a.y;
        const power = factor / Math.sqrt(e * e + n * n + 0.25);
        east += e * power;
        north += n * power;
        up -= power * 0.5;
      }
    C.Cartesian3.fromElements(east, north, up, light);
    C.Matrix4.multiplyByPointAsVector(frame, light, light);
    target.setUniform("u_bounce", light);
  }
  return { update, illuminate };
}
export type Illuminate = ReturnType<typeof streetLight>["illuminate"];
export const bounce = `
 vec3 spill=czm_viewRotation*u_bounce;
 float received=.175*length(spill)+.92*max(0.,dot(normalize(material.normalEC),spill));
 material.emissive+=material.diffuse*vec3(1.,.681,.385)*min(1.27,received);
`;

export const shopFunction = `
 float shopPool(vec4 lamp,vec2 p,vec2 ray,float wet){
    vec2 q=p-lamp.xy;
    if(dot(q,q)>81.||dot(lamp.zw,lamp.zw)<.0001)return 0.;
    float span=length(lamp.zw);
    vec2 along=lamp.zw/span;
    vec2 normal=vec2(along.y,-along.x);
    float forward=dot(q,normal);
    if(forward<=0.||forward>=7.)return 0.;
    float lateral=dot(q,along);
    float edge=max(0.,abs(lateral)-span);
    float fade=max(0.,1.-(forward*forward+2.8*edge*edge)/49.);
    float light=fade*fade*fade;
    float toward=-dot(ray,normal);
    if(wet>.02 && toward>.08){
      float hit=lateral+forward*dot(ray,along)/toward;
      float trail=1.-smoothstep(.65*span,span+.38,abs(hit));
      light+=wet*trail*fade*toward*1.8;
    }
    return light*smoothstep(.04,.32,forward);
 }
`;
export const shopSpill = `
   if(road && u_night*u_open>.001){
     float spill=${shopKeys.map((k, i) => "u_shopGain[" + i + "]*shopPool(" + k + ",streetPosition.xy,mirrored.xy,localFilm)").join("+")};
     pools+=min(1.8,spill)*vec3(1.41,.836,.383)*u_night*u_open;
   }
`;
