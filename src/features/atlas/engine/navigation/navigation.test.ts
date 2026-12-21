import { clampNorth } from "../../coverage";
import { describe, it, expect, vi } from "vitest";
import { createNavigation, defaultMovement } from "./index";
import { indexObstacles } from "./obstacles";

const data = {
  trunks: [] as number[][],
  ground: Array.from({ length: 129 }, (_, i) =>
    Array<number>(129).fill((i - 64) * 0.32),
  ),
  buildings: [
    {
      ring: [
        [-8, 2],
        [8, 2],
        [8, 2.01],
        [-8, 2.01],
      ],
      height: 15,
    },
  ],
  water: [
    [
      [-8, -2],
      [8, -2],
      [8, -6],
      [-8, -6],
    ],
  ],
  roads: [
    {
      line: [
        [-8, 0],
        [8, 0],
      ],
    },
    {
      line: [
        [-8, -4],
        [8, -4],
      ],
    },
  ],
};

describe("exploration", () => {
  it("clears the highest roof corner plus rooftop equipment on slopes", () => {
    const nav = createNavigation(document.createElement("canvas"), {
      ...data,
      buildings: [
        {
          height: 12,
          ring: [
            [-10, -32],
            [10, -32],
            [10, 32],
            [-10, 32],
          ],
        },
      ],
    });
    try {
      nav.zoom(100);
      expect(nav.update(0).z).toBeCloseTo(0.32 + 12 + 3.7 + 1.7);
    } finally {
      nav.destroy();
    }
  });

  it("stops walkers at a lake railing before reaching the water", async () => {
    const nav = createNavigation(document.createElement("canvas"), {
      ...data,
      fixtures: [[0, 1.4, 2, 0, 0.11, 1.19]],
    });
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      nav.move(0, 1);
      for (let i = 0; i < 10; i++) nav.update(0.1);
      const pose = nav.update(0.1);
      expect(pose.blocked).toBe(true);
      expect(pose.y).toBeCloseTo(1.4 - 0.11 - 0.37, 1);
    } finally {
      nav.destroy();
    }
  });
  it("stops at generated street tree trunks", async () => {
    const nav = createNavigation(document.createElement("canvas"), {
      ...data,
      trunks: [[0, 1.2]],
    });
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      nav.move(0, 1);
      for (let i = 0; i < 10; i++) nav.update(0.1);
      const pose = nav.update(0.1);
      expect(pose.blocked).toBe(true);
      expect(pose.y).toBeCloseTo(1.2 - 0.37 - 0.19, 1);
    } finally {
      nav.destroy();
    }
  });
  it("snaps to dry, clear streets and rejects a missing spawn", () => {
    const map = indexObstacles(data);
    expect(map.spawn(0, -4)).toEqual({ x: 0, y: 0 });
    expect(map.clearance(0, 2)).toBeCloseTo(15 + 3.7 + 0.0201);
    expect(() => indexObstacles({ ...data, roads: [] }).spawn(0, 0)).toThrow(
      "No clear road",
    );
  });

  it("sweeps a capsule against a thin wall, slides and wades through shallow water on sloping terrain", async () => {
    const nav = createNavigation(document.createElement("canvas"), data);
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      nav.move(0, 1);
      for (let i = 0; i < 20; i++) nav.update(0.1);
      const wall = nav.update(0.1);
      expect(wall.y).toBeCloseTo(1.63, 1);
      expect(wall.blocked).toBe(true);
      expect(wall.z).toBeCloseTo(1.7 + wall.y * 0.01);
      nav.move(1, 1);
      for (let i = 0; i < 10; i++) nav.update(0.1);
      expect(nav.update(0.1).x).toBeGreaterThan(1);
      nav.move(0, -1);
      for (let i = 0; i < 30; i++) nav.update(0.1);
      const wade = nav.update(0.1);
      expect(wade.y).toBeLessThan(-2);
      expect(wade.immersion).toBeGreaterThan(0);
      expect(wade.immersion).toBeLessThan(1);
      expect(wade.feetZ).toBeCloseTo(0.01 * wade.y);
      expect(wade.blocked).toBe(false);
      nav.move(0, 0);
      nav.go(0, 0, 90);
      expect(nav.update(0.1)).toMatchObject({
        heading: 90,
        x: 0,
        y: 0,
        z: 1.7,
      });
      await nav.mode(false);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      expect(nav.update(0.1).z).toBeGreaterThan(250);
    } finally {
      nav.destroy();
    }
  });
  it("flies beyond the district and only lands after returning", async () => {
    const nav = createNavigation(document.createElement("canvas"), data);
    try {
      nav.go(4500, 3200, 0, 0, true);
      await expect(nav.mode(true)).rejects.toThrow(/district/);
      for (let i = 0; i < 15; i++) nav.update(0.1);
      expect(nav.update(0)).toMatchObject({ x: 4500, y: 2860 });
      expect(() => nav.go(50000, 0)).toThrow();
      nav.go(0, 0);
      await nav.mode(true);
      expect(() => nav.go(4500, 3200)).toThrow();
    } finally {
      nav.destroy();
    }
  });
  it("clamps flight, ignores typing and releases keyboard input on blur", () => {
    const nav = createNavigation(document.createElement("canvas"), data);
    try {
      nav.zoom(1);
      expect(nav.update(0).z).toBeLessThan(320);
      const field = document.createElement("input");
      document.body.append(field);
      field.dispatchEvent(
        new KeyboardEvent("keydown", { code: "KeyW", bubbles: true }),
      );
      field.remove();
      expect(nav.update(0.1).y).toBe(0);
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW" }));
      for (let i = 0; i < 5000; i++) nav.update(0.1);
      expect(nav.update(0.1).y).toBe(clampNorth(Infinity));
      window.dispatchEvent(new Event("blur"));
      expect(nav.update(0.1).blocked).toBe(false);
    } finally {
      nav.destroy();
    }
  });
});

