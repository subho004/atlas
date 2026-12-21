# How Features works

The [catalogue](../../src/features/atlas/components/feature-catalogue.ts) is a read-only list of player activities. It lives beside the Atlas controls. The separate [mission feature keys](../../src/features/atlas/missions/types.ts) record milestones such as the first walk. Reading the guide should never award progress.

## From the world to a feature

1. The **Features** button in [Explorer](../../src/features/atlas/components/explorer.tsx) selects Features in the [Atlas store](../../src/features/atlas/store.ts). [Panel](../../src/features/atlas/components/panel.tsx) supplies the same modal dialog, close button, Escape handling and outside click behaviour used by the other guides.
2. [Features](../../src/features/atlas/components/features.tsx) derives category names in catalogue order. Every search word must match somewhere in the title, category, description or control location. Matching ignores case and combines with category and **Available only**. Within each group, available entries precede limited and future entries. Filters stay local to the open guide.
3. A row with an action can open a panel or perform a supported command. A row without an action explains where to try it. For example, **Swim at Agara Lake** starts the same water entry used by the Places shortcut. **Replay a camera flight** explains how to set the two required views.
4. [Action handling](../../src/features/atlas/components/feature-guide.tsx) connects the typed action to the running explorer. Existing gameplay owns the outcome. For example, switching to Walk uses the usual landing checks and can fail if no safe ground is nearby.

Panel changes mount a fresh dialog. Mission actions distinguish the catalogue, Discovery profile and My missions. During a ride the destination action opens the vehicle stop picker through Places. Ordinary place browsing requires leaving the vehicle.

Radio and City Intelligence live outside it. The [radio controls](../../src/features/atlas/components/radio/radio.tsx) use the shared open state so the guide can reveal the existing receiver on Stations, FM or Personal. [City Intelligence](../../src/features/atlas/components/intelligence.tsx) keeps its collapsed state in the layer store so the guide can expand an active view.

## Availability

The catalogue status describes the scope of a capability. Runtime conditions separately determine whether a button works here and now. A temporarily disabled button gives a reason. **Available only** filters by catalogue status. It does not promise a clear landing or a nearby vehicle. **Coming soon** never launches an action.

The [player guide](player_feature_guide.md), [inventory](feature_inventory.md) and [coverage table](feature_coverage.md) are Vitest file snapshots built from the same entries. Follow the [update instructions](adding_new_features.md) when changing them. Read [status notes](feature_status.md) for restrictions that need more context than a single line allows.
