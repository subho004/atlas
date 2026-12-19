import { CarFront, LogOut, OctagonPause } from "lucide-react";
import { useEffect } from "react";
import { useAtlas } from "../store";

export function RideControls() {
  const ride = useAtlas((s) => s.ride);
  const brake = ride?.brake;
  useEffect(() => {
    const cancel = () => brake?.(false);
    window.addEventListener("blur", cancel);
    return () => {
      cancel();
      window.removeEventListener("blur", cancel);
    };
  }, [brake]);
  if (!ride?.riding && !ride?.available) return null;
  return (
    <div className="pointer-events-auto absolute top-15 right-0 flex gap-1 surface p-1 max-sm:flex-col sm:top-14">
      <button
        className="tool px-1.5"
        aria-label={ride.riding ? "Exit vehicle" : "Enter vehicle"}
        title={ride.riding ? "Exit vehicle (J)" : "Ride nearby car or auto (J)"}
        onClick={ride.riding ? ride.exit : ride.enter}
      >
        {ride.riding ? (
          <LogOut size={17} className="text-sun" />
        ) : (
          <CarFront size={17} className="text-sun" />
        )}
        <span className="hidden sm:inline">
          {ride.riding ? "Exit" : "Ride"}
        </span>
      </button>
      {ride.riding && (
        <button
          className="tool touch-none px-1.5 select-none active:text-sun"
          aria-label="Hold to brake"
          title="Hold to brake (S)"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            ride.brake(true);
          }}
          onLostPointerCapture={() => ride.brake(false)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") ride.brake(true);
          }}
          onKeyUp={() => ride.brake(false)}
          onBlur={() => ride.brake(false)}
        >
          <OctagonPause size={16} />
          <span className="hidden sm:inline">Brake</span>
        </button>
      )}
    </div>
  );
}