function key(code: string, held = true) {
  window.dispatchEvent(new KeyboardEvent(held ? "keydown" : "keyup", { code }));
}

describe("first-person inputs", () => {
  it("uses configured speeds, crouches, jumps once and lands at walking height", async () => {
    const nav = createNavigation(document.createElement("canvas"), data);
    try {
      await nav.mode(true);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      key("KeyD");
      const first = nav.update(0.1);
      expect(first.x).toBeGreaterThan(0);
      expect(first.x).toBeLessThan(0.22);
      nav.configure({ ...defaultMovement, walkSpeed: 3, sprint: 3 });
      key("ShiftLeft");
      const sprint = nav.update(0.1);
      expect(sprint.speed).toBeGreaterThan(first.speed);
      for (let i = 0; i < 7; i++) nav.update(0.1);
      expect(nav.update(0.1).speed).toBeCloseTo(9, 1);
      key("KeyC");
      nav.update(0.1);
      const crouched = nav.update(0.1);
      expect(crouched.speed).toBeLessThan(sprint.speed);
      expect(crouched.z).toBeCloseTo(1.12, 1);
      window.dispatchEvent(new Event("blur"));
      nav.update(0.1);
      expect(nav.update(0.1).z).toBeCloseTo(1.7);
      nav.go(0, 0);
      key("Space");
      for (let i = 0; i < 4; i++) nav.update(0.1);
      expect(nav.update(0).z).toBeCloseTo(1.7 + 4.4 * 0.4 - 4.905 * 0.16);
      nav.jump();
      for (let i = 0; i < 6; i++) nav.update(0.1);
      expect(nav.update(0).z).toBeCloseTo(1.7);
      nav.sprint(true);
      nav.move(0, 1);
      nav.configure({ ...defaultMovement, walkSpeed: 8, sprint: 5 });
      nav.update(0.1);
      expect(nav.update(0.1).y).toBeCloseTo(1.63, 1);
      nav.crouch(true);
      expect(nav.update(0.1).z).toBeLessThan(1.4);
      window.dispatchEvent(new Event("blur"));
      expect(nav.update(0.1).z).toBeGreaterThan(1.69);
    } finally {
      nav.destroy();
    }
  });
  it("applies flight multiplier, ascends and descends, respects focused HUD buttons", () => {
    const nav = createNavigation(document.createElement("canvas"), data);
    const button = document.createElement("button");
    document.body.append(button);
    try {
      nav.configure({ ...defaultMovement, flySpeed: 2 });
      button.dispatchEvent(
        new KeyboardEvent("keydown", { code: "Space", bubbles: true }),
      );
      expect(nav.update(0.1).z).toBe(320);
      key("Space");
      expect(nav.update(0.1).z).toBeGreaterThan(320);
      key("Space", false);
      key("KeyC");
      const braking = nav.update(0.1);
      expect(braking.vertical).toBeLessThan(0);
      for (let i = 0; i < 5; i++) nav.update(0.1);
      expect(nav.update(0.1).z).toBeLessThan(320);
      key("KeyC", false);
      for (let i = 0; i < 20; i++) nav.update(0.1);
      key("KeyW");
      const start = nav.update(0);
      const first = nav.update(0.1);
      expect(first.y).toBeGreaterThan(0);
      expect(first.y).toBeLessThan(start.z * 0.12);
      const second = nav.update(0.1);
      expect(second.speed).toBeGreaterThan(first.speed);
      key("KeyW", false);
      expect(nav.update(0.1).speed).toBeLessThan(second.speed);
      for (let i = 0; i < 14; i++) nav.update(0.1);
      expect(nav.update(0.1).speed).toBe(0);
    } finally {
      button.remove();
      nav.destroy();
    }
  });
  it("toggles pointer lock and applies inverted, scaled mouse deltas", () => {
    const canvas = document.createElement("canvas");
    const nav = createNavigation(canvas, data);
    let lock: Element | null = null;
    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      get: () => lock,
    });
    Object.defineProperty(document, "exitPointerLock", {
      configurable: true,
      value: () => {
        lock = null;
      },
    });
    canvas.requestPointerLock = async () => {
      lock = canvas;
    };
    try {
      nav.configure({ ...defaultMovement, invertY: true, sensitivity: 2 });
      key("KeyF");
      expect(document.pointerLockElement).toBe(canvas);
      const mouse = new MouseEvent("mousemove");
      Object.defineProperties(mouse, {
        movementX: { value: 20 },
        movementY: { value: 10 },
      });
      document.dispatchEvent(mouse);
      const first = nav.update(0.016);
      expect(first.heading).toBeGreaterThan(0);
      expect(first.heading).toBeLessThan(8.8);
      nav.update(0.1);
      const pose = nav.update(0.1);
      expect(pose.heading).toBeCloseTo(8.8);
      expect(pose.pitch).toBeCloseTo(-31);
      key("KeyF", false);
      key("KeyF");
      expect(document.pointerLockElement).toBeNull();
    } finally {
      nav.destroy();
      Reflect.deleteProperty(document, "pointerLockElement");
      Reflect.deleteProperty(document, "exitPointerLock");
    }
  });
});

