# Agent Instructions

This repository's coding conventions, architecture notes, and workflow rules live in
[`.github/copilot-instructions.md`](.github/copilot-instructions.md), with path-scoped rules in
[`.github/instructions/`](.github/instructions/).

**Before making any changes, read that file and follow it.** It is the single source of truth for this
project and is also consumed natively by GitHub Copilot. Do not fork its guidance into this file.

For medium, large or risky tasks, use sub-agents as described in
[`.github/AGENT_GUIDE.md`](.github/AGENT_GUIDE.md); do small tasks yourself.

The block below is managed by Next.js (`next dev` re-adds it); leave it in place.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
