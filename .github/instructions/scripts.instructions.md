---
applyTo: "scripts/**"
---

# Script rules

Scripts exist to test things and do one-off or operational tasks (seeding mock data, checking links, generating
icons, smoke-testing a deployed URL). Optimise for "edit a value, press run".

- **Reuse before writing.** Check the repo map's **Essential scripts** section and `scripts/` first; run or extend an existing script instead of writing a new one.
- **Make it discoverable.** Start every script with a `/** ... */` comment whose first line says what it does and when to use it. If it is reusable for essential or frequent work, add it to the map's **Essential scripts** table in the same change; one-offs stay out.
- **TypeScript, run by Node directly**: `node scripts/<name>.ts` (Node runs `.ts` natively; erasable syntax only: no `enum`, no parameter properties, `import type` for types). Use explicit `.ts` extensions in relative imports.
- **Constants, not args.** Put every tunable at the top as an `UPPER_SNAKE` constant under a `// --- Config ---` comment, typed, each with a short comment where the meaning isn't obvious. No `process.argv` parsing or prompts unless asked.
- Secrets and URLs come from env (`process.loadEnvFile(".env.local")` if needed), never from constants.
- Destructive or write scripts default to safe: `const DRY_RUN = true` logs what would change and touches nothing. Scope writes explicitly and be idempotent.
- Logic in small functions and one `async function main()`; finish with `main().catch((err) => { console.error(err); process.exit(1); })`. Nothing else runs at import.
- Log one start line, one line per meaningful step or batch (counts, not per-item spam), and a final line with the outcome and `dur_ms`, in the same `key=value` style as `ops.instructions.md`. Scripts may use `console` for this.
- Name files `kebab-case` after the action (`seed-mock-users.ts`, `check-links.ts`). Delete or clean up anything they create.

```ts
/** Check every internal link on a running site and report broken ones. Use before a release. */

// --- Config ---
const BASE_URL = "http://localhost:3000";
const MAX_PAGES = 200; // stop after this many pages
const DRY_RUN = true;

async function main(): Promise<void> {
  const start = performance.now();
  console.info(
    `action=links.check step=start base=${BASE_URL} max=${MAX_PAGES} dry_run=${DRY_RUN}`,
  );
  // ...
  console.info(
    `action=links.check outcome=ok dur_ms=${Math.round(performance.now() - start)}`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
```
