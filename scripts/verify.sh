#!/usr/bin/env bash
# --fast (default): diff guards, typecheck, lint, unit tests. Under 15 seconds.
# --full: everything CI runs. Needs Postgres up (docker compose up -d).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
mode=${1:---fast}

step() { echo "▸ $*"; "$@"; }
step bash scripts/diff-guards.sh
step pnpm -s typecheck
step pnpm -s lint
step pnpm -s test
if [ "$mode" = "--full" ]; then
  step pnpm -s db:migrate
  step pnpm -s test:integration
  step pnpm -s db:seed
  step pnpm -s test:e2e
fi
echo "verify $mode: PASS"
