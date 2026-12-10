#!/usr/bin/env bash
# Stop: run scripts/verify.sh --fast when code changed. Blocks the turn on failure,
# at most 3 times per session. Skips a diff that already passed. Escape: TRIAGE_SKIP_VERIFY=1.
input=$(cat)
[ "${TRIAGE_SKIP_VERIFY:-}" = "1" ] && exit 0
[ "$(echo "$input" | jq -r '.stop_hook_active')" = "true" ] && exit 0
session=$(echo "$input" | jq -r '.session_id // "unknown"')
cd "$CLAUDE_PROJECT_DIR" || exit 0

[ -z "$(git status --porcelain -- src tests scripts api migrations package.json '*.ts')" ] && exit 0

state=.verify
mkdir -p "$state"
hash=$({ git diff HEAD; git ls-files --others --exclude-standard | xargs -r cat; } | shasum | cut -c1-12)
[ "$(cat "$state/last-pass" 2>/dev/null)" = "$hash" ] && exit 0

out=$(bash scripts/verify.sh --fast 2>&1)
status=$?
result=$([ $status -eq 0 ] && echo PASS || echo FAIL)
printf '{"at":"%s","session":"%s","diff":"%s","result":"%s"}\n' \
  "$(date -u +%FT%TZ)" "$session" "$hash" "$result" >> "$state/history.jsonl"

if [ $status -eq 0 ]; then
  echo "$hash" > "$state/last-pass"
  exit 0
fi

blocks=$(grep -c "\"session\":\"$session\",.*\"FAIL\"" "$state/history.jsonl")
if [ "$blocks" -gt 3 ]; then
  echo "verify still failing after 3 blocks; letting the turn end. Tell the user." >&2
  exit 0
fi
echo "verify --fast failed (block $blocks of 3). Fix before finishing:" >&2
echo "$out" | grep -vE '^\s*$' | tail -45 >&2
exit 2
