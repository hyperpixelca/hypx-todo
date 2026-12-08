#!/usr/bin/env bash
# Prints the Daily Social Media Checklist state (done, status, edited reply, notes) from the state branch.
# Separate file from the to-do list: social-state.json (the to-do list uses state.json, never touched here).
# Usage: tools/read_social_state.sh            full state JSON
#        tools/read_social_state.sh summary    one line per item: id, done, status, has_reply_edit, has_notes
#        tools/read_social_state.sh completed  ids to leave off the next day's list (done, Replied or Skip)
# Needs gh logged in as hyperpixelca (or curl for the public raw fallback) and jq.
set -euo pipefail
mode="${1:-full}"
raw="$(gh api "repos/hyperpixelca/hypx-todo/contents/social-state.json?ref=state" --jq .content 2>/dev/null | base64 -d 2>/dev/null || true)"
[ -n "$raw" ] || raw="$(curl -fsS "https://raw.githubusercontent.com/hyperpixelca/hypx-todo/state/social-state.json" 2>/dev/null || echo '{"items":{}}')"
case "$mode" in
  full) echo "$raw" | jq . ;;
  summary) echo "$raw" | jq -r '.items|to_entries[]|[.key,(.value.done.v//false),(.value.status.v//""),(.value.reply!=null),((.value.notes.v//"")!="")]|@tsv' ;;
  completed) echo "$raw" | jq -r '.items|to_entries[]|select((.value.done.v==true) or (.value.status.v=="Replied") or (.value.status.v=="Skip"))|.key' ;;
  *) echo "unknown mode: $mode" >&2; exit 2 ;;
esac
