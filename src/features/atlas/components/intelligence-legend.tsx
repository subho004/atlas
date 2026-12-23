import { asset } from "@/lib/assets";
import { BuildingAccuracy } from "./building-accuracy";
import { useIntel, bandCount, layers } from "../intelligence";
export function Legend() {
  const {
    showAccuracy,
    accuracy,
    layer,
    minimum,
    heights,
    traffic,
    vehicles,
    heightError,
  } = useIntel();
  const [, unit, mid, high, source, notes] = layers[layer];
  const labels =
    layer === 1
      ? ["Local", "Collector", "Arterial"]
      : ["1–" + (mid - 1), mid + "–" + (high - 1), high + "+"];
  return (
    <div className="grid gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        {["bg-heat-low", "bg-heat-mid", "bg-heat-high"].map(
          (color, i) =>
            i < bandCount(layer) &&
            i + 1 >= minimum && (
              <span key={color} className="flex items-center gap-1">
                <span className={color + " size-2.5 rounded-sm"} />
                {layer === 1
                  ? labels[i]
                  : [
                      mid === 2 ? "1" : labels[0],
                      high - mid === 1 ? mid : labels[1],
                      labels[2],
                    ][i]}
              </span>
            ),
        )}
        <span className="text-mist">
          {unit} · {layer === 9 ? "~1 km source" : "128 m cells"}
        </span>
      </div>
      <p className="text-mist">
        {source.scope}. {notes}{" "}
        <a
          href={asset("/atlas/intelligence-notices.txt")}
          target="_blank"
          rel="noreferrer"
          className="text-sun underline"
        >
          Data credits
        </a>
      </p>
      {layer === 9 && (
        <a
          className="text-sun underline"
          target="_blank"
          rel="noreferrer"
          href="https://hub.worldpop.org/geodata/summary?id=31771"
        >
          WorldPop · adapted under CC BY 4.0
        </a>
      )}
      {layer === 8 && (
        <a
          className="text-sun underline"
          target="_blank"
          rel="noreferrer"
          href="https://esa-worldcover.org/en/data-access"
        >
          © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel
          data (2021) processed by ESA WorldCover consortium · CC BY 4.0
        </a>
      )}
      {heights && (
        <div>
          <BuildingAccuracy />
          {!(showAccuracy && accuracy) && (
            <>
              <div className="flex gap-2">
                <span className="text-roof-low">1–11 m</span>
                <span className="text-roof-mid">12–29 m</span>
                <span className="text-roof-high">30 m+</span>
              </div>
              <p className="text-mist">
                Overture and OSM · 16–21 Dec 2026 · 1 km square. Rounded heights
                include estimates from floors and 2023 satellite data across
                Bengaluru.
              </p>
            </>
          )}
          {heightError && (
            <p role="alert">Local heights unavailable. Retrying.</p>
          )}
        </div>
      )}
      {traffic && (
        <p>
          ● Simulated traffic ·{" "}
          {vehicles === undefined
            ? "Unavailable"
            : vehicles + " active vehicles"}
          . Larger dots show more vehicles per 128 m cell. Local simulation
          only.
        </p>
      )}
    </div>
  );
}
