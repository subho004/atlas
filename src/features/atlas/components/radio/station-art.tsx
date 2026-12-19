import { RadioTower } from "lucide-react";

const scenes: Record<string, string> = {
  canopy: "bg-gradient-to-br from-teal-300 to-park",
  terrace: "bg-gradient-to-br from-orange-200 to-orange-600",
  afterglow: "bg-gradient-to-br from-pink-400 to-violet-950",
  "easy-lemon": "bg-gradient-to-br from-yellow-100 to-amber-400",
};

export function StationArt({ id }: { id?: string }) {
  if (!id || !scenes[id])
    return (
      <span className="grid size-full place-items-center rounded-lg bg-lake/60">
        <RadioTower size={18} />
      </span>
    );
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
