import { define } from "./define";
import { regional } from "./regional";
import { geography } from "./geography";
import { street } from "./street";
import { journeys } from "./journeys";
import { fieldwork } from "./fieldwork";
import type { Mission } from "./types";

type Step = Mission["steps"][number];

function visit(name: string, x: number, y: number, hint: string): Step {
  return {
    text: "Reach " + name,
    target: { name, x, y, radius: 55 },
    any: [{ event: "visit" }],
    hint,
  };
}

const walk: Step = {
  text: "Walk 5 m along a street",
  hint: "Select Walk (V). Hold W or push the joystick along an open path.",
  any: [{ event: "walk", min: 5 }],
};
const find: Step = {
  text: "Search and reach a place in HSR",
  hint: "Open HSR Layout (M). Try “urbanvault477” and choose an in-scene search result. Use Fly for a difficult landing.",
  any: [{ event: "search" }],
};
const dark: Step = {
  text: "Change the time to night",
  hint: "In Environment (T), set 20:00 IST. Look for lit windows and pools of light under lamps.",
  any: [{ event: "time", value: "night" }],
};
const rain: Step = {
  text: "Change the weather to Rain",
  hint: "Open Environment (T). If it’s already raining, choose Clear first. Look down at the road.",
  any: [{ event: "weather", value: "Rain" }],
};
const replay = "Try 18 Dec 2026, Clear, Weekday, 100% population, then Replay.";
const signalHint =
  "Open Radio (I) and play Canopy FM or Afterglow. If playback fails, favourite a bundled station.";
const route =
  "In Walk, try Outer Ring Road · buses at 08:35. Choose Ride (J) within 24 m.";
const park = visit(
  "Swabhiman Park",
  55.44,
  -431.6,
  "In Walk, open HSR Layout (M) and choose Swabhiman Park from Quick tours.",
);
const crossing = visit(
  "Residential · zebra",
  -1573.768,
  169.226,
  "Choose Walk, then HSR Layout → Residential · zebra at 08:15. " + replay,
);

