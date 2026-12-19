// Integer kHz avoids cumulative tuning drift. City centres select a guide,
// not a predicted transmitter footprint. Source dates in radio_research.md.
export type Market = {
  city: string;
  lat: number;
  lon: number;
  stations: Record<number, string>;
};
const city = "Radio City",
  red = "Red FM",
  big = "BIG FM",
  mirchi = "Radio Mirchi",
  fever = "Fever";
const south = { 91100: city, 92700: big, 93500: red, 98300: mirchi };
const tamil = {
  91100: city,
  93500: "Suryan FM",
  98300: mirchi,
  106400: "Hello FM",
};
const metros = { ...south, 104000: fever, 104800: "Ishq" };
function market(
  city: string,
  lat: number,
  lon: number,
  stations: Market["stations"],
): Market {
  return { city, lat, lon, stations };
}
export const markets = [
  market("Bengaluru", 12.97, 77.59, {
    ...south,
    90400: "Radio Active / Namma Naadi",
    91900: "Indigo",
    95000: "Mirchi",
    100100: "Akashvani Classical",
    101300: "FM Rainbow",
    102900: "Vividh Bharati",
    104000: fever,
  }),
  market("Mysuru", 12.3, 76.64, { 92700: big, 93500: red, 104800: mirchi }),
  market("Mangaluru", 12.87, 74.84, { 92700: big, 93500: red, 98300: mirchi }),
  market("Hubballi–Dharwad", 15.39, 75.08, { 93500: red, 98300: "Mirchi" }),
  market("Kalaburagi", 17.33, 76.83, { 93500: red }),
  market("Chennai", 13.08, 80.27, { ...tamil, 92700: big }),
  market("Coimbatore", 11.02, 76.96, tamil),
  market("Madurai", 9.93, 78.12, {
    91900: city,
    93500: "Suryan FM",
    98300: mirchi,
    106400: "Hello FM",
  }),
  market("Hyderabad", 17.39, 78.49, {
    ...south,
    94300: fever,
    95000: "Mirchi",
    104000: "Kool 104 FM",
    106400: "Magic FM",
  }),
  market("Kochi", 9.97, 76.28, {
    91900: "Mango FM",
    93500: red,
    94300: "Club FM",
    104000: "Mirchi",
  }),
  market("Pune", 18.52, 73.86, {
    91100: city,
    93500: red,
    94300: fever,
    95000: big,
    98300: mirchi,
    104200: "Mirchi Love",
  }),
  market("Mumbai", 19.08, 72.88, metros),
  market("Delhi", 28.61, 77.21, {
    ...metros,
    95000: "Hit FM",
    107200: "Punjabi Fever",
  }),
  market("Kolkata", 22.57, 88.36, {
    91900: "Friends FM",
    92700: big,
    93500: red,
    94300: "Radio Nasha",
    98300: mirchi,
    104000: fever,
    104800: "Ishq",
  }),
];
export const manual = market("Manual", 0, 0, {});
export const mhz = (khz: number) => (khz / 1000).toFixed(1);
export function nearest(lat: number, lon: number) {
  let best = manual;
  let distance = 50;
  for (const market of markets) {
    const km =
      111.2 *
      Math.hypot(
        market.lat - lat,
        (market.lon - lon) * Math.cos((lat * Math.PI) / 180),
      );
    if (km < distance) {
      best = market;
      distance = km;
    }
  }
  return best;
}
export function nextFrequency(khz: number, direction: number, list: number[]) {
  const choices = direction > 0 ? list : [...list].reverse();
  if (choices.length)
    return choices.find((f) => (f - khz) * direction > 0) ?? choices[0];
  const candidate = khz + 100 * direction;
  return candidate > 108000 ? 87500 : candidate < 87500 ? 108000 : candidate;
}

const sites: Record<string, string> = {
  "Akashvani Classical": "https://akashvani.gov.in/radio/live.php",
  "FM Rainbow": "https://akashvani.gov.in/radio/live.php",
  "Vividh Bharati": "https://akashvani.gov.in/radio/live.php",
  "Radio City": "https://www.radiocity.in/",
  "Red FM": "https://www.redfmindia.in/",
  "Radio Mirchi": "https://mirchi.in/",
  Mirchi: "https://mirchi.in/",
  Indigo: "https://www.indigomusic.com/listen",
  "BIG FM": "https://www.bigfmindia.com/",
  Fever: "https://www.htmedia.in/radio",
};
export function broadcaster(name: string) {
  return sites[name];
}
