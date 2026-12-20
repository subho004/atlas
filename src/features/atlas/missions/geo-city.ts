import { tours } from "../quick-tours";
import { define } from "./define";
import type { Step } from "./types";

// Featured district reference points. Walk resolves each to a clear verge.
const stops = [
  { name: "17th Cross Road", x: -823.29, y: -286.92 },
  { name: "Agara Lake Trail", x: 314.7, y: 569.64 },
  { name: "19th Main Road", x: 527.34, y: 240.95 },
  { name: "27th Main Road", x: 1190.63, y: -1144.07 },
  { name: "ITI Layout Lake", x: -57.43, y: -1430.46 },
  { name: "Sector 2 Park", x: 690.22, y: -579.62 },
  { name: "National Public School HSR", x: 327.61, y: 170.06 },
  { name: "HSR Friends Park", x: 287.34, y: -811.16 },
  { name: "Swabhiman Park", x: 55.44, y: -431.6 },
  { name: "HSR Layout BDA Complex", x: -275.44, y: -139.24 },
  ...tours,
];

export function districtTarget(name: string, radius = 75) {
  const p = stops.find((point) => point.name === name);
  if (!p) throw Error("Unknown tour " + name);
  return { name, x: p.x, y: p.y, radius };
}
function at(name: string, step?: Step): Step {
  const target = districtTarget(name);
  return {
    target,
    text: step ? step.text + " near " + name : "Reach " + name,
    hint:
      "Select Walk, open M and choose " +
      name +
      " from Quick tours. " +
      (step?.hint ?? ""),
    any: step?.any ?? [{ event: "visit" }],
  };
}
const walk = (min: number): Step => ({
  text: "Walk " + min + " m",
  any: [{ event: "walk", min }],
  hint: "Move along a clear path with W or the joystick.",
});
const light = (text: string): Step => ({
  text: "Set " + text + " IST",
  any: [{ event: "time", value: text }],
  hint: "Change the clock in Environment (T).",
});
const change = (value: string): Step => ({
  text: "Switch to " + value,
  any: [{ event: "weather", value }],
  hint: "Use Environment (T). If already selected, change away and back.",
});
const lens = (value: string): Step => ({
  text: "Switch to " + value + " person",
  any: [{ event: "camera", value }],
  hint: "Press B to change perspective.",
});
const day = light("12:00"),
  gold = light("17:45"),
  night = light("20:00");
const high: Step = {
  text: "Climb above 170 m",
  any: [{ event: "fly", min: 170 }],
  hint: "Switch to Fly and steer or climb.",
};
const cafe = "19th Main · cafés",
  market = "27th Main · shopfronts",
  bda = "HSR Layout BDA Complex",
  main = "19th Main Road",
  lake = "Agara Lake Trail",
  park = "HSR Friends Park",
  viaduct = "Yellow Line · viaduct",
  cross = "17th Cross Road",
  verge = "Neighbourhood · verge",
  zebra = "Residential · zebra",
  school = "National Public School HSR",
  bus = "Outer Ring Road · buses";
