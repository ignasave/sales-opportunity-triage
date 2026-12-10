# AI workflow

Last updated: 2026-12-10

How a change moves from idea to merge with Claude Code in this repository: the commands, hooks and scripts, and where state lives. Rules for the agent itself are in [CLAUDE.md](../CLAUDE.md).

## 1. A typical change

| #   | Developer runs                       | Claude and hooks do                                                                                                                         |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `git switch -c feat/<name>`          | One branch per change, from `master`.                                                                                                       |
| 2   | `claude` (or `claude --resume`)      | **SessionStart** prints the branch, uncommitted files, last commits, last verify result and latest plan.                                    |
| 3   | describe the change                  | For anything past a small fix, Claude proposes a plan first (plan mode). Larger designs go in `docs/plans/YYYY-MM-DD-<topic>.md`.          |
| 4   | review turns                         | Claude writes the test first, then the code. Before each edit, **PreToolUse** blocks `.env*`, `pnpm-lock.yaml` and `migrations/meta`.      |
| 5   | —                                    | After each edit, **PostToolUse** runs Prettier on the file and `vitest related` on TypeScript in `src/`. A failure goes back to Claude.    |
| 6   | turn ends                            | **Stop** runs `scripts/verify.sh --fast` if code changed: diff guards, typecheck, lint, unit tests. A failure blocks the turn, 3 times max. |
| 7   | `/pre-pr`                            | Runs `verify.sh --full` (the CI mirror), reviews the branch diff, drafts the PR description.                                               |
| 8   | `/commit` (staged files only)        | Conventional Commits, tests in the same commit.                                                                                             |
| 9   | push, open the PR                    | CI runs verify, integration and browser tests against Postgres.                                                                             |
| 10  | review and merge                     | Always a person.                                                                                                                            |

Escape: `TRIAGE_SKIP_VERIFY=1 claude` turns off the Stop verify for that session.

## 2. Flow

```mermaid
flowchart TD
    classDef human fill:#fde68a,stroke:#b45309,color:#000
    classDef agent fill:#bfdbfe,stroke:#1d4ed8,color:#000
    classDef hook fill:#bbf7d0,stroke:#15803d,color:#000
    classDef script fill:#e9d5ff,stroke:#7e22ce,color:#000
    classDef store fill:#fff,stroke:#6b7280,stroke-dasharray:4 3,color:#000

    IDEA([Change to make]):::human --> BR[git switch -c feat/name]:::human
    BR --> SESS([claude / --resume / after /compact]):::human
    SESS --> SS["SessionStart: session-context.sh<br/>branch, status, commits, last verify, plan"]:::hook
    SS --> PLAN{"small fix?"}
    PLAN -- no --> PM["plan mode → docs/plans/*.md"]:::agent --> WORK
    PLAN -- yes --> WORK

    subgraph LOOP["Implementation loop"]
        WORK["test first, then code"]:::agent
        WORK -->|Edit / Write| PRE["PreToolUse: guard-files.sh<br/>blocks .env*, lockfile, migrations/meta"]:::hook
        PRE -->|allowed| POST["PostToolUse: post-edit.sh<br/>prettier + vitest related"]:::hook
        POST -->|tests fail → exit 2| WORK
        POST -->|ok| WORK
    end

    WORK -->|turn ends| STOP{{"Stop: stop-verify.sh"}}:::hook
    STOP --> SKIP{"no code change, skip flag,<br/>or diff already passed?"}
    SKIP -- yes --> DONE
    SKIP -- no --> VER["verify.sh --fast<br/>diff guards · typecheck · lint · unit"]:::script
    VER -->|PASS| DONE
    VER -->|FAIL, ≤3 blocks| WORK
    VER -->|FAIL, 4th time| DONE
    VER -.-> HIST[(.verify/history.jsonl)]:::store

    DONE([human reviews the turn]):::human --> MORE{more?}
    MORE -- yes --> WORK
    MORE -- no --> PREPR["/pre-pr: verify.sh --full<br/>+ diff review + PR draft"]:::agent
    PREPR --> COMMIT["/commit staged"]:::agent --> PR[(GitHub PR)]:::store
    PR --> CI{"CI: verify, integration, e2e"}:::script --> MERGE([human merges]):::human
```

