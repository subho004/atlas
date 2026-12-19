// Run against the uncompressed 1440 × 864 High park capture at tick 93
// from e2e/realism.sh. These coordinates belong to that camera only.
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";

const file = process.argv[2];
if (!file) throw Error("Supply the High face-93.png replay");
const rgb = execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-i",
    file,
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
assert.equal(rgb.length, 1440 * 864 * 3, "Use the original replay resolution");
function region(x, y, width, height) {
  const pixels = [];
  for (let j = y; j < y + height; j++)
    for (let i = x; i < x + width; i++) {
      const offset = 3 * (j * 1440 + i);
      pixels.push([rgb[offset], rgb[offset + 1], rgb[offset + 2]]);
    }
  return pixels;
}
const mean = (pixels, channel) =>
  Math.round(pixels.reduce((sum, p) => sum + p[channel], 0) / pixels.length);
const crown = region(663, 551, 57, 44);
const cheek = region(651, 683, 69, 21);
const farHair = region(160, 439, 2, 2);
const farFace = region(161, 442, 4, 3);
const blue = crown.filter(([r, , b]) => b > r + 8).length / crown.length;
const readings = {
  crownBluePercent: +(blue * 100).toFixed(1),
  cheekRed: mean(cheek, 0),
  farHairRed: mean(farHair, 0),
  farFaceRed: mean(farFace, 0),
};
process.stdout.write(JSON.stringify(readings) + "\n");
assert.ok(
  mean(cheek, 0) > mean(cheek, 2) + 48,
  "Expected the warm foreground cheek at tick 93",
);
assert.ok(blue < 0.15, "Blue reflection across the foreground hair");
assert.ok(
  readings.farFaceRed > readings.farHairRed + 45 && readings.farHairRed < 65,
  "Missing or washed out distant pedestrian in HDR",
);
