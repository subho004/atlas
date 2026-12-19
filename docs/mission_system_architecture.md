# Discovery architecture

Start with the [inventory](atlas_feature_inventory.md) and [catalogue](mission_catalogue.md). Atlas owns one optional tracker per mounted scene. All paths below are in src/features/atlas.

1. missions/types.ts registers capability labels and event ownership. missions/catalogue.ts describes objectives as ordered steps with alternative rules, optional waypoints, requirements, hints and awards. No mission has a dedicated screen.
2. engine/scene.ts mounts missions/world.ts after navigation is ready. It samples locomotion on the existing 160 ms telemetry cadence. Navigation accumulates actual travel during steering, excluding scripted flights and instant relocation. The world adapter observes changes to the clock, profiles and weather via the existing store.
3. engine/living/observations.ts reuses rendered poses at half-second intervals. It combines distance, projection and the crossing speed limit. There is no second simulation or GPU readback. Navigation, radio, picking and selected search arrivals emit their own evidence.
4. missions/events.ts distributes validated immutable signals to one subscriber. missions/engine.ts checks only the active objective, records discoveries and updates a separate Zustand store. A single event advances at most one objective. The bridge unsubscribes on scene abort.
5. missions/session.ts stores only tab progress. It validates IDs, order, eligibility, catalogue version and current step, and derives rewards from unique completions. No server, login or permanent progress database is involved. Browser storage is user-controlled and unsuitable for competitive rewards.
6. components/missions*.tsx use the same store for the centre, hints, objective, category filters and profile. The district map and heading arrow point to a target in district metres. Small screens also show an inline objective in radio and place details.

## Maintenance

For another capability, verify its availability and data, register a feature and signal, constrain event payloads, add a producer and configure steps. Add recommendation candidates in world.ts when useful. Test the producer and restoration. Change the session version for incompatible catalogue edits. See [contracts](mission_event_contracts.md), [progression](feature_discovery_progression.md) and [verification](mission_test_results.md).
