// Repeatable browser benchmark. Needs a production server and agent-browser.
//   node e2e/perf/run.mjs <output folder>
// ATLAS_URL, ATLAS_CPU (throttle rate), ATLAS_MBPS (download limit),
// ATLAS_SAMPLE (seconds per scene), ATLAS_SOAK (minutes; runs the soak only)
// and ATLAS_ONLY (comma list of scenario names) adjust a run.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const OUT = resolve(process.argv[2] ?? "perf-run");
const URL_ = process.env.ATLAS_URL ?? "http://localhost:3130";
const CPU = Number(process.env.ATLAS_CPU ?? 1);
const MBPS = Number(process.env.ATLAS_MBPS ?? 0);
const SAMPLE = Number(process.env.ATLAS_SAMPLE ?? 8) * 1000;
const SOAK = Number(process.env.ATLAS_SOAK ?? 0);
const ONLY = process.env.ATLAS_ONLY?.split(",");
const SESSION = "atlas-perf-" + process.pid;
const PROBE = new URL("./probe.js", import.meta.url).pathname;
const GPU = readFileSync(new URL("../gpu-sample.js", import.meta.url), "utf8");
mkdirSync(OUT, { recursive: true });

function ab(...args) {
  return execFileSync("agent-browser", args, {
    env: { ...process.env, AGENT_BROWSER_SESSION: SESSION },
    encoding: "utf8",
    timeout: 180000,
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}
const evaluate = (js) => JSON.parse(ab("eval", js));
const button = (name) =>
  ab("find", "role", "button", "click", "--exact", "--name", name);
const settle = (ms) => ab("wait", String(ms));
const ready = () =>
  ab(
    "wait",
    "--fn",
    '!!document.querySelector("[data-altitude], [aria-label=\\"Third-person walking\\"]") && !document.querySelector("[role=status]") && !document.querySelector("dialog")',
  );

// Keeps a DevTools session attached so throttling lasts for the whole run.
async function devtools() {
  const socket = new WebSocket(ab("get", "cdp-url"));
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = fail;
  });
  let id = 0;
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.error) console.error("DevTools:", message.error.message);
    waiting.get(message.id)?.(message.result);
  };
  const send = (method, params, sessionId) =>
    new Promise((done) => {
      waiting.set(++id, done);
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { targetInfos } = await send("Target.getTargets", {});
  const pages = targetInfos.filter((t) => t.type === "page");
  console.error("DevTools pages:", pages.map((t) => t.url).join(", "));
  const page = pages.at(-1);
  const { sessionId } = await send("Target.attachToTarget", {
    targetId: page.targetId,
    flatten: true,
  });
  if (CPU > 1)
    await send("Emulation.setCPUThrottlingRate", { rate: CPU }, sessionId);
  if (MBPS) {
    await send("Network.enable", {}, sessionId);
    await send(
      "Network.emulateNetworkConditions",
      {
        offline: false,
        latency: 60,
        downloadThroughput: (MBPS * 1e6) / 8,
        uploadThroughput: (MBPS * 1e6) / 16,
      },
      sessionId,
    );
  }
  return {
    close: () => socket.close(),
    collect: () => send("HeapProfiler.collectGarbage", {}, sessionId),
  };
}

const results = {};
function record(name, value) {
  results[name] = value;
  console.log(name, JSON.stringify(value));
  writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 2));
}
function sample(name, ms = SAMPLE) {
  ab("eval", "window.__perf.reset()");
  settle(ms);
  const report = evaluate("window.__perf.report()");
  // A timer query, taken separately so it cannot disturb the frame figures.
  report.gpu = evaluate(GPU);
  record(name, report);
  ab("screenshot", join(OUT, name + ".png"));
}
const wanted = (name) => !ONLY || ONLY.includes(name);

function clock() {
  button("Environment");
  ab("fill", "input[type=date]", "2026-12-18");
  ab("fill", "input[type=time]", "15:20");
  button("Close");
}
function place(name) {
  openPlaces();
  button(name);
}
function openPlaces() {
  ab("press", "m");
  ab("wait", "--fn", '!!document.querySelector("dialog")');
}
function region(name) {
  openPlaces();
  button("View " + name);
}
function level(value) {
  ab("select", '[aria-label="Flight level"]', String(value));
}
// Times a jump until the view has drawn a stable number of triangles again.
function travel(name, go) {
  ab("eval", "window.__perf.reset()");
  const started = Date.now();
  go();
  ready();
  let last = -1,
    stable = 0;
  while (stable < 2 && Date.now() - started < 60000) {
    settle(500);
    const now = evaluate("performance.getEntriesByType('resource').length");
    stable = now === last ? stable + 1 : 0;
    last = now;
  }
  record(name, {
    settleMs: Date.now() - started,
    ...evaluate("window.__perf.report()"),
  });
}

