// Operates on a completed agent-browser run. Never infers realism from FPS
// or pixel similarity. A reviewer still has to check each visible subject.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const cases = {
  taxi: [48, 56, 64, 110],
  front: [35, 84, 140],
  face: [38, 70, 93, 145, 270, 400, 430],
  stride: [30, 42, 54, 108],
};

export function budget(stats) {
  const limits = [
    ["fps", 30, true],
    ["p95Ms", 34, false],
    ["calls", 320, false],
    ["triangles", 7000000, false],
    ["heapMiB", 220, false],
    ["glbP95ms", 100, false],
  ];
  const missed = [];
  for (const [name, limit, minimum] of limits) {
    const n = stats[name];
    if (!Number.isFinite(n) || n <= 0)
      throw Error("Missing reading for " + name);
    if (minimum ? n < limit : n > limit) missed.push(name);
  }
  return missed;
}

export function validateTick(row, tick) {
  if (
    row.tick !== tick ||
    row.elapsedMs !== tick * 50 ||
    row.width !== 1872 ||
    row.height !== 1123
  )
    throw Error("Wrong time or render resolution at tick " + tick);
}

function summarize(folder, output) {
  const load = (name) => readFileSync(join(folder, name), "utf8").trim();
  const json = (name) => JSON.parse(load(name + ".json"));
  const report = { version: load("version.txt"), views: {} };
  const media = [];
  for (const [id, ticks] of Object.entries(cases)) {
    const sample = json(id + "-performance"),
      heap = json(id + "-heap");
    if (
      sample.failed.length ||
      load(id + "-errors.txt") ||
      /\[error\]|WebGL.*(error|failed)|GL_INVALID|context lost/i.test(
        load(id + "-console.txt"),
      )
    )
      throw Error("Browser errors at " + id);
    if (!(
      sample.frames > 1 &&
      sample.glbRequests > 0 &&
      heap.afterMiB > 0 &&
      heap.width > 0 &&
      heap.height > 0
    ))
      throw Error("Incomplete browser metrics at " + id);
    for (const tick of ticks) validateTick(json(id + "-" + tick), tick);
    const clip = id + ".mp4";
    const info = JSON.parse(
      execFileSync(
        "ffprobe",
        [
          "-v",
          "error",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=width,height,duration",
          "-of",
          "json",
          join(folder, clip),
        ],
        { encoding: "utf8" },
      ),
    ).streams[0];
    if (
      info?.width !== 1440 ||
      info?.height !== 864 ||
      !(Number(info.duration) >= 7.5)
    )
      throw Error("Short or missing clip at " + id);
    for (const tag of ["default", ...ticks]) {
      const name = id + "-" + tag + ".png";
      const raw = readFileSync(join(folder, name));
      if (raw.readUInt32BE(16) !== 1440 || raw.readUInt32BE(20) !== 864)
        throw Error("Wrong screenshot size at " + name);
      media.push(name);
    }
    media.push(clip);
    report.views[id] = {
      ticks,
      activity: json(id + "-activity"),
      duration: Number(info.duration),
      sample,
      heap,
      overBudget: budget(sample),
    };
  }
  const data = JSON.stringify(report, null, 2) + "\n";
  writeFileSync(join(folder, "run.json"), data);
  process.stdout.write(
    Object.entries(report.views)
      .map(
        ([k, v]) =>
          k +
          "  " +
          v.sample.fps +
          " FPS  " +
          v.sample.p95Ms +
          " ms p95  " +
          v.heap.afterMiB +
          " MiB collected  " +
          (v.overBudget.length
            ? "over budget on " + v.overBudget.join(", ")
            : "within frame budgets"),
      )
      .join("\n") + "\nVisual scoring requires review.\n",
  );
  if (!output) return;
  mkdirSync(output);
  writeFileSync(join(output, "run.json"), data);
  for (const file of media) {
    const video = file.endsWith(".mp4");
    const args = video
      ? [
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "23",
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
        ]
      : ["-q:v", "2", "-frames:v", "1"];
    execFileSync("ffmpeg", [
      "-v",
      "error",
      "-n",
      "-i",
      join(folder, file),
      ...args,
      join(output, file.replace(/\.png$/, ".jpg")),
    ]);
  }
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.argv[2]) throw Error("Supply a capture folder");
  summarize(process.argv[2], process.argv[3]);
}
