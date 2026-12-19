## What & why

<!-- One or two sentences. Screenshots or a short recording for UI changes. -->

## Checks

- [ ] `pnpm lint`, `format:check`, `typecheck`, `test`, and `build` pass
- [ ] New or changed behavior has tests (plus e2e / browser check if the change type needs it)
- [ ] UI changes checked in a browser: no console errors, keyboard-accessible, mobile width

## Map impact

Does this change (including a bug fix) do any of the following? If so, `.github/REPO_MAP.md` must be updated in this PR.

- [ ] adds/removes a dependency (not a version bump)
- [ ] adds, removes, or renames a route, route handler, or Server Action entry point
- [ ] changes which backend endpoints are called or the response shape expected
- [ ] adds a feature folder or shared module, or moves code across layers
- [ ] changes a layer or ownership boundary
- [ ] adds an env var, or changes `next.config.ts`, `src/proxy.ts`, Docker, or CI
- [ ] adds an external call or SDK (analytics, auth provider, CMS, payments)
- [ ] changes auth/session handling or caching/revalidation strategy

Map impact: <!-- updated | none, because ... (also add commit trailer `Map-Impact: none - <reason>`) -->
