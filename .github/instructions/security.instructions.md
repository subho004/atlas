---
applyTo: "src/**/*.ts,src/**/*.tsx,next.config.ts"
---

# Security rules (OWASP Top 10, frontend + BFF)

## Secrets & environment

- Only `src/lib/env.ts` reads `process.env`; it imports `server-only`, validates with zod, and fails at startup in production if a required value is missing. Create it with the first env var.
- Anything prefixed `NEXT_PUBLIC_` is inlined into the browser bundle at build time: never put a secret, token, or internal URL there.
- Modules that touch secrets, tokens, or the backend start with `import "server-only"`. Consider `experimental.taint` for objects that must never reach the client.
- `.env*` is git-ignored; `.env.sample` is committed and lists every variable with a safe placeholder.

## AuthN / AuthZ

- The session token lives in an `HttpOnly; Secure; SameSite=Lax` (or `Strict`) cookie set by the server. Never store tokens in `localStorage`, `sessionStorage`, or non-HttpOnly cookies, and never pass them as client props.
- The backend is the source of truth for authorization. The frontend checks only to choose what UI to render; every Server Action and route handler re-verifies the session before acting and forwards the token so the backend enforces permissions.
- `src/proxy.ts` may do coarse redirects (not logged in → `/login`), but it is not an authorization layer: re-check in the DAL/action.
- Login, signup, reset, and OTP forms show one generic error ("invalid credentials"), never which field was wrong.
- After login, redirect only to same-origin relative paths from an allowlist; never `redirect(searchParams.next)` unvalidated (open redirect).

## XSS & injection

- React escapes text by default; don't defeat it. No `dangerouslySetInnerHTML` unless the HTML is sanitized with a maintained sanitizer (e.g. DOMPurify) on the server, with a comment saying why.
- Never put user input into `href`/`src` without checking the scheme (`http:`/`https:` only; no `javascript:`/`data:`). Never `eval`, `new Function`, or inject `<script>` from data.
- Validate route params, search params, form data, and backend responses with zod before use.

## Headers & CSP

- Set security headers in `next.config.ts` `headers()` (or proxy for nonces): `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'` (via CSP). Follow `node_modules/next/dist/docs/app/guides/content-security-policy.md`.
- Authenticated responses are `Cache-Control: private, no-store`.
- `images.remotePatterns` lists exact hosts; never a wildcard host.

## Server Actions & route handlers

- Each is a public POST endpoint: authenticate, authorize, validate, and rate-limit sensitive ones. Return client-safe messages; log internals server-side.
- Configure `serverActions.allowedOrigins` only when behind a proxy that changes the host; never widen it to `*`.
- Never forward arbitrary user-supplied URLs to `fetch` on the server (SSRF): allowlist scheme and host.

## Uploads

- Enforce size and type limits on the server (not just the `accept` attribute); send files to the backend or object storage, never write them into `public/`.

## Supply chain

- Install with `pnpm install --frozen-lockfile` and run `pnpm audit --prod` locally. Fix or upgrade flagged packages; ignore one only with a dated reason in the PR.
- Keep pnpm's build-script allowlist (`pnpm-workspace.yaml`) minimal; approve a package's install script only when needed.
- Security-critical code (session handling, auth redirects, action authorization) must have tests for allowed, denied, and expired-session cases.