function city(
  id: string,
  title: string,
  minutes: number,
  description: string,
  steps: Step[],
  badge: string,
  stage?: number,
) {
  return define(
    "city-" + id,
    title,
    "City",
    minutes,
    description,
    steps,
    badge,
    stage,
  );
}
export const cityRoutes = [
  city(
    "basket",
    "Fruit counter pickup",
    2,
    "Collect a basket at a fictional outdoor stall on 27th Main and return to the pavement.",
    [
      at(market, {
        text: "Collect the simulated order",
        hint: "Set noon. Walk forward from the shopfronts tour until the counter is within reach.",
        any: [{ event: "pickup" }],
      }),
      at(market, {
        text: "Back away from the display to the pavement",
        hint: "Hold S to step back at least 5 m toward the starting point.",
        any: [{ event: "walk", value: "back-at-pavement", min: 1 }],
      }),
    ],
    "Market runner",
    1,
  ),
  city(
    "street",
    "Coffee on the corner",
    1,
    "See how the café fronts change as you walk down 19th Main.",
    [
      at(cafe, walk(8)),
      at(cafe, {
        text: "Look for foot traffic",
        hint: "Face the pavement. Try 08:35 with 100% population.",
        any: [{ event: "pedestrian" }],
      }),
    ],
    "Café regular",
    1,
  ),
  city(
    "rail",
    "Under the Yellow Line",
    1,
    "Frame the viaduct without your avatar obscuring the piers.",
    [at(viaduct, lens("first"))],
    "Pier spotter",
    1,
  ),
  city(
    "bend",
    "A cross road from above",
    2,
    "Trace the 17th Cross grid from pavement to skyline.",
    [at(cross), high],
    "Grid reader",
  ),
  city(
    "shops",
    "After closing time",
    2,
    "Watch the shopfront lighting change on 27th Main.",
    [at(market, day), at(market, night)],
    "Night shopper",
  ),
  city(
    "rain",
    "Shelter at the complex",
    3,
    "Walk the wet approach to BDA Complex and wait for a break in the rain.",
    [
      at(bda, change("Rain")),
      at(bda, {
        ...walk(7),
        text: "Walk 7 m in the rain",
        any: [{ event: "walk", value: "Rain", min: 7 }],
      }),
      at(bda, change("Clear")),
    ],
    "Arcade walker",
  ),
  city(
    "lake",
    "Shore to open water",
    2,
    "Use the lake trail as a starting point for a swim.",
    [
      at(lake),
      {
        text: "Float in the lake",
        hint: "Choose the swim shortcut in M.",
        any: [{ event: "swim" }],
      },
    ],
    "Trail swimmer",
  ),
  city(
    "line",
    "Following 19th Main",
    3,
    "Start on the northern stretch and follow the street south to its café frontage.",
    [at(main, walk(10)), at(cafe)],
    "Main road scout",
  ),
  city(
    "class",
    "School run",
    3,
    "Compare the street by the school during term and on a holiday.",
    [
      at(school, {
        text: "Set Weekday activity",
        hint: "Use the activity profile in T.",
        any: [{ event: "activity", value: "Weekday" }],
      }),
      at(school, {
        text: "Switch to Holiday",
        hint: "Use the activity profile in T.",
        any: [{ event: "activity", value: "Holiday" }],
      }),
    ],
    "School gate",
  ),
  city(
    "south",
    "Southern shoreline",
    3,
    "Look for the southern waterline in haze, then check the outline from above.",
    [at("ITI Layout Lake", change("Haze")), high, change("Clear")],
    "Lake mapper",
  ),
  city(
    "kerb",
    "Crossing at eye level",
    2,
    "Compare the width of the zebra stripes from both street cameras.",
    [at(zebra, lens("third")), at(zebra, lens("first"))],
    "Kerb surveyor",
  ),
  city(
    "gardens",
    "The evening park circuit",
    4,
    "Catch the last light at Sector 2 and finish on the paths near HSR Friends Park.",
    [at("Sector 2 Park", gold), at(park, walk(14)), at(park, night)],
    "Park rambler",
  ),
  city(
    "verge",
    "From lanes to avenues",
    3,
    "Compare a residential verge on foot with the width of 27th Main from the air.",
    [at(verge, walk(6)), at("27th Main Road"), high],
    "Street surveyor",
  ),
  city(
    "journey",
    "Bus corridor",
    3,
    "Check how the ring road feels during working hours and after dark.",
    [
      at(bus, day),
      at(bus, {
        text: "Spot moving traffic",
        hint: "Face the carriageway with population enabled.",
        any: [{ event: "traffic" }],
      }),
      at(bus, night),
    ],
    "Roadside observer",
  ),
  city(
    "benches",
    "Between the benches",
    2,
    "Walk in third person so you can see how much room there is beside the benches.",
    [at("Park · benches", lens("third")), at("Park · benches", walk(9))],
    "Park guide",
  ),
  city(
    "dawn",
    "Before the city wakes",
    3,
    "Watch the light return on the path by Agara Lake.",
    [
      at(lake, night),
      at(lake, light("06:20")),
      at(lake, {
        text: "Walk 10 m beside the bank during the 06:00 hour",
        hint: "Stay on the dry trail within 45 m of the water. Look for the simulated reed fringe and compare the wet edge in Monsoon and Winter. Reset to 06:20 if needed.",
        any: [{ event: "walk", min: 10, value: "dawn-bank" }],
      }),
    ],
    "Dawn rambler",
  ),
  city(
    "transfer",
    "Two levels of transit",
    4,
    "Start at the bus corridor, then inspect the elevated line from below and above.",
    [at(bus), at(viaduct, walk(6)), high],
    "Transit mapper",
  ),
  city(
    "service",
    "The wet crossing",
    2,
    "Walk the approach to the Service Road crossing before the road gets wet.",
    [
      at("Service Road · crossing", walk(6)),
      at("Service Road · crossing", change("Rain")),
    ],
    "Drainage scout",
  ),
  city(
    "retail",
    "From counter to café",
    3,
    "Browse the shopfronts on foot, then move to the cafés for the evening.",
    [at(market, walk(12)), at(cafe, gold)],
    "High street guide",
  ),
  city(
    "square",
    "A civic detour",
    4,
    "Follow the change in scale from the complex to the park and back to street life.",
    [
      at(bda),
      at("Swabhiman Park", lens("first")),
      at("Swabhiman Park", walk(12)),
      at(bda, lens("third")),
    ],
    "Neighbourhood guide",
  ),
  city(
    "commute",
    "On the auto route",
    4,
    "Look out for street activity on the auto route before walking the last block to school.",
    [
      at("Auto-rickshaw route", {
        text: "Watch a passing vehicle",
        any: [{ event: "traffic" }],
        hint: "Look down the road with population enabled.",
      }),
      at(main),
      at(school, walk(8)),
    ],
    "Local navigator",
  ),
];
