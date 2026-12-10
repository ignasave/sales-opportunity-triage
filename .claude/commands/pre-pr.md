---
description: Check the branch is ready for a pull request
---

1. Run `bash scripts/verify.sh --full` (start Postgres with `docker compose up -d` if needed). Report each step's real result.
2. Read `git diff master...HEAD`. List anything left behind: debug code, skipped tests, TODOs, dead code, an assumption without a row in `docs/assumptions.md`, a schema change without a migration, behavior the README no longer matches.
3. Check commits follow Conventional Commits and each has its tests.
4. Draft a PR description: what changed, why, how it was tested (commands and results), risks. Do not push or open the PR unless asked.