it("replays both directions without mutating the saved views and hands control back immediately", () => {
  const nav = createNavigation(document.createElement("canvas"), data);
  try {
    const start = { x: 0, y: 0, altitude: 270, pitch: -38, heading: 359 };
    const end = { ...start, x: 50, y: 60, altitude: 60, heading: 1 };
    for (const [a, b] of [
      [start, end],
      [end, start],
      [start, end],
    ]) {
      nav.replayShot(a, b);
      expect(nav.replaying).toBe(true);
      for (let i = 0; i < 15; i++) nav.update(0.1);
      expect(nav.frame()).toEqual(b);
      expect(nav.replaying).toBe(false);
    }
    nav.replayShot(end, start);
    nav.update(0.1);
    nav.move(0, 1);
    expect(nav.update(0.1).transitioning).toBe(false);
    expect(nav.frame()?.altitude).toBeLessThan(90);
  } finally {
    nav.destroy();
  }
});

it("cuts to the saved endpoint when reduced motion is requested", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  try {
    const nav = createNavigation(document.createElement("canvas"), data);
    try {
      const start = { x: 0, y: 0, altitude: 270, pitch: -38, heading: 359 };
      const end = { ...start, altitude: 60 };
      nav.replayShot(start, end);
      expect(nav.frame()).toEqual(end);
      expect(nav.update(0).transitioning).toBe(false);
    } finally {
      nav.destroy();
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

it("hands a long skyline shot back without snapping down to the flight ceiling", () => {
  const nav = createNavigation(document.createElement("canvas"), data);
  try {
    const start = { x: 0, y: 0, altitude: 1400, pitch: -38, heading: 359 };
    nav.replayShot(start, { ...start, x: 16000 });
    for (let i = 0; i < 19; i++) nav.update(0.1);
    const before = nav.update(0);
    nav.interruptShot();
    expect(nav.update(0.05).z).toBeCloseTo(before.z);
  } finally {
    nav.destroy();
  }
});
