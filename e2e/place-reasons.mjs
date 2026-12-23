// Exercise the API build through the visible Walk and auto search controls.
// Read actual response reasons for comparison, without changing the results.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { cases, negatives } from "./place-cases.mjs";

const url = "http://localhost:3130";
const names = new Set(cases.map((row) => row[1]));
const queries = new Set(cases.map((row) => row[0]));
for (const q of [
  "apartments",
  "hospital",
  "coffee",
  "bakery",
  "school",
  "temple",
  "market",
  "college",
]) {
  const { data } = await (
    await fetch(
      url +
        "/api/v1/places?" +
        new URLSearchParams({ q, x: "-1096", y: "-1010", limit: "10" }),
    )
  ).json();
  for (const item of data.items) {
    if (names.size >= 50) break;
    if (names.has(item.name) || item.name.length < 8 || item.name.length > 60)
      continue;
    names.add(item.name);
    queries.add(item.name);
  }
  if (names.size === 50) break;
}
if (names.size !== 50) throw Error("Insufficient names");
const inputs = [...queries, ...negatives];

function ab(...args) {
  return execFileSync("agent-browser", args, {
    encoding: "utf8",
    env: {
      ...process.env,
      AGENT_BROWSER_SESSION: "atlas-reasons-" + process.pid,
    },
  }).trim();
}
function button(label) {
  ab("find", "role", "button", "click", "--name", label, "--exact");
  // The dialog leaves the page on its queued close event, after the click.
  if (label === "Close")
    ab("wait", "--fn", '!document.querySelector("dialog")');
}
async function sample(batch) {
  const input = document.querySelector("input[type=search]");
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const checks = [];
  const original = window.fetch;
  const responses = new Map();
  try {
    window.fetch = async (...args) => {
      const response = await original(...args);
      const u = new URL(response.url);
      if (u.pathname === "/api/v1/places")
        responses.set(u.searchParams.get("q"), response.clone().json());
      return response;
    };
    for (const query of batch) {
      setValue.call(input, query);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(190);
      let results;
      for (let i = 0; i < 125; i++) {
        results = document.querySelector(
          '[aria-label="Place results"][aria-busy=false]',
        );
        if (results && responses.has(query)) break;
        await wait(40);
      }
      if (!results || !responses.has(query))
        throw Error("Result missing for " + query);
      const { data } = await responses.get(query);
      const rows = Array.from(results.querySelectorAll("[data-place-id]"));
      if (!rows.length || rows.length !== data.items.length)
        throw Error("Wrong page for " + query);
      const fallback = data.fallback === "number";
      if (fallback && !results.innerText.includes("No verified number match"))
        throw Error("Missing fallback");
      let explained = 0;
      for (const [index, item] of data.items.entries()) {
        const row = rows[index];
        if (row.dataset.placeId !== item.id)
          throw Error("Wrong order for " + query);
        if (!fallback && !item.reason)
          throw Error("Missing API reason for " + query);
        if (fallback || ["Exact name", "Normalized name"].includes(item.reason))
          continue;
        const label =
          item.reason.startsWith("Alternate name") && item.aliases.length
            ? "Also known as " + item.aliases.join(" · ")
            : "Match · " + item.reason;
        if (
          !row.innerText.includes(label) ||
          !row.getBoundingClientRect().height
        )
          throw Error("Missing reason for " + query);
        explained++;
      }
      checks.push({
        query,
        top: rows[0].dataset.placeId,
        explained,
        fallback,
        items: data.items.map(({ id, name }) => ({ id, name })),
      });
    }
    return checks;
  } finally {
    window.fetch = original;
  }
}
function run() {
  const rows = [];
  for (let i = 0; i < inputs.length; i += 10) {
    const script =
      "(" +
      sample.toString() +
      ")(" +
      JSON.stringify(inputs.slice(i, i + 10)) +
      ")";
    rows.push(...JSON.parse(ab("eval", script)));
  }
  return rows.map(({ items, ...row }) => {
    const fixture = cases.find(([q]) => q === row.query);
    const negative = negatives.includes(row.query);
    if (negative !== row.fallback)
      throw Error("Incorrect numeric fallback for " + row.query);
    if (negative) return row;
    const rank =
      items.findIndex((item) =>
        fixture
          ? item.id === fixture[2] && item.name === fixture[1]
          : item.name === row.query,
      ) + 1;
    if (!rank || rank > 10)
      throw Error("Target absent from top ten for " + row.query);
    return { ...row, rank };
  });
}
try {
  ab("open", url);
  ab("set", "viewport", "1280", "800");
  ab(
    "wait",
    "--fn",
    '!!document.querySelector("[data-altitude]")&&!document.querySelector("[role=status]")',
  );
  button("Walk");
  ab("wait", "--fn", 'document.body.innerText.includes("1.7 m")');
  button("Bengaluru");
  ab("wait", "[data-tour]");
  button("Service Road · crossing");
  ab("wait", "1500");
  button("Bengaluru");
  ab("wait", "input[type=search]");
  const walk = run();
  button("Close");
  ab("wait", '[aria-label="Hail auto"]');
  button("Hail auto");
  ab("wait", "input[type=search]");
  const ride = run();
  const mismatch = walk.filter(
    (row, i) => row.top !== ride[i].top || row.fallback !== ride[i].fallback,
  );
  const counts = (rows) => rows.reduce((total, s) => total + s.explained, 0);
  const result = {
    names: names.size,
    queries: inputs.length,
    walkReasons: counts(walk),
    rideReasons: counts(ride),
    walkFirst: walk.filter((r) => r.rank === 1).length,
    rideFirst: ride.filter((r) => r.rank === 1).length,
    mismatch,
  };
  if (process.argv[2])
    writeFileSync(
      process.argv[2],
      JSON.stringify({ result, walk, ride }, null, 2) + "\n",
    );
  process.stdout.write(JSON.stringify(result) + "\n");
  if (!counts(walk) || !counts(ride) || mismatch.length || ab("errors"))
    process.exitCode = 1;
} finally {
  ab("close");
}
