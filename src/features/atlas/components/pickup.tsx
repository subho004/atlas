import { dayType, shopsOpen } from "../engine/shop-hours";
import { ist } from "../climate";
import { emit } from "../missions/events";
import { useAtlas, useAtlasFields } from "../store";

// Public side of the ST2 display in tileset.extras.shopLights.
export function Pickup() {
  const { x, y, walk, switching, ride, preferences } = useAtlasFields(
    "x",
    "y",
    "walk",
    "switching",
    "ride",
    "preferences",
  );
  const now = useAtlas((s) => Math.floor(s.now / 60_000) * 60_000);
  const time = ist(now);
  const hour = Number(time.slice(11, 13)) + Number(time.slice(14, 16)) / 60;
  if (!walk || switching || ride?.riding) return <p>Approach on foot</p>;
  if (!shopsOpen(hour, dayType(now, preferences.profile)))
    return <p>Simulated stall closed · try noon</p>;
  if (x < 1287.175 || x > 1290.4 || Math.abs(y + 561.6) > 1.91)
    return <p>Walk up to the fruit display on 27th Main</p>;
  return (
    <button className="tool px-2 text-sun" onClick={() => emit("pickup")}>
      Collect fruit basket
    </button>
  );
}
