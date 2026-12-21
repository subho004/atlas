import { define } from "./define";
import type { Signal, Step } from "./types";
import { walkViews } from "../walk-views";

function task(
  event: Signal,
  text: string,
  hint: string,
  value?: string,
  min?: number,
): Step {
  return { text, hint, any: [{ event, value, min }] };
}
function walk(min: number, value?: string) {
  return task(
    "walk",
    "Walk " +
      min +
      " m" +
      (value ? " in " + (value === "Rain" ? "rain" : value + " person") : ""),
    "Select Walk (V) and follow an open street with W or the joystick. B changes perspective.",
    value,
    min,
  );
}
function climb(min: number) {
  return task(
    "fly",
    "Fly at " + min + " m or higher",
    "Use Fly, hold E to climb and move forward once above the target.",
    undefined,
    min,
  );
}
const low = task(
  "fly",
  "Steer below 70 m",
  "In Fly use preset 2 or descend with Q, then steer with W.",
  "low",
);
const swim = task(
  "swim",
  "Float at Agara Lake",
  "In Walk, open Places (M) and choose Agara Lake · swim.",
);
function field(name: string, step: Step): Step {
  const { x, y } = walkViews.find((p) => p.name === name)!;
  return {
    ...step,
    text: step.text + " at " + name,
    target: { name, x, y, radius: 85 },
    hint: "In Walk use Places (M) → " + name + ". " + step.hint,
  };
}
function at(time: string) {
  return task(
    "time",
    "Set " + time + " IST",
    "Use Environment (T). If already there, change away and back.",
    time,
  );
}
const morning = at("08:00"),
  noon = at("12:00"),
  sunset = at("18:00"),
  night = at("21:00");
function weather(value: string) {
  return task(
    "weather",
    "Change weather to " + value,
    "Open Environment (T). If already selected, switch away first.",
    value,
  );
}
function preset(value: string) {
  return task(
    "season",
    "Switch to " + value,
    "Use Season in Environment. Change away and back if needed.",
    value,
  );
}
const rain = weather("Rain"),
  clear = weather("Clear");
