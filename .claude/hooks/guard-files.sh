#!/usr/bin/env bash
# PreToolUse: block edits to secrets, lockfiles and generated migration metadata.
path=$(jq -r '.tool_input.file_path // empty')
[ -z "$path" ] && exit 0
case "$(basename "$path")" in
  .env.example) exit 0 ;;
  .env|.env.*) echo "Blocked: $path holds secrets. Edit .env.example instead." >&2; exit 2 ;;
  pnpm-lock.yaml) echo "Blocked: change dependencies with pnpm, not by editing the lockfile." >&2; exit 2 ;;
esac
case "$path" in
  */migrations/meta/*) echo "Blocked: migration metadata is generated. Run pnpm db:generate." >&2; exit 2 ;;
esac
exit 0
