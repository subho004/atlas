const settled = 5;

export function governor(mobile: boolean, start = 1) {
  let level = start,
    headroom = 0,
    patience = 10,
    raised = false,
    // A machine that starts low is lean at once. Others have to stay low.
    low = start === 0 ? settled : 0;
  return function sample(
    fps: number,
    preference: string,
    p95 = 0,
    narrow = mobile,
  ) {
    if (preference === "Auto") {
      if ((fps < 34 || p95 > 42 || (level === 2 && fps < 46)) && level > 0) {
        level--;
        // The last step up did not hold. Wait longer before trying again so
        // resolution does not swing back and forth.
        if (raised) patience = Math.min(120, patience * 3);
        raised = false;
      }
      headroom = fps > 52 && p95 < 29 ? headroom + 1 : 0;
      if (headroom >= patience && level < 2) {
        level++;
        headroom = 0;
        raised = true;
      }
    }
    const tier = preference === "Auto" ? level : preference === "High" ? 2 : 0;
    low = preference === "Auto" && tier === 0 ? low + 1 : 0;
    return {
      // Sustained low performance also trims distant detail and shadow texels.
      // One hitch only lowers resolution: rebuilding detail would add another.
      lean: low > settled,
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
