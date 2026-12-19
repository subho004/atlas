import type { Point } from "./obstacles";

type Handlers = {
  look: (dx: number, dy: number) => void;
  pan: (dx: number, dy: number) => void;
  zoom: (steps: number) => void;
  walk: () => boolean;
  chase: () => boolean;
  jump: () => void;
  stop: () => void;
};

const bindings =
  /^(Key[WASDQECF]|Space|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|Page(Up|Down))$/;

export function attachInput(canvas: HTMLCanvasElement, handlers: Handlers) {
  const abort = new AbortController();
  const { signal } = abort;
  const keys = new Set<string>();
  const touches = new Map<number, Point>();
  let crouching = false,
    sprinting = false;
  let stick = { x: 0, y: 0 };
  const move = (x: number, y: number) => {
    stick = { x, y };
  };
  function clear() {
    handlers.stop();
    keys.clear();
    sprinting = crouching = false;
    touches.clear();
    move(0, 0);
  }
  function release() {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  }
  async function lock() {
    if (document.pointerLockElement === canvas) return release();
    if (!canvas.requestPointerLock) return;
    canvas.focus({ preventScroll: true });
    try {
      await canvas.requestPointerLock();
      if (signal.aborted) release();
    } catch {
      /* Drag-look remains available when pointer lock is denied. */
    }
  }
  const editable =
    "input,select,textarea,[contenteditable],dialog,[role=dialog]";
  document.addEventListener(
    "focusin",
    (e) => {
      if (e.target instanceof Element && e.target.closest(editable)) {
        clear();
        release();
      }
    },
    { signal },
  );
  window.addEventListener(
    "blur",
    () => {
      clear();
      release();
    },
    { signal },
  );
  document.addEventListener("visibilitychange", clear, { signal });
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !bindings.test(e.code)) return;
      if (
        e.target instanceof HTMLElement &&
        (e.target.closest(editable) ||
          (e.code === "Space" &&
            e.target.closest("button,a,summary,[role=button]")))
      )
        return;
      e.preventDefault();
      if (!e.repeat && e.code === "KeyF") void lock();
      if (!e.repeat && e.code === "Space" && handlers.walk()) handlers.jump();
      keys.add(e.code);
    },
    { signal },
  );
  window.addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), { signal });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      handlers.zoom(
        -Math.sign(e.deltaY) *
          Math.min(2, Math.abs(e.deltaY) / (e.deltaMode ? 3 : 100)),
      );
    },
    { passive: false, signal },
  );
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (document.pointerLockElement === canvas) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    { signal },
  );
  const end = (e: PointerEvent) => touches.delete(e.pointerId);
  canvas.addEventListener("pointerup", end, { signal });
  canvas.addEventListener("pointercancel", end, { signal });
  canvas.addEventListener("lostpointercapture", end, { signal });
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const old = touches.get(e.pointerId);
      if (!old || document.pointerLockElement === canvas) return;
      const x = e.clientX,
        y = e.clientY;
      touches.set(e.pointerId, { x, y });
      const dx = x - old.x,
        dy = y - old.y;
      if (touches.size === 2) {
        const other = Array.from(touches.entries()).find(
          ([id]) => id !== e.pointerId,
        )?.[1];
        if (!other) return;
        handlers.zoom(
          (Math.hypot(x - other.x, y - other.y) -
            Math.hypot(old.x - other.x, old.y - other.y)) /
            60,
        );
        handlers.pan(dx / 2, dy / 2);
      } else if (
        (e.buttons === 2 && handlers.chase()) ||
        ((e.buttons === 2 || e.shiftKey) && !handlers.walk())
      )
        handlers.pan(dx, dy);
      else handlers.look(dx, dy);
    },
    { signal },
  );
  canvas.addEventListener(
    "dblclick",
    () => {
      if (handlers.walk()) void lock();
    },
    { signal },
  );
  document.addEventListener(
    "mousemove",
    (e) => {
      if (document.pointerLockElement === canvas)
        handlers.look(e.movementX, e.movementY);
    },
    { signal },
  );
  function sample() {
    const down = (code: string) => Number(keys.has(code));
    return {
      right: stick.x + down("KeyD") - down("KeyA"),
      forward:
        stick.y +
        down("KeyW") -
        down("KeyS") +
        down("ArrowUp") -
        down("ArrowDown"),
      up:
        Number(keys.has("KeyE") || keys.has("Space")) -
        Number(keys.has("KeyQ") || keys.has("KeyC") || crouching),
      low: crouching || keys.has("KeyC"),
      turn: down("ArrowRight") - down("ArrowLeft"),
      tilt: down("PageUp") - down("PageDown"),
      fast: sprinting || keys.has("ShiftLeft") || keys.has("ShiftRight"),
    };
  }
  return {
    sample,
    lock,
    sprint(held: boolean) {
      sprinting = held;
    },
    crouch(held: boolean) {
      crouching = held;
    },
    move,
    release,
    destroy() {
      abort.abort();
      release();
      clear();
    },
  };
}
