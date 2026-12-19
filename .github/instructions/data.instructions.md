---
applyTo: "src/lib/api/**,src/features/**/api.ts,src/features/**/actions.ts,src/features/**/schemas.ts,src/app/**/route.ts"
---

# Data: backend calls, mutations & caching

Read `node_modules/next/dist/docs/app/guides/data-security.md`, `getting-started/fetching-data.md`,
`mutating-data.md`, and `caching.md` before changing how data is fetched or cached.

## The backend contract (FastAPI)

- Base URL comes from `API_BASE_URL` (server-only) via `src/lib/env.ts`. Every path is under `/api/v1`; never hardcode a host.
- Responses use one envelope: `{ status: "success" | "error", message: string | null, data: T | null }`. Errors return the same envelope with a 4xx/5xx status and a client-safe `message`.
- Backend URLs never end in a path parameter (`/users/{user_id}/user`, `/orders/{order_id}/items`). Build them with typed helpers, never by string-concatenating unchecked input; `encodeURIComponent` every segment.
- Lists are paginated (`page_size` ≤ 100; keyset lists return `next_cursor` + `has_more`). Never request or render an unbounded list.
- Status codes to handle: 401 → re-auth/redirect to login · 403 → forbidden UI · 404 → `notFound()` · 409/422 → show field/form errors · 429 → back off, show retry · 5xx → `error.tsx`.

## API client (`src/lib/api/`)

- Create `src/lib/api/client.ts` with the first backend call, then reuse it. It is `server-only`, sets an explicit timeout (`AbortSignal.timeout`), forwards the request id and the auth token from the session cookie, parses the envelope, and throws a typed `ApiError` (status, message) on non-2xx.
- It validates `data` with the caller's zod schema; a schema mismatch is an error, not a silent `as T` cast. Add `zod` with the first schema.
- Never call `fetch(API_BASE_URL...)` outside this client.

## Reading (feature `api.ts` = Data Access Layer)

- Starts with `import "server-only"`. One exported function per use case with a descriptive name (`getUserProfile`, `listOrdersForUser`); it calls the client and returns a minimal DTO with only the fields the UI renders.
- Called from Server Components. Fetch independent data in parallel (`Promise.all`) rather than in a waterfall; never fetch inside a loop (N+1) — ask the backend for a batch endpoint instead.
- Deduplicate a function called from several components in one render with React `cache()`.

## Mutating (feature `actions.ts`)

- `"use server"` at the top. Each action: parse input with zod (`safeParse` on `FormData`) → verify the session and permission → call `api.ts` → `revalidatePath`/`revalidateTag`/`updateTag` → return a typed result `{ ok: true } | { ok: false, fieldErrors, message }` or `redirect()`.
- Treat every action as a public POST endpoint: re-check auth inside it, even if the page already did. Never accept a user id or role from the client; derive it from the session.
- Retried side effects (payments, orders) send an `Idempotency-Key` header generated once per submission.
- Don't wrap `redirect()`/`notFound()` in `try/catch` (they throw by design).

## Route handlers (`route.ts`)

- Only for things Server Actions can't do: webhooks, file downloads, endpoints called by third parties, or a backend-for-frontend proxy. Validate input with zod, authenticate, set explicit `Cache-Control`.
- A proxy handler forwards only an allowlist of paths and headers to the backend; never an open relay.

## Caching

- Know which model is on: Cache Components (`cacheComponents: true` in `next.config.ts`) or the previous model; follow the matching docs.
- Per-user or authorized data is never stored in a shared cache: no `"use cache"` (public) on anything that reads cookies, headers, or the session (use `"use cache: private"` or no cache). No `Cache-Control: public` on authenticated responses.
- Tag cached data (`cacheTag`) by resource (`user:<id>`, `orders:list`) and invalidate those tags in the action that changes it. Set an explicit `cacheLife`; don't rely on defaults you haven't read.
