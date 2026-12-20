import { useEffect, useState } from "react";
export function MissionTimer({ deadline }: { deadline: number }) {
  const [seconds, setSeconds] = useState<number>();
  useEffect(() => {
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline]);
  return seconds === undefined ? null : (
    <span role="timer" className="text-sun tabular-nums">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} left
    </span>
  );
}
