import { RadioTower } from "lucide-react";

const scenes: Record<string, string> = {
  canopy: "bg-gradient-to-br from-teal-300 to-park",
  terrace: "bg-gradient-to-br from-orange-200 to-orange-600",
  afterglow: "bg-gradient-to-br from-pink-400 to-violet-950",
  "easy-lemon": "bg-gradient-to-br from-yellow-100 to-amber-400",
};

const palettes = [
  "bg-gradient-to-tr from-cyan-900 to-cyan-300",
  "bg-gradient-to-tr from-indigo-950 to-fuchsia-400",
  "bg-gradient-to-br from-yellow-200 to-rose-600",
  "bg-gradient-to-tr from-violet-900 to-orange-300",
  "bg-gradient-to-br from-lime-200 to-emerald-800",
  "bg-gradient-to-tr from-blue-950 to-sky-300",
];

export function StationArt({ id }: { id?: string }) {
  if (!id)
    return (
      <span className="grid size-full place-items-center rounded-lg bg-lake/60">
        <RadioTower size={18} />
      </span>
    );
  if (!Object.hasOwn(scenes, id)) {
    const seed = Array.from(id).reduce(
      (n, ch) => (31 * n + ch.charCodeAt(0)) >>> 0,
      0,
    );
    return (
      <svg
        aria-hidden
        viewBox="0 0 64 64"
        className={palettes[seed % palettes.length]}
        fill="currentColor"
      >
        <circle
          cx={17 + (seed % 31)}
          cy={15 + ((seed >> 8) & 15)}
          r={10 + ((seed >> 16) & 7)}
          className="text-snow/80"
        />
        <path
          d={
            seed % 2
              ? "M0 41L18 19L39 42L58 27L64 31V64H0Z"
              : "M0 24L23 43L46 21L64 40V64H0Z"
          }
          className="text-ink/65"
        />
        <path d="M0 48Q16 37 32 48T64 48V64H0Z" className="text-ink" />
        <path
          d="M18 54H46 M24 58H40"
          stroke="currentColor"
          strokeWidth="2"
          className="text-sun"
        />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      className={scenes[id]}
      fill="currentColor"
    >
      <circle
        cx={id === "canopy" ? 42 : 29}
        cy="25"
        r={id === "afterglow" ? 21 : 15}
        className="text-snow/80"
      />
      {id === "canopy" ? (
        <>
          <path d="M0 19Q19 20 64 50V64H0Z" className="text-park/70" />
          <path d="M64 27Q45 34 0 60V64H64Z" className="text-park" />
          <path d="M0 41Q30 37 64 63V64H0Z" className="text-ink/90" />
        </>
      ) : id === "easy-lemon" ? (
        <g transform="rotate(22 32 40)" className="text-ink/85">
          <path d="M-4 33H68V68H-4Z" />
          <circle cx="32" cy="33" r="13" className="text-sun" />
          <circle cx="32" cy="33" r="3" className="text-ink" />
        </g>
      ) : (
        <>
          <path
            className="text-ink/50"
            d="M0 48V27H9V35H16V38H28V22H36V30H40V34H59V26H64V64H0Z"
          />
          <path
            className="text-ink/90"
            d="M0 42H11V30H19V46H23V40H33V49H39V19H42V15H48V19H51V39H64V64H0Z"
          />
          <path
            d="M42 24H48M42 29H48M42 34H48M42 44H48M4 48H8M12 48H16M14 35H17M14 39H17M26 45H30M55 44H60M55 49H60"
            fill="none"
            className="text-sun"
            stroke="currentColor"
            strokeWidth="2"
          />
        </>
      )}
    </svg>
  );
}
