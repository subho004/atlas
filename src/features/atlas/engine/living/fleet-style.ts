// Illustrative physical envelopes in metres. Width includes mirrors, height
// includes riders. Shared by lane filtering, close geometry and far impostors.
const paints = [
  "#e4e5df",
  "#9dabae",
  "#e0e3e0",
  "#363e47",
  "#80192b",
  "#bcc0bf",
  "#243851",
  "#eceee8",
  "#6b736f",
  "#276288",
  "#b1422c",
];
const bikes = [
  "#2e3339",
  "#e3e6de",
  "#9e2227",
  "#2e4e78",
  "#717982",
  "#151a21",
];
const compact = [...paints, "#bb2730", "#174b7d", "#b67b40", "#426458"];
const electric = [
  "#b7dfd3",
  "#c9d9de",
  "#607b84",
  "#3d6987",
  "#edf0ec",
  "#394445",
];
const hires = ["#e8ebe6", "#dbdfdd", "#cfd3d1", "#d7d0c1"];
const freight = ["#f0ece0", "#d5d4cb", "#e4d7b8", "#8bb7c9", "#c77e32"];
const commercial = ["#dcddcf", "#e2b350", "#77a092", "#bd6035"];
type Envelope = readonly [
  length: number,
  width: number,
  height: number,
  colors: readonly string[],
];
const specs = new Map<string, Envelope>([
  ["bike", [2.15, 0.81, 1.65, bikes]],
  ["scooter", [1.92, 0.81, 1.6, bikes]],
  ["electric", [1.92, 0.81, 1.6, electric]],
  ["courier", [2.15, 0.81, 1.65, bikes]],
  ["auto", [2.78, 1.5, 1.79, ["#13844c", "#197a47", "#106841", "#1b8356"]]],
  ["eauto", [2.78, 1.5, 1.79, ["#267caf", "#1b9178", "#197051", "#188b53"]]],
  ["cargo", [3.12, 1.55, 1.88, commercial]],
  ["hatch", [3.88, 1.9, 1.54, paints]],
  ["sedan", [4.46, 1.94, 1.49, paints]],
  ["suv", [4.43, 2.03, 1.76, paints]],
  ["ev", [4.02, 1.95, 1.61, ["#a4c7cc", "#d9e0e4", "#658489", "#446083"]]],
  ["taxi", [4.08, 1.91, 1.51, hires]],
  ["bus", [10.81, 2.68, 3.31, ["#427aad", "#386f97", "#336282"]]],
  ["airport", [11.91, 2.68, 3.47, ["#b53935", "#ba4231"]]],
  ["van", [4.41, 1.94, 2.2, commercial]],
  ["truck", [6.84, 2.36, 3.18, commercial]],
  ["waste", [5.15, 2.24, 2.64, ["#407e54", "#729454"]]],
  ["tanker", [7.48, 2.44, 3.06, ["#5487a4", "#4f95ba"]]],
  ["tipper", [6.56, 2.4, 2.99, ["#d88d25", "#c15724"]]],
  ["utility", [4.88, 2.03, 2.32, commercial]],
  ["ambulance", [4.82, 2.03, 2.39, ["#e8e9df"]]],
  ["commuter", [2.15, 0.85, 1.61, bikes]],
  [
    "roadster",
    [
      2.15,
      0.85,
      1.63,
      ["#312e2b", "#56342d", "#70232c", "#315154", "#b4aea2", "#282c2a"],
    ],
  ],
  [
    "sport",
    [2.15, 0.85, 1.63, ["#232a32", "#b52923", "#284f90", "#c75d28", "#32363f"]],
  ],
  [
    "retro",
    [1.92, 0.85, 1.6, ["#e7dbc5", "#a92934", "#77a89f", "#293e5a", "#caae68"]],
  ],
  ["stepthrough", [1.92, 0.85, 1.61, bikes]],
  ["esport", [1.92, 0.85, 1.61, electric]],
  ["tallboy", [3.7, 1.83, 1.68, paints]],
  ["compact", [3.9, 1.93, 1.51, compact]],
  ["crossover", [3.91, 1.99, 1.64, compact]],
  ["mpv", [4.44, 1.94, 1.7, paints]],
  [
    "offroad",
    [4.46, 2.08, 1.87, ["#303734", "#242a30", "#dbdfdc", "#643233", "#657061"]],
  ],
  ["cityev", [3.8, 1.88, 1.54, electric]],
  ["cab", [4.3, 1.92, 1.56, hires]],
  ["ebus", [12.06, 2.84, 3.43, ["#168baf", "#2f79bd", "#54a9cd", "#218997"]]],
  ["school", [6.44, 2.42, 2.81, ["#edaf25", "#fbc229", "#e8a71f"]]],
  ["minitruck", [3.84, 1.8, 2.05, freight]],
  ["pickup", [5.4, 2.04, 2.08, freight]],
  ["carrier", [3.16, 1.6, 1.82, ["#148a80", "#3371a8", "#32805c"]]],
]);
export const fleetKinds = [...specs.keys()];
export const passengerCars = new Set([
  "taxi",
  "cab",
  "sedan",
  "suv",
  "ev",
  "hatch",
  "tallboy",
  "compact",
  "crossover",
  "mpv",
  "offroad",
  "cityev",
]);
export const tallAxles = new Set(["suv", "crossover", "offroad"]);
export function isAuto(kind: string) {
  return kind === "auto" || kind === "eauto";
}
export function fleetAsset(kind: string) {
  return isAuto(kind)
    ? kind === "auto"
      ? "rickshaw"
      : "rickshaw-electric"
    : "fleet-" + kind;
}

