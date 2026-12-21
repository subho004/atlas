// @vitest-environment node
import { expect, it, vi } from "vitest";
import { discover } from "./retrieval";
import { GET } from "@/app/api/v1/places/route";

vi.mock("server-only", () => ({}));
const find = (q: string) => discover({ q, x: 0, y: 0 }).page;
it("resolves a sourced branch pin without attaching an inferred building", () => {
  for (const q of [
    "Urban Vault 468",
    "UrbanVault-468",
    "urbanvault468",
    "468 Urban Vault",
  ]) {
    const page = find(q);
    expect(page.fallback).toBeUndefined();
    expect(page.items[0]).toMatchObject({
      name: "Urban Vault 468",
      x: 1046.22,
      y: -402.62,
      inScene: true,
      status: "Approximate listing pin",
    });
    expect(page.items[0].building).toBeUndefined();
  }
});
it("keeps address numbers precise and labels alternatives as unverified", () => {
  for (const q of [
    "Urban Vault 99999",
    "UrbanVault-99999",
    "urbanvault99999",
    "99999 Urban Vault",
  ]) {
    const page = find(q);
    expect(page.fallback).toBe("number");
    expect(page.items.length).toBeGreaterThanOrEqual(4);
    expect(page.items.every((p) => /urban\s*vault/i.test(p.name))).toBe(true);
  }
  expect(find("urbanvault780").items[0]?.address).toContain("780");
  expect(find("urban valt 477").items[0]?.name).toBe("Urban Vault 477");
  expect(find("1781 vault urban").items[0]?.name).toBe(
    "UrbanVault HSR Layout 1781",
  );
});
it("expands beyond the district, resolves source IDs and constrains explicit searches", () => {
  const p = find("Sakra World Hospital").items[0];
  expect(p?.inScene).toBe(true);
  expect(
    discover({ q: p.name, x: 0, y: 0, scope: "district" }).page.items.some(
      (r) => r.id === p.id,
    ),
  ).toBe(false);
  const branch = find("Urban Vault 1515").items[0];
  expect(find("OpenStreetMap/w1089884352@2").items[0]?.id).toBe(branch.id);
  expect(
    discover({ q: "", building: branch.building, x: branch.x, y: branch.y })
      .page.items[0]?.id,
  ).toBe(branch.id);
  const view = discover({
    q: "Urban Vault",
    scope: "view",
    x: 0,
    y: 0,
    bounds: [530, 90, 550, 105],
  });
  expect(view.page.items.map((p) => p.id)).toEqual([branch.id]);
});
it("uses bounded pages with no overlap and indexed spatial lookup", () => {
  const a = { q: "", scope: "nearby", x: -200, y: -500, limit: 5 } as const;
  const first = discover(a, true);
  expect(first.page.next).toBe(5);
  expect(first.plans.join(" ")).toContain("VIRTUAL TABLE INDEX");
  const second = discover({ ...a, offset: 5 });
  const all = [...first.page.items, ...second.page.items];
  expect(new Set(all.map((p) => p.id)).size).toBe(10);
  expect(all.every((p) => p.distance <= 500)).toBe(true);
  expect(
    discover({ q: "Vault Urban", x: 0, y: 0 }, true).plans.join(" "),
  ).not.toMatch(/SCAN (sites|names)/i);
});
it("rejects malformed parameters and interprets FTS syntax as text", async () => {
  for (const path of [
    "?q=a",
    "?q=bank&scope=view",
    "?q=hi&scope=view&bounds=1,2,-1,4",
    "?q=hsr&offset=-2",
    "?q=hsr&limit=10000",
    "?q=hsr&x=NaN",
    "?q=***",
  ]) {
    expect((await GET(new Request("http://localhost/" + path))).status).toBe(
      400,
    );
  }
  const res = await GET(
    new Request(
      "http://localhost/?q=" +
        encodeURIComponent('near*" OR (Bengaluru): - road'),
    ),
  );
  expect(res.status).toEqual(200);
  expect(res.headers.get("Cache-Control")).toContain("no-store");
});

it("combines branch names with district, PIN and street terms", () => {
  expect(find("CK Pearl Complex HSR Layout").items[0]?.name).toBe(
    "CK Pearl Complex",
  );
  expect(find("HSR Nandini Milk Shop").items[0]?.name).toBe(
    "Nandini Milk Shop",
  );
  expect(find("Urban Vault HSR Layout 780").items[0]?.address).toContain("780");
  expect(find("Urban Vault 560102").items[0]?.postcode).toBe("560102");
  expect(
    find("HDFC Bank 100").items.every((p) => !p.id.startsWith("01e42580")),
  ).toBe(true);
  expect(find("Axis Bank 468").items[0]?.name).toBe("Axis Bank");
});

it("resolves merged building IDs and uppercase UUIDs without fuzzy substitution", () => {
  const branch = find("Urban Vault 1515").items[0];
  expect(find(branch.id.toUpperCase()).items[0]?.id).toBe(branch.id);
  expect(
    find("d5083171-f79f-4086-9de3-4cb1816229b3").items.some(
      (p) => p.id === branch.id,
    ),
  ).toBe(true);
  expect(find("4503b63c-2754-4f22-a966-e1bc4667061a")).toEqual({
    items: [],
    next: null,
  });
});

it("keeps punctuation in ordinary address searches separate from source keys", () => {
  expect(find("UrbanVault/780").items[0]?.address).toContain("780");
  expect(find("8ede5a48-cdc4-4b78-b04d-daad689aba73").items[0]?.name).toBe(
    "Amontron",
  );
  expect(
    find("Amontron").items.filter((p) => p.name === "Amontron"),
  ).toHaveLength(1);
});

it("ranks nearby regional prefixes before the city candidate cutoff and keeps distant exact matches", () => {
  const camera = { x: 11900, y: 8500 };
  const hits = discover({ ...camera, q: "school" }).page.items;
  expect(hits.some((p) => p.name === "Edify World School Whitefield")).toBe(
    true,
  );
  expect(
    discover({ ...camera, q: "Urban Vault 468" }).page.items[0]?.name,
  ).toBe("Urban Vault 468");
});
