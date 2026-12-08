#!/usr/bin/env bash
# Prints the Daily Social Media Checklist state (done, status, edited reply, notes, approvals) from the state branch.
# Separate file from the to-do list: social-state.json (the to-do list uses state.json, never touched here).
# Usage: tools/read_social_state.sh            full state JSON
#        tools/read_social_state.sh summary    one line per item: id, done, status, has_reply_edit, has_notes
#        tools/read_social_state.sh completed  ids to leave off the next day's list (done, Replied, Skip or posted)
#        tools/read_social_state.sh approved reviews|social-inbox
#            items approved with "Use this reply" (status approved_to_post) for that source, as JSON:
#            [{id, status, reply, approved_at}]  reply = the exact text to post (includes Jack's/Joe's edits)
# Needs gh logged in as hyperpixelca (or curl for the public raw fallback) and jq.
set -euo pipefail
mode="${1:-full}"
get(){ # $1 = path on branch $2
  local out
  out="$(gh api "repos/hyperpixelca/hypx-todo/contents/$1?ref=$2" --jq .content 2>/dev/null | base64 -d 2>/dev/null || true)"
  [ -n "$out" ] || out="$(curl -fsS "https://raw.githubusercontent.com/hyperpixelca/hypx-todo/$2/$1" 2>/dev/null || true)"
  echo "$out"
}
raw="$(get social-state.json state)"; [ -n "$raw" ] || raw='{"items":{}}'
case "$mode" in
  full) echo "$raw" | jq . ;;
  summary) echo "$raw" | jq -r '.items|to_entries[]|[.key,(.value.done.v//false),(.value.status.v//""),(.value.reply!=null),((.value.notes.v//"")!="")]|@tsv' ;;
  completed) echo "$raw" | jq -r '.items|to_entries[]|select((.value.done.v==true) or (.value.status.v=="Replied") or (.value.status.v=="Skip") or (.value.status.v=="posted"))|.key' ;;
  approved)
    src="${2:?reviews or social-inbox}"
    case "$src" in reviews|social-inbox) ;; *) echo "source must be reviews or social-inbox" >&2; exit 2;; esac
    data="$(get "social/data/$src.json" main)"; [ -n "$data" ] || data='{"items":[]}'
    jq -n --argjson st "$raw" --argjson d "$data" '
      [$d.items[]? | . as $it | ($st.items[$it.id] // {}) as $s
       | select(($s.status.v // "") == "approved_to_post")
       | select((($it.post_status // "") | ascii_downcase) != "posted")
       | {id:$it.id, status:$s.status.v,
          reply:(if $s.reply then $s.reply.v else ($it.suggested_reply // $it.draft_response // "") end),
          approved_at:($s.approved_at.v // $s.status.at)}]' ;;
  *) echo "unknown mode: $mode" >&2; exit 2 ;;
esac
