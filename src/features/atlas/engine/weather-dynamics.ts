export type WaterMotion = {
  x: number;
  y: number;
  speed: number;
  immersion: number;
};

// Exponential relaxation keeps the response independent of frame rate.
// Wetting and evaporation are accelerated for interactive weather controls.
export function weatherDynamics() {
  let wet = 0,
    drift = 0,
    phase = 0,
    elapsed = 0,
    wake = 0;
  return (
    dt: number,
    wind: number,
    rain: boolean,
    sunlight: number,
    motion?: WaterMotion,
  ) => {
    elapsed += dt;
    phase += dt * (2.8 + 0.05 * wind);
    drift += dt * 0.02 * wind;
    const drying = 0.035 + sunlight * 0.09 + wind * 0.004;
    wet += (Number(rain) - wet) * -Math.expm1(-dt * (rain ? 1.35 : drying));
    const movement = motion
      ? Math.min(1, motion.speed * 0.85) * motion.immersion
      : 0;
    wake += (movement - wake) * -Math.expm1(-dt * (movement > wake ? 8 : 2));
    return { wet, drift, phase, elapsed, wake };
  };
}
