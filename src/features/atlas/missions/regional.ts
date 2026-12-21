import { define } from "./define";
import type { Step } from "./types";

export const sites = {
  "BTM Layout Metro Station": "4dae8b87-9248-4103-afcc-d3941abe9003",
  "Nexus Mall Koramangala": "5a13dd5d-8910-42a8-95e5-d2e79f57b346",
  "MG Road Metro Station": "a3069584-248f-4992-86f6-07d5a1ccedc1",
  "Indiranagar metro station": "5f961554-819f-4008-a799-0a1763fa45b8",
  "Whitefield Railway Station": "f427713e-4008-40f3-8817-58530ef7146f",
  "Cubbon Park": "612fde1b-3fd5-43d5-a262-db67fafc7092",
  "Hebbal Flyover": "8547adc0-e4c5-4923-8e0a-da5bd7409973",
  "Yelahanka Lake": [
    "cf10b4da-fcac-477c-be93-acf21f9494ea",
    "6d94c859-6a53-4ecd-89c9-6ce0898a3bcd",
  ],
  "Electronic City Park": "ec800a20-975f-4d78-ae5f-72240209eb23",
  "Madavara Metro Station": "metro-BIET",
};
function visit(name: keyof typeof sites): Step {
  return {
    text: "Find " + name,
    hint:
      "Open Places (M), search for “" +
      name +
      "” across Bengaluru and select the result. Wait for the camera to settle.",
    any: [sites[name]]
      .flat()
      .map((id) => ({ event: "search", value: "site/" + id })),
  };
}
export const regional = [
  define(
    "south-link",
    "From BTM to Koramangala",
    "City",
    2,
    "Compare the station block with a busy shopping destination.",
    [visit("BTM Layout Metro Station"), visit("Nexus Mall Koramangala")],
    "South Bengaluru",
    1,
  ),
  define(
    "purple-link",
    "Along the Purple Line",
    "Travel",
    3,
    "Follow two stops on the map from the air.",
    [
      visit("MG Road Metro Station"),
      {
        text: "Move in Fly at 100 m altitude or higher",
        hint: "Stay in Fly and hold W after arriving.",
        any: [{ event: "fly", value: "high", min: 100 }],
      },
      visit("Indiranagar metro station"),
    ],
    "Purple corridor",
    1,
  ),
  define(
    "north-waters",
    "From interchange to lake",
    "Environment",
    3,
    "Watch the road network thin out north of Hebbal.",
    [
      visit("Hebbal Flyover"),
      {
        text: "Set the clock to golden hour",
        hint: "Open Environment and set 17:45 IST.",
        any: [{ event: "time", value: "golden" }],
      },
      visit("Yelahanka Lake"),
    ],
    "Northern light",
    2,
  ),
  define(
    "park-shift",
    "Parks across the city",
    "City",
    4,
    "Compare the park around Electronic City with the centre after rain.",
    [
      visit("Electronic City Park"),
      {
        text: "Switch to Rain",
        hint: "Use Environment (T) to switch from Clear to Rain.",
        any: [{ event: "weather", value: "Rain" }],
      },
      visit("Cubbon Park"),
    ],
    "Park survey",
    2,
  ),
  define(
    "rail-ends",
    "Two railway gateways",
    "Travel",
    4,
    "Compare a suburban railway station with the western end of the Green Line.",
    [
      visit("Whitefield Railway Station"),
      visit("Madavara Metro Station"),
      {
        text: "Walk 12 m after arrival",
        hint: "Switch to Walk and follow an open street on the verge.",
        any: [{ event: "walk", min: 12 }],
      },
    ],
    "Terminal explorer",
    2,
  ),
];
