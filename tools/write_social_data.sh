#!/usr/bin/env bash
# Publishes one bot's daily section for the Daily Social Media Checklist.
# Usage: tools/write_social_data.sh social-inbox|reviews /path/to/section.json
#   social-inbox  -> social/data/social-inbox.json   (Social Publisher only)
#   reviews       -> social/data/reviews.json        (Reviews Bot only)
# Validates JSON, commits only that one file to main, rebases and retries on conflict.
# Run from a clone of hyperpixelca/hypx-todo (gh/git logged in as hyperpixelca).
set -euo pipefail
sec="${1:?social-inbox or reviews}"; src="${2:?path to json}"
case "$sec" in social-inbox|reviews) ;; *) echo "section must be social-inbox or reviews" >&2; exit 2;; esac
command -v jq >/dev/null && jq -e '.items|type=="array"' "$src" >/dev/null || { echo "invalid JSON or no items array" >&2; exit 2; }
grep -q $'\xe2\x80\x94' "$src" && { echo "remove em dashes (use a regular hyphen)" >&2; exit 2; }
cd "$(git rev-parse --show-toplevel)"
for i in 1 2 3 4; do
  git pull -q --rebase origin main
  mkdir -p social/data && jq . "$src" > "social/data/$sec.json"
  git add "social/data/$sec.json"
  git diff --cached --quiet && { echo "no change"; exit 0; }
  git commit -q -m "Daily social checklist: update $sec"
  git push -q origin HEAD:main && { echo "published $sec"; exit 0; }
  git reset -q --hard origin/main 2>/dev/null || true
done
echo "push failed after retries" >&2; exit 1
