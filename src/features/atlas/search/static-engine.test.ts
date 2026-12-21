// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { cases, negatives } from "../../../../e2e/place-cases.mjs";
import { discover } from "./retrieval";
import type { SearchRequest } from "./contracts";

async function coldSearch() {
  vi.resetModules();
  return (await import("./static-engine")).staticSearch;
}
vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllGlobals());

const queries: SearchRequest[] = [
  ...[
    ...cases.map(([q]) => q),
    ...negatives,
    "Kempegowda International Airport",
    "Devanahalli",
    "Anekal",
    "Hoskote",
    "Sarjapur",
    "Attibele",
    "Doddaballapura",
    "Nelamangala",
    "Urban Vault",
    "468 Urban Vault",
    "urban valt 477",
    "CK Pearl Complex HSR Layout",
    "HSR Nandini Milk Shop",
    "Urban Vault HSR Layout 780",
    "Urban Vault 560102",
    "HDFC Bank 100",
    "OpenStreetMap/w1089884352@2",
    "d5083171-f79f-4086-9de3-4cb1816229b3",
    "4503B63C-2754-4F22-A966-E1BC4667061B",
    "8ede5a48-cdc4-4b78-b04d-daad689aba73",
    "4503b63c-2754-4f22-a966-e1bc4667061a",
  ].map((q) => ({ q, x: 0, y: 0, limit: 10 })),
  { q: "", building: "d5083171-f79f-4086-9de3-4cb1816229b3", x: 0, y: 0 },
  { q: "Urban Vault", scope: "view", bounds: [530, 90, 550, 105], x: 0, y: 0 },
  { q: "", scope: "nearby", x: -200, y: -500, limit: 5, offset: 5 },
  { q: "coffee", scope: "nearby", x: 100, y: 200 },
  { q: "bank", scope: "district", x: -100, y: 400, offset: 10 },
  { q: "Sakra World Hospital", scope: "district", x: 0, y: 0 },
  { q: "co ffee", scope: "district", x: 0, y: 0 },
  { q: "super market", scope: "district", x: 0, y: 0 },
  { q: "hdfc bank", scope: "city", x: 0, y: 0 },
  { q: "axis bank", scope: "city", x: 0, y: 0 },
  { q: "school", x: 11900, y: 8500 },
  { q: "school", x: 11900, y: 8500, scope: "city", offset: 10 },
  { q: "Urban Vault 468", x: 11900, y: 8500 },
  { q: "pharmacy", scope: "city", x: 3000, y: 3000 },
];

it("reports missing assets without caching failed downloads", async () => {
  const staticSearch = await coldSearch();
  vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
  await expect(
    staticSearch(queries[0], new AbortController().signal),
  ).rejects.toThrow();
  vi.stubGlobal(
    "fetch",
    async (path: string) => new Response(readFileSync(".atlas" + path)),
  );
  const page = await staticSearch(queries[0], new AbortController().signal);
  expect(page).toEqual(discover(queries[0]).page);
});

it("rejects an invalid manifest before loading any index pages", async () => {
  const search = await coldSearch();
  const fetch = vi.fn(async () => Response.json({ revision: "bad" }));
  vi.stubGlobal("fetch", fetch);
  await expect(
    search(queries[0], new AbortController().signal),
  ).rejects.toThrow();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it.each(queries)(
  "returns the complete SQLite result page for $q ($scope)",
  async (input) => {
    let bytes = 0,
      files = 0;
    const staticSearch = await coldSearch();
    vi.stubGlobal("fetch", async (path: string) => {
      const data = readFileSync(".atlas" + path);
      bytes += data.length;
      files++;
      return new Response(data);
    });
    const expected = discover(input).page;
    const actual = await staticSearch(input, new AbortController().signal);
    if (
      input.q === "Urban Vault 468" ||
      input.q === "hdfc bank" ||
      input.q === "axis bank"
    ) {
      expect(files).toBeLessThanOrEqual(10);
      expect(bytes).toBeLessThan(
        input.q === "Urban Vault 468" ? 300000 : 800000,
      );
    }
    expect(actual).toEqual(expected);
  },
);
