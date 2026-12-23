import { inCoverage } from "../../coverage";

export type Pin = { x: number; y: number; heading?: number };
export type LanePoint = { x: number; y: number; width: number };
export type Projection = LanePoint & {
  from: number;
  to: number;
  heading: number;
  t: number;
};
export type Roads = {
  xy: Int32Array;
  offsets: Uint32Array;
  links: Uint32Array;
};
const mask = 0xffffff;

export function parseRoads(data: ArrayBuffer): Roads {
  const [magic, count, edges] = new Uint32Array(data, 0, 3);
  if (
    magic !== 0x41555431 ||
    count < 2 ||
    count > mask ||
    data.byteLength !== 4 * (4 + 3 * count + edges)
  )
    throw Error("Invalid road graph");
  const xy = new Int32Array(data, 12, 2 * count),
    offsets = new Uint32Array(data, 12 + 8 * count, count + 1),
    links = new Uint32Array(data, 16 + 12 * count, edges);
  if (offsets[0] || offsets[count] !== edges) throw Error("Invalid road index");
  for (let i = 0; i < count; i++)
    if (
      offsets[i] >= offsets[i + 1] ||
      Math.abs(xy[2 * i]) > 5000000 ||
      Math.abs(xy[2 * i + 1]) > 5000000
    )
      throw Error("Invalid junction");
  for (let i = 0; i < edges; i++)
    if (
      (links[i] & mask) >= count ||
      links[i] >>> 24 < 30 ||
      links[i] >>> 24 > 120
    )
      throw Error("Invalid road");
  return { xy, offsets, links };
}

function lateral(width: number) {
  if (width === 3) return 0;
  if (width === 4.5) return 0.45;
  return width >= 8 ? 1.47 : width >= 5.6 ? 1.1 : 0.85;
}
function lane(roads: Roads, from: number, link: number, t: number): Projection {
  const { xy } = roads,
    to = link & mask,
    width = (link >>> 24) / 10;
  const x = xy[2 * from] / 100,
    y = xy[2 * from + 1] / 100;
  const dx = xy[2 * to] / 100 - x,
    dy = xy[2 * to + 1] / 100 - y;
  const d = lateral(width) / Math.hypot(dx, dy);
  return {
    from,
    to,
    width,
    t,
    x: x + t * dx - dy * d,
    y: y + t * dy + dx * d,
    heading: (Math.atan2(dx, dy) * 180) / Math.PI,
  };
}

export function locate(
  roads: Roads,
  p: Pin,
  nearby?: Projection[],
  free?: (x: number, y: number, heading: number) => boolean,
  limit = free ? 32 : Infinity,
): Projection | undefined {
  if (!inCoverage(p.x, p.y)) return;
  const { xy, offsets, links } = roads;
  let best = limit,
    result: Projection | undefined;
  // The scan visits two million links, so reject far ones in the stored
  // centimetres, before any division.
  const px = p.x * 100,
    py = p.y * 100,
    reach = () => (Math.max(nearby ? 18 : 0, best) + 1.5) * 100;
  let r = reach();
  for (let a = 0; a < offsets.length - 1; a++) {
    const fromX = xy[2 * a] - px,
      fromY = xy[2 * a + 1] - py;
    for (let i = offsets[a]; i < offsets[a + 1]; i++) {
      const b = links[i] & mask;
      const toX = xy[2 * b] - px,
        toY = xy[2 * b + 1] - py;
      if (
        (fromX > r && toX > r) ||
        (fromX < -r && toX < -r) ||
        (fromY > r && toY > r) ||
        (fromY < -r && toY < -r)
      )
        continue;
      // Metres as separate subtractions: ties between lanes must not move.
      const x = xy[2 * a] / 100 - p.x,
        y = xy[2 * a + 1] / 100 - p.y,
        u = xy[2 * b] / 100 - p.x,
        v = xy[2 * b + 1] / 100 - p.y;
      const dx = u - x,
        dy = v - y;
      const t = Math.max(
        0,
        Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy)),
      );
      const q = lane(roads, a, links[i], t);
      const penalty =
        p.heading === undefined
          ? 0
          : 2 * (1 - Math.cos(((p.heading - q.heading) * Math.PI) / 180));
      const score = Math.hypot(p.x - q.x, p.y - q.y) + penalty;
      if (!inCoverage(q.x, q.y)) continue;
      if (score >= best && (!nearby || score > 18)) continue;
      if (free && !free(q.x, q.y, q.heading)) {
        const step = 4 / Math.hypot(dx, dy);
        for (let iStep = 1; iStep <= 8; iStep++) {
          for (const sign of [-1, 1]) {
            const alt = t + sign * iStep * step;
            if (alt < 0 || alt > 1) continue;
            const test = lane(roads, a, links[i], alt);
            const gap = Math.hypot(test.x - p.x, test.y - p.y) + penalty;
            if (
              (gap < best || (nearby && gap <= 18)) &&
              inCoverage(test.x, test.y) &&
              free(test.x, test.y, test.heading)
            ) {
              if (nearby && gap <= 18) nearby.push(test);
              if (gap < best) {
                best = gap;
                r = reach();
                result = test;
              }
            }
          }
        }
        continue;
      }
      if (nearby && score <= 18) nearby.push(q);
      if (score < best) {
        best = score;
        r = reach();
        result = q;
      }
    }
  }
  return result;
}

