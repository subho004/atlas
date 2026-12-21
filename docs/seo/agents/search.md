# Search, schema and editorial review

2026-12-21. Compared the production heading, link list and control labels with the project guide and data notes. Reviewed official Google and Schema.org material and a Next.js community report.

- [Google](../research/A-google.md) recommends static discovery paths and predictable source metadata.
- [Schema](../research/G-schema.md) separates entity markup from rich result requirements.
- [Editorial](../research/I-quality.md) proposes a reproducible first trip and explicit limits on geographic accuracy.

Passed recommendations to integration. This research covers the baseline and design only. Build output, browser validation and release monitoring require independent evidence.

## Implementation follow-up

Added shared production metadata and linked JSON-LD in `src/app/site.tsx`, two canonical entries in `sitemap.ts`, and the wildcard and training crawler policy in `robots.ts`. Both handlers explicitly request prerendering for static export. Rechecked the bundled Next.js guides for route metadata, JSON-LD and static exports. React server output preserves the escaped JSON script text without raw HTML injection.

`pnpm exec vitest run src/app/site.test.tsx` passed all four cases. These cover page-specific metadata, social previews, canonical links, JSON-LD relationships, the sitemap and crawler groups. Handed off integration with local cache settings and both build checks to the supervisor.