Legend: yellow human, blue agent, green Claude Code hook, purple deterministic script, dashed store.

## 3. Verification layers

```
Edit/Write ──► PreToolUse: guard-files.sh                     [blocks secrets, lockfile, generated files]
Edit/Write ──► PostToolUse: prettier + vitest related          [blocks on failing related tests]
Stop ────────► verify.sh --fast (cached by diff hash)          [blocks, max 3 per session]
/pre-pr ─────► verify.sh --full (CI mirror)                    [manual]
PR ──────────► GitHub Actions CI                               [source of truth]
```

`scripts/diff-guards.sh` checks only lines added since `HEAD` under `src/` and `tests/`. It fails on `console.log`, `debugger`, `.only(` and `file:`/`link:` dependencies, and warns when `src/server/db/schema.ts` changes without a migration. Add a `verify-allow` comment to keep one line.

## 4. Practices that keep it fast

- **Small turns, small diffs.** One behavior per turn. Review each turn before the next; it is cheaper to correct a 30-line diff than a 300-line one.
- **Plan before code** for anything touching more than two files. Agree on the plan, then let Claude run.
- **Tests first, related tests always.** Unit tests run in under a second, so the after-edit hook can run them on every save. Keep it that way: no database or network in unit tests.
- **The rules are the contract.** Changes to lanes or order start in `src/domain` with a test; the server and browser follow.
- **Let tools enforce, not prose.** Formatting, boundaries and guards live in Prettier, ESLint and the hooks, not in reminders to the agent.
- **Ask for evidence.** "It works" means a command and its output. `/pre-pr` reports real results.
- **Parallel work in worktrees.** `git worktree add ../futureproofing-<name> -b feat/<name>` gives a second session its own checkout. Integration tests share one database, so run them in one worktree at a time.
- **Clear context between tasks.** `/clear` after a merged change; `/compact` mid-task. The SessionStart hook re-anchors both.
- **Delegate searches, not decisions.** Subagents are for wide reads ("where is the version check?"); the main thread decides and edits.
- **Write down decisions.** A new assumption goes in `docs/assumptions.md`, a design in `docs/plans/`, in the same commit.

## 5. Recovery when a session drops

1. `claude --resume`, or a new session on the same branch. SessionStart prints the branch, uncommitted files, last commits and last verify.
2. After `/compact` the same hook runs again, so the summary is re-anchored on disk state.
3. Source of truth: git, `docs/plans/`, `docs/assumptions.md` and `.verify/history.jsonl`. The conversation is a cache.

## 6. Files

| File                                | Role                                                       |
| ----------------------------------- | ---------------------------------------------------------- |
| `CLAUDE.md`                         | Rules and commands for the agent. `AGENTS.md` points here. |
| `.claude/settings.json`             | Hooks and permission allowlist, shared with the team.      |
| `.claude/settings.local.json`       | Personal overrides, git-ignored.                           |
| `.claude/hooks/session-context.sh`  | SessionStart context.                                      |
| `.claude/hooks/guard-files.sh`      | PreToolUse file guard.                                     |
| `.claude/hooks/post-edit.sh`        | PostToolUse format and related tests.                      |
| `.claude/hooks/stop-verify.sh`      | Stop verify with cache and block limit.                    |
| `.claude/commands/pre-pr.md`        | `/pre-pr` command.                                         |
| `scripts/verify.sh`                 | `--fast` and `--full` checks (`pnpm verify:fast`, `pnpm verify:full`). |
| `scripts/diff-guards.sh`            | Checks on added lines.                                     |
| `.verify/`                          | Local verify history and cache, git-ignored.               |
