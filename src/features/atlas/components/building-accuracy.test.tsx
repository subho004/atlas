import { gzipSync } from "node:zlib";
import type { District } from "../data";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, afterEach, vi } from "vitest";
import { useAtlas } from "../store";
import { useIntel } from "../intelligence";
import { BuildingAccuracy } from "./building-accuracy";
import { PlaceAccuracy } from "./place-accuracy";
import { roofEvidence, heightOrigin, locateRoof } from "../accuracy";

const hsr = { updated: 1, checked: 2, added: 0, satellite: 1 };
const records = {
  sourceDate: "2026-12-16",
  osmDate: "2026-12-20",
  cells: {},
  hsr,
  changes: { hsr: [[0, "way/17", "levels"]] },
};
const roof: District["buildings"][number] = {
  ring: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  height: 9,
  id: "1",
  flag: "levels",
};
afterEach(() => {
  useIntel.setState(useIntel.getInitialState(), true);
  useAtlas.setState(useAtlas.getInitialState(), true);
  vi.unstubAllGlobals();
});
function setup() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(records)),
  );
  useAtlas.setState({
    data: {
      buildings: [
        roof,
        {
          ...roof,
          id: "2",
          flag: "satellite",
          ring: roof.ring.map(([x, y]) => [x + 20, y]),
        },
      ],
      roads: [],
      trees: [],
      places: [],
      water: [],
      ground: [],
      parks: [],
    },
  });
}

it("reports provenance on the exact footprint and separates map data from identity", async () => {
  setup();
  render(<PlaceAccuracy x={3} y={3} />);
  expect(await screen.findByText(/OSM way\/17/)).toBeVisible();
  expect(screen.getByText(/identity unconfirmed/)).toHaveTextContent(
    "9 m · estimated from floors",
  );
});
it("reports a gap without associating the nearest building", async () => {
  setup();
  render(<PlaceAccuracy x={15} y={10} />);
  expect(
    await screen.findByText(/Pin outside mapped buildings/),
  ).toHaveTextContent("5.0 m away");
  expect(screen.queryByText(/OSM way/)).toBeNull();
});
it("keeps the height estimate visible when a manifest is invalid", async () => {
  setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ...records, osmDate: "bad" })),
  );
  render(<PlaceAccuracy x={23} y={3} building="2" />);
  expect(await screen.findByText("Update history unavailable")).toBeVisible();
  expect(screen.getByText(/Linked building/)).toHaveTextContent(
    "2023 satellite estimate",
  );
});
it("shows totals for the current HSR area on demand", async () => {
  setup();
  const user = userEvent.setup();
  render(<BuildingAccuracy />);
  await user.click(
    await screen.findByRole("checkbox", { name: "Building accuracy" }),
  );
  expect(screen.getByText(/2 checked/)).toHaveTextContent(/1 satellite/);
});
it("matches the highest overlapping roof and separates estimates from sourced heights", () => {
  expect(locateRoof([roof, { ...roof, height: 12 }], 4, 3).index).toBe(1);
  expect(
    heightOrigin(undefined, [0, "relation/29", "footprint", "levels"]),
  ).toBe("levels");
  expect(heightOrigin(undefined, [0, "relation/29", "height"])).toBe("source");
  expect(heightOrigin(undefined, [0, "way/1", "footprint"])).toBeUndefined();
});

it("reuses the app manifest across selections and hides the previous pin while resolving", async () => {
  setup();
  const view = render(<PlaceAccuracy x={3} y={3} />);
  await screen.findByText(/OSM way\/17/);
  view.rerender(<PlaceAccuracy x={23} y={3} />);
  expect(screen.queryByText(/OSM way\/17/)).toBeNull();
  await screen.findByText(/2023 satellite estimate/);
  view.unmount();
  render(<BuildingAccuracy />);
  expect(
    screen.getByRole("checkbox", { name: "Building accuracy" }),
  ).toBeVisible();
  expect(fetch).toHaveBeenCalledOnce();
});

it("uses regional obstacle order and distinguishes missing coverage from sparse estimates", async () => {
  setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("accuracy.json")
        ? Response.json({
            ...records,
            cells: { "1_1": hsr },
            origins: { "1_1": [[1, "source"]] },
          })
        : new Response(
            new Uint8Array(
              gzipSync(
                JSON.stringify({
                  buildings: [3000, 3020].map((a) => [
                    9,
                    roof.ring.map(([x, y]) => [x + a, y + 3000]),
                  ]),
                  water: [],
                  roads: [],
                  trunks: [],
                }),
              ),
            ),
          ),
    ),
  );
  const view = render(<PlaceAccuracy x={3021} y={3003} />);
  expect(await screen.findByText(/source height/)).toBeVisible();
  view.rerender(<PlaceAccuracy x={3001} y={3003} />);
  expect(await screen.findByText(/inferred height/)).toBeVisible();
  const accuracy = useIntel.getState().accuracy;
  expect(roofEvidence(accuracy, "2_2")(0).flag).toBeUndefined();
  expect(roofEvidence(accuracy, "1_1")(2).flag).toBeUndefined();
  if (!accuracy) throw Error("Missing manifest");
  expect(roofEvidence({ ...accuracy, origins: {} }, "1_1")(0).flag).toBe(
    "prior",
  );
  expect(
    roofEvidence(
      { ...accuracy, changes: { "1_1": [[1, "way/55", "levels"]] } },
      "1_1",
    )(1).flag,
  ).toBe("levels");
});

it("decodes little-endian regional masks across byte boundaries without overriding stronger evidence", () => {
  const release = {
    ...records,
    cells: { "2_3": { checked: 9, updated: 1, added: 1, satellite: 6 } },
    origins: {
      "2_3": [
        [0, "source"],
        [1, "levels"],
      ],
    },
    changes: {
      "2_3": [
        [2, "way/9", "height"],
        [9, "way/12", "footprint", "prior"],
      ],
    },
    satelliteMasks: { "2_3": btoa(String.fromCharCode(135, 3)) },
  } satisfies import("../accuracy").Accuracy;
  const read = roofEvidence(release, "2_3");
  expect([0, 1, 2, 3, 7, 8, 9].map((i) => read(i).flag)).toEqual([
    "source",
    "levels",
    "source",
    "prior",
    "satellite",
    "satellite",
    "satellite",
  ]);
  for (const bad of [
    "!!!",
    "AQ==",
    btoa(String.fromCharCode(128, 3)),
    btoa(String.fromCharCode(135, 9)),
  ]) {
    expect(
      roofEvidence({ ...release, satelliteMasks: { "2_3": bad } }, "2_3")(7)
        .flag,
    ).toBe("prior");
  }
});

it("shows the regional count once and preserves the separate inferred total", async () => {
  setup();
  useAtlas.setState({ x: 3100, y: 3100 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      Response.json(
        url.endsWith("accuracy.json")
          ? {
              ...records,
              cells: { "1_1": hsr },
              satelliteMasks: { "1_1": "AQ==" },
            }
          : {
              "1_1": {
                heights: { prior: 0, source: 1, levels: 0, satellite: 1 },
              },
            },
      ),
    ),
  );
  const user = userEvent.setup();
  render(<BuildingAccuracy />);
  await user.click(
    await screen.findByRole("checkbox", { name: "Building accuracy" }),
  );
  await screen.findByText(/0 inferred/);
  expect(screen.getAllByText(/1 satellite estimate/)).toHaveLength(1);
});