export const missions: Mission[] = [
  {
    id: "steps",
    title: "First footsteps",
    description:
      "Leave the aerial view and feel the scale of the kerb on foot.",
    stage: 1,
    category: "Movement",
    difficulty: "Easy",
    minutes: 1,
    requires: ["movement"],
    steps: [walk],
    points: 10,
    badge: "Street explorer",
  },
  {
    id: "lens",
    title: "A change of perspective",
    description:
      "See how the camera follows your movement from a different angle.",
    stage: 1,
    category: "Movement",
    difficulty: "Easy",
    minutes: 1,
    requires: ["camera"],
    steps: [
      {
        text: "Switch between first and third person",
        hint: "Press B or tap the 1st / 3rd control. Drag to look around.",
        any: [{ event: "camera" }],
      },
    ],
    points: 10,
    badge: "New perspective",
  },
  {
    id: "skyline",
    title: "Above the rooftops",
    description: "Trace the long roads of HSR from above the district.",
    stage: 1,
    category: "Movement",
    difficulty: "Easy",
    minutes: 1,
    requires: ["flight"],
    steps: [
      {
        text: "Fly at least 150 m above ground",
        hint: "In Fly, hold Ascend (E). If already high, move forward or climb a little.",
        any: [{ event: "fly", min: 150 }],
      },
    ],
    points: 10,
    badge: "High flier",
  },
  {
    id: "find",
    title: "A name on the map",
    description:
      "Try a compact business name and follow the result to its street.",
    stage: 2,
    category: "Search",
    difficulty: "Easy",
    minutes: 1,
    requires: ["places"],
    steps: [find],
    points: 15,
    badge: "Place finder",
  },
  {
    id: "facade",
    title: "Behind the address",
    description:
      "Pick out a roof from above and see what Atlas knows about the site.",
    stage: 2,
    category: "Architecture",
    difficulty: "Easy",
    minutes: 1,
    requires: ["architecture"],
    steps: [
      {
        text: "Inspect a building or mapped place",
        hint: "In Fly, click a building roof without dragging. Try a different roof if it has no record.",
        any: [{ event: "inspect" }],
      },
    ],
    points: 15,
    badge: "Roof reader",
  },
  {
    id: "gardens",
    title: "A pocket of green",
    description:
      "Compare the tree cover in two HSR parks. Look for gaps in the shadows across the paths.",
    stage: 2,
    category: "City",
    difficulty: "Easy",
    minutes: 2,
    requires: ["parks"],
    steps: [
      park,
      visit(
        "Sector 2 Park",
        690.22,
        -579.62,
        "In Walk, head east or choose Sector 2 Park in HSR Layout.",
      ),
    ],
    points: 20,
    badge: "Park visitor",
  },
  {
    id: "neighbours",
    title: "People on the pavement",
    description:
      "Watch how walkers share a narrow pavement or pause at a park bench.",
    stage: 3,
    category: "People",
    difficulty: "Easy",
    minutes: 1,
    requires: ["life"],
    steps: [
      {
        text: "Watch a nearby pedestrian",
        hint:
          "In Walk, choose Park · benches at 16:00 or 27th Main · shopfronts at 08:35. " +
          replay,
        any: [{ event: "pedestrian" }],
      },
    ],
    points: 15,
    badge: "People watcher",
  },
  {
    id: "wildlife",
    title: "Paws and wings",
    description:
      "Look along the verge for a dog or follow a bird to its perch.",
    stage: 3,
    category: "Wildlife",
    difficulty: "Easy",
    minutes: 2,
    requires: ["animals"],
    steps: [
      {
        text: "Spot a nearby animal or bird",
        hint:
          "In Walk, choose Neighbourhood · verge at 07:15 or Park · birds at 16:30. " +
          replay,
        any: [{ event: "animal" }, { event: "bird" }],
      },
    ],
    points: 20,
    badge: "Urban naturalist",
  },
  {
    id: "junction",
    title: "Rush hour",
    description:
      "Watch the flow of two-wheelers, autos and larger vehicles along a busy road.",
    stage: 3,
    category: "Traffic",
    difficulty: "Easy",
    minutes: 1,
    requires: ["traffic"],
    steps: [
      {
        text: "Watch a nearby vehicle",
        hint: "In Walk, choose Outer Ring Road · buses at 08:35. " + replay,
        any: [{ event: "traffic" }],
      },
    ],
    points: 15,
    badge: "Traffic spotter",
  },
  {
    id: "ride",
    title: "Along for the ride",
    description:
      "Catch an auto or car on its own route and step out farther down the street.",
    stage: 4,
    category: "Travel",
    difficulty: "Standard",
    minutes: 3,
    requires: ["ride"],
    steps: [
      {
        text: "Board a nearby auto or car",
        hint: route + " " + replay,
        any: [{ event: "board" }],
      },
      {
        text: "Ride 25 m or more, then choose Exit",
        hint: "The vehicle steers. W speeds up, S brakes. Exit with J after travelling. If interrupted, board again.",
        any: [{ event: "journey", min: 25 }],
      },
    ],
    points: 30,
    badge: "First journey",
  },
  {
    id: "dropoff",
    title: "Door to door",
    stage: 4,
    category: "Travel",
    minutes: 3,
    difficulty: "Standard",
    description:
      "Pick a destination and follow your driver through real junctions to a nearby stopping point.",
    requires: ["ride"],
    steps: [
      {
        text: "Choose a destination on board",
        hint: "In Walk, board a nearby auto or car. Press M and tap a road, search for a nearby place or choose Short ride.",
        any: [{ event: "destination" }],
      },
      {
        text: "Stay aboard until your driver stops",
        hint: "The driver follows traffic. Release the brake and close Places. You can change the route with M.",
        any: [{ event: "dropoff" }],
      },
    ],
    points: 35,
    badge: "Route finder",
  },
  {
    id: "crossing",
    title: "Right of way",
    description:
      "Visit a zebra crossing and see who shares the road. Look for a scooter slowing for cattle.",
    stage: 4,
    category: "Traffic",
    difficulty: "Standard",
    minutes: 2,
    requires: ["traffic", "interaction", "parks"],
    steps: [
      crossing,
      {
        text: "Watch traffic or a crossing here",
        hint: "Face the stripes. A passing vehicle also counts if nobody crosses.",
        target: crossing.target,
        any: [{ event: "crossing" }, { event: "yield" }, { event: "traffic" }],
      },
    ],
    points: 25,
    badge: "Crossing observer",
  },
  {
    id: "dusk",
    title: "Blue hour",
    description:
      "Catch the warm light near sunset and watch the city light up.",
    stage: 5,
    category: "Environment",
    difficulty: "Easy",
    minutes: 2,
    requires: ["time"],
    steps: [
      {
        text: "Set an evening or dawn time",
        hint: "Open Environment (T) and set 17:30 or 06:30 IST.",
        any: [{ event: "time", value: "golden" }],
      },
      dark,
    ],
    points: 20,
    badge: "Twilight explorer",
  },
  {
    id: "rain",
    title: "First drops",
    description:
      "Bring a shower to the neighbourhood and look for wet reflections.",
    stage: 5,
    category: "Environment",
    difficulty: "Easy",
    minutes: 1,
    requires: ["weather"],
    steps: [rain],
    points: 10,
    badge: "Rain watcher",
  },
  {
    id: "lake",
    title: "Into Agara Lake",
    description: "Feel how the surface supports you as you approach the shore.",
    stage: 5,
    category: "Environment",
    difficulty: "Easy",
    minutes: 1,
    requires: ["water"],
    steps: [
      {
        text: "Float in the lake",
        hint: "Choose HSR Layout → Agara Lake · swim. Once afloat, move towards shore.",
        any: [{ event: "swim" }],
      },
    ],
    points: 15,
    badge: "Lake swimmer",
  },
  {
    id: "airwaves",
    title: "Tune in",
    description:
      "Try an original Atlas score as a soundtrack for your next trip.",
    stage: 5,
    category: "Sound",
    difficulty: "Easy",
    minutes: 1,
    requires: ["radio"],
    steps: [
      {
        text: "Play a bundled track",
        hint: signalHint,
        any: [{ event: "radio" }, { event: "radioFallback" }],
      },
    ],
    points: 15,
    badge: "Station finder",
  },
  {
    id: "weekend",
    title: "Saturday pace",
    description: "Compare street activity on a working day and a weekend.",
    stage: 5,
    category: "Environment",
    difficulty: "Easy",
    minutes: 2,
    requires: ["activity"],
    steps: [
      {
        text: "Set the Weekday profile",
        hint: "In Environment → Street life, change Day profile. Try 19th Main · cafés at 08:35.",
        any: [{ event: "activity", value: "Weekday" }],
      },
      {
        text: "Switch to Weekend",
        hint: "Stay on this street and compare the new mix of commuters and customers.",
        any: [{ event: "activity", value: "Weekend" }],
      },
    ],
    points: 20,
    badge: "Weekend observer",
  },
  {
    id: "almanac",
    title: "A different season",
    description:
      "Move the calendar forward and track the sun from midday to night.",
    stage: 6,
    category: "Environment",
    difficulty: "Standard",
    minutes: 3,
    requires: ["time"],
    steps: [
      {
        text: "Change the date",
        hint: "Choose another month in Environment and check the seasonal preset.",
        any: [{ event: "date" }],
      },
      {
        text: "Set daylight hours",
        hint: "Set 12:00 IST and check the sun altitude.",
        any: [{ event: "time", value: "day" }],
      },
      dark,
    ],
    points: 30,
    badge: "Sun tracker",
  },
  {
    id: "commute",
    title: "Walking soundtrack",
    description:
      "Follow the pavement with your own mix of music and city sounds.",
    stage: 6,
    category: "Sound",
    difficulty: "Standard",
    minutes: 2,
    requires: ["movement", "radio"],
    steps: [
      walk,
      {
        text: "Travel 15 m with a bundled track playing",
        hint: signalHint + " Keep moving after you minimise Radio.",
        any: [{ event: "listen", min: 15 }, { event: "radioFallback" }],
      },
    ],
    points: 25,
    badge: "Sound of the city",
  },
  {
    id: "circuit",
    title: "From park to high street",
    description:
      "Start under the canopy, take a lakeside detour and find a business after a shower.",
    stage: 6,
    category: "Advanced",
    difficulty: "Advanced",
    minutes: 6,
    requires: ["parks", "places", "movement", "weather"],
    after: ["steps"],
    steps: [
      park,
      walk,
      {
        ...visit(
          "Agara Lake Trail",
          314.7,
          569.64,
          "In Walk, use the Agara Lake Trail shortcut, or skip ahead by changing the weather to Rain.",
        ),
        optional: true,
      },
      rain,
      find,
    ],
    points: 50,
    badge: "HSR discoverer",
  },
  ...fieldwork,
  ...geography,
  ...street,
  ...journeys,
  ...regional,
  define(
    "site-survey",
    "From crane to kerb",
    "City",
    3,
    "Survey a fictional building project from two heights.",
    [
      {
        text: "Frame a simulated site in Fly",
        any: [{ event: "worksite", value: "aerial" }],
        hint: "In Fly, open Bengaluru and choose Construction demo · East. Try 18 Dec 2026 at 10:00 for the concrete frame.",
      },
      {
        text: "Look towards the building from the street",
        any: [{ event: "worksite", value: "street" }],
        hint: "Switch to Walk and choose Construction demo · East again. Stay outside the barriers.",
      },
    ],
    "Site observer",
  ),
];
