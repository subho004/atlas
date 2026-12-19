import { define } from "./define";
import type { Step } from "./types";
function mix(value: string, text: string, hint: string): Step {
  return {
    text,
    hint: "Open Radio (I). " + hint,
    any: [{ event: "mix", value }],
  };
}
const station = mix(
  "switch",
  "Switch between two audible originals",
  "Play Canopy FM, wait for sound and switch to Afterglow. Keep the volume above zero.",
);
const city = mix(
  "ambient",
  "Set the live city volume",
  "Turn City on and adjust the City volume above zero.",
);
const level = mix(
  "volume",
  "Adjust an audible station’s volume",
  "Play Canopy FM, unmute and move Radio volume above zero.",
);
function soundtrack(
  id: string,
  title: string,
  description: string,
  steps: Step[],
  badge: string,
  stage?: number,
) {
  return define(
    id,
    title,
    "Sound",
    steps.length,
    description,
    steps,
    badge,
    stage,
  );
}
export const audio = [
  soundtrack(
    "preset",
    "A place on the dial",
    "Save a favourite original so it is easier to find again.",
    [
      mix(
        "favourite",
        "Favourite a bundled station",
        "Use the heart beside Canopy FM. If already saved, remove and re-add it.",
      ),
    ],
    "Collector",
    1,
  ),
  soundtrack(
    "retune",
    "Two frequencies",
    "Listen for the change of mood between two original stations.",
    [station],
    "Dial explorer",
    1,
  ),
  soundtrack(
    "mix-desk",
    "Find the balance",
    "Blend the music with the independent city soundscape.",
    [level, city],
    "Mix engineer",
  ),
  soundtrack(
    "mute-test",
    "A moment of quiet",
    "Isolate the street sounds, then bring the music back.",
    [
      city,
      mix(
        "mute",
        "Mute the playing station",
        "Play an original above zero volume and press Radio beside its volume slider.",
      ),
      mix(
        "unmute",
        "Unmute the station",
        "Press Muted and keep the volume above zero.",
      ),
    ],
    "Sound isolator",
  ),
  soundtrack(
    "rain-bed",
    "Monsoon mix",
    "Listen for the rain layer in the environmental soundscape.",
    [
      city,
      {
        text: "Change the weather to Rain",
        hint: "Open T. If already raining, choose Clear first.",
        any: [{ event: "weather", value: "Rain" }],
      },
      level,
    ],
    "Rain producer",
  ),
  soundtrack(
    "second-set",
    "Night programme",
    "Set up a different soundtrack for the city after dark.",
    [
      level,
      {
        text: "Switch to night",
        hint: "Use T and change the hour to 21:00 IST.",
        any: [{ event: "time", value: "night" }],
      },
      station,
    ],
    "Night host",
  ),
];
