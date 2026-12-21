# Atlas implementation programme

This is the working record for the changes following [the product audit](../product_audit/README.md). Start with the [release notes](RELEASE_NOTES.md) or the [implementation report](IMPLEMENTATION_PROGRESS.md). The reference version is v2 at 0bf6d0a. The audit images are unchanged.

| Question                                                  | Record                                                                             |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| What did the audit become?                                | [36 work packages](TASK_REGISTRY.md) and [dependencies](IMPLEMENTATION_ROADMAP.md) |
| Who owned and reviewed each change?                       | [Assignments](AGENT_ASSIGNMENTS.md) and [integration history](INTEGRATION_LOG.md)  |
| Why are these changes compatible with the existing scene? | [Decisions and data boundaries](ARCHITECTURE_DECISIONS.md)                         |
| What changed on screen?                                   | [Visual comparisons](VISUAL_REGRESSION_TRACKER.md)                                 |
| What was measured?                                        | [Performance](PERFORMANCE_TRACKER.md) and [QA results](QA_RESULTS.md)              |
| What still needs work?                                    | [Known issues](KNOWN_ISSUES.md) and the open gates in the registry                 |

Run production checks on port 3130. Each browser workflow uses a separate session and takes a fresh output directory. Use the scripts from the repository root. The evidence folder contains selected captures from those sessions. Local storage starts empty unless the workflow explicitly reloads.