export function fleetStyle(kind: string, seed: number) {
  const [length, width, height, colors] = specs.get(kind) ?? [
    3.84,
    1.9,
    1.54,
    paints,
  ];
  return { length, width, height, color: colors[(seed >>> 0) % colors.length] };
}

function layout(
  front: number,
  rear: number,
  track: number,
  radius: number,
  singleFront = false,
) {
  return { front, rear, track, radius, singleFront };
}

// Derived from the metre-scale tooling in car_panels.py, fleet.py and
// rickshaw.py. The collision envelope includes mirrors and bumper clearance.
// Track is the lateral offset from centre to ONE wheel, not the full span.
export function axles(kind: string) {
  const { length, width } = fleetStyle(kind, 0);
  if (passengerCars.has(kind)) {
    const front = 0.646 * (length / 2 - 0.067);
    return layout(
      front,
      -front,
      (width / 2 - 0.099) * 0.918,
      tallAxles.has(kind) ? 0.34 : 0.301,
    );
  }
  switch (kind) {
    case "auto":
    case "eauto":
      return layout(1, -0.88, 0.556, 0.215, true);
    case "commuter":
    case "sport":
    case "roadster":
    case "bike":
    case "courier":
      return layout(0.71, -0.71, 0, 0.291, true);
    case "esport":
    case "stepthrough":
    case "retro":
    case "scooter":
    case "electric":
      return layout(0.644, -0.644, 0, 0.241, true);
    case "bus":
    case "airport": {
      const y = kind === "airport" ? 5.9 : 5.35;
      return layout(
        0.632 * y,
        -0.617 * y,
        kind === "airport" ? 1.109 : 1.092,
        0.46,
      );
    }
    case "ebus":
      return layout(3.22, -3.08, 1.105, 0.48);
    case "school":
      return layout(1.75, -1.55, 0.888, 0.36);
    case "minitruck":
      return layout(1.28, -0.82, 0.605, 0.265);
    case "pickup":
      return layout(1.84, -1.36, 0.752, 0.356);
    case "carrier":
      return layout(1.252, -0.964, 0.61, 0.23, true);
    default: {
      const y = length / 2 - 0.045;
      const cargo = kind === "cargo";
      const van = kind === "van" || kind === "ambulance";
      return layout(
        (cargo ? 0.622 : 0.621) * y,
        -0.631 * y,
        width / 2 - 0.175,
        cargo ? 0.229 : van ? 0.318 : 0.407,
        cargo,
      );
    }
  }
}

const coats = [
  "#414247",
  "#81614c",
  "#253456",
  "#5a6968",
  "#bfced6",
  "#5c3e47",
];
export function riderColor(seed: number) {
  return coats[(seed >>> 7) % coats.length];
}

// Local neck pivots and tread sections from fleet.py and two_wheelers.py.
// Six newer rigs have a rounded shoulder, the first four have a flat tread.
function rig(neckY: number, neckZ: number, width = 0.114, rounded = true) {
  return { neckY, neckZ, width, rounded };
}
const riders = new Map([
  ["bike", rig(0.03, 1.353, 0.114, false)],
  ["courier", rig(0.03, 1.353, 0.114, false)],
  ["scooter", rig(-0.092, 1.301, 0.114, false)],
  ["electric", rig(-0.092, 1.301, 0.114, false)],
  ["commuter", rig(-0.074, 1.295, 0.094)],
  ["roadster", rig(-0.111, 1.316, 0.117)],
  ["sport", rig(0.09, 1.317, 0.147)],
  ["retro", rig(-0.135, 1.281, 0.102)],
  ["stepthrough", rig(-0.11, 1.293, 0.093)],
  ["esport", rig(-0.041, 1.296, 0.115)],
]);
export function riderLayout(kind: string) {
  return riders.get(kind);
}
