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
  ["electric", [1.92, 0.81, 1.6, ["#b7dfd3", "#c9d9de", "#607b84", "#3d6987"]]],
  ["courier", [2.15, 0.81, 1.65, bikes]],
  ["auto", [2.78, 1.5, 1.79, ["#13844c"]]],
  ["eauto", [2.78, 1.5, 1.79, ["#267caf", "#1b9178"]]],
  ["cargo", [3.12, 1.55, 1.88, commercial]],
  ["hatch", [3.88, 1.9, 1.54, paints]],
  ["sedan", [4.46, 1.94, 1.49, paints]],
  ["suv", [4.43, 2.03, 1.76, paints]],
  ["ev", [4.02, 1.95, 1.61, ["#a4c7cc", "#d9e0e4", "#658489", "#446083"]]],
  ["taxi", [4.08, 1.91, 1.51, ["#e8ebe6", "#dbdfdd", "#cfd3d1"]]],
  ["bus", [10.81, 2.68, 3.31, ["#427aad", "#386f97", "#336282"]]],
  ["airport", [11.91, 2.68, 3.47, ["#b53935", "#ba4231"]]],
  ["van", [4.41, 1.94, 2.2, commercial]],
  ["truck", [6.84, 2.36, 3.18, commercial]],
  ["waste", [5.15, 2.24, 2.64, ["#407e54", "#729454"]]],
  ["tanker", [7.48, 2.44, 3.06, ["#5487a4", "#4f95ba"]]],
  ["tipper", [6.56, 2.4, 2.99, ["#d88d25", "#c15724"]]],
  ["utility", [4.88, 2.03, 2.32, commercial]],
  ["ambulance", [4.82, 2.03, 2.39, ["#e8e9df"]]],
]);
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
  switch (kind) {
    case "auto":
    case "eauto":
      return layout(1, -0.88, 0.556, 0.215, true);
    case "bike":
    case "courier":
      return layout(0.71, -0.71, 0, 0.291, true);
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
    case "sedan":
    case "taxi":
    case "hatch":
    case "suv":
    case "ev": {
      const front = 0.646 * (length / 2 - 0.067);
      return layout(
        front,
        -front,
        (width / 2 - 0.099) * 0.918,
        kind === "suv" ? 0.34 : 0.301,
      );
    }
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
