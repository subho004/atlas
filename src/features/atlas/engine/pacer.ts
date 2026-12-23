// Caps the render rate without discarding the part of each refresh interval
// that overshot the deadline. Resetting to the last frame time gave 37.5 FPS
// for a 60 FPS cap on a 75 Hz display, and 48 FPS on a 144 Hz one.
export function pacer() {
  let due = 0;
  return function ready(timestamp: number, rate: number) {
    const interval = 1000 / rate;
    if (timestamp < due - 1) return false;
    due += interval;
    // After a stall or a hidden tab, restart the schedule from now.
    if (due <= timestamp) due = timestamp + interval;
    return true;
  };
}
