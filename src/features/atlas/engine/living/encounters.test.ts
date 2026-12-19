import { expect, it } from "vitest";
import { network } from "./network";
import { spawn } from "./population";
import { schedule } from "./schedule";
import { respond } from "./encounters";

const net = network([
  [
    1,
    0,
    1.2,
    [
      [0, -21],
      [0, 0],
    ],
    [1],
  ],
  [
    2,
    0,
    2,
    [
      [0, 0],
      [7, 0],
    ],
    [2],
  ],
  [
    1,
    0,
    1.2,
    [
      [7, 0],
      [7, 16],
    ],
    [],
  ],
  [
    0,
    0,
    7,
    [
      [3, -30],
      [3, 20],
    ],
    [],
  ],
]);
const plan = schedule({
  ms: Date.parse("2026-12-18T09:00:00+05:30"),
  profile: "Weekday",
  rain: false,
  density: 100,
});
const seed = {
  edge: net.edges[0],
  s: 18,
  seed: 1,
  group: 0,
  lane: 5,
  member: 0,
  d: 0,
};
function actor(kind: string, id = 1) {
  return spawn({ ...seed, seed: id }, plan, id, net, undefined, kind);
}
it("uses a zebra only when livestock fit on both verges", () => {
  expect(actor("cow").target).toBe(net.edges[1]);
  const exit = net.edges[2];
  const old = exit.width;
  try {
    exit.width = 0.76;
    expect(actor("cow").target).toBeUndefined();
  } finally {
    exit.width = old;
  }
});
it("turns towards a passing vehicle, cancels a rest and yields to real separation", () => {
  const cat = actor("cat"),
    car = spawn(
      { ...seed, edge: net.edges[3], s: 22 },
      plan,
      2,
      net,
      undefined,
      "taxi",
    );
  car.speed = 7;
  const pace = respond(cat, [car], undefined, plan, 0.05);
  expect(cat.attention).toBeLessThan(0);
  expect(cat.alert).toBeGreaterThan(0);
  expect(pace).toBeGreaterThan(1);
  for (let i = 0; i < 60; i++) respond(cat, [], undefined, plan, 0.05);
  expect(cat.alert).toBeLessThan(0.03);
});
it("closes a family gap and keeps conversations off crossings", () => {
  const adult = actor("office"),
    child = actor("child", 2);
  adult.group = child.group = 7;
  child.y -= 3.1;
  expect(respond(adult, [child], undefined, plan, 0.05)).toBeLessThan(1);
  expect(respond(child, [adult], undefined, plan, 0.05)).toBeGreaterThan(1);
  child.y += 2;
  let speaking = 0;
  for (let i = 0; i < 220; i++) {
    adult.life += 0.05;
    respond(adult, [child], undefined, plan, 0.05);
    speaking = Math.max(speaking, adult.talk ?? 0);
  }
  expect(speaking).toBeGreaterThan(0.75);
  adult.edge = net.edges[1];
  expect(respond(adult, [child], undefined, plan, 0.05)).toBe(1);
});
it("never transfers attention or a handset to the next pool owner", () => {
  const courier = actor("delivery");
  courier.speed = 0;
  courier.pause = 4;
  for (let i = 0; i < 20; i++) respond(courier, [], undefined, plan, 0.05);
  expect(courier.checking).toBeGreaterThan(0.9);
  const reused = spawn(seed, plan, 22, net, courier, "child");
  expect(reused).toMatchObject({
    attention: 0,
    checking: 0,
    talk: 0,
    alert: 0,
    rest: 0,
  });
});

it("lets a startled dog settle without turning a voluntary sit into a blockage", () => {
  const dog = actor("dog");
  dog.speed = 0;
  respond(dog, [], { x: dog.x + 0.8, y: dog.y }, plan, 0.05);
  expect(dog.alert).toBeGreaterThan(0.1);
  let sat = false;
  for (let tick = 0; tick < 700; tick++) {
    dog.life += 0.05;
    respond(dog, [], undefined, plan, 0.05);
    if (dog.life > 4 && (dog.rest ?? 0) > 0.96) {
      expect(dog.alert).toBe(0);
      sat = true;
    }
  }
  expect(sat).toBe(true);
});

it("opens a pair on broad paths and folds back before a pass", () => {
  const a = actor("office"),
    b = actor("casual", 2);
  a.group = b.group = 9;
  a.edge = b.edge = { ...a.edge, width: 1.8, zone: 4 };
  a.s = 10;
  b.s = 9;
  b.y = a.y - 1.12;
  b.member = 1;
  a.lateral = 0.31;
  b.lateral = -0.38;
  expect(respond(b, [a], undefined, plan, 0.05)).toBeGreaterThan(1);
  expect(b.abreast).toBe(true);
  respond(b, [a], { x: 0, y: b.y + 3 }, plan, 0.05);
  expect(b.abreast).toBe(false);
});
