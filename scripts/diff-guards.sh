#!/usr/bin/env bash
# Checks lines added since HEAD (tracked changes plus new files) under src/ and tests/.
# FAIL: console.log, debugger, .only( , local file:/link: deps. WARN: schema change without a migration.
# Escape one line with a `verify-allow` comment.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"

added=$(
  git diff HEAD -U0 -- src tests | grep -E '^\+[^+]' | sed 's/^+//'
  git ls-files --others --exclude-standard -- src tests | xargs -r cat
)
added=$(printf '%s\n' "$added" | grep -v 'verify-allow')

fail=0
check() {
  local hits
  hits=$(printf '%s\n' "$added" | grep -nE "$1" | head -5)
  if [ -n "$hits" ]; then echo "FAIL $2:"; echo "$hits" | sed 's/^/  /'; fail=1; fi
}
check 'console\.log\(' 'console.log added (use verify-allow if intended)'
check '\bdebugger\b' 'debugger statement added'
check '\.(only)\(' '.only left in a test'
if git diff HEAD -- package.json | grep -qE '^\+.*"(file|link):'; then
  echo 'FAIL package.json: local file:/link: dependency'; fail=1
fi
if git status --porcelain -- src/server/db/schema.ts | grep -q . &&
  ! git status --porcelain -- migrations | grep -q .; then
  echo 'WARN src/server/db/schema.ts changed without a migration. Run pnpm db:generate.'
fi
exit $fail
