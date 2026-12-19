# Frontend Engineering Guide

Next.js 16 (App Router, Turbopack) + React 19 + TypeScript (strict) + Tailwind CSS 4. Managed with `pnpm`.
It talks to the FastAPI backend (`fastapi-backend-setup`) over HTTP. Match existing patterns. This file
holds the rules that apply everywhere; path-specific rules live in `.github/instructions/` (see **Scoped rules**).

**This is not the Next.js in your training data.** APIs and conventions changed (e.g. `middleware` is now
`proxy`, Cache Components, `next lint` is gone). Before writing Next.js code, read the matching guide in
`node_modules/next/dist/docs/` (start at `index.md` / `llms.txt`) and heed deprecation notices.

## Working agreement

- State assumptions; if a request is ambiguous, ask or present options instead of guessing.
- Surgical changes: touch only what the task needs. Flag smells in adjacent code, don't silently fix them.
- Build only what's asked (YAGNI). Logic used in ≥ 2 features goes in `src/lib/` or `src/components/` (DRY).
- Turn vague tasks into verifiable ones ("fix the bug" → reproduce, fix, re-run). Loop until verified.
- Don't add a dependency without need: `pnpm add <pkg>` (or `pnpm add -D`). Never `npm`/`yarn`; never edit `pnpm-lock.yaml` by hand. Check bundle cost before adding a client-side package.

## Research & tools

Don't rely on memorized knowledge for decisions; framework APIs, security guidance, and "best practice" go stale. Verify first, then build the proven option.

- **Search before choosing.** For any non-trivial decision (new library, pattern, rendering/caching strategy, security-sensitive code, performance fix, unfamiliar error), read the bundled Next.js docs first, then official docs and changelogs, maintainers' issues/discussions, well-regarded forums, engineering blogs, and standards (OWASP, WCAG, MDN). Prefer approaches with a production track record over novel ones.
- **Fetch, don't recall.** Read the page rather than trusting a search snippet. Check the date and the version it applies to; ignore advice that predates the versions in `pnpm-lock.yaml`. Cross-check anything important against a second source.
- **Use every tool that fits.** Run the app, tests, linters, `pnpm audit`, the browser tools, and existing `scripts/` to confirm behavior instead of assuming it. UI changes are checked in a real browser, not only by reading code.
- **Delegate when it pays off.** See **Agents & delegation** below.
- **Report what was verified.** In the summary, say what you looked up and what you took on trust. If you could not verify something, say so; don't present memory as fact.
- Record a decision that future changes depend on in the commit body or PR description (the why and the source), not in code comments.

## Agents & delegation

Match the setup to the task. This is a standing request to use sub-agents where it calls for them, within the harness's own rules.

- **Small** (question, one or two files, obvious approach): do it yourself. No sub-agents.
- **Medium** (several files, one feature): short plan; sub-agents only for wide searches or noisy output.
- **Large** (crosses features, unfamiliar, many independent parts): plan and get approval, research in parallel, build, independent review.
- **Risky** at any size (auth/session, payments, data deletion, caching of user data, public routes/SEO contract): plan and independent review.

Before any medium, large or risky task, read `.github/AGENT_GUIDE.md` (roles, limits, how to brief, verification).

## Commits

- **Never commit unless the user asks.** Finishing a change or passing checks is not a request: leave the work uncommitted and say what changed. A request to commit covers that work only, not later changes.
- When asked: checks pass first, one focused commit per logical change, short imperative subject, body only if the why isn't obvious.
- **No `Co-Authored-By` trailer and no tool/AI attribution lines** (e.g. "Generated with ...") in commit messages or PR descriptions, whatever the tool's defaults say.
- Allowed trailer: `Map-Impact: none - <reason>` (see **Repo map**). Never use `--no-verify` to skip hooks; fix the failure instead.
- Work on the current branch (normally `main`), and commit there when asked. Don't create a new branch, open a PR, or push unless asked.
- Don't force-push or amend/rewrite existing commits unless asked.

## Commands

```bash
pnpm install                 # install locked deps
pnpm dev                     # dev server on http://localhost:3000 (Turbopack)
pnpm build && pnpm start     # production build + serve
pnpm lint                    # ESLint (eslint-config-next: core-web-vitals + typescript)
pnpm format:check            # Prettier (+ Tailwind class sorting); `pnpm format` to fix
pnpm typecheck               # next typegen + tsc --noEmit
pnpm test                    # Vitest unit/component tests (`pnpm test:watch` while working)
pnpm audit --prod            # dependency vulnerabilities
```

