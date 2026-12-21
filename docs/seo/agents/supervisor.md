# Integration and verification

Owned discovery, reports B/F, evidence capture, public route contract, homepage and failure states, preview encoding, export staging and integration tests. Reviewed all workstreams against the [master decisions](../RESEARCH_MASTER.md). The initial metadata implementation requested static mode in both environments. Local Next rejected that. Removing it everywhere broke the export. Build staging now owns only the export-specific flag.

Local Wrangler initially failed spawning workerd with EBADF. A smaller asset set started. File polling allowed the full 14,241-file artifact to run. The independent browser review used a static server on 3140. Final checks repeated source and guide-to-game navigation with Workers routing on 3151. Repeated mobile image measurements after the first independent browser pass.
