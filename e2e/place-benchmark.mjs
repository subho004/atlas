// Run node e2e/place-benchmark.mjs against the local Atlas server with its search index.
// Each positive has one target in sites.payload. Keep the canonical ID fixed across
// spelling changes and locality ties. The camera is at the HSR district origin.
const cases = [
  ["Urban Vault 468", "Urban Vault 468", "cityinfo-8d4ig27"],
  ["UrbanVault-468", "Urban Vault 468", "cityinfo-8d4ig27"],
  ["urbanvault468", "Urban Vault 468", "cityinfo-8d4ig27"],
  [
    "Urban Vault 477",
    "Urban Vault 477",
    "20ed2736-7447-4371-b9b4-461e07a832bd",
  ],
  ["urbanvault477", "Urban Vault 477", "20ed2736-7447-4371-b9b4-461e07a832bd"],
  [
    "1781 vault urban",
    "UrbanVault HSR Layout 1781",
    "7ea10673-d198-4255-8772-06ba91366706",
  ],
  [
    "Urban Vault 1515",
    "Urban Vault",
    "4503b63c-2754-4f22-a966-e1bc4667061b",
    "building/d5083171-f79f-4086-9de3-4cb1816229b3",
  ],
  ["Urban Vault 780", "Urban Vault", "91c605e4-af45-4b96-9370-15084d1ad804"],
  ["Axis Bank 468", "Axis Bank", "b8525b20-dfa9-408b-8666-08be9b870d86"],
  ["Cafe579", "Cafe 579", "3fd0c611-7029-43a5-a2ac-9b2d42589af4"],
  [
    "MK Ahmed grocery",
    "MK Ahmed",
    "1b502442-5215-44b8-acb7-fc91259974e6",
    "building/166345c3-a137-4837-80d7-68155cd55106",
  ],
  [
    "ನಾರಾಯಣ ಆಸ್ಪತ್ರೆ",
    "Narayana Multispeciality Hospital",
    "4b30be6e-e08a-4abc-87a1-f6e0cffb97dc",
    "building/b38ab364-1da9-4993-b856-ee8698196036",
  ],
  ["೧೭ನೇ ಅಡ್ಡ ರಸ್ತೆ", "17th Cross Road", "road-00fb96190b3ea439d623736c"],
  [
    "HSR layout bda comp",
    "HSR Layout BDA Complex",
    "geometry-bb7a8cbd11f5bf2aaa196ec0",
  ],
  ["Madiwala Kere", "Madiwala Lake", "geometry-f88a3a28b1c390b3a8a62ecf"],
  [
    "Nandni Milk Shop",
    "Nandini Milk Shop",
    "5713f944-3072-4c47-8def-280c9a4db1d5",
  ],
  ["Agrawla Sweets", "Agrawal Sweets", "fdc3ff17-03eb-462f-b0e1-44180e5816f1"],
  [
    "Sri Primus Apt",
    "Sree Primus Apartments",
    "393ecfed-42c1-43ca-bad2-504adf68bd22",
  ],
  [
    "Adamas Tech Consulting Private Limited",
    "Adamas Tech Consulting Pvt. Ltd.",
    "5da045dd-fc72-42d4-99a6-bbe67bfc5877",
  ],
  [
    "Lalbagh Botanical Garden Gate 3",
    "Lalbagh Botanical Garden Gate 3",
    "dcd91fba-ca2a-4b27-83c3-76345328d98b",
  ],
  [
    "Bengaluru Palace",
    "Bangalore Palace",
    "a3a06f59-680c-4a10-bc56-ddc0d6aae91e",
  ],
  [
    "Whitefield Railway Station",
    "Whitefield Railway Station",
    "f427713e-4008-40f3-8817-58530ef7146f",
  ],
  [
    "Art of Living Intl Ctr",
    "Art of Living International Centre",
    "3b8ce7b5-f0d4-48fb-a034-b59b5bf4327c",
  ],
  [
    "Bannerghata Biological Park",
    "Bannerghatta Biological Park",
    "f56a48c4-6b58-4931-a604-3deb70702fc2",
  ],
];

