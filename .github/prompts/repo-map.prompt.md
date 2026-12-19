---
mode: agent
description: Create or update .github/REPO_MAP.md, the repository's discovery index
---

Read `.github/copilot-instructions.md` first so you know what it already covers. Then create `.github/REPO_MAP.md`, or if it exists, update it **in place**: keep every still-accurate line, fix or delete stale ones, add what changed.

## Purpose

The map is for **discovery**: it lets any AI agent or editor find things fast: where a feature lives, which route renders it, which backend endpoints it calls, how a flow moves through files, which ready-made script to run. The instruction files (`copilot-instructions.md` and `.github/instructions/*.instructions.md`) are for **making changes**: conventions, rules, commands. The two must not overlap.

- **Never repeat instructions.** No conventions, "must/never/always" rules, naming rules, code style, commands, definition of done, or layer rules. If a sentence would fit in an instruction file, it does not belong here; link to the file instead.
- The map says **what exists, where it is, and why it exists**. If a fact is found faster with `ls`/`grep` than by reading the map, leave it out and give the path instead.

## Hard rules

- **Cap: 250 lines** (~3-4k tokens). Prune on every update; never grow past the cap.
- **Path-anchored.** Every claim names a real path in backticks (`src/app/layout.tsx`). Before writing, list the real tree and verify each path exists. Anything not built yet is marked `planned` on that line and never described as present. Never invent features, routes, endpoints, integrations, scripts, or domain entities.
- **No implementation detail.** Describe modules, responsibilities, flows, and decisions, never individual components or functions.
- **Plain text and tables.** No Mermaid by default; use numbered file-path chains for flows. At most one small diagram, only if text cannot convey the flow.
- **Omit empty sections.** Never write "N/A".
- **Front matter**, updated on every edit:

```yaml
---
verified_commit: <output of `git rev-parse --short HEAD`>
verified_date: <YYYY-MM-DD>
---
```

## Sections (include a section only if it has real content)

1. **What this is** (≤ 8 lines): what the app does, who uses it, non-goals, what lives here vs. in the backend.
2. **Where to find things**: a lookup table `Looking for…` | `Go to`. Cover what an agent most often hunts for: routes and layouts, feature folders, the API client, backend calls per feature, Server Actions, zod schemas, shared UI primitives, design tokens, env/config, proxy, logging, tests, CI/Docker, scripts.
3. **Route map**: table `URL` | `src/app/...` file | feature it renders | auth required? | rendering (static / dynamic / streamed).
4. **Module index**: table `path` | what lives here | depends on. One row per feature folder and shared module that exists today (and `planned` ones marked). Say who owns each piece of state.
5. **Backend endpoints used**: table `METHOD /api/v1/...` | called from (`src/features/<f>/api.ts`) | purpose. Only endpoints actually called.
6. **Key flows**: numbered file chains for important flows (page load + data fetch, form submit → action → revalidate, sign-in/session, error handling), naming where validation, auth checks, caching, and error mapping happen.
7. **Domain model**: shared vocabulary, core entities as the UI sees them, lifecycles and states. No type-level docs.
8. **Essential scripts**: see below.
9. **External dependencies**: only significant ones (backend, auth provider, analytics, CMS, payments, error tracking): why it exists and which module uses it.
10. **Configuration**: the two tiers and the file that defines each: environment variables (validated in `src/lib/env.ts`, listed in `.env.sample`; server-only vs. `NEXT_PUBLIC_`) vs. code constants (`src/lib/constants.ts`). Name categories, never values or secrets.
11. **Cross-cutting, where implemented**: one line per concern (auth/session, authorization UI gating, data fetching, caching/revalidation, error boundaries, logging, request ids, theming, i18n, analytics) giving only the owning path. No rules.
12. **Decisions & why**: one line per non-obvious architectural decision with its reason. Mark a reversed decision as superseded instead of silently rewriting it.
13. **Extension recipes**: "to add X, touch these files in this order" (new page, feature, form + action, backend endpoint, shared UI primitive, env var, script). Paths and order only.
14. **Read first / rarely changed**: the few files to read first, and files that rarely change or are risky to touch (`next.config.ts`, `src/proxy.ts`, root `layout.tsx`, `globals.css`).

## Essential scripts (section 8)

List **only** scripts needed for essential or frequent work, not every file in `scripts/` and not one-offs, so an agent runs the existing script instead of writing its own.

| Script              | What it does | Use it when                     | How to run                                                      |
| ------------------- | ------------ | ------------------------------- | --------------------------------------------------------------- |
| `scripts/<name>.ts` | one line     | the situation that calls for it | `node scripts/<name>.ts` and which constants at its top to edit |

- Read each script's header comment and `// --- Config ---` block to fill this accurately; do not guess.

## When the map must change

The trigger list lives in `.github/copilot-instructions.md` under **Repo map** (effect-based, applies to bug fixes too). Do not duplicate it here.

## Finish

1. Set `verified_commit` / `verified_date`.
2. Check every backticked path exists (`ls` them) and the file is ≤ 250 lines.
3. Report what you added, changed, and removed, in a few lines.
