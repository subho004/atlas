export const smooth = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
export const cycleAt = (value: number) => value - Math.floor(value);

// The stride is measured in metres per full cycle, in bind-pose units.
// Both ends of the recovery curve meet the ground with zero world velocity.
export function footCycle(cycle: number, support: number, stride: number) {
  const phase = cycleAt(cycle);
  const stance = Math.min(phase / support, 1);
  const swing = Math.max(0, (phase - support) / (1 - support));
  const forward = stride * (0.5 * support - phase + smooth(swing));
  const arc = Math.sin(swing * Math.PI) ** 2;
  return { forward, stance, swing, arc };
}

// Signed two-link IK about +X. Rest runs down -Z. A forward knee and
// a backward elbow solve for the same target with opposite bend poles.
export function solveChain(
  forward: number,
  down: number,
  upperLength: number,
  lowerLength: number,
  pole: number,
) {
  const cosine =
    (forward ** 2 + down ** 2 - upperLength ** 2 - lowerLength ** 2) /
    (2 * upperLength * lowerLength);
  const bend = pole * Math.acos(Math.max(-1, Math.min(1, cosine)));
  const upper =
    Math.atan2(forward, down) +
    Math.atan2(
      lowerLength * Math.sin(bend),
      upperLength + lowerLength * Math.cos(bend),
    );
  return { upper, lower: -bend };
}

export const humanLeg = { thigh: 0.43, shin: 0.415, stature: 1.755 };

export function legAngles(forward: number, down: number) {
  const { upper, lower } = solveChain(
    forward,
    down,
    humanLeg.thigh,
    humanLeg.shin,
    1,
  );
  return { hip: upper, knee: lower, ankle: -lower - upper };
}
