import { define } from "./define";
import type { Mission, Step } from "./types";

const replay =
  "In Walk, set 18 Dec 2026, Calendar, Clear and 100% population in T. Use M for the viewpoint, then T → Replay.";
function board(value?: "auto" | "car"): Step {
  return {
    text:
      value === "auto"
        ? "Board an auto-rickshaw"
        : value === "car"
          ? "Board a passenger car"
          : "Board a car or auto",
    hint:
      replay +
      (value === "auto"
        ? " Try Auto-rickshaw route at 18:35. Tap Auto when one passes."
        : " Try Outer Ring Road · buses at 08:35. Press J when the car is near."),
    any: [{ event: "board", value }],
  };
}
const onFoot: Step = {
  text: "Walk 8 m along the street",
  hint: "Use W in Walk, clear of water and walls.",
  any: [{ event: "walk", min: 8 }],
};
const leave: Step = {
  text: "Ride at least 25 m and exit",
  hint: "Use J once the on-board counter reaches 25 m. If traffic stops, wait or try another vehicle.",
  any: [{ event: "journey" }],
};
const choose: Step = {
  text: "Choose a reachable stop",
  hint: "Open Destination (M). Amber dots mark reachable stops. Try Short ride.",
  any: [{ event: "destination" }],
};
const arrive: Step = {
  text: "Stay aboard until arrival",
  hint: "Close Places. Release Brake and let traffic clear. Choose another stop with M if needed.",
  any: [{ event: "dropoff" }],
};
function travel(
  id: string,
  title: string,
  minutes: number,
  description: string,
  steps: Step[],
  badge: string,
  stage?: number,
) {
  return define(id, title, "Travel", minutes, description, steps, badge, stage);
}
export const travelMissions: Mission[] = [
  travel(
    "hail-auto",
    "Three wheels, one seat",
    2,
    "Catch a passing auto and let it carry you down the road.",
    [
      board("auto"),
      {
        text: "Ride 12 m in the auto",
        hint: "Close Places and release Brake. Watch the counter increase.",
        any: [{ event: "rideDistance", value: "auto", min: 12 }],
      },
    ],
    "Rickshaw regular",
    1,
  ),
  travel(
    "foot-transfer",
    "Walk to the kerb",
    2,
    "Approach the flow of traffic on foot and find a seat.",
    [onFoot, board()],
    "Street transfer",
    1,
  ),
  travel(
    "brake-check",
    "A passenger’s pause",
    2,
    "Take control of the brake, then give the driver the road again.",
    [
      board(),
      {
        text: "Press and hold Brake",
        hint: "Hold S or the on-screen Brake button during the ride.",
        any: [{ event: "driving", value: "brake" }],
      },
      {
        text: "Release Brake",
        hint: "Release S or lift your finger or mouse button.",
        any: [{ event: "driving", value: "release" }],
      },
    ],
    "Co-driver",
  ),
  travel(
    "last-mile",
    "Beyond the stop",
    4,
    "Continue a vehicle trip on foot to explore the street where you get out.",
    [board(), leave, onFoot],
    "Last-mile walker",
  ),
  travel(
    "long-fare",
    "Stay for the long stretch",
    4,
    "Travel an uninterrupted stretch of road in a passenger car.",
    [
      board("car"),
      {
        text: "Stay in this car for 55 m",
        hint: "Keep Places closed. If stuck, try a Short ride of 55 m or more or reboard on Outer Ring Road.",
        any: [{ event: "rideDistance", value: "car", min: 55 }],
      },
    ],
    "Through passenger",
  ),
  travel(
    "pinpoint",
    "Draw your own route",
    3,
    "Choose the end of a ride by pointing directly at a road.",
    [
      board(),
      {
        text: "Set a map pin away from the amber dots",
        hint: "In M tap the road 25 m to the side of a suggested stop. Use an unmarked point. Try another road if rejected.",
        any: [{ event: "destination", value: "map" }],
      },
      {
        ...arrive,
        text: "Reach the map pin’s road stop",
        any: [{ event: "dropoff", value: "map" }],
      },
    ],
    "Road cartographer",
  ),
  travel(
    "dispatch",
    "Driver’s choice",
    3,
    "Let an auto take you to one of its suggested stops.",
    [
      board("auto"),
      {
        ...choose,
        text: "Choose Short ride or an amber dot",
        any: [{ event: "destination", value: "shortcut" }],
      },
      {
        ...arrive,
        text: "Arrive at the suggested stop",
        any: [{ event: "dropoff", value: "shortcut" }],
      },
    ],
    "Local knowledge",
  ),
  travel(
    "change-stop",
    "Change of plans",
    4,
    "Redirect the driver to a different road stop before reaching the first.",
    [
      board(),
      choose,
      {
        text: "Replace the destination before arrival",
        hint: "Open M again immediately. Tap a different street more than 10 m from your original pin or another amber dot.",
        any: [{ event: "driving", value: "reroute" }],
      },
      arrive,
    ],
    "Route editor",
  ),
  travel(
    "return-to-road",
    "No fixed itinerary",
    4,
    "Cancel a planned destination and continue as a free passenger.",
    [
      board(),
      choose,
      {
        text: "Cancel the route before arrival",
        hint: "Use × beside the destination while the vehicle is still travelling.",
        any: [{ event: "routeCancelled" }],
      },
      leave,
    ],
    "Free rider",
  ),
  travel(
    "interchange",
    "Change wheels",
    6,
    "Compare two vehicles by transferring between trips.",
    [
      board("car"),
      leave,
      board("auto"),
      {
        text: "Ride 25 m in the auto and exit",
        hint: leave.hint,
        any: [{ event: "journey", value: "auto" }],
      },
    ],
    "Two fares",
  ),
  travel(
    "rain-taxi",
    "Shelter from the rain",
    3,
    "Summon a downpour and take cover in a passenger car.",
    [
      {
        text: "Change the weather to Rain",
        hint: "Open T. If raining already, choose Clear first.",
        any: [{ event: "weather", value: "Rain" }],
      },
      {
        ...board("car"),
        weather: "Rain",
        text: "Board a passenger car while it rains",
        hint: "In Walk try Outer Ring Road · buses at 08:35 with full population. Tap Car.",
      },
      leave,
    ],
    "Dry seat",
  ),
  travel(
    "auto-watch",
    "From spectator to passenger",
    3,
    "Spot a moving auto on the street before boarding one.",
    [
      {
        text: "Watch a nearby auto",
        hint: replay + " Try Auto-rickshaw route at 18:35. Face the road.",
        any: [{ event: "traffic", value: "auto" }],
      },
      board("auto"),
    ],
    "Street scout",
  ),
  travel(
    "ride-radio",
    "Music in motion",
    3,
    "Listen to an original station while a driver takes you through traffic.",
    [
      board(),
      {
        text: "Move aboard a vehicle with music playing",
        hint: "Open I, play Canopy FM at audible volume and close Radio. Wait for the vehicle to advance a metre.",
        any: [{ event: "driving", value: "music" }],
      },
      leave,
    ],
    "Cabin DJ",
  ),
];
