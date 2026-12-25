#!/usr/bin/env bash
set -euo pipefail

repo="${1:-/opt/microeconomics-learning-workbench}"
branch="main"
lock_file="/var/lock/microeconomics-sync.lock"
state_dir="/var/lib/microeconomics-learning-workbench"
state_file="$state_dir/.last-deployed-sha"

exec 9>"$lock_file"
if ! flock -n 9; then
    echo "sync already in progress" >&2
    exit 0
fi

if [[ ! -d "$repo/.git" ]]; then
    echo "not a git repository: $repo" >&2
    exit 1
fi

current_branch="$(git -C "$repo" branch --show-current)"
if [[ "$current_branch" != "$branch" ]]; then
    echo "expected branch $branch, found $current_branch" >&2
    exit 1
fi

if [[ -n "$(git -C "$repo" status --porcelain)" ]]; then
    echo "deployment clone has local changes; refusing to overwrite" >&2
    exit 2
fi

before="$(git -C "$repo" rev-parse HEAD)"
git -C "$repo" pull --ff-only origin "$branch"
after="$(git -C "$repo" rev-parse HEAD)"
last_deployed=""
if [[ -f "$state_file" ]]; then
    last_deployed="$(tr -d '[:space:]' < "$state_file")"
fi

if [[ "$before" != "$after" || "$last_deployed" != "$after" ]]; then
    "$repo/scripts/deploy.sh" "$repo"
    install -d -m 0750 "$state_dir"
    printf '%s\n' "$after" > "$state_file"
fi

printf 'synced %s\n' "$(git -C "$repo" rev-parse --short HEAD)"
