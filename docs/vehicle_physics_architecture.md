# Traffic dynamics and close vehicle rigs

## What changed

The [HSR fleet](living_city.md#bengaluru-street-fleet) already had 37 generated road models and two auto-rickshaws. Each model's wheel offsets, collision dimensions and materials came from the existing assets. The route graph already chose lanes and reserved junctions. The near renderer already measured individual tyre arcs, fitted four suspension supports to the road and used different inner and outer steering angles.

A baseline audit found identical motor acceleration, two approach speeds for every kind of junction, critically damped bodies with three response rates and rigid helmet poses. At a sustained 5 m/s turn with curvature 0.16 m⁻¹ the released sport tyre's outer shoulder could enter a flat road by **12 mm**. The new solver addresses those errors in the same graph, chassis slots and shader.

## Reference and assumptions

- [Ather's Rizta specifications](https://www.atherenergy.com/rizta/specifications) give 125 kg kerb mass, a 1.285 m wheelbase, telescopic fork and rear monoshock. The anonymous electric scooter has a 1.288 m model wheelbase. Its 195 kg physics estimate includes an assumed rider.
- [Bajaj's RE4S specification](https://www.bajajauto.com/sw-tz/-/media/globalbajajauto/common-media/brochure/3wheelers/bajaj-re-4s-cng-without-door-brochure.pdf) gives 398 kg kerb mass and a 2 m wheelbase for one CNG variant. The Atlas auto uses its own 1.88 m model wheelbase and assumes 545 kg occupied. [Tata's BMTC announcement](https://www.tatamotors.com/press-releases/tata-motors-electrifies-bengalurus-urban-commuting-with-100-starbus-evs/) describes 12 m low-floor electric buses with air suspension. The Atlas electric bus has a 12.06 m envelope and a slower, more damped bounce response than the smaller goods vehicles.
- [SUMO's vehicle types](https://sumo.dlr.de/docs/Definition_of_Vehicles,_Vehicle_Types,_and_Routes.html) informed the distinction between ordinary driver requests and physical capacity. [PhysX vehicle dynamics](https://nvidia-omniverse.github.io/PhysX/physx/5.4.1/docs/Vehicles.html) informed the separate tyre contacts and sprung body response.
- [Steering a bicycle](https://physics.berkeley.edu/sites/default/files/bulk_3/SteerBikeAJP.PDF) explains the relation between steering input and lean onset. [Jolt's motorcycle controller](https://github.com/jrouwe/JoltPhysics/blob/master/Jolt/Physics/Vehicle/MotorcycleController.cpp) also separates the target lean from its smoothed response. Atlas uses a kinematic approximation.

All loads, centres of gravity, grip, stiffness, damping and power requests are simulation assumptions. The references establish scale and vehicle classes. No external vehicle assets or physics engine dependencies were added.

## Two rates of work

[Driver limits](../src/features/atlas/engine/living/dynamics.ts) are precomputed for each of the 39 fleet keys in dry and wet conditions. Each row uses kilograms, metres, aggregate vertical stiffness in kN/m, damping ratio, available wheel power in kW and three acceleration limits in m/s². Wheel power represents the driver's typical available effort after losses. The values deliberately sit below full engine output.

1. At the traffic tick, limit longitudinal acceleration by both requested acceleration and available power divided by mass and speed. A 1 m/s floor avoids division at launch. Rain reduces the request and the service brake rate.
2. Find the largest absolute change of continuous connector heading per metre. This also catches a lane shift whose end headings agree. A weak cache follows the lifetime of the connector. Approach speed follows `v² = v_apex² + 2 a d`, with a zero terminal speed for dead ends. The preferred lateral acceleration bounds apex speed via `v_apex² = a_lat / curvature`. Moving connectors have a 1–4.5 m/s envelope. Road width, weather, leader spacing and crossing conflicts can reduce this further.
3. On a connector, reserve combined tyre force for turning and braking. The longitudinal limit is the remaining radius of a friction circle with dry and wet coefficients of 0.78 and 0.49. During overspeed, the estimated side demand is capped at 91% of available grip to retain braking authority. The graph still constrains the path. There is no skidding or tyre slip simulation.
4. At display rate, [the chassis](../src/features/atlas/engine/living/chassis.ts) samples the road under the wheels. Each slot retains heave, pitch and roll oscillators. They use a closed-form response with angular frequency `sqrt(stiffness / mass)` for heave, scaled by 1.10 for pitch and 1.18 for body roll. Damping ratios below one allow controlled rebound. Forward acceleration and lateral acceleration act through the model's centre height and axle lever arms. Bump stops preserve the mesh's wheel-arch clearance.
5. Each near bike leans toward `atan(lateral acceleration / gravity)`. Above 2.6 m/s an initial opposing fork input depends on lean error. It fades as the rider settles. A support calculation uses the tyre's rounded shoulder or flat section and the actual steering angle to lift each hub through the lean. [The vertex rig](../src/features/atlas/engine/living/wheel-rig.ts) couples hand and mirror movement to steering. It turns the helmet toward the upcoming bend, offsets part of the bank and rotates visor normals with the helmet. Brake, indicator, lighting and rain inputs remain independent.

The broad panels in the side-view auto replay read as flat colour, especially under the roof. Compare [Bengaluru autos in street traffic](https://www.deccanherald.com/india/karnataka/bengaluru/city-auto-drivers-reject-20-fare-hike-plan-protest-3655185) and [an open-sided cabin](https://inc42.com/buzz/rapido-rolls-out-guaranteed-auto-rides-in-bengaluru-at-steep-prices/). Both auto types now use the existing 16-direction skyline probe on their paint and glass. Reflection tint changes with the mapped treeline, walls and viewing angle. The [material shader](../src/features/atlas/engine/living/fleet-shader.ts) shades the recessed cabin, separates rough canvas from the electric hardtop and adds road dust toward the sill.

The low-detail fleet shares the route limits. Detailed contact work runs only in existing near-model slots. A rewind, different owner, large travel discontinuity or display gap over 250 ms resets the rig. The change adds one four-component uniform to the close shader and no extra mesh passes or network requests.

## Numerical checks

A synthetic probe used a 50 ms step with a straight launch from rest, then service braking from 6 m/s using trapezoidal velocity integration. The separate apex column uses the graph's Bézier join for two perpendicular roads whose endpoints are each 3 m from their intersection. Values are dry / wet. These are isolated driver-model measurements before additional traffic and weather caps.

| Model        | Seconds to 6 m/s | Braking distance, m |   Apex, m/s |
| ------------ | ---------------: | ------------------: | ----------: |
| Sport bike   |      2.50 / 3.15 |         3.37 / 5.02 | 3.17 / 2.61 |
| Compact      |      3.45 / 4.30 |         3.46 / 5.17 | 2.96 / 2.44 |
| Auto         |      4.00 / 5.00 |         4.00 / 5.97 | 2.47 / 2.04 |
| Electric bus |      5.05 / 6.25 |         4.50 / 6.72 | 2.29 / 1.89 |
| Tanker       |      6.85 / 8.55 |         4.97 / 7.42 | 2.07 / 1.71 |

At 5.4 m/s, a sport bike entering a constant 0.115 m⁻¹ left turn had −1.55° of initial countersteer. After 0.6 seconds it reached +9.34° lock, −18.97° bank and +7.36° head yaw. The front shoulder needed 9.7 mm of lift. A 10 mm linear road rise over 100 ms produced 2.60 mm of tanker rebound and 1.89 mm of electric bus rebound. The tests compare the tanker response across 30, 60 and 120 Hz.

A local ARM64 Node 26.14 probe evaluated 20 driver and chassis calls per synthetic frame on flat ground. Eleven batches of 3,000 frames took a median 11.4 µs per frame, ranging from 10.2 to 14.4 µs. This excludes terrain lookup, routing, contact queries against other actors, Cesium uploads, shaders and all GPU time. Browser performance needs separate measurement.

Run the focused tests from the repository root.

```sh
node_modules/.bin/vitest run src/features/atlas/engine/living/{dynamics,fleet,chassis,steering,wheel-rig,fleet-pool,skyline}.test.ts
```

The seven files exercise the fleet profiles, power and wet limits, S bends, all hub pivots, loaded arches, lean onset and recovery, shoulder contact, identity resets, a recorded 19th Main route the auto reflection inputs and the day-to-night helmet and brake uniform updates. Check the [street replays](living_city.md#bengaluru-street-fleet) for rendering and interaction quality. The uniform test uses a mock model and cannot validate final shaded pixels.

## Remaining limits

The terrain sampler supplies the road layer, so individual drain covers and kerbs need explicit height profiles before wheels can react to them. Analytic tyre support approximates the released 24-sided tread and assumes locally flat crossfall for two-wheelers. Rigid vehicle envelopes still drive collision avoidance. A sharp graph bend can demand more steering than the mechanical rack allows. The body solver has no independent unsprung mass, tyre deformation, articulated passenger rig, crash impulse or tanker slosh. The rider's head and bar regions use mesh-space weights. A future asset export should tag forks, hands, legs and helmet vertices directly, especially for foot planting at stops.
