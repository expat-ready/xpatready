#!/usr/bin/env bash
# Tests for lane-wait-guard.py (A468, founder 29 Nov: no Lead turn ends while a cloud lane waits for the Lead unanswered).
# US$0, no network.   bash product/tools/check-lane-wait-guard.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
G="$TOOLS/lane-wait-guard.py"; T=$(mktemp -d "${TMPDIR:-/tmp}/lwg.XXXXXXXX"); trap 'rm -rf "$T"' EXIT
NOW=1795942800   # 2026-11-29T09:00:00Z
view() {  # $1 saved_at, then lanes JSON array
  jq -n --arg s "$1" --argjson l "$2" '{saved_at:$s,summary:"app view",unreadable:false,lanes:$l}' > "$T/v.json"; }
lane() {  # title where state waits last_msg id
  jq -nc --arg t "$1" --arg w "$2" --arg s "$3" --arg f "$4" --arg m "$5" --arg i "$6" '{title:$t,where:$w,state:$s,waits_for:$f,last_message_at:$m,session_id:$i,flagged:true}'; }
nav() { jq -nc --arg t "$1" --arg u "$2" '{type:"assistant",timestamp:$t,message:{content:[{type:"tool_use",name:"mcp__Claude_Browser__navigate",input:{url:$u}}]}}'; }
typ() { jq -nc --arg t "$1" '{type:"assistant",timestamp:$t,message:{content:[{type:"tool_use",name:"mcp__Claude_Browser__computer",input:{action:"type",text:"next step"}}]}}'; jq -nc --arg t "$1" '{type:"assistant",timestamp:$t,message:{content:[{type:"tool_use",name:"mcp__Claude_Browser__computer",input:{action:"key",text:"Return"}}]}}'; }
typn() { jq -nc --arg t "$1" '{type:"assistant",timestamp:$t,message:{content:[{type:"tool_use",name:"mcp__Claude_Browser__computer",input:{action:"type",text:"next step"}}]}}'; }
run() { NOW=$NOW python3 -I "$G" --view "$T/v.json" --transcript "$T/t.jsonl" --parked "$T/p.tsv"; }
: > "$T/p.tsv"
W=$(lane "Lab lane fast-route-2" cloud need_input "open the PR, or tell me to" 2026-11-29T08:20:00Z cse_01AAA)
view 2026-11-29T08:50:00Z "[$W]"
: > "$T/t.jsonl"
r=$(run); ok "a waiting cloud lane with no answer blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
ok "... the line names the lane's page to open" "$(grep -q 'claude.ai/code/session_01AAA' <<<"$r" && echo 1)" "$r"
{ nav 2026-11-29T08:30:00Z https://claude.ai/code/session_01AAA; typ 2026-11-29T08:31:00Z; } > "$T/t.jsonl"
r=$(run); ok "typed into the lane's page after its last message: passes" "$([ -z "$r" ] && echo 1)" "$r"
{ nav 2026-11-29T08:00:00Z https://claude.ai/code/session_01AAA; typ 2026-11-29T08:01:00Z; } > "$T/t.jsonl"
r=$(run); ok "typed before the lane's last message: still blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
{ nav 2026-11-29T08:30:00Z https://claude.ai/code/session_01AAA; nav 2026-11-29T08:30:30Z https://claude.ai/code/session_01BBB; typ 2026-11-29T08:31:00Z; } > "$T/t.jsonl"
r=$(run); ok "typed into another lane's page: still blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
{ nav 2026-11-29T08:30:00Z https://claude.ai/code/session_01AAA; } > "$T/t.jsonl"
r=$(run); ok "opened the page but typed nothing: still blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
{ nav 2026-11-29T08:30:00Z https://claude.ai/code/session_01AAA; typn 2026-11-29T08:31:00Z; } > "$T/t.jsonl"
r=$(run); ok "typed but never sent (no Return): still blocks (Lead 11's unsent draft)" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
jq -nc '{type:"assistant",timestamp:"2026-11-29T08:40:00Z",message:{content:[{type:"tool_use",name:"mcp__Claude_Browser__browser_batch",input:{actions:[{name:"navigate",input:{url:"https://claude.ai/code/session_01AAA"}},{name:"computer",input:{action:"type",text:"go"}},{name:"computer",input:{action:"key",text:"Return"}}]}}]}}' > "$T/t.jsonl"
r=$(run); ok "a browser_batch navigate + type + Return counts" "$([ -z "$r" ] && echo 1)" "$r"
: > "$T/t.jsonl"; printf 'cse_01AAA\t2026-11-29T08:45:00Z\twaits on the founder (AWS account)\n' > "$T/p.tsv"
r=$(run); ok "parked with a reason after its last message: passes" "$([ -z "$r" ] && echo 1)" "$r"
printf 'cse_01AAA\t2026-11-29T08:10:00Z\told park\n' > "$T/p.tsv"
r=$(run); ok "parked before its last message: still blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
printf 'cse_01AAA\t2026-11-29T08:45:00Z\t\n' > "$T/p.tsv"
r=$(run); ok "parked with no reason: still blocks" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
: > "$T/p.tsv"
for l in "$(lane 'Lead 16 (ended)' cloud need_input 'x' 2026-11-29T08:20:00Z cse_01E)" "$(lane 'RBC deck' mac need_input 'resume' 2026-11-29T08:20:00Z cse_01M)" "$(lane 'Lab lane done' cloud completed '' 2026-11-29T08:20:00Z cse_01C)" "$(lane 'Lab lane idle' cloud active 'none' 2026-11-29T08:20:00Z cse_01D)"; do
  view 2026-11-29T08:50:00Z "[$l]"; r=$(run); ok "not a waiting cloud lane, no block: $(jq -r .title <<<"$l")" "$([ -z "$r" ] && echo 1)" "$r"; done
view 2026-11-29T08:50:00Z "[$(lane 'Lab lane A455' cloud review_ready 'open my three PRs' 2026-11-29T08:20:00Z cse_01F)]"
r=$(run); ok "a non-empty waits_for blocks whatever the state" "$(grep -q 'Rule A468' <<<"$r" && echo 1)" "$r"
view 2026-11-29T07:30:00Z "[$W]"; r=$(run); ok "a view over 60 min old never blocks (B197 keeps it fresh)" "$([ -z "$r" ] && echo 1)" "$r"
echo '{bad' > "$T/v.json"; r=$(run); ok "an unreadable view never blocks" "$([ -z "$r" ] && echo 1)" "$r"
view 2026-11-29T08:50:00Z "[$W]"; r=$(NOW=$NOW python3 -I "$G" --view "$T/v.json" --transcript "$T/none.jsonl"); ok "an unreadable transcript never blocks" "$([ -z "$r" ] && echo 1)" "$r"
grep -q 'lane-wait-guard.py' "$TOOLS/stop-check.sh"; ok "stop-check.sh runs the guard in the Lead's copy" "$([ $? = 0 ] && echo 1)"
finish
