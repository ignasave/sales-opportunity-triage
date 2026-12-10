#!/usr/bin/env bash
# PostToolUse: format the edited file, then run the unit tests related to it.
path=$(jq -r '.tool_input.file_path // empty')
[ -z "$path" ] || [ ! -f "$path" ] && exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 0

case "$path" in
  *.ts|*.tsx|*.js|*.mjs|*.json|*.css|*.md|*.yml|*.yaml)
    pnpm exec prettier --write --log-level=warn --ignore-unknown "$path" >/dev/null 2>&1 ;;
esac

case "$path" in
  */src/*.ts|*/src/*.tsx|*/tests/tooling/*.ts) ;;
  *) exit 0 ;;
esac
case "$path" in *.integration.test.ts) exit 0 ;; esac

out=$(pnpm exec vitest related "$path" --run --passWithNoTests 2>&1)
if [ $? -ne 0 ]; then
  echo "Unit tests related to $path failed:" >&2
  echo "$out" | tail -40 >&2
  exit 2
fi
exit 0