function heap() {
  const items: { node: number; cost: number }[] = [];
  function push(node: number, cost: number) {
    let i = items.length;
    while (i > 0) {
      const j = (i - 1) >> 1;
      if (items[j].cost <= cost) break;
      items[i] = items[j];
      i = j;
    }
    items[i] = { node, cost };
  }
  function pop() {
    const head = items[0],
      last = items.pop();
    if (!last || !items.length) return head.node;
    let i = 0;
    while (2 * i + 1 < items.length) {
      let j = i * 2 + 1;
      if (j + 1 < items.length && items[j + 1].cost < items[j].cost) j++;
      if (items[j].cost >= last.cost) break;
      items[i] = items[j];
      i = j;
    }
    items[i] = last;
    return head.node;
  }
  return { push, pop, items };
}

export async function search(
  roads: Roads,
  start: Projection,
  end: Projection,
  signal: AbortSignal,
  nearby: Projection[] = [],
  pin: Pin = end,
) {
  if (start.from === end.from && start.to === end.to && start.t <= end.t)
    return [start, end];
  const { xy, offsets, links } = roads;
  const root = start.to;
  const stops = new Map<number, { q: Projection; extra: number }>();
  let best = Infinity,
    winner: Projection | undefined;
  for (const q of [...nearby, end]) {
    const penalty = 8 * Math.hypot(pin.x - q.x, pin.y - q.y);
    const extra =
      100 *
      (Math.hypot(q.x - xy[q.from * 2] / 100, q.y - xy[q.from * 2 + 1] / 100) +
        penalty);
    if (extra < (stops.get(q.from)?.extra ?? Infinity))
      stops.set(q.from, { q, extra });
  }
  const towards = (i: number) =>
    Math.sqrt(
      (xy[i * 2] - pin.x * 100) ** 2 + (xy[i * 2 + 1] - pin.y * 100) ** 2,
    );
  const count = offsets.length - 1;
  const costs = new Float64Array(count).fill(Infinity);
  const previous = new Uint32Array(count),
    queue = heap();
  const dist = (a: number, b: number) =>
    Math.sqrt(
      (xy[a * 2] - xy[b * 2]) ** 2 + (xy[a * 2 + 1] - xy[b * 2 + 1]) ** 2,
    );
  costs[root] = 0;
  queue.push(root, 0);
  let tick = performance.now(),
    steps = 0;
  while (queue.items.length) {
    if (++steps % 2048 === 0 && performance.now() - tick > 8) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
      tick = performance.now();
    }
    if (queue.items[0].cost > best) break;
    const node = queue.pop();
    const g = costs[node];
    if (g < 0) continue;
    const candidate = stops.get(node);
    if (candidate && g + candidate.extra < best) {
      winner = candidate.q;
      best = g + candidate.extra;
      if (stops.size === 1) break;
    }
    costs[node] = -1;
    for (let i = offsets[node]; i < offsets[node + 1]; i++) {
      const target = links[i] & mask,
        width = links[i] >>> 24;
      if (costs[target] < 0) continue;
      const cost =
        g +
        dist(node, target) *
          (width >= 80 ? 1 : width >= 70 ? 1.1 : width >= 56 ? 1.25 : 1.7);
      if (cost >= costs[target]) continue;
      costs[target] = cost;
      previous[target] = node | (width << 24);
      queue.push(target, cost + towards(target));
    }
  }
  if (winner) return reconstruct(roads, start, winner, previous);
}

function reconstruct(
  roads: Roads,
  start: Projection,
  end: Projection,
  prev: Uint32Array,
) {
  const result: LanePoint[] = [end];
  let b = end.from;
  let next = lane(roads, b, end.to | (Math.round(end.width * 10) << 24), 0);
  while (b !== start.to) {
    const a = prev[b] & mask,
      link = b | (prev[b] & ~mask);
    result.push(join(lane(roads, a, link, 1), next));
    next = lane(roads, a, link, 0);
    b = a;
  }
  result.push(
    join(
      lane(
        roads,
        start.from,
        start.to | (Math.round(start.width * 10) << 24),
        1,
      ),
      next,
    ),
    start,
  );
  return result.reverse();
}
function join(a: LanePoint, b: LanePoint): LanePoint {
  if (lateral(a.width) < lateral(b.width))
    return { x: a.x, y: a.y, width: b.width };
  if (lateral(b.width) < lateral(a.width))
    return { x: b.x, y: b.y, width: b.width };
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, width: b.width };
}
