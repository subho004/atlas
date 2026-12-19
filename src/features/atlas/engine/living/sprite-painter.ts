export const width = 48;
export const height = 80;
export const frameHeight = 1.82;

export type Point = [number, number, number];
export type Stroke = (
  a: Point,
  b: Point,
  r: number,
  s: number,
  dye: number,
  depth?: number,
) => void;

// Bake tapered, depth-tested sections once per missing atlas cell. Distances
// are metres in the same X-right, Y-forward, Z-up bind space as the GLBs.
export function painter(angle: number, pixels: Uint8ClampedArray) {
  const sin = Math.sin(angle),
    cos = Math.cos(angle);
  const scale = height / frameHeight;
  const depth = new Float32Array(width * height).fill(-Infinity);
  function project([x, y, z]: Point): Point {
    return [
      width / 2 + scale * (y * sin - x * cos),
      height - scale * z,
      scale * (x * sin + y * cos),
    ];
  }
  const draw: Stroke = (a, b, r, s, dye, thickness = 1) => {
    const [x, y, z] = project(a),
      [u, v, w] = project(b);
    const dx = u - x,
      dy = v - y;
    const len = Math.max(0.001, dx * dx + dy * dy);
    const radius = Math.max(r, s) * scale + 0.5;
    const left = Math.max(0, Math.floor(Math.min(x, u) - radius));
    const right = Math.min(width, Math.ceil(Math.max(x, u) + radius));
    const top = Math.max(0, Math.floor(Math.min(y, v) - radius));
    const bottom = Math.min(height, Math.ceil(Math.max(y, v) + radius));
    for (let j = top; j < bottom; j++)
      for (let i = left; i < right; i++) {
        const px = i + 0.5 - x,
          py = j + 0.5 - y;
        const t = Math.max(0, Math.min(1, (dx * px + dy * py) / len));
        const nx = px - t * dx,
          ny = py - t * dy;
        const size = scale * (r + t * (s - r));
        const dist = Math.sqrt(nx * nx + ny * ny);
        if (dist > size + 0.45) continue;
        const nz = Math.sqrt(Math.max(0, size * size - dist * dist));
        const d = z + t * (w - z) + thickness * nz;
        const k = j * width + i;
        if (depth[k] > d) continue;
        depth[k] = d;
        const shade = 0.66 + (0.32 * nz - 0.24 * nx - 0.19 * ny) / size;
        const coverage = Math.min(1, size + 0.45 - dist);
        const existing = ((1 - coverage) * pixels[4 * k + 3]) / 255;
        const alpha = coverage + existing;
        for (let c = 0; c < 3; c++) {
          const channel = (dye >> (16 - c * 8)) & 255;
          pixels[4 * k + c] =
            (shade * channel * coverage + existing * pixels[4 * k + c]) / alpha;
        }
        pixels[4 * k + 3] = 255 * alpha;
      }
  };

  // Horizontal cuts make the waist, shoulders and straight hem clear even in a
  // profile view. Project each ellipse analytically into the same depth buffer.
  function fabric(hip: Point, lean: number, long: boolean, running: boolean) {
    const cut = long ? -0.305 : -0.021;
    const matrix = [
      [cut, long ? 0.232 : 0.184, long ? 0.212 : 0.13],
      [0.11, 0.157, 0.114],
      [0.22, 0.153, 0.118],
      [0.365, 0.184, 0.138],
      [0.435, 0.197, 0.113],
      [0.466, 0.143, 0.097],
      [0.496, 0.073, 0.076],
    ];
    const [x, y, z] = project(hip);
    let row = 0;
    for (
      let j = Math.min(height - 1, Math.floor(y - scale * cut));
      j >= 0;
      j--
    ) {
      const rise = (y - j - 0.5) / scale;
      if (rise > 0.496) break;
      while (matrix[row + 1][0] < rise) row++;
      const [a, r1, d1] = matrix[row],
        [b, r2, d2] = matrix[row + 1];
      const t = (rise - a) / (b - a);
      const r = r1 + t * (r2 - r1),
        d = d1 + t * (d2 - d1);
      const projected = Math.hypot(cos * r, sin * d);
      const span = projected * scale;
      const forward = scale * Math.max(0, rise) * Math.sin(lean);
      const center = x + sin * forward;
      const left = Math.max(0, Math.floor(center - span)),
        right = Math.min(width, Math.ceil(center + span));
      for (let i = left; i < right; i++) {
        const u = (i + 0.5 - center) / span;
        if (Math.abs(u) >= 1) continue;
        const n = Math.sqrt(1 - u * u);
        const forwardEdge =
          (u * (d * d - r * r) * sin * cos + r * d * n) / projected;
        const k = width * j + i;
        const depthAt = z + cos * forward + scale * forwardEdge;
        // The tunic covers both legs even at maximum forward stride.
        depth[k] = depthAt;
        const fold =
          0.052 * Math.sin(29 * rise + 5 * u) * Math.cos(15 * u - 19 * rise);
        const trim =
          (long && rise < cut + 0.025) ||
          (running && rise > 0.36 && Math.abs(u) > 0.75);
        const dye = trim ? 0x408040 : 0x00ff00;
        const light = 0.57 + 0.32 * n - 0.19 * u + fold;
        pixels[4 * k] = light * (dye >> 16);
        pixels[4 * k + 1] = light * ((dye >> 8) & 255);
        pixels[4 * k + 2] = light * (dye & 255);
        pixels[4 * k + 3] = 255;
      }
    }
  }
  return { draw, fabric };
}
