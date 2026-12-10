#!/usr/bin/env bash
# SessionStart (startup, resume, clear, compact): re-anchor the agent on disk state.
cd "$CLAUDE_PROJECT_DIR" || exit 0
echo "## Repo state"
echo "Branch: $(git branch --show-current)"
echo "Ahead of master: $(git rev-list --count master..HEAD 2>/dev/null) commits"
echo
echo "Uncommitted:"
git status --short | head -20
echo
echo "Last commits:"
git log --oneline -5
if [ -f .verify/history.jsonl ]; then
  echo
  echo "Last verify: $(tail -1 .verify/history.jsonl)"
fi
plan=$(ls -t docs/plans/*.md 2>/dev/null | head -1)
[ -n "$plan" ] && echo && echo "Latest plan: $plan"
exit 0
