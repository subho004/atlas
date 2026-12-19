---
applyTo: "**/*.test.ts,**/*.test.tsx,e2e/**,vitest.config.mts,vitest.setup.ts,playwright.config.ts"
---

# Test rules

Every new or changed behavior ships with tests, and the suite must pass before a task is done. Add e2e and
browser checks on top when the kind of change calls for them (table below). Next.js testing guides:
`node_modules/next/dist/docs/app/guides/testing/`.

## Vitest + Testing Library (always)

- Vitest (`jsdom`) + `@testing-library/react` + `@testing-library/user-event` + `jest-dom` matchers. Test files sit next to the code: `user-card.tsx` → `user-card.test.tsx`. Name tests after behavior (`it("shows a field error when the email is taken")`).
- Query like a user: `getByRole`/`getByLabelText`/`getByText` first; `data-testid` only as a last resort. Interact with `userEvent`, not `fireEvent`. Assert on what the user sees, not on state or implementation details.
- Bug fix → write the failing regression test first, then fix. New component/action/schema → test its success path and its main failure paths (validation error, empty state, 401/403/404/409 from the backend).
- Pure logic (zod schemas, helpers, mappers to DTOs) gets plain unit tests.
- Server Actions and `api.ts`: unit-test with the API client mocked (`vi.mock("@/lib/api/client")`). Mock at the network boundary, never the module under test.
- Async Server Components are not supported by Vitest rendering: cover them with e2e, and unit-test the data function and the presentational child separately.
- Tests are deterministic: no real network, no real timers where time matters (`vi.useFakeTimers()`), no reliance on test order.

## Pick the test types by what changed

| Change                                                                            | Required tests                                 |
| --------------------------------------------------------------------------------- | ---------------------------------------------- |
| `src/lib/` helpers, schemas, mappers                                              | unit (Vitest)                                  |
| UI components (`components/ui`, feature components)                               | component (Vitest + Testing Library)           |
| Server Actions, `api.ts`, route handlers                                          | unit with mocked API client (Vitest)           |
| Auth, payments, multi-step forms, cross-page flows                                | Vitest **+ e2e**                               |
| Routing, redirects, proxy, cookies, caching/revalidation, async Server Components | Vitest **+ e2e**                               |
| Visual/layout changes, responsive behavior, a11y                                  | Vitest **+ browser check**                     |
| `next.config.ts`, Docker, env, CI changes                                         | `pnpm build` + e2e smoke against the built app |

## E2E (Playwright, add with the first e2e need)

- `pnpm add -D @playwright/test`, specs in `e2e/*.spec.ts`, `playwright.config.ts` with `webServer` running `pnpm build && pnpm start` against a known backend (`E2E_API_BASE_URL`) or mocked routes (`page.route`). Add a `test:e2e` script and the CI step.
- Cover full user journeys (sign in → act → see result), not single components. Keep them few and stable; push detail down to Vitest.
- Use role-based locators and web-first assertions (`await expect(locator).toBeVisible()`); no fixed `waitForTimeout`.

## Browser checks

- After any UI change, run `pnpm dev`, open the page in the browser tools, and drive the flow: check the console (`read_console_messages`) for errors/hydration warnings and network calls (`read_network_requests`) for failed or unexpected requests. Check a narrow mobile viewport and keyboard-only navigation when layout or interaction changed.
- These are verification, not a replacement for tests: if the check finds a bug, add a regression test. Never trigger `alert`/`confirm` dialogs; stop and ask if the browser stops responding after 2–3 attempts.

## Clean up (all test types)

- Leave no stale state: restore mocks (`restoreMocks: true` is on), reset fake timers, clean up DOM (automatic via `vitest.setup.ts`), and delete any backend data an e2e test creates in a fixture teardown, so it runs even when assertions fail.