const wind = task(
  "wind",
  "Raise wind to 9 m/s or more",
  "Use the Wind slider in Environment. Move it below 9 first.",
  "strong",
);
const calm = task(
  "wind",
  "Lower wind to 1 m/s or less",
  "Move the Wind slider in Environment.",
  "calm",
);
const inspect = task(
  "inspect",
  "Inspect a building",
  "In Fly, click a building roof or mapped place.",
);
const person = task(
  "pedestrian",
  "Observe a pedestrian",
  "Face the pavement in Walk. Try Park · benches at 16:00 with population enabled.",
);
const traffic = task(
  "traffic",
  "Watch a passing vehicle",
  "In Walk face the road with population enabled. Try Outer Ring Road · buses.",
);
const search = task(
  "search",
  "Search for and reach a place in Bengaluru",
  "Use M and select a nearby result such as Urban Vault 477.",
);
const audio = task(
  "radio",
  "Start an audible original track",
  "Open Radio (I), unmute and play Canopy FM.",
);
const steer = task(
  "fly",
  "Fly in third person",
  "Use Fly and B for third person, then move forward.",
  "third",
);
const zoom = task(
  "camera",
  "Switch to first person",
  "B switches perspective. Switch away first if needed.",
  "first",
);
type Plan = [string, string, number, string, Step[], string, number];
function series(category: string, plans: Plan[]) {
  return plans.map(([id, title, min, description, steps, badge, stage]) =>
    define(id, title, category, min, description, steps, badge, stage),
  );
}
export const fieldwork = [
  ...series("Movement", [
    [
      "descent",
      "Reading the grid",
      2,
      "Pick out a cross street from high above, then descend until the lanes separate.",
      [climb(220), low],
      "Survey pilot",
      1,
    ],
    [
      "footing",
      "Find your feet",
      2,
      "Feel the difference between following a character and looking through their eyes.",
      [walk(5, "third"), walk(5, "first")],
      "Two perspectives",
      1,
    ],
    [
      "commuter",
      "Down to pavement",
      3,
      "Trace a low approach and cover the last stretch on foot.",
      [low, walk(15)],
      "Soft landing",
      2,
    ],
    [
      "lift",
      "Vertical departure",
      2,
      "Walk clear of the frontage and pull up into a chase view.",
      [walk(8), steer],
      "Rising star",
      2,
    ],
    [
      "shore",
      "Back on dry land",
      3,
      "Swim and walk again. Compare movement on the bank with floating.",
      [swim, walk(6)],
      "Amphibian",
      3,
    ],
    [
      "boulevard",
      "Follow the avenue",
      3,
      "Hold a line along the avenue, then check its alignment from above.",
      [field("27th Main Road", walk(16)), climb(180)],
      "Avenue scout",
      3,
    ],
    [
      "raingear",
      "Wet pavement",
      2,
      "Follow the glints on a wet street and rise into chase view to see the road from above.",
      [rain, walk(10, "Rain"), steer],
      "Rain boots",
      2,
    ],
    [
      "cockpit",
      "Out of chase view",
      2,
      "Frame the pilot, switch to a clear forward view and climb above the blocks.",
      [steer, zoom, climb(245)],
      "Cockpit view",
      3,
    ],
    [
      "gravity",
      "Free fall and recovery",
      2,
      "Start high and let gravity take over. Restore hover before the rooftops.",
      [
        climb(350),
        task(
          "gravity",
          "Enable gravity in Fly",
          "Press G in Fly. Start in hover.",
          "fall",
        ),
        task("gravity", "Switch back to hover", "Press G again.", "hover"),
      ],
      "Hover control",
      3,
    ],
    [
      "viaduct",
      "Under the viaduct",
      3,
      "Frame the elevated line from the pavement and compare it with the low flight view.",
      [field("Yellow Line · viaduct", walk(6, "first")), low],
      "Line tracer",
      4,
    ],
  ]),
  ...series("Environment", [
    [
      "first-light",
      "First light",
      1,
      "Move from pre-dawn street lights to the early morning sky.",
      [at("05:00"), at("06:00")],
      "Early riser",
      1,
    ],
    [
      "sky-cover",
      "Cloud cover",
      1,
      "Use a fixed viewpoint to compare diffuse light and direct sun.",
      [weather("Cloudy"), clear],
      "Cloud break",
      1,
    ],
    [
      "gust",
      "Wind tunnel",
      2,
      "Watch the same tree canopy at opposite ends of the wind range.",
      [calm, wind],
      "Wind gauge",
      2,
    ],
    [
      "shadow-play",
      "Shadow study",
      2,
      "Compare the same roof edges at noon with shadows disabled and restored.",
      [
        noon,
        task(
          "shadows",
          "Turn off shadows",
          "Use Shadows in Environment. Enable first if needed.",
          "off",
        ),
        task(
          "shadows",
          "Restore shadows",
          "Check Shadows in Environment.",
          "on",
        ),
      ],
      "Sundial",
      2,
    ],
    [
      "dust",
      "Summer haze",
      2,
      "Pick a distant tower as a visibility marker and clear the seasonal haze.",
      [preset("Summer"), clear, weather("Haze")],
      "Heat shimmer",
      2,
    ],
    [
      "storm",
      "Passing storm",
      3,
      "Build a windy shower, then calm the surface while the rain continues.",
      [wind, rain, calm],
      "Squall tracker",
      3,
    ],
    [
      "seasons",
      "Dry to wet",
      2,
      "Compare dry winter foliage with the monsoon preset and its aftermath.",
      [preset("Winter"), preset("Monsoon"), preset("Post-monsoon")],
      "Season keeper",
      3,
    ],
    [
      "reflections",
      "Last light on water",
      3,
      "Use the surface of the lake to compare dusk and a breezy night.",
      [sunset, swim, wind, night],
      "Lake lights",
      3,
    ],
    [
      "calendar",
      "Holiday morning",
      2,
      "Compare holiday activity with the automatic day profile at commuter time.",
      [
        morning,
        task(
          "activity",
          "Choose Holiday",
          "Use Day profile in Environment.",
          "Holiday",
        ),
        task(
          "activity",
          "Restore Calendar",
          "Select Calendar in Day profile.",
          "Calendar",
        ),
      ],
      "Calendar reader",
      3,
    ],
    [
      "timelapse",
      "Fast forward",
      2,
      "Watch the sun sweep across the skyline, then freeze the moving shadows.",
      [
        morning,
        task(
          "pace",
          "Run time at 600× or faster",
          "Use the time speed controls in Environment.",
          "fast",
        ),
        task(
          "pace",
          "Pause the clock",
          "Choose the paused time rate.",
          "pause",
        ),
      ],
      "Timekeeper",
      2,
    ],
    [
      "clearing",
      "Evening clearing",
      2,
      "Compare the distant skyline before and after sunset haze lifts.",
      [weather("Haze"), sunset, clear],
      "Horizon watcher",
      3,
    ],
  ]),
  ...series("Advanced", [
    [
      "night-shift",
      "The night shift",
      4,
      "Follow an evening shift from a place search to the lit street outside.",
      [search, sunset, walk(8), night],
      "Night porter",
      4,
    ],
    [
      "birdsong",
      "Park soundscape",
      5,
      "Give a birdwatching walk its own score and carry the music onto the path.",
      [
        audio,
        task(
          "bird",
          "Spot a park bird",
          "Choose Walk and Park · birds at 16:30. Look near the ground.",
        ),
        task(
          "listen",
          "Move 12 m with music",
          "Keep the original track audible while moving.",
          undefined,
          12,
        ),
      ],
      "Field recorder",
      5,
    ],
    [
      "shopfront",
      "Before opening",
      4,
      "Find the cafés in the morning and check the traffic and footfall on their street.",
      [
        morning,
        field("19th Main · cafés", traffic),
        field("19th Main · cafés", person),
      ],
      "Opening crew",
      4,
    ],
    [
      "lookout",
      "Roof to road",
      5,
      "Read building scale from the air and from a moving street-level view.",
      [climb(160), inspect, low, walk(10, "first")],
      "Scale model",
      5,
    ],
    [
      "downpour",
      "Last bus in the rain",
      5,
      "Wait for a bus in the rain and walk on after the weather clears.",
      [
        rain,
        field("Outer Ring Road · buses", {
          weather: "Rain",
          ...task(
            "traffic",
            "Spot a bus in the rain",
            "Try 08:35 with full population. Face the traffic.",
            "bus",
          ),
        }),
        clear,
        walk(10),
      ],
      "Bus shelter",
      5,
    ],
    [
      "fare",
      "From seat to street",
      6,
      "Board a passenger vehicle, follow a route, get out and finish on foot.",
      [
        task(
          "board",
          "Board a car or auto",
          "Try Walk at Outer Ring Road · buses at 08:35. Press J near a vehicle.",
        ),
        task("destination", "Choose a stop", "Use Destination → Short ride."),
        task("dropoff", "Reach your stop", "Stay aboard with Places closed."),
        task("exit", "Exit voluntarily", "Press J once stopped."),
        walk(8),
      ],
      "Route finisher",
      6,
    ],
    [
      "day-return",
      "Two shifts on Main",
      6,
      "Visit the same road in morning and evening light with a rooftop survey between walks.",
      [
        morning,
        field("27th Main Road", walk(6)),
        climb(200),
        night,
        field("27th Main Road", walk(6, "third")),
      ],
      "Return visitor",
      6,
    ],
    [
      "watershed",
      "Water from above",
      6,
      "Follow monsoon weather from the sky to the lake surface, then climb back into clear air.",
      [
        preset("Monsoon"),
        task(
          "fly",
          "Steer through rain",
          "Set Rain if needed and move in Fly.",
          "Rain",
        ),
        swim,
        clear,
        climb(180),
      ],
      "Water cycle",
      6,
    ],
  ]),
];
