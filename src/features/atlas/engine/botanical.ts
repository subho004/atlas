import forms from "../../../../pipeline/tree-forms.json";

export const habits = forms;

// Shared with pipeline/arbor.py. Only the base locations are geographical.
// A changing quality level or camera position must not change the species.
export function profile(x: number, y: number) {
  const key = Math.abs(
    Math.round(x * 100) * 73856093 + Math.round(y * 100) * 19349663,
  );
  const index = Math.floor(key / 997) % habits.length;
  return {
    index,
    habit: habits[index],
    heading: ((key % 997) * Math.PI * 2) / 997,
  };
}

export function sprayPose(
  x: number,
  y: number,
  h: number,
  r: number,
  j: number,
  tree = profile(x, y),
) {
  const { habit, heading } = tree;
  const slot = (j - 1) % habit.lobes.length;
  const [azimuth, reach, level, width, depth] = habit.lobes[slot];
  const angle = heading + azimuth + 0.19 * Math.sin(heading * 5 + slot);
  const spread = 0.97 + 0.105 * Math.cos(heading * 7);
  const lean = 0.086 * h * Math.sin(heading * 3) * 0.68;
  const t = Math.floor((j - 1) / habit.lobes.length);
  const offset = heading + j * 2.4;
  const lateral = t ? 0.66 * width * r * spread : 0;
  const rise =
    (t ? 0.57 * Math.sin(offset) * depth : 0) +
    0.037 * Math.cos(heading * 4 + slot * 2);
  return {
    x:
      x +
      lean * Math.cos(heading) +
      r * reach * spread * Math.cos(angle) +
      lateral * Math.cos(offset),
    y:
      y +
      lean * Math.sin(heading) +
      r * reach * spread * Math.sin(angle) +
      lateral * Math.sin(offset),
    z: h * (level + rise),
    w: r * width * spread * (t ? 1.56 : 2.26),
    h: h * depth * (t ? 1.46 : 2.29),
    angle: 0.37 * Math.sin(offset),
    shade: 0.4 + 0.9 * (level + rise) + (t ? 0.075 : 0),
  };
}

function painter(seed: number, size: number) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  const ctx = image.getContext("2d");
  if (!ctx) throw new Error("Cannot create foliage textures");
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return { image, ctx, rand };
}

// Draw branching fans in light and shade, with paired leaflets along each
// twig. Branch shadows are painted first and partially covered by new growth.
export function spray(habit: number, bloom = false) {
  const { image, ctx, rand } = painter(159 + 37 * habit, 352);
  const { color, length } = habits[habit];
  const fans = Array.from({ length: 31 }, () => {
    const a = rand() * Math.PI * 2;
    const r =
      129 *
      Math.sqrt(rand()) *
      (0.84 + 0.13 * Math.cos(a * (3 + (habit % 3))) + 0.08 * Math.sin(7 * a));
    return {
      a,
      x: 176 + r * Math.sin(a),
      y: 174 - r * Math.cos(a),
      light: 0.56 + rand() * 0.53,
    };
  }).sort((a, b) => b.y - a.y);
  ctx.lineCap = "round";
  for (const { x, y } of fans) {
    ctx.strokeStyle = "rgb(62 51 33)";
    ctx.lineWidth = 0.65 + rand() * 0.75;
    ctx.beginPath();
    ctx.moveTo(176, 209);
    ctx.quadraticCurveTo(x * 0.6 + 70, y + 44, x, y);
    ctx.stroke();
  }
  for (const { x, y, a, light } of fans) {
    const flower = bloom && rand() < 0.34;
    const value = light * (1.32 - y / 359);
    for (let j = 0; j < 8; j++) {
      const theta =
        habit === 4 ? Math.PI + rand() * 1.4 - 0.7 : a + rand() * 4.9 - 2.45;
      const dx = Math.sin(theta),
        dy = -Math.cos(theta);
      const reach = 17 + rand() * 28;
      ctx.strokeStyle = "rgb(66 75 38)";
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * reach, y + dy * reach);
      ctx.stroke();
      for (let k = 0; k < 11; k++) {
        const t = reach * (0.12 + 0.08 * k),
          side = k % 2 ? 1 : -1;
        const v = value * (0.54 + 0.75 * rand() + k * 0.032);
        const [r, g, b] = flower && k > 7 ? [228, 92, 36] : color;
        ctx.fillStyle = `rgb(${r * v} ${g * v} ${b * v})`;
        const w = Math.sqrt(length * 3.4) * (0.56 + rand() * 0.7);
        const px = x + t * dx + dy * side * w * 0.6,
          py = y + t * dy - dx * side * w * 0.6;
        ctx.beginPath();
        ctx.ellipse(
          px,
          py,
          w * (habit === 4 ? 0.27 : habit >= 3 ? 0.45 : 0.38),
          w,
          theta - side * (0.57 + rand() * 0.58),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }
  return image;
}

export function tuft(shrub: boolean, variety = 0) {
  const { image, ctx, rand } = painter((shrub ? 88 : 713) + variety * 133, 192);
  const shadow = ctx.createRadialGradient(96, 179, 1, 96, 179, 94);
  shadow.addColorStop(0, "rgba(30,25,14,.9)");
  shadow.addColorStop(1, "rgba(39,49,20,0)");
  ctx.fillStyle = shadow;
  if (shrub) ctx.fillRect(0, 150, 192, 42);
  for (let i = 0; i < (shrub ? 56 : 88); i++) {
    const x = 22 + rand() * 148;
    const s = (x - 96) / 74;
    const height = (0.39 + rand() * 0.61) * (1 - 0.65 * s * s) * 158;
    const bend = s * (variety === 1 ? 28 : 12) + rand() * 22 - 11 + variety * 2;
    const tone = 0.48 + rand() * 0.72;
    const gradient = ctx.createLinearGradient(x, 185, x, 185 - height);
    gradient.addColorStop(0, shrub ? "rgb(39 42 20)" : "rgba(69,86,40,0)");
    if (!shrub) gradient.addColorStop(0.42, "rgba(91,110,54,.85)");
    gradient.addColorStop(1, `rgb(${129 * tone} ${143 * tone} ${62 * tone})`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - 2, 190);
    ctx.quadraticCurveTo(x, 185 - height * 0.7, x + bend, 185 - height);
    ctx.quadraticCurveTo(x + 4, 185 - height * 0.7, x + 2, 190);
    ctx.fill();
    if (!shrub && variety === 2 && i % 9 === 0) {
      const px = x + bend,
        py = 185 - height;
      ctx.fillStyle = "rgba(206,184,114,.9)";
      for (let k = 0; k < 8; k++) {
        ctx.beginPath();
        ctx.ellipse(
          px + (k % 2 ? 1.3 : -1.3),
          py + k * 1.5,
          1,
          2,
          k % 2 ? 0.56 : -0.56,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    if (!shrub) continue;
    for (let j = 0; j < 13; j++) {
      const t = 0.17 + j * 0.066;
      const v = (0.45 + rand() * 0.68) * (0.46 + t * 0.71);
      ctx.fillStyle = `rgb(${99 * v} ${127 * v} ${56 * v})`;
      ctx.beginPath();
      ctx.ellipse(
        x + t * t * bend + (j % 2 ? 5 : -5),
        185 - t * height,
        2.4,
        6,
        j % 2 ? 0.9 : -0.9,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  return image;
}
