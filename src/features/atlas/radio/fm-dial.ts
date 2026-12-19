import { markets, mhz, nextFrequency, type Market } from "./fm-guide";
import { streamUrl, type Personal } from "./catalogue";

export type Dial = {
  market: Market;
  khz: number;
  mapped: number[];
};
export const initialDial: Dial = { market: markets[0], khz: 91900, mapped: [] };

export function createDial(
  read: () => Dial,
  update: (state: Dial) => void,
  hardware: () => boolean,
  play: (source: Personal) => void,
  programme?: () => void,
) {
  const mapping = new Map<Market, Map<number, string>>();
  function select(khz: number, market = read().market) {
    if (
      !Number.isInteger(khz) ||
      khz < 87500 ||
      khz > 108000 ||
      khz % 100 !== 0
    )
      return;
    update({
      khz,
      market,
      mapped: Array.from(mapping.get(market)?.keys() ?? []).sort(
        (a, b) => a - b,
      ),
    });
    if (hardware()) connect();
    return true;
  }
  function tune(khz = read().khz) {
    const attached = hardware();
    if (!select(khz) || attached) return;
    if (read().mapped.includes(khz)) return playMapped(khz);
    programme?.();
  }
  function connect() {
    const { khz } = read();
    play({ provider: "fm", khz, title: mhz(khz) + " FM" });
  }
  function playMapped(khz = read().khz) {
    const { market } = read();
    const url = mapping.get(market)?.get(khz);
    if (!url) return;
    update({ ...read(), khz });
    play({
      provider: "custom",
      url,
      title: mhz(khz) + " · " + new URL(url).hostname,
      khz,
      market: market.city,
    });
  }
  function assign(value: string) {
    const url = streamUrl(value);
    if (!url)
      return "Use a direct HTTPS audio URL with CORS. Playlists aren’t supported.";
    const { khz, market } = read();
    if (!mapping.has(market)) mapping.set(market, new Map());
    const presets = mapping.get(market)!;
    if (presets.size >= 24 && !presets.has(khz))
      return "Remove a mapped stream before adding another.";
    presets.set(khz, url);
    update({ ...read(), mapped: [...presets.keys()].sort((a, b) => a - b) });
    playMapped();
  }
  function forget() {
    const { khz, market } = read();
    mapping.get(market)?.delete(khz);
    update({ ...read(), mapped: read().mapped.filter((x) => x !== khz) });
  }
  function step(direction: number) {
    const { khz, market, mapped } = read();
    const presets = [
      ...new Set([...Object.keys(market.stations).map(Number), ...mapped]),
    ].sort((a, b) => a - b);
    tune(nextFrequency(khz, direction, presets));
  }
  return {
    select,
    tune,
    connect,
    step,
    assign,
    forget,
    playMapped,
    clear: () => mapping.clear(),
  };
}