**Definition of done**: `pnpm install --frozen-lockfile`, `lint`, `format:check`, `typecheck`, `test`, and `build`
all pass with no new suppressions; new/changed behavior has tests (plus e2e / browser checks when the change
type needs them — see `tests.instructions.md`). Fix root causes; don't silence warnings.

## Layout & layers

```
src/app/                 # routing only: page/layout/loading/error/not-found, route handlers, metadata
src/features/<f>/        # one folder per product feature (auth, users, orders, ...): everything for it
src/components/ui/       # shared, presentational primitives (Button, Input, Dialog): no data, no feature logic
src/components/          # shared composite components used by ≥ 2 features
src/lib/                 # cross-cutting: api client, env/config, logger, pure utils (used by ≥ 2 features)
src/proxy.ts             # request proxy (formerly middleware), only when needed
public/                  # static assets
scripts/                 # one-off / ops scripts: constants at top, no CLI args
e2e/                     # Playwright specs (when added)
```

Structure is **feature-first**: group by product feature, then by role inside it. Never add top-level
`src/hooks/`, `src/services/`, `src/types/`, or `src/api/` folders that mix features.

```
src/features/user/
├── components/     # feature UI (Server Components by default)
├── api.ts          # server-only calls to the backend for this feature (DAL): returns DTOs
├── actions.ts      # "use server" Server Actions: validate → authorize → call api.ts → revalidate
├── schemas.ts      # zod schemas for forms and backend responses; inferred types
├── hooks.ts        # client hooks used only by this feature (only when needed)
├── types.ts        # feature types not inferred from schemas (only when needed)
└── helpers.ts      # pure helpers used only by this feature (only when needed)
```

Create only the files a feature needs (YAGNI). A file outgrowing ~300 lines becomes a folder of the same name.

| Layer                               | Does                                                                           | Never                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `src/app/**/page.tsx`, `layout.tsx` | read params, call feature data, compose feature components                     | `fetch` the backend directly, business logic, large JSX trees                   |
| `features/*/components`             | render; Server Component unless it needs state/effects/browser APIs            | import another feature's `api.ts`/`actions.ts` internals                        |
| `features/*/api.ts`                 | `import "server-only"`; call backend via `src/lib/api`; map to minimal DTOs    | run in the browser, return raw backend payloads with fields the UI doesn't need |
| `features/*/actions.ts`             | parse `FormData` with zod, check auth, call `api.ts`, `revalidate*`/`redirect` | trust client input, skip the auth check                                         |
| `src/components/ui`                 | presentational, props in → markup out                                          | fetch data, import from `features/`                                             |
| `src/lib`                           | cross-cutting infrastructure and pure helpers                                  | import from `features/` or `app/`                                               |

- Dependency direction: `app → features → components/ui, lib`. `components/` and `lib/` never import `features/` or `app/`.
- **Cross-feature use goes through the other feature's public exports** (its components or `api.ts` functions), never its internals. If two features need each other, extract the shared piece into `src/components/` or `src/lib/`.
- Components ≤ ~150 lines, functions ≤ ~30 lines, one responsibility. Prefer composition (children, slots) over boolean-prop explosions.

## Code style

- TypeScript `strict`. No `any`; use `unknown` + narrowing. No non-null `!` to silence the compiler; no `@ts-ignore` (use `@ts-expect-error` with a reason only if unavoidable).
- Named exports, except where Next.js requires a default export (`page`, `layout`, `loading`, `error`, `not-found`, `route` handlers use named HTTP verbs).
- Files `kebab-case.ts(x)`; components `PascalCase`; hooks `useThing`; feature folders singular (`user`, `order-item`); route segments lowercase kebab-case.
- Server Components by default. Add `"use client"` only to the smallest leaf that needs interactivity; pass serializable props only. Keep client bundles small.
- Data fetching happens on the server (Server Components / `api.ts`); mutations go through Server Actions. Client-side fetching only for genuinely client-driven data (polling, infinite scroll), and still via a typed function in the feature.
- Validate every external input with zod at the boundary: form data, search params, route params, and backend responses.
- Styling: Tailwind utility classes; class order is enforced by Prettier. Use design tokens from `globals.css` (`@theme`), not hardcoded hex values. No inline `style` except for truly dynamic values.
- Use `next/image`, `next/link`, `next/font`, and the Metadata API instead of raw `<img>`, `<a>` for internal routes, font `<link>`s, or manual `<head>` tags.
- Accessibility is required: semantic elements first, every interactive element keyboard-reachable with a visible focus state, labels for every input, `alt` on every image, sufficient contrast (WCAG 2.2 AA).
- No `console.log` in committed code. Server-side logging goes through `src/lib/logger` (see `ops.instructions.md`). Never log tokens, cookies, PII, or request bodies.
- Config: only `src/lib/env.ts` reads `process.env` (validated with zod, server-only; create it, `src/lib/constants.ts`, and `src/lib/logger.ts` with their first use). Two tiers:
  - **`.env.local`** holds credentials and per-deployment values only (`API_BASE_URL`, secrets). Listed in `.env.sample`. Browser-visible values need `NEXT_PUBLIC_` and are never secrets.
  - **`src/lib/constants.ts`** holds everything else as `UPPER_SNAKE` `as const` values: page sizes, timeouts, limits, feature defaults.

