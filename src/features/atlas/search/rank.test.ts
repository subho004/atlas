import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { PlaceRecord } from "./contracts";
import { rank } from "./rank";

const district: { places: { name: string; x: number; y: number }[] } =
  JSON.parse(readFileSync("public/atlas/data.json", "utf8"));
function existing(name: string): PlaceRecord {
  const record = district.places.find((p) => p.name === name);
  if (!record) throw Error("Missing district fixture " + name);
  return {
    ...record,
    id: "district:" + record.x + "_" + record.y,
    category: "",
    aliases: [],
    sources: ["data.json"],
    locality: "",
    address: "",
  };
}

// Overture Places 2026-12-16.0, addresses and numbers verbatim.
const business: PlaceRecord = {
  id: "91c605e4-af45-4b96-9370-15084d1ad804",
  name: "Urban Vault",
  aliases: [],
  category: "event_or_party_service",
  x: 516.27,
  y: -512.53,
  address: "780 19th Main Road",
  locality: "Bengaluru",
  postcode: "560102",
  sources: ["Overture Places"],
};
const numbered: PlaceRecord = {
  ...business,
  id: "20ed2736-7447-4371-b9b4-461e07a832bd",
  name: "Urban Vault 477",
  address: "2381 25th Main Road",
  x: 1001.17,
  y: -111.19,
  category: "",
};
const bank: PlaceRecord = {
  ...business,
  id: "b8525b20-dfa9-408b-8666-08be9b870d86",
  name: "Axis Bank",
  address: "No:468, 80ft Road, 6th Block, Koramangala, Bengaluru - 560 034",
  category: "bank_or_credit_union",
  postcode: "560034",
  locality: "Bengaluru Urban",
  x: -1685.8,
  y: 2840.37,
};

it("gives exact name, compact name and reordered terms distinct score bands", () => {
  expect(rank(numbered, "Urban Vault 477")?.score).toBe(1000);
  expect(rank(numbered, "urban vault @ 477")?.score).toBeGreaterThanOrEqual(
    950,
  );
  expect(rank(numbered, "urbanvault477")?.score).toBeGreaterThanOrEqual(925);
  expect(rank(numbered, "477 vault urban")?.score).toBeGreaterThanOrEqual(850);
  expect(
    rank(existing("UrbanVault HSR Layout 1781"), "Urban Vault 1781")?.score,
  ).toBeGreaterThanOrEqual(825);
  expect(rank(numbered, "urban vault")?.score).toBeLessThan(875);
  expect(rank(numbered, numbered.id)?.score).toBeGreaterThan(900);
});

it("requires independent exact number evidence for a numbered branch", () => {
  for (const name of [
    "Urban Vault 468",
    "UrbanVault-468",
    "urbanvault468",
    "468 vault urban",
  ]) {
    for (const p of [
      business,
      numbered,
      bank,
      existing("UrbanVault HSR Layout 1781"),
      existing("Urban Vault"),
    ]) {
      expect(rank(p, name)).toBeUndefined();
    }
  }
  expect(rank(numbered, "Urban Vault 478")).toBeUndefined();
  expect(rank(business, "Urban Vault 78")).toBeUndefined();
  expect(rank(business, "Urban Vault 19")).toBeUndefined();
  expect(rank(business, "Urban Vault 560102")?.reason).toBe(
    "Name and postcode",
  );
  expect(rank(bank, "Axis Bank 80")).toBeUndefined();
  expect(rank(bank, "Axis Bank 560")).toBeUndefined();
  expect(rank(bank, "Axis Bank 6")).toBeUndefined();
  expect(rank(bank, "AxisBank468")?.score).toBeGreaterThanOrEqual(840);
  expect(rank(business, "780 UrbanVault")?.score).toBeGreaterThanOrEqual(840);
  expect(rank(business, "Urban Vault 19th Main Rd")).toBeDefined();
});

it("finds real local records by aliases, address and category", () => {
  const hdfc = {
    ...bank,
    id: "39513bba-1f11-4271-93e0-c00e4aeec953",
    name: "HDFC Bank",
    aliases: ["HDFC"],
    address:
      "Hdfc Bank Ltd., Grd. Floor, 02, Next To St. Philomena School, Kumbalagodu, Kengeri Hobli, Bangalore, Karnataka - 560074",
    locality: "Bengaluru",
    postcode: "560074",
    x: -21234.87,
    y: -4191.82,
  };
  expect(rank(hdfc, "HDFC")?.score).toBeGreaterThan(900);
  expect(rank(hdfc, "HDFC 02")).toBeDefined();
  expect(rank(hdfc, "HDFC 2")).toBeUndefined();
  expect(
    rank(existing("17th Cross Road"), "17 cross rd")?.score,
  ).toBeGreaterThanOrEqual(950);
  expect(
    rank(existing("Sree Primus Apartments"), "Sri Primus Apt")?.score,
  ).toBeGreaterThanOrEqual(950);
  expect(rank(bank, "credit union koramangala")).toBeDefined();
  expect(rank(bank, "koramangala 6th block")).toBeDefined();
  expect(rank(business, "event service blr")).toBeDefined();
});

it("handles joined or split names, prefixes, dropped and transposed letters", () => {
  expect(
    rank(existing("Nandini Milk Shop"), "nandni milk shop")?.score,
  ).toBeGreaterThan(700);
  expect(
    rank(existing("Aston Service Apartments"), "aston serivce apts")?.score,
  ).toBeGreaterThan(700);
  expect(rank(existing("Go Pizza"), "go piz")?.score).toBeGreaterThan(600);
  expect(rank(existing("HSR Layout BDA Complex"), "bda comp")).toBeDefined();
  expect(rank(numbered, "urben vualt 477")).toBeDefined();
  expect(
    rank(existing("UrbanVault HSR Layout 1781"), "urban vult 1781"),
  ).toBeDefined();
  expect(rank(existing("Go Pizza"), "go pharmacy")).toBeUndefined();
  expect(rank(existing("Nandini Milk Shop"), "!!!")).toBeUndefined();
});

it("distinguishes a three digit house beside a road width from a split PIN", () => {
  const bliss = {
    ...business,
    id: "cb568115-e125-4b87-8147-84294b15db80",
    name: "Bliss",
    address: "289 100 Feet Road",
    postcode: "560070",
    category: "personal_or_beauty_service",
    x: -7687.89,
    y: -534.39,
  };
  expect(rank(bliss, "Bliss 289")).toBeDefined();
  expect(rank(bliss, "Bliss 100")).toBeUndefined();
  expect(rank(bliss, "Bliss 100 Feet Rd")).toBeDefined();
  expect(rank(bank, "Axis Bank 034")).toBeUndefined();
});
