---
applyTo: "src/app/**,src/components/**,src/features/**/components/**"
---

# Components, routing & UI

## Server vs client

- Every component is a Server Component unless it needs state, effects, event handlers, refs, or browser APIs. Put `"use client"` on the smallest leaf that needs it, not on a page or layout.
- Client components receive serializable props only (no functions except Server Actions, no class instances, no secrets). Pass server-rendered content into client wrappers as `children` instead of importing server code into them.
- Never import a `server-only` module (feature `api.ts`, `src/lib/env.ts`) from a client component; the build fails, which is the point.
- Read `node_modules/next/dist/docs/app/getting-started/server-and-client-components.md` before changing the boundary.

## Routing files

- `src/app/` holds routing only. A `page.tsx` reads `params`/`searchParams` (both are Promises: `await` them), validates them with zod, calls feature data functions, and composes feature components. Keep it short.
- Every route segment that fetches data has a `loading.tsx` or a `<Suspense>` boundary with a skeleton, and an `error.tsx` (client component) that shows a safe message and a retry. Use `notFound()` / `not-found.tsx` for missing resources, never an empty page.
- Group routes without changing URLs with `(group)` folders; colocate private files in `_folder`s. URL segments are lowercase kebab-case and mirror the backend's resource words.
- Static metadata via `export const metadata`; dynamic via `generateMetadata`. Every public page has a title and description.

## Components

- One component per file, named export, file `kebab-case.tsx`. Props typed with a `type XProps = {...}`; no `React.FC`.
- Presentational primitives live in `src/components/ui/` and know nothing about features or data. Feature components compose them.
- Prefer composition (`children`, slot props) over many boolean props. A component with more than ~6 props or ~150 lines is a candidate to split.
- Derive state instead of syncing it: no `useEffect` to copy props into state or to compute values. Effects are for synchronizing with external systems only.
- Forms: native `<form action={serverAction}>` + `useActionState` for pending/error state; validate on the server with the same zod schema. Client-side validation is a UX nicety, never the only check.
- Lists render stable `key`s from data ids, never array indexes for reorderable lists.

## Styling

- Tailwind utilities only; tokens (colors, radii, spacing scale, fonts) come from `@theme` in `src/app/globals.css`. Don't hardcode hex values or arbitrary values (`w-[137px]`) when a token fits.
- Support dark mode through tokens, not per-component overrides. Mobile-first responsive classes (`sm:`, `md:`...).
- Conditional classes: build them with a small `cn()` helper in `src/lib/` (add `clsx` + `tailwind-merge` with the first need), not string concatenation.

## Accessibility (WCAG 2.2 AA)

- Semantic HTML first (`button`, `a`, `nav`, `main`, headings in order); ARIA only when no native element fits.
- Every interactive element is keyboard-operable with a visible focus ring; dialogs trap and restore focus; no click handlers on `div`s.
- Every input has a `<label>`; errors are announced (`aria-describedby`, `aria-live`). Every `next/image` has meaningful `alt` (or `alt=""` if decorative).
- Respect `prefers-reduced-motion` for animations.

## Performance

- `next/image` with explicit `width`/`height` or `fill` + `sizes`; `priority` only for the LCP image. `next/font` for fonts.
- Lazy-load heavy client-only widgets with `next/dynamic`. Keep third-party scripts behind `next/script` with the right `strategy`.
- Don't block a whole page on one slow request: stream it behind `<Suspense>`.
