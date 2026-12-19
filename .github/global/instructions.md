# My defaults for every repository

A repository's own instructions override anything here.

## Working

- State assumptions. If a request is ambiguous, ask or give options instead of guessing.
- Change only what the task needs. Flag problems nearby; don't silently fix them.
- Turn the task into a check that can pass or fail, and loop until it passes.
- Verify library APIs and security guidance in current sources before relying on memory.
- Report what you verified and what you did not.

## Size the setup to the task

- **Small** (question, one or two files, obvious approach): do it yourself. No sub-agents.
- **Medium** (several files, one area): short plan; sub-agents only for wide searches or noisy output.
- **Large** (crosses areas, unfamiliar, many independent parts): plan and get approval, research in
  parallel, build, independent review.
- **Risky** at any size (auth, money, migrations, data deletion, concurrency, public API): plan and
  independent review.

This is a standing request to use sub-agents where it calls for them, within the harness's own rules.
Before medium, large or risky work read `~/.agents/AGENT_GUIDE.md`. Role briefs (`planner`,
`researcher`, `reviewer`) are in `~/.agents/roles/`.

## Git

- Never commit, push, branch or open a pull request unless asked. Finishing work is not a request.
- No `Co-Authored-By` or AI attribution lines in commits or pull requests.
- Never force-push, rewrite history or skip hooks unless asked.
