export function governor(mobile: boolean) {
  let level = 1,
    headroom = 0;
  return function sample(
    fps: number,
    preference: string,
    p95 = 0,
    narrow = mobile,
  ) {
    if (preference === "Auto") {
      if ((fps < 34 || p95 > 42 || (level === 2 && fps < 46)) && level > 0)
        level--;
      headroom = fps > 52 && p95 < 29 ? headroom + 1 : 0;
      if (headroom >= 10) {
        level = Math.min(2, level + 1);
        headroom = 0;
      }
    }
    const tier = preference === "Auto" ? level : preference === "High" ? 2 : 0;
    return {
      scale: [0.7, 1, narrow ? 1.25 : 1.3][tier],
      error: [18, 12, 8][tier],
      bytes: (narrow ? 96 : 192) * 1048576,
      rate: preference === "Eco" ? 30 : 60,
    };
  };
}

// Keep the cascaded map concentrated on adjacent street blocks. The skyline
// and distant buildings retain baked occlusion beyond the dynamic shadows.
export function shadowDistance(walking: boolean, quality: string) {
  if (!walking) return 840;
  return quality === "High" ? 185 : quality === "Eco" ? 64 : 92;
}
