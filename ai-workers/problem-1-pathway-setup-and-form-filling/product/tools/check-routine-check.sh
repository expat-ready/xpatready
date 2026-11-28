#!/usr/bin/env bash
# Test of LR-104 (FP #176, OS-54): routine-check.py flags an enabled recurring routine whose prompt has no turn cap, no run
# log, or reads lead/2026-11-07-lead31, and passes one that has both and reads main; one-shot reminders and disabled
# routines are not judged; an unreadable list is exit 2. Fixture lists; no network, US$0.
#   bash product/tools/check-routine-check.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/routines.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
RC="$TOOLS/routine-check.py"
rt() { jq -n --arg n "$1" --arg c "$2" --arg p "$3" --argjson e "${4:-true}" '{name:$n,cron_expression:$c,enabled:$e,derived_state:{prompt:$p}}'; }
lst() { jq -s '{data:.}' > "$T/r.json"; }
good='Step 1 read main. Turn cap: at most 150 turns. Before you end, write a last PR comment: what is done.'
{ rt good '17 * * * *' "$good"; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "a recurring routine with a turn cap and a run log passes" "$([ $r = 0 ] && grep -q '^routine good (17 \* \* \* \*): ok$' <<<"$out" && echo 1)" "exit $r: $out"
{ rt nocap '17 * * * *' 'Write a last PR comment: what is done.'; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "no turn cap is an ACT, exit 1" "$([ $r = 1 ] && grep -q '^ACT   routine nocap: no turn cap (LR-104)' <<<"$out" && echo 1)" "exit $r: $out"
{ rt nolog '17 * * * *' 'At most 40 turns.'; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "no run log is an ACT" "$([ $r = 1 ] && grep -q '^ACT   routine nolog: no run log (LR-104)' <<<"$out" && ! grep -q 'no turn cap' <<<"$out" && echo 1)" "exit $r: $out"
{ rt old '0 3 * * *' "$good Read the night queue from lead/2026-11-07-lead31."; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "a routine reading lead/2026-11-07-lead31 is an ACT" "$([ $r = 1 ] && grep -q '^ACT   routine old: reads lead/2026-11-07-lead31' <<<"$out" && echo 1)" "exit $r: $out"
{ rt once '' 'one-shot reminder, no cap'; rt off '8 * * * *' 'disabled, no cap' false; rt good '17 * * * *' "$good"; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "one-shot reminders and disabled routines are not judged" "$([ $r = 0 ] && ! grep -q 'once\|off' <<<"$out" && echo 1)" "exit $r: $out"
{ rt once '' 'reminder'; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "no recurring routine at all says so, exit 0" "$([ $r = 0 ] && grep -q '^routines: no enabled recurring routine' <<<"$out" && echo 1)" "exit $r: $out"
jq -s '.' <<<"$(rt good '17 * * * *' "$good")" > "$T/bare.json"; out=$(python3 -I "$RC" "$T/bare.json"); r=$?
ok "a bare list is read too" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
echo '{"data": 5}' > "$T/bad.json"; out=$(python3 -I "$RC" "$T/bad.json"); r=$?
ok "a list that is not a list is exit 2 with an ACT, never ok" "$([ $r = 2 ] && grep -q '^ACT   routines: the list could not be read' <<<"$out" && echo 1)" "exit $r: $out"
out=$(python3 -I "$RC" "$T/missing.json"); r=$?
ok "a missing file is exit 2" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
{ rt neg '17 * * * *' 'There is no turn cap and no run log here.'; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "a prompt that says it has no turn cap and no run log gives both ACTs (review round 1)" "$([ $r = 1 ] && [ "$(grep -c '^ACT' <<<"$out")" = 2 ] && echo 1)" "exit $r: $out"
{ rt capnum '17 * * * *' 'Turn cap: 40. Keep a run log in the PR.'; } | lst; out=$(python3 -I "$RC" "$T/r.json"); r=$?
ok "turn cap with a number and a run log pass" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
jq -n --arg p "$good" '{data:[{name:"top",cron_expression:"17 * * * *",enabled:true,prompt:$p}]}' > "$T/top.json"; out=$(python3 -I "$RC" "$T/top.json"); r=$?
ok "a prompt at the top level (no derived_state) is read" "$([ $r = 0 ] && grep -q '^routine top .*: ok$' <<<"$out" && echo 1)" "exit $r: $out"
echo '{"data":[{"name":"s","cron_expression":"1 * * * *","enabled":true,"derived_state":"text"}]}' > "$T/ds.json"; out=$(python3 -I "$RC" "$T/ds.json"); r=$?
ok "a derived_state that is not an object is exit 2, never a traceback" "$([ $r = 2 ] && grep -q '^ACT   routines: the list could not be read' <<<"$out" && echo 1)" "exit $r: $out"
finish