## Non-negotiables (details in `security.instructions.md`)

- Secrets and backend tokens never reach the browser: no `NEXT_PUBLIC_` secrets, no tokens in client props, `server-only` on every module that touches them.
- Every Server Action and route handler re-checks authentication and authorization itself; a page-level check does not protect them.
- Never render untrusted HTML (`dangerouslySetInnerHTML`) without a vetted sanitizer; never build URLs/redirects from unvalidated input.
- Auth tokens live in `HttpOnly`, `Secure`, `SameSite` cookies, never in `localStorage`.
- Never cache per-user data in a shared cache (`"use cache"` without `private`, CDN) — see `data.instructions.md`.

## Repo map

`.github/REPO_MAP.md` is for **discovery**: where things live, what each module holds, how flows move through files, and which essential scripts already exist. These instruction files are for **making changes**; the map never repeats them. Capped at 250 lines and anchored to real paths. Prompt: `.github/prompts/repo-map.prompt.md`.

- If it exists, read it before exploring source, then verify against the code (trust code over the map if they differ, and fix the map).
- Check its **Essential scripts** section (and `scripts/`) before writing a script; run an existing one instead.
- If it does not exist, don't create it for trivial work. Create it with the first change that introduces a feature, subsystem, or integration: run the prompt, then continue.
- **The trigger is the effect of the diff, not the type of change.** A change that does any of the following must update the map in the same change:
  - adds or removes a dependency (not a plain version bump)
  - adds, removes, or renames a route (page, route handler, Server Action entry point)
  - changes which backend endpoints are called, or the shape the frontend expects from them
  - adds a feature folder, a shared module in `src/lib`/`src/components`, or moves code across layers
  - changes a layer or ownership boundary
  - adds an env var, or changes `next.config.ts`, `src/proxy.ts`, Docker, or CI
  - adds an external call or SDK (analytics, auth provider, CMS, payments)
  - changes auth/session handling or caching/revalidation strategy
- Otherwise (pure bug fix, styling, refactor, rename, copy change) leave the map alone and add the commit trailer `Map-Impact: none - <reason>` when asked for one.
- Before finishing any task, list which trigger above the diff hits (if any). Don't answer from memory: look at the diff.
- Edit in place, prune stale lines, keep `verified_commit` / `verified_date` current.

## Scoped rules

Copilot loads these automatically by path. Other tools: read the matching file before editing those paths.

| File (`.github/instructions/`) | Applies to                                                                                                                        |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `components.instructions.md`   | `src/app/**`, `src/components/**`, `src/features/**/components/**` — RSC/client split, routing files, UI, a11y                    |
| `data.instructions.md`         | `src/lib/api/**`, `src/features/**/api.ts`, `actions.ts`, `schemas.ts`, `src/app/**/route.ts` — backend calls, mutations, caching |
| `security.instructions.md`     | `src/**`, `next.config.ts` — auth, secrets, XSS, headers, CSP                                                                     |
| `ops.instructions.md`          | `next.config.ts`, `src/proxy.ts`, `src/instrumentation*.ts`, `src/lib/logger*`, `Dockerfile`, CI — runtime, logging, deploy       |
| `tests.instructions.md`        | `**/*.test.ts(x)`, `e2e/**`, `vitest.*`                                                                                           |
| `scripts.instructions.md`      | `scripts/**`                                                                                                                      |

Tooling already enforces lint rules (`eslint.config.mjs`), formatting and Tailwind class order (`.prettierrc.json`), and strict types (`tsconfig.json`) — don't restate or work around them.
