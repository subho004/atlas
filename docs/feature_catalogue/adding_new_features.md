# Add a player activity

1. Try the activity in the running world. Identify the exact control path and check the result. Try a location or mode where the action cannot work. Record any limits in [feature status](feature_status.md).
2. Edit the [catalogue](../../src/features/atlas/components/feature-catalogue.ts). Reuse a category helper. Assign a unique, stable lowercase ID starting with a letter and containing only letters, digits and hyphens. Keep the ID when renaming the title.
3. Choose an existing Lucide icon, a short verb-led title and a description of at most 12 words. Write the control path as a player sees it. For example, the `swim` row starts swimming directly and identifies the equivalent Agara Lake shortcut in Places.
4. Use an existing `FeatureAction` for a working shortcut. Omit the action if the player must perform the steps manually. In the positional helper, pass `undefined` before an explicit status when there is no action. Status defaults to **Available**. Use **Limited** for restricted or experimental access. Reserve **Coming soon** for approved plans and omit the action.
5. If a new command is necessary, extend `FeatureAction` and the [action handler](../../src/features/atlas/components/feature-guide.tsx). Reuse the original control's state checks and command. Explain temporary restrictions. Test both the successful and blocked paths. Leave progression to the existing mission events.
6. Run `pnpm exec vitest run feature-docs.test.ts -u` to regenerate the file snapshots. Review the diff for the [player guide](player_feature_guide.md), [inventory](feature_inventory.md) and [coverage table](feature_coverage.md). Check each path against the running interface.

## Verify before shipping

Run `pnpm exec vitest run src/features/atlas/components/feature` from the repository root. Then use agent-browser on desktop and a narrow viewport. Find the new title, combine search with category and availability, clear filters, activate the row and confirm its result. Verify keyboard focus, Escape, outside click and movement after closing. For a read-only row, check that it has no button and that the displayed instructions work.

Run `sh e2e/features.sh` with the app running on port 3130, or set `ATLAS_URL` to another local server. The script checks toolbar hit targets, dialog width, Escape with a filled search box and the Walk shortcut.
