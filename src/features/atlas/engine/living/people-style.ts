// One stable wardrobe for both the animated models and the distant crowd.
const everyday = [
  "#166E75",
  "#E4BB70",
  "#AC4456",
  "#465C92",
  "#8EAF86",
  "#ECDFCB",
  "#AB6234",
  "#6E4077",
];
const cotton = [
  "#F4DDA5",
  "#B3D1DD",
  "#B9A5C7",
  "#93B3A6",
  "#E0D7C7",
  "#88A6C7",
];
const prints = [
  "#B52C58",
  "#DB6728",
  "#227C79",
  "#5F347C",
  "#3D54AB",
  "#CC922E",
  "#9A2346",
  "#47737E",
  "#869F77",
  "#B2927F",
  "#B66D82",
  "#374A72",
];
const trousers = [
  "#303844",
  "#485875",
  "#394D53",
  "#5A514B",
  "#736353",
  "#453735",
];
const tones = [
  "#84513B",
  "#AA694B",
  "#995F46",
  "#B77E60",
  "#C99271",
  "#744B37",
  "#AD7253",
];
export function appearance(seed: number, kind: string) {
  let n = (seed | 0) ^ 0x9e3779b9;
  function random() {
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  const pick = (palette: string[]) =>
    palette[Math.floor(random() * palette.length)];
  const profile =
    kind === "casual"
      ? pick(["casual", "casual", "kurta", "office", "shopper"])
      : kind === "traditional"
        ? "kurta"
        : kind === "child"
          ? "student"
          : kind === "rain" || kind === "service"
            ? "delivery"
            : [
                  "runner",
                  "senior",
                  "office",
                  "student",
                  "delivery",
                  "shopper",
                ].includes(kind)
              ? kind
              : "casual";
  const base = pick(
    kind === "service"
      ? ["#53747C", "#A28D63", "#A1A694"]
      : profile === "delivery"
        ? ["#ED6C31", "#DB3838", "#EAAE2A"]
        : profile === "office" || profile === "senior"
          ? cotton
          : profile === "kurta" || profile === "shopper"
            ? prints
            : everyday,
  );
  const bottom = pick(
    profile === "kurta" ? ["#EEDAB7", "#282539", "#FCEDDD"] : trousers,
  );
  const skin = pick(tones);
  const height =
    (kind === "child"
      ? 1.14
      : profile === "shopper" || profile === "kurta" || profile === "senior"
        ? 1.51
        : 1.61) +
    random() * 0.23;
  const accent = pick(["#EAAE5E", "#ECB5A8", "#A5D9D3", "#F1DFC4", "#B7BFCC"]);
  const build = 0.88 + random() * 0.27;
  // Piece dye and wash variations keep similar outfits distinct side by side.
  const wash = 0.68 + 0.42 * random();
  const top =
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.min(
          255,
          Math.round(
            parseInt(base.slice(i, i + 2), 16) *
              wash *
              (0.81 + 0.3 * random()) +
              8 * random(),
          ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
      .toUpperCase();
  const shape = [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1] as const;
  const hair =
    profile === "senior"
      ? "#776F67"
      : ["#261F1C", "#261D1B", "#33241E", "#1C1918"][(seed >>> 7) & 3];
  return { top, bottom, skin, hair, height, accent, profile, build, shape };
}