const negatives = ["Urban Vault 99999", "UrbanVault-99999", "urbanvault99999"];
const tests = [...cases, ...negatives.map((q) => [q, "Number fallback"])];
const percent = (n, total) =>
  total ? ((100 * n) / total).toFixed(1) + "%" : "—";

function duplicateCount(items) {
  const seen = new Set();
  let count = 0;
  for (const item of items) {
    // Multiple shops can occupy one building and different branches can share a name.
    const name = item.name
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    const keys = [
      "id/" + item.id,
      "point/" + name + "/" + item.x + "/" + item.y,
      ...item.sources.filter((s) => s.startsWith("place/")),
    ];
    if (keys.some((k) => seen.has(k))) count++;
    keys.forEach((k) => seen.add(k));
  }
  return count;
}

async function search(q) {
  const url = new URL("http://localhost:3130/api/v1/places");
  url.search = new URLSearchParams({
    q,
    x: "0",
    y: "0",
    limit: "10",
  }).toString();
  const start = performance.now();
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw Error(q + " returned HTTP " + response.status);
  const payload = await response.json();
  const elapsed = performance.now() - start;
  const queries = response.headers.get("x-search-queries");
  if (
    payload.status !== "success" ||
    !Array.isArray(payload.data?.items) ||
    payload.data.items.length > 10 ||
    !/^\d+$/.test(queries ?? "")
  )
    throw Error("Invalid page or missing SQL count for " + q);
  return { ...payload.data, elapsed, queries: Number(queries) };
}

const times = [],
  ranks = [],
  failures = [];
let duplicates = 0,
  rows = 0,
  sql = 0,
  passedNegatives = 0;
console.log(
  "| Query | Expected | Rank or check | HTTP ms | SQL queries | Duplicate rate |",
);
console.log("|---|---|---:|---:|---:|---:|");
for (const [q, expected, id, source] of tests) {
  const { items, elapsed, queries, fallback } = await search(q);
  times.push(elapsed);
  const repeated = duplicateCount(items);
  duplicates += repeated;
  rows += items.length;
  sql += queries;
  let result;
  if (id) {
    const index = items.findIndex((p) => p.id === id && p.name === expected);
    const rank = fallback ? 0 : index + 1;
    ranks.push(rank);
    result = rank || "Miss";
    if (!rank) failures.push(q + " missed " + id);
    else if (
      source &&
      ![source, "place/" + id].every((s) => items[index].sources.includes(s))
    )
      failures.push(q + " lost a source reference");
  } else {
    const ok =
      fallback === "number" &&
      items.length > 0 &&
      /^urban\s*vault\b/i.test(items[0].name);
    result = ok ? "Pass" : "Fail";
    if (ok) passedNegatives++;
    else failures.push(q + " did not return a labelled number fallback");
  }
  if (repeated) failures.push(q + " returned duplicates");
  console.log(
    "| " +
      [
        q,
        expected,
        result,
        elapsed.toFixed(1),
        queries,
        percent(repeated, items.length),
      ].join(" | ") +
      " |",
  );
}

times.sort((a, b) => a - b);
const percentile = (p) => times[Math.ceil(p * times.length) - 1].toFixed(1);
const mrr = ranks.reduce((sum, r) => sum + (r ? 1 / r : 0), 0) / ranks.length;
const recalls = [1, 5, 10].map(
  (k) =>
    "Recall@" +
    k +
    " " +
    percent(ranks.filter((r) => r > 0 && r <= k).length, ranks.length),
);
console.log(
  "\n" +
    ranks.length +
    " positive cases · " +
    recalls.join(" · ") +
    " · MRR@10 " +
    mrr.toFixed(3),
);
console.log(
  "\nNumber fallback checks " + passedNegatives + "/" + negatives.length,
);
console.log(
  "\n" +
    times.length +
    " serial requests · p50 " +
    percentile(0.5) +
    " ms · p95 " +
    percentile(0.95) +
    " ms · " +
    sql +
    " SQL queries · duplicate rate " +
    percent(duplicates, rows) +
    " (" +
    duplicates +
    "/" +
    rows +
    ")",
);
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
