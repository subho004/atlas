import { audio } from "./journey-audio";
import { define } from "./define";
import { travelMissions } from "./journey-travel";
import type { Mission, Step } from "./types";

function search(value: string, text: string, example: string): Step {
  return {
    text,
    hint:
      "Off the vehicle, open M. Set HSR Layout, search and choose a result inside the scene. " +
      example +
      " Use Fly for difficult landings.",
    any: [{ event: "search", value }],
  };
}
const exact = search(
  "exact",
  "Reach a result by its full name",
  "Try “Urban Vault 477” and choose that exact name.",
);
const restaurant = search(
  "restaurant",
  "Visit a restaurant or café result",
  "Try “Sufra Restaurant”.",
);
const address = search(
  "address",
  "Find a business by its street number",
  "Try “Urban Vault 1515” and choose the 1515 address.",
);
const shop = search(
  "shop",
  "Visit a shop or store result",
  "Try “The Classic Flowers Shop & Gifts”.",
);
function lookup(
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
    "Search",
    steps.length + 1,
    description,
    steps,
    badge,
    stage,
  );
}
const searches = [
  lookup(
    "spell-check",
    "A missing letter",
    "Recover a name from imperfect spelling and confirm the corrected result.",
    [
      search(
        "typo",
        "Reach a similar spelling match",
        "Try “Urbn Vault 477” and choose Urban Vault 477.",
      ),
      exact,
    ],
    "Proofreader",
    1,
  ),
  lookup(
    "prefix",
    "Finish the name",
    "Use the first letters of a name to discover the whole listing.",
    [
      search(
        "partial",
        "Reach a partial name match",
        "Try “Urban Va” and choose Urban Vault.",
      ),
    ],
    "Autocomplete",
    1,
  ),
  lookup(
    "joined",
    "No spaces needed",
    "Compare full name lookup with the joined spelling of a business.",
    [
      exact,
      search("joined", "Visit a joined name match", "Try “urbanvault477”."),
    ],
    "Word joiner",
  ),
  lookup(
    "house-number",
    "Branch or building?",
    "Compare a number in a name with a number in a street address.",
    [
      search(
        "number",
        "Match a number in a place name",
        "Try “Urban Vault 477”.",
      ),
      address,
    ],
    "Number detective",
  ),
  lookup(
    "lunch-break",
    "Lunch break",
    "Find a workplace and then look up a place to eat.",
    [
      search(
        "office",
        "Visit an office or professional service",
        "Try “Curefit Office”.",
      ),
      restaurant,
    ],
    "Lunch planner",
  ),
  lookup(
    "gifts",
    "An evening invitation",
    "Find a gift shop before heading out for dinner.",
    [
      shop,
      {
        text: "Set the clock to night",
        hint: "Use T to change the time to 20:00 IST.",
        any: [{ event: "time", value: "night" }],
      },
      restaurant,
    ],
    "Dinner guest",
  ),
  lookup(
    "building-key",
    "Under one roof",
    "Find a result tied to a building and examine the shape from above.",
    [
      search(
        "building",
        "Visit a search result linked to a building",
        "Try “Anand Diagnostic Lab”.",
      ),
      {
        text: "Fly to 100 m above ground",
        hint: "Switch to Fly, climb and look down at the block.",
        any: [{ event: "fly", min: 100 }],
      },
    ],
    "Block finder",
  ),
  lookup(
    "cross-reference",
    "Two records, one pin",
    "Resolve an address shared by place and building records.",
    [
      address,
      search(
        "sources",
        "Visit a listing combining place and building sources",
        "Search “Urban Vault 1515” again. Open the listing for 1515 on 19th Main.",
      ),
    ],
    "Archive reader",
  ),
  lookup(
    "teatime",
    "A walk after tea",
    "Find a café or restaurant and stroll along the approach.",
    [
      restaurant,
      {
        text: "Walk at least 12 m",
        hint: "Switch to Walk. Use W or the joystick along a clear street.",
        any: [{ event: "walk", min: 12 }],
      },
    ],
    "Tea walker",
  ),
  lookup(
    "retail-trail",
    "Shelves to streets",
    "Complete a partial search and visit a retail listing.",
    [
      search(
        "partial",
        "Follow a partial name to a result",
        "Try “The Classic Flo”.",
      ),
      shop,
    ],
    "Shop finder",
  ),
  lookup(
    "numeric-recovery",
    "Recover a branch",
    "Use a compact name first, then recover a branch even with a spelling error.",
    [
      search("joined", "Reach a joined name", "Try “urbanvault477”."),
      search("typo", "Reach a similar spelling match", "Try “Urbn Vault 477”."),
      search(
        "number",
        "Confirm a numbered place name",
        "Try “Urban Vault 477”.",
      ),
    ],
    "Branch resolver",
  ),
];

export const journeys: Mission[] = [...travelMissions, ...searches, ...audio];