const regions = [
  "Central Bengaluru",
  "East Bengaluru",
  "North Bengaluru",
  "West Bengaluru",
  "Southeast Bengaluru",
  "South Bengaluru",
];

function outskirts() {
  openPlaces();
  button("Bengaluru Outskirts");
  ab(
    "eval",
    `[...document.querySelectorAll("dialog button")].find(b=>b.textContent.includes("Nandi Hills")).click()`,
  );
}

// Each lap flies to four distant places, walks in two, and then samples the same
// spot, so laps are comparable and growth between them is retention.
function mode(name) {
  button(name);
  settle(2500);
}
async function soak(devtools) {
  const end = Date.now() + SOAK * 60000;
  const laps = [];
  while (Date.now() < end) {
    for (const name of regions.slice(0, 3)) {
      region(name);
      settle(4000);
    }
    outskirts();
    settle(4000);
    place("19th Main Road");
    mode("Walk");
    ab("keydown", "w");
    settle(4000);
    ab("keyup", "w");
    place("Swabhiman Park");
    settle(4000);
    place("19th Main Road");
    settle(6000);
    await devtools.collect();
    ab("eval", "window.__perf.reset()");
    settle(5000);
    const minute = (SOAK * 60000 - (end - Date.now())) / 60000;
    laps.push({
      minute: Math.round(minute * 10) / 10,
      ...evaluate("window.__perf.report()"),
    });
    record("soak", laps);
    mode("Fly");
  }
}

try {
  ab("--init-script", PROBE, "open", "about:blank");
  ab("set", "viewport", "1280", "760");
  const socket = CPU > 1 || MBPS || SOAK ? await devtools() : undefined;
  ab("open", URL_);
  ab("wait", "--fn", "window.__perf.startup().readyMs > 0");
  settle(3000);
  record("cold-load", evaluate("window.__perf.startup()"));
  // Let the first visit finish downloading, or the next load is not warm.
  ab("wait", "--load", "networkidle");
  if (SOAK) {
    clock();
    await soak(socket);
  } else {
    ab("open", URL_);
    ab("wait", "--fn", "window.__perf.startup().readyMs > 0");
    settle(3000);
    record("warm-load", evaluate("window.__perf.startup()"));
    clock();
    settle(3000);
    if (wanted("aerial")) sample("aerial-245");
    if (wanted("skyline")) {
      level(700);
      settle(6000);
      sample("aerial-700");
      level(245);
      settle(3000);
    }
    if (wanted("walk")) {
      button("Walk");
      ab("wait", "--fn", 'document.body.innerText.includes("1.7 m")');
      place("19th Main Road");
      settle(6000);
      sample("walk-street");
      ab("keydown", "w");
      sample("walk-moving");
      ab("keyup", "w");
      button("Third-person walking");
      ab("keydown", "w");
      sample("walk-third-person");
      ab("keyup", "w");
      button("Third-person walking");
    }
    if (wanted("traffic")) {
      place("Outer Ring Road · buses");
      settle(6000);
      sample("traffic-ring-road");
    }
    if (wanted("drive")) {
      place("Auto-rickshaw route");
      settle(6000);
      sample("auto-route");
    }
    if (wanted("regions")) {
      for (const name of regions)
        travel("region-" + name.split(" ")[0].toLowerCase(), () =>
          region(name),
        );
      travel("region-nandi", outskirts);
      sample("nandi");
      travel("return-hsr", () => place("19th Main Road"));
      for (let lap = 0; lap < 2; lap++)
        for (const name of regions) {
          region(name);
          settle(2500);
        }
      place("19th Main Road");
      settle(8000);
      sample("after-repeat-switching", 4000);
    }
    if (wanted("background")) {
      ab("tab", "new", "about:blank");
      settle(10000);
      ab("tab", "close");
      ready();
      sample("resumed", 4000);
    }
    if (wanted("revisit")) {
      ab("open", URL_);
      ab("wait", "--fn", "window.__perf.startup().readyMs > 0");
      record("revisit-load", evaluate("window.__perf.startup()"));
    }
  }
  writeFileSync(join(OUT, "console.txt"), ab("console"));
  writeFileSync(join(OUT, "errors.txt"), ab("errors"));
  socket?.close();
} finally {
  ab("close");
}
