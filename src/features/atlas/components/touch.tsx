import { useEffect } from "react";
import { ArrowUpFromLine, ChevronsDown, Rabbit } from "lucide-react";
import { useAtlasFields } from "../store";

export function Touch() {
  const { nav, walk, ride } = useAtlasFields("nav", "walk", "ride");
  // Pointer capture may end after a mode switch has removed the button.
  useEffect(
    () => () => {
      nav?.move(0, 0);
      nav?.sprint(false);
      nav?.crouch(false);
    },
    [nav, walk, ride?.riding],
  );
  return (
    <>
      <button
        aria-label="Movement joystick"
        onClick={(e) => {
          if (!e.detail) {
            nav?.move(0, 1);
            window.setTimeout(() => nav?.move(0, 0), 250);
          }
        }}
        className="pointer-events-auto absolute bottom-2 left-0 grid size-24 touch-none place-items-center rounded-full border border-white/50 bg-ink/55 select-none md:hidden pointer-coarse:grid"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const b = e.currentTarget.getBoundingClientRect(),
            dx = e.clientX - b.left - b.width / 2,
            dy = e.clientY - b.top - b.height / 2;
          const r = Math.max(36, Math.hypot(dx, dy));
          nav?.move(dx / r, -dy / r);
          e.currentTarget
            .querySelector("span")
            ?.style.setProperty(
              "transform",
              `translate(${(dx * 36) / r}px,${(dy * 36) / r}px)`,
            );
        }}
        onLostPointerCapture={(e) => {
          nav?.move(0, 0);
          e.currentTarget.children[0].removeAttribute("style");
        }}
      >
        <span className="size-9 rounded-full border border-white/50 bg-white/70" />
      </button>

      {!ride?.riding && (
        <div className="pointer-events-auto absolute right-0 bottom-12 flex items-end gap-1 md:hidden pointer-coarse:flex">
          <button
            className="tool touch-none surface select-none active:text-sun"
            aria-label="Hold to sprint"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              nav?.sprint(true);
            }}
            onLostPointerCapture={() => nav?.sprint(false)}
          >
            <Rabbit size={18} />
          </button>
          {walk && (
            <>
              <button
                className="tool touch-none surface select-none active:text-sun"
                aria-label="Hold to crouch"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  nav?.crouch(true);
                }}
                onLostPointerCapture={() => nav?.crouch(false)}
              >
                <ChevronsDown size={18} />
              </button>
              <button
                className="tool surface"
                aria-label="Jump"
                onClick={() => nav?.jump()}
              >
                <ArrowUpFromLine size={18} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
