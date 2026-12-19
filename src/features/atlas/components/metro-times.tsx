import { TrainFront } from "lucide-react";
import { departures, railTime } from "../engine/living/rail-service";
import { useAtlas } from "../store";

export function MetroTimes() {
  const now = useAtlas((s) => s.now);
  const { profile, density } = useAtlas((s) => s.preferences);
  const rate = useAtlas((s) => s.clock?.rate ?? 1);
  if (!now) return null;
  const rows = departures(now, profile);
  const showBoarding = rate <= 1 && density > 0;
  return (
    <section className="grid gap-2 border-t border-white/15 pt-3">
      <h3 className="flex items-center gap-2 font-medium">
        <TrainFront aria-hidden size={16} className="text-sun" />
        Yellow Line
        <span className="ml-auto text-xs text-mist tabular-nums">
          {railTime(now)} IST
        </span>
      </h3>
      {rows ? (
        <table
          aria-label="Yellow Line estimated departures"
          className="w-full text-right text-xs tabular-nums"
        >
          <caption className="pb-2 text-left text-mist">
            Estimated departures
          </caption>
          <thead className="text-mist">
            <tr>
              <th scope="col" className="pb-1 text-left font-normal">
                From
              </th>
              <th scope="col" className="pb-1 pl-2 font-normal">
                <span className="sr-only">To </span>Bommasandra
              </th>
              <th scope="col" className="pb-1 pl-2 font-normal">
                <span className="sr-only">To </span>RV Road
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ station, calls }) => (
              <tr key={station} className="border-t border-white/10">
                <th scope="row" className="py-2 text-left font-medium">
                  {station}
                </th>
                {calls.map(({ time, boarding, tomorrow }, i) => (
                  <td
                    key={i}
                    className={
                      showBoarding && boarding ? "text-sun" : undefined
                    }
                  >
                    <time>{time}</time>
                    {tomorrow && (
                      <span className="block text-mist">Tomorrow</span>
                    )}
                    {showBoarding && boarding && (
                      <span className="block">At platform</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-xs text-mist">
          Passenger service began on 11 August 2025.
        </p>
      )}
      {rows && !density && (
        <p className="text-xs text-mist">
          Trains hidden while street life is off.
        </p>
      )}
    </section>
  );
}
