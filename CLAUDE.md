# CLAUDE.md

Sales opportunity triage: one TypeScript package. React + shadcn/ui in `src/web`, Fastify in `src/server`, pure rules in `src/domain`, shared Zod contracts in `src/contracts`, Drizzle on Postgres. Read `README.md` for the product rules and `docs/assumptions.md` before changing behavior.

## Commands

- `pnpm verify` — lint, typecheck, unit tests. Must pass before every commit.
- `pnpm test` — unit tests (Vitest, under 1s). `pnpm exec vitest related <file> --run` for one file.
- `pnpm test:integration` — needs Postgres (`docker compose up -d`, `pnpm db:migrate`).
- `pnpm test:e2e` — Playwright; needs `pnpm db:seed`. Resets the DB before each test.
- `pnpm format` — Prettier. `pnpm dev` — API + Vite on http://localhost:5173.

## Architecture rules

- `src/domain` is pure: no React, Fastify, Drizzle, pg, `server/` or `web/` imports (ESLint enforces it).
- Only the server evaluates rules. It returns reason codes; the browser renders text from `src/web/locales/en.ts` only.
- Lane, reasons and order are computed on read, never stored. Only confirmed plans and history keep copies.
- One update = one transaction (facts, fit, next action, version, history row).
- Stale writes get 409 via prospect `version` / workspace `revision`. Keep that check on every write route.
- Validation lives on the server (Zod in `src/contracts`); the form shows server errors, it does not duplicate rules.
- Call notes (`src/server/notes`) suggest only, never save, and quotes must appear verbatim in the note.

## Working agreements

- TDD for domain and server changes: write or update the test first, tests sit next to the code (`*.test.ts`, `*.integration.test.ts`).
- Small, focused changes. Conventional Commits (`type(scope): description`), tests in the same commit.
- A new assumption gets a row in `docs/assumptions.md` in the same commit.
- Never read, print or commit `.env*` files, passwords or API keys. Use `.env.example` for new variables.
- Don't add dependencies without saying why. Use `pnpm`, never npm or yarn.
- Prefer editing existing files over new abstractions; match the surrounding style (Prettier: single quotes, 100 cols).
- Before saying a change works, run the relevant tests and report the real result.

## Hooks and workflow

Full flow in [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md).

- Session start: prints branch, uncommitted files, last commits and last verify.
- Before edits: `.env*`, `pnpm-lock.yaml` and `migrations/meta` are blocked (use `pnpm db:generate`).
- After each edit: Prettier on the file, then `vitest related` for TS in `src/`. Fix failures right away.
- On stop: `scripts/verify.sh --fast` (diff guards, typecheck, lint, unit tests) must pass. `verify-allow` comment keeps one flagged line.
- `/pre-pr` before opening a pull request.
