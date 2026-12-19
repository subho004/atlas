---
applyTo: "next.config.ts,src/proxy.ts,src/instrumentation.ts,src/instrumentation-client.ts,src/lib/logger*,Dockerfile,docker-compose.yml,.github/workflows/**"
---

# Runtime, logging & deployment

## Config

- `next.config.ts` is typed (`NextConfig`). Every option you add has been read in `node_modules/next/dist/docs/app/api-reference/config/next-config-js/`. Don't enable experimental flags without a reason in the PR.
- `src/proxy.ts` (formerly `middleware.ts`) stays small and fast: redirects, rewrites, header/nonce setting. No data fetching, no heavy imports. Scope it with `config.matcher` so it skips static assets.
- Startup work (OpenTelemetry, error reporting) goes in `src/instrumentation.ts`, not at module top level.

## Logging (server side)

- Server code logs through `src/lib/logger.ts` (create it with the first server log): one terse `key=value` line per operation, emitted once when the outcome is known. Never `console.log` directly in feature code.
- Fields for action lines: `req` (request id) · `actor` (user id, never email) · `action` (`noun.verb`, e.g. `order.create`) · `target` (`type:id`) · `outcome` (`ok`|`denied`|`rejected`|`error`) · `reason` (stable code, required unless `ok`) · `dur_ms`. Plus result sizes or the deciding input (`status=409`, `rows=20`), never payloads.
- Generate or accept `X-Request-ID` in `src/proxy.ts` and forward it to the backend on every call so frontend and backend lines join on `req`.
- Levels: `info` success · `warn` expected refusal (4xx from backend, validation failure) · `error` unexpected failure with the stack (once, where handled).
- Never log tokens, cookies, `Authorization`, emails/PII, form values, or request/response bodies.
- Client-side errors are caught by `error.tsx` boundaries and reported (when an error tracker is added) without PII.

## Health

- Add `src/app/api/health/route.ts` (liveness, no dependencies, `dynamic`) when deploying to an orchestrator that probes.

## Docker (when added)

- Use `output: "standalone"` in `next.config.ts`; multi-stage build: deps (`pnpm install --frozen-lockfile`) → build → runtime copying `.next/standalone`, `.next/static`, and `public` only.
- Pin the Node base image by version (ideally digest), never `:latest`; enable pnpm via corepack at the version in `package.json` `packageManager`. Run as a non-root user. Keep `.env*`, `.git`, `node_modules`, `.next`, tests in `.dockerignore`.
- Exec-form `CMD ["node", "server.js"]` so Node is PID 1 and gets SIGTERM.
- `NEXT_PUBLIC_*` values are baked in at build time; server secrets are passed only at runtime, never as build `ARG`s.

## CI & hooks

- CI (`.github/workflows/ci.yml`) order: `pnpm install --frozen-lockfile` → `lint` → `format:check` → `typecheck` → `test` → `pnpm audit --prod` → `build` → e2e (once added). It also runs weekly so new advisories surface without a code change.
- Pin actions by major version (or SHA); `permissions: contents: read` by default.
