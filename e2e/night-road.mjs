// Screen-space luma probes for the fixed 1280 × 800 home pose in night-road.sh.
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";

const prior = new Map();
const mean = (samples) =>
  samples.reduce((sum, v) => sum + v, 0) / samples.length;
for (const frame of ["18", "19", "21", "23", "18-return", "23-return"]) {
  const b = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      process.argv[2] + "/" + frame + ".png",
      "-frames:v",
      "1",
      "-pix_fmt",
      "rgb24",
      "-f",
      "rawvideo",
      "-",
    ],
    { maxBuffer: 5 * 1024 * 1024 },
  );
  assert.equal(b.length, 1280 * 800 * 3);
  const main = [],
    side = [],
    scene = [];
  for (let y = 160; y < 710; y++)
    for (let x = 80; x < 1200; x++) {
      const i = 3 * (y * 1280 + x),
        v = 0.2126 * b[i] + 0.7152 * b[i + 1] + 0.0722 * b[i + 2];
      // Main corridor above the crossroads and the lane below the pale roofs.
      if (y >= 200 && y < 320 && Math.abs(x - (640 - 0.51 * (y - 350))) < 32)
        main.push(v);
      if (x < 430 && Math.abs(y - (424 + 0.08 * (x - 120))) < 8) side.push(v);
      scene.push(v);
    }
  const key = frame.slice(0, 2),
    previous = prior.get(key);
  const difference = previous
    ? mean(scene.map((v, i) => Math.abs(v - previous[i])))
    : null;
  console.log({ frame, main: mean(main), side: mean(side), difference });
  prior.set(key, scene);
}
