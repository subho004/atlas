import type { Mission, Step } from "./types";
import { define } from "./define";
import { cityRoutes, districtTarget } from "./geo-city";
import type { inspectValues } from "./geo-survey";

export { inspectValues } from "./geo-survey";

function roof(
  value: (typeof inspectValues)[number],
  text: string,
  tip: string,
): Step {
  return {
    text,
    hint: "In Fly, click the centre of a roof. " + tip,
    any: [{ event: "inspect", value }],
  };
}
const broad = roof(
  "large",
  "Find a footprint of at least 600 m²",
  "Open M and choose National Public School HSR. Look for a roof spanning several house plots.",
);
const tiny = roof(
  "small",
  "Find a footprint under 90 m²",
  "Look for tight clusters of tiny houses near HSR Friends Park.",
);
const low = roof(
  "low",
  "Pick a building up to 9 m tall",
  "Try a short row house on 17th Cross Road.",
);
const tall = roof(
  "tall",
  "Pick a building at least 18 m tall",
  "Try the taller blocks just south of Agara Lake Trail.",
);
const long = roof(
  "long",
  "Find a roof over twice as long as it is wide",
  "Aim for a slender strip at least 2.3 times as long as its width near BDA Complex.",
);
const courtyard = roof(
  "recess",
  "Find a deeply cut or angled plan",
  "Try an L or U near National Public School HSR. Its footprint must cover less than 75% of the box aligned with its longest side.",
);
const grove = roof(
  "green",
  "Find a roof with trees close by",
  "Try the edge of Swabhiman Park. At least three trunks must be within 30 m of the footprint centre.",
);
const levels = roof(
  "levels",
  "Find a height derived from floor count",
  "Try the towers south of Agara Lake Trail.",
);
const flight: Step = {
  text: "Climb above 220 m to survey the block",
  hint: "Move in Fly above 220 m.",
  any: [{ event: "fly", min: 220 }],
};
function study(
  id: string,
  title: string,
  minutes: number,
  description: string,
  steps: Step[],
  badge: string,
  stage?: number,
) {
  return define(
    "roof-" + id,
    title,
    "Architecture",
    minutes,
    description,
    steps,
    badge,
    stage,
  );
}
export const geography: Mission[] = [
  ...cityRoutes,
  study(
    "sizes",
    "Room for a courtyard",
    2,
    "Compare the ground area of a tiny house and a full block.",
    [tiny, broad],
    "Plot reader",
    1,
  ),
  study(
    "storeys",
    "A step up",
    2,
    "Start at the low roofline and find the next band of heights.",
    [
      low,
      roof(
        "mid",
        "Pick a roof above 9 m and below 18 m",
        "Look for a slightly taller neighbour on the same street.",
      ),
    ],
    "Storey scout",
    1,
  ),
  study(
    "towers",
    "Beyond the tree line",
    3,
    "Rise above the canopy, then identify a tower by its height.",
    [
      flight,
      roof(
        "tower",
        "Find a building at least 30 m high",
        "Choose Agara Lake Trail and look for tall blocks to the south.",
      ),
    ],
    "Tower seeker",
  ),
  study(
    "levels",
    "Where heights come from",
    3,
    "Compare a typical estimated height against a floor count in the mapped data.",
    [
      roof(
        "prior",
        "Pick a building with an estimated height",
        "Try the small buildings around Sector 2 Park.",
      ),
      levels,
    ],
    "Data detective",
  ),
  study(
    "plan",
    "Corners and courtyards",
    4,
    "Look for the transition from straight walls to intricate outlines.",
    [
      roof("simple", "Find a four-sided footprint", "Try a rectangular house."),
      roof(
        "complex",
        "Pick a footprint with at least eight vertices",
        "Look for a stepped roof near National Public School HSR.",
      ),
    ],
    "Corner counter",
  ),
  study(
    "ratio",
    "Shape of the parcel",
    3,
    "Compare the proportions of a compact block and a ribbon building.",
    [
      roof(
        "square",
        "Find a nearly square footprint",
        "Look near ITI Layout Lake for an almost full rectangle with sides within 18% of each other.",
      ),
      long,
    ],
    "Plan reader",
  ),
  study(
    "sun",
    "Casting a long shadow",
    3,
    "Choose a tall block and shift the sun towards the horizon before comparing the short buildings.",
    [
      tall,
      {
        text: "Change time to late afternoon",
        hint: "In T, set 17:35.",
        any: [{ event: "time", value: "golden" }],
      },
      low,
    ],
    "Shadow reader",
  ),
  study(
    "canopy",
    "Under the canopy",
    4,
    "Study how the tree canopy breaks up the skyline at the park boundary.",
    [
      flight,
      roof(
        "dense",
        "Inspect a roof among dense trees",
        "Try several homes around Swabhiman Park. Look for eight trunks within 30 m of the footprint centre.",
      ),
    ],
    "Canopy surveyor",
  ),
  study(
    "cutout",
    "Open to the sky",
    4,
    "Identify a setback or courtyard by tracing the negative space from above.",
    [flight, courtyard],
    "Void finder",
  ),
  study(
    "school",
    "Campus scale",
    3,
    "Use the school district to compare broad institutional roofs with compact neighbouring plots.",
    [
      {
        ...broad,
        text: "Find a large roof near National Public School HSR",
        target: districtTarget("National Public School HSR", 210),
      },
      tiny,
    ],
    "Campus mapper",
  ),
  study(
    "layers",
    "A skyline in layers",
    4,
    "Check the tallest stretch of the skyline against the street camera.",
    [
      levels,
      {
        text: "Switch to first person",
        hint: "Press B to change perspective.",
        any: [{ event: "camera", value: "first" }],
      },
      {
        text: "Walk 8 m at street level",
        hint: "Select Walk and move along the pavement.",
        any: [{ event: "walk", min: 8 }],
      },
    ],
    "Scale modeller",
  ),
  study(
    "green",
    "The shaded approach",
    3,
    "Find an edge of the canopy and follow the shade towards the park.",
    [
      grove,
      {
        text: "Reach Swabhiman Park",
        hint: "In Walk, use M and select Swabhiman Park.",
        target: districtTarget("Swabhiman Park"),
        any: [{ event: "visit" }],
      },
    ],
    "Shade guide",
  ),
  study(
    "lights",
    "Glazing after dark",
    3,
    "Find a long frontage and see its lights come on before finding a taller silhouette.",
    [
      long,
      {
        text: "Change to night",
        hint: "Set 20:00 in T.",
        any: [{ event: "time", value: "night" }],
      },
      tall,
    ],
    "Window watcher",
  ),
  study(
    "atlas",
    "Two kinds of evidence",
    5,
    "Compare heights provided directly by a source with those inferred from the number of floors.",
    [
      roof(
        "source",
        "Pick a building with source height",
        "Look just north of Residential · zebra in Fly. Try the tallest blocks by the interchange.",
      ),
      levels,
    ],
    "Height archivist",
  ),
  study(
    "precinct",
    "A block in the rain",
    5,
    "Survey where a recessed footprint might shelter a pedestrian, then walk the wet street.",
    [
      courtyard,
      {
        text: "Switch the weather to Rain",
        hint: "Use T. If already wet, select Clear first.",
        any: [{ event: "weather", value: "Rain" }],
      },
      {
        text: "Walk 12 m along a street",
        hint: "Select Walk and use W or the joystick.",
        any: [{ event: "walk", min: 12 }],
      },
    ],
    "Street architect",
  ),
];
