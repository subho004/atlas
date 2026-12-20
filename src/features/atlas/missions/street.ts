import { define } from "./define";
import type { Mission, Rule, Step } from "./types";

import { walkViews } from "../walk-views";
import { tours } from "../quick-tours";

const vantagePoints = [...walkViews, ...tours];
export const sightings = new Map<
  Step,
  { x: number; y: number; name: string; bearing: number; time: string }
>();

function field(category: string) {
  return (
    id: string,
    title: string,
    description: string,
    badge: string,
    ...steps: Step[]
  ) => {
    const mission = define(
      id,
      title,
      category,
      steps.length === 1 ? 2 : steps.length * 2,
      description,
      steps,
      badge,
    );
    mission.area = steps.map((s) => sightings.get(s)).find(Boolean);
    return mission;
  };
}

function observation(event: Rule["event"]) {
  return (value: string | undefined, text: string, view: string): Step => {
    const [name, time] = view.split(" at ");
    const point = vantagePoints.find((v) => v.name === name);
    if (!point) throw Error("Unknown street viewpoint " + name);
    const step: Step = {
      text,
      any: [{ event, value }],
      hint:
        "In Walk, try " +
        view +
        ". Set 18 Dec 2026, Weekday, Clear and 100% population. Replay, close the panel and look around. Any street counts.",
    };
    sightings.set(step, { ...point, time });
    return step;
  };
}
const person = observation("streetPerson");
const animal = observation("animal");
const action = observation("streetAnimal");
const motor = observation("streetMotor");
const traffic = observation("traffic");
const bird = observation("bird");
const people = field("People");
const wildlife = field("Wildlife");
const road = field("Traffic");
const shops = "27th Main · shopfronts at 08:35";
const verge = "Neighbourhood · verge at 07:15";
const crossing = "Service Road · crossing at 12:30";
const cafe = "19th Main · cafés at 08:35";
const ring = "Outer Ring Road · buses at 08:35";
const zebra = "Residential · zebra at 08:15";
const walk: Step = {
  text: "Walk 8 m at your own pace",
  hint: "Stay on foot and hold W on an open path.",
  any: [{ event: "walk", min: 8 }],
};
const pair = person("group", "Frame two companions together", shops);
const courier = motor("courier", "Find a courier motorcycle", crossing);
const bus = traffic("bus", "Frame a passing bus", ring);
const dog = action("dog-moving", "Watch a dog on the move", verge);
const cow = animal("cow", "Spot a cow near the kerb", zebra);
const cat = animal("cat", "Look for a cat", "Neighbourhood · verge at 12:30");
const auto = traffic("auto", "Spot a passenger auto", cafe);
const daylight: Step = {
  text: "Switch to daylight",
  hint: "In Environment (T), switch from night to 08:35.",
  any: [{ event: "time", value: "day" }],
};
const evening: Step = {
  text: "Set a golden hour",
  hint: "In Environment (T), change the time to 18:15.",
  any: [{ event: "time", value: "golden" }],
};
export const street: Mission[] = [
  people(
    "companions",
    "Walking together",
    "Fit both members of a walking party in the frame before their paths diverge.",
    "Group portrait",
    pair,
  ),
  people(
    "lunch-rush",
    "Lunch rush",
    "Look for a delivery worker on foot outside the cafés.",
    "Counter pickup",
    person(
      "delivery",
      "Find a delivery worker on foot",
      "19th Main · cafés at 12:30",
    ),
  ),
  people(
    "office-hours",
    "Office hours",
    "Trace the morning commute from the ring road to the pavement.",
    "Morning commuter",
    bus,
    person("office", "Find an office commuter", ring),
  ),
  people(
    "evening-run",
    "Evening run",
    "Set the light low and catch the longer stride of a runner.",
    "Pacesetter",
    evening,
    person("runner", "Watch a runner", "Neighbourhood · verge at 18:15"),
  ),
  people(
    "student-life",
    "Between classes",
    "Look for students in the midday crowd and watch for a conversation.",
    "Study break",
    person("student", "Spot a student", "Residential · zebra at 12:30"),
    person("talk", "Watch a speaking gesture", "Residential · zebra at 12:30"),
  ),
  people(
    "street-style",
    "Street style",
    "Watch for a traditional kurta among people out for a casual stroll.",
    "Fabric study",
    person("kurta", "Find a traditional outfit", shops),
    person("casual", "Spot a casual walker", "19th Main · cafés at 08:35"),
  ),
  people(
    "stride-study",
    "Stride study",
    "Watch a regular walking stride, then catch a faster pace. Try matching it yourself.",
    "Stride reader",
    person("walking", "Watch a steady walk", shops),
    person("brisk", "Find a brisk stride over 1.6 m/s", zebra),
    walk,
  ),
  people(
    "phone-break",
    "A moment to check",
    "Wait where people pause and watch for a glance down at a phone.",
    "Screen break",
    person(
      "paused",
      "Find someone standing still",
      "19th Main · cafés at 13:05",
    ),
    person("checking", "Watch a phone check", "19th Main · cafés at 13:05"),
  ),
  people(
    "shopping-list",
    "Out for errands",
    "Follow the rhythm of high street shopping from a shopper to a kerbside taxi.",
    "Bags packed",
    person("shopper", "Find a shopper", "19th Main · cafés at 12:15"),
    motor("taxi", "Find a taxi or cab", "19th Main · cafés at 11:05"),
  ),
  people(
    "generations",
    "Shared pavement",
    "Look for different generations using the same neighbourhood paths.",
    "Age range",
    person("senior", "Find a senior walker", "Neighbourhood · verge at 08:35"),
    person("student", "Find a student", "Neighbourhood · verge at 11:35"),
  ),
  people(
    "street-conversation",
    "Side by side",
    "Find people travelling together, then look for the head and jaw movements of a conversation.",
    "Conversation piece",
    pair,
    person("talk", "Watch a companion speaking", shops),
  ),
  people(
    "delivery-chain",
    "From rider to doorstep",
    "Look for two parts of local delivery work, on wheels and on foot.",
    "Last mile",
    courier,
    person("delivery", "Identify a delivery worker on foot", shops),
  ),
  people(
    "shift-change",
    "Shift change",
    "Contrast the office crowd with people out shopping after the rush.",
    "Shift observer",
    person("office", "Watch an office commuter", shops),
    person("shopper", "Look for a shopper", "27th Main · shopfronts at 12:30"),
  ),
  people(
    "pace-break",
    "Catch your breath",
    "Pick up a brisk walking rhythm, then slow down to notice someone waiting.",
    "Breathing room",
    person("brisk", "Watch a fast stride", zebra),
    walk,
    person("paused", "Spot someone waiting", "19th Main · cafés at 13:05"),
  ),
  wildlife(
    "verge-patrol",
    "Verge patrol",
    "Follow a moving dog along the verge without crowding it.",
    "Paw prints",
    dog,
  ),
  wildlife(
    "alley-cat",
    "Alley cat",
    "Scan below the shop windows for a moving cat.",
    "Soft paws",
    action(
      "cat-moving",
      "Watch a cat in motion",
      "27th Main · shopfronts at 16:00",
    ),
  ),
  wildlife(
    "zebra-herd",
    "At the zebra",
    "See how livestock and scooters share the street near a crossing.",
    "Herd watch",
    cow,
    motor("scooter", "Watch for scooters passing", zebra),
  ),
  wildlife(
    "grazers",
    "Two sizes of hoof",
    "Compare the low profile of a goat with a cow at street level.",
    "Hoof tracker",
    animal("goat", "Spot a goat", verge),
    cow,
  ),
  wildlife(
    "city-roost",
    "City roost",
    "Scan above the verge after following the activity at ground level.",
    "Two habitats",
    dog,
    bird(undefined, "Spot a pigeon or crow", "Park · birds at 16:30"),
  ),
  wildlife(
    "cat-nap",
    "Catnap",
    "Search the verge for a cat and watch for a small animal settling down.",
    "Quiet company",
    cat,
    action(
      "resting",
      "Find a resting cat or dog",
      "Neighbourhood · verge at 12:30",
    ),
  ),
  wildlife(
    "ears-up",
    "Ears up",
    "Watch for an animal alert to nearby movement. Stay back and let the street do the work.",
    "Alert observer",
    traffic("bike", "Look for passing two-wheelers", zebra),
    action("alert", "Observe an alert animal", zebra),
  ),
  wildlife(
    "dog-walk",
    "Dog walk",
    "Take a short walk after following a dog, then look for other walkers sharing the path.",
    "Trail companion",
    dog,
    walk,
    person("walking", "Watch a walker", "19th Main Road at 07:15"),
  ),
  wildlife(
    "mixed-verge",
    "Morning on the verge",
    "Look for a goat and a moving dog among the mixed activity at the edge of the street.",
    "Verge census",
    animal("goat", "Find a goat", verge),
    dog,
    action("resting", "Spot a resting dog or cat", verge),
  ),
  wildlife(
    "market-cat",
    "Among the stalls",
    "Trace the human and feline activity around the shops.",
    "Market regular",
    person("shopper", "Look for a shopper", "27th Main · shopfronts at 11:35"),
    animal(
      "cat",
      "Check the footpath for a cat",
      "27th Main · shopfronts at 11:35",
    ),
  ),
  wildlife(
    "daybreak-watch",
    "First light watch",
    "Compare a quiet morning animal sighting with the pace of the morning commute.",
    "Daybreak scout",
    daylight,
    cow,
    person("brisk", "Watch a commuter hurry past", zebra),
  ),
  road(
    "scooter-lane",
    "Scooter lane",
    "Pick out the step-through silhouette among the two-wheelers.",
    "Scooter spotter",
    motor("scooter", "Identify a scooter", shops),
  ),
  road(
    "auto-corner",
    "Three wheels around the bend",
    "Catch a passenger auto while it is actually changing direction.",
    "Corner watcher",
    motor("auto-turn", "Watch an auto turning", cafe),
  ),
  road(
    "bus-stop",
    "Big and small",
    "Compare the road space of a long bus with a small auto.",
    "Capacity scout",
    bus,
    traffic(
      "auto",
      "Spot a passenger auto",
      "Outer Ring Road · buses at 07:20",
    ),
  ),
  road(
    "zero-tailpipe",
    "Electric avenue",
    "Look for an electric vehicle among the commuter motorcycles.",
    "Electric eye",
    motor("motorcycle", "Find a motorcycle", ring),
    motor("electric", "Find an electric vehicle", ring),
  ),
  road(
    "light-freight",
    "Parcels big and small",
    "Trace the range of goods traffic from a courier bike to freight vehicles.",
    "Cargo expert",
    courier,
    motor(
      "freight",
      "Find a goods vehicle",
      "Service Road · crossing at 13:05",
    ),
  ),
  road(
    "queue-study",
    "Stop and go",
    "Watch the flow slow down, come to a halt and pick up again across the junction.",
    "Queue reader",
    motor("braking", "See braking in motion", cafe),
    motor("stopped", "Find stationary traffic", cafe),
    motor("moving", "Catch vehicles moving again", cafe),
  ),
  road(
    "hire-rank",
    "For hire",
    "Compare a three-wheeled ride with a cab on the café strip.",
    "Fare finder",
    auto,
    motor("taxi", "Find a cab or taxi", "19th Main · cafés at 08:15"),
  ),
  road(
    "rush-watch",
    "Rush watch",
    "Set up a daylight traffic survey and spot both public and personal transport.",
    "Rush reporter",
    daylight,
    bus,
    traffic("car", "Find a passenger car", ring),
  ),
  road(
    "body-lines",
    "Body lines",
    "Study the different roof and boot lines of a sedan, an SUV and a hatchback.",
    "Bodywork eye",
    motor("sedan", "Find a sedan", ring),
    motor("suv", "Spot an SUV", ring),
    motor("hatch", "Find a hatchback", "Outer Ring Road · buses at 12:30"),
  ),
  road(
    "lean-angle",
    "Lean angle",
    "Watch a motorcycle and then catch any vehicle changing heading on the road.",
    "Turn tracker",
    motor("motorcycle", "Look for motorcycles", cafe),
    motor("turning", "Catch a vehicle turning", cafe),
  ),
  road(
    "bike-contrast",
    "Two-wheel survey",
    "Compare a scooter, a standard motorcycle and a loaded courier bike.",
    "Two-wheel census",
    motor("scooter", "Pick out a scooter", "19th Main · cafés at 07:15"),
    motor("motorcycle", "Find a motorcycle", "19th Main · cafés at 07:15"),
    courier,
  ),
  road(
    "evening-shift",
    "Evening dispatch",
    "Catch a delivery bike and a taxi in the evening light.",
    "After work",
    evening,
    motor("courier", "Spot a courier bike", "Outer Ring Road · buses at 18:15"),
    motor("taxi", "Watch for a taxi", "Outer Ring Road · buses at 18:15"),
  ),
  road(
    "heavy-lane",
    "Heavy lane",
    "Compare large vehicles carrying goods with those carrying passengers.",
    "Heavyweight",
    motor(
      "freight",
      "Spot a freight vehicle",
      "Outer Ring Road · buses at 13:05",
    ),
    bus,
  ),
  road(
    "crossing-watch",
    "Kerbside caution",
    "Watch for people pausing at the edge of a busy road and drivers applying the brakes.",
    "Brake observer",
    person(
      "paused",
      "Spot someone standing still",
      "19th Main · cafés at 13:05",
    ),
    motor("braking", "Find braking traffic", "19th Main · cafés at 13:05"),
  ),
  road(
    "auto-scout",
    "Hail from the pavement",
    "Walk to a vantage point and frame a passenger auto before you board.",
    "Hail scout",
    walk,
    auto,
  ),
  road(
    "junction-flow",
    "Junction flow",
    "Read the changing geometry of a busy junction from the kerb.",
    "Flow analyst",
    motor("turning", "Watch a vehicle turn", cafe),
    motor("stopped", "Look for a vehicle at rest", cafe),
    motor(
      "electric",
      "Identify an electric vehicle",
      "19th Main · cafés at 07:15",
    ),
  ),
];
