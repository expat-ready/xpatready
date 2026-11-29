#!/usr/bin/env bash
# B193 part 2 (f), P-302: ist-time-guard.py refuses an edit of STATE.md or DECISIONS.md that writes a time ahead of
# now in IST, and passes the true time, past times, plans (due, by, next …; a time on a later day outside a stamp), quoted
# words kept as said, text already in the file and other files.
# The clock is fixed at 16 Nov 2026 01:02 IST. US$0, no network.
#   bash product/tools/check-ist-time-guard.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/ist.XXXXXXXX"); trap 'rm -rf "$T"' EXIT
NOW=1794771120   # 2026-11-16 01:02 IST
G="$TOOLS/ist-time-guard.py"; S="$T/$PRODREL/STATE.md"; D="$T/$PRODREL/DECISIONS.md"; mkdir -p "$(dirname "$S")"
printf '# State\nupdated: 2026-11-16 00:5x IST by Lead 61\n' > "$S"
edit() {  # $1 file, $2 old, $3 new → allow | deny
  local out; out=$(jq -n --arg f "$1" --arg o "$2" --arg n "$3" '{tool_name:"Edit", tool_input:{file_path:$f, old_string:$o, new_string:$n}}' | NOW=$NOW python3 -I "$G")
  if printf '%s' "$out" | jq -e '.hookSpecificOutput.permissionDecision == "deny"' >/dev/null 2>&1; then echo deny; else echo allow; fi; }
u='updated: 2026-11-16 00:5x IST by Lead 61'
for n in 'updated: 2026-11-16 01:3x IST by Lead 61' 'updated: 16 Nov 02:10 IST by Lead 61' '(founder ~01:1x IST, typed to Lead 61)' \
         'took over 23:40 IST 16 Nov' '| P-623 | 17 Nov | **WIP limit** |' 'merged at 05:00 IST' 'checked by the Lead at 01:40 IST' 'weekly 18% at 01:4x' 'merged by hand at 01:43' 'from 01:4x the queue is empty'; do
  r=$(edit "$S" "$u" "$n"); ok "a time ahead of now is refused: $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
for n in 'updated: 2026-11-16 01:0x IST by Lead 61' 'updated: 16 Nov 00:58 IST' '(founder 23:5x IST, last night)' 'took over 20:12 IST 15 Nov' \
         '| P-623 | 16 Nov | **WIP limit** |' 'next check 01:3x IST; weekly resets 17 Nov 10:29 IST' 'target all 101 by 29 Nov' 'due 02:00 IST' 'qa verdicts due by 18 Nov 12:00' 'next 30-minute check ~01:3x IST' 'nightly at 22:00 UTC' 'queue 20:59-21:16 merged' 'weekly 18% at 00:5x' \
         'checked 2026-11-16T01:00:00+05:30 (date -Iseconds)' 'the run took 2:10 h' 'Check at 02:05 IST' 'After 02:00 the queue opens' 'Expected merge ~02:15' \
         '| A92 | 18 Nov | founder |'; do
  r=$(edit "$S" "$u" "$n"); ok "passes: $n" "$([ "$r" = allow ] && echo 1)" "got $r"; done
# LR-155 (fresh review of #4285, a replay of 4 days of real STATE/DECISIONS lines): plans on a later day, quotes kept word
# for word, a bare time after an earlier date and "first"/"restarts" plans pass; stamps ahead of now are still refused.
for n in 'PRODUCT RESTARTS 04:00 IST 17 Nov' 'Speed gate for the 04:00 IST 17 Nov product restart' 'Done when: all labelled (17 Nov 14:00 IST)' \
         '| P-641 | 16 Nov | founder, word for word: "Yes, add 16 Nov 23:59" |' 'founder: “the run ends 16 Nov 03:00”' \
         'Account of 15 Nov: Lead 9 (local_x, 20:51), Lead 10 (local_y, 22:10)' 'lane-starter hourly (first 01:47 IST)' 'restarts at full power at 04:00 IST 17 Nov' \
         'Account of 15 Nov: Lead 9 (local_x, 02:40)' 'the queue restarts 03:00 IST' 'product starts 02:30 IST'; do
  r=$(edit "$S" "$u" "$n"); ok "passes (LR-155 replay): $n" "$([ "$r" = allow ] && echo 1)" "got $r"; done
for n in 'updated: 2026-11-17 00:10 IST by Lead 61' '| A99 | 16 Nov 01:3x | founder said "go" |' '## Lead 18 now (01:3x IST 16 Nov)' \
         'founder decision 01:2x IST (P-864): "lab only"'; do
  r=$(edit "$S" "$u" "$n"); ok "still refused (LR-155 replay: a stamp ahead of now): $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
# Review of #4309: near midnight a later day is judged (I1); an earlier date in another clause exempts nothing (I2); plan
# verbs only directly before the time (I3); a quote in a stamp position is judged, a curly quote without a plan word is not (N1).
for n in '## Lead 18 now (01:2x IST 16 Nov); merged since 15 Nov 12 PRs. Lead 18 now 01:3x IST' 'Since 15 Nov 12 PRs merged; Lead 18 now 01:3x IST' \
         'the restart happened 01:3x' 'founder, resume note typed ~01:3x IST' 'lane A11 start 01:3x IST' 'PR #12 open since 01:3x' 'Studio opens fine 01:3x' \
         'updated: "2026-11-16 01:3x IST"'; do
  r=$(edit "$S" "$u" "$n"); ok "still refused (review of #4309): $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
r=$(edit "$S" "$u" 'founder: “merge it 16 Nov 03:00 please”'); ok "passes: a curly quote with no plan word (masking proved)" "$([ "$r" = allow ] && echo 1)" "got $r"
late() {  # $1 epoch, $2 new text → allow | deny
  local out; out=$(jq -n --arg f "$S" --arg o "$u" --arg n "$2" '{tool_name:"Edit", tool_input:{file_path:$f, old_string:$o, new_string:$n}}' | NOW=$1 python3 -I "$G")
  if printf '%s' "$out" | jq -e '.hookSpecificOutput.permissionDecision == "deny"' >/dev/null 2>&1; then echo deny; else echo allow; fi; }
L1=$(TZ=Asia/Kolkata date -d '2026-11-16 23:50' +%s); L2=$(TZ=Asia/Kolkata date -d '2026-12-31 23:50' +%s)
for n in '## Lead 18 now (00:10 IST 17 Nov)' 'Lead 18 took over 17 Nov 00:05' '| A99 | 17 Nov 00:0x | founder said go |' 'Updated (Lead 61): 2026-11-17 00:10 IST'; do
  r=$(late "$L1" "$n"); ok "at 23:50, a stamp 20 min ahead across midnight is refused: $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
r=$(late "$L2" '## Lead 18 now (00:10 IST 1 Jan)'); ok "at 31 Dec 23:50, a stamp in the new year 20 min ahead is refused" "$([ "$r" = deny ] && echo 1)" "got $r"
r=$(late "$L1" 'product restart 17 Nov 07:00 IST'); ok "at 23:50, a plan 7 h ahead on the next day passes" "$([ "$r" = allow ] && echo 1)" "got $r"
# Review of #4328 (a replay of 80 real commits): a plan word after the time, the start of a range, a correction naming old
# stamps and an expected-times map pass; a plain stamp ahead on the same kind of line is still refused.
for n in '(02:00 target missed)' 'Founder away ~01:45-06:45 IST (A469)' '(Correction: the 01:35 and 01:50 stamps of the two commits before were typed, not read from the clock)' \
         'Map given to him: lanes-waiting #4306 ~03:00; top-15 rules 04:00; late items raised 05:00' 'merge 01:30 deadline'; do
  r=$(edit "$S" "$u" "$n"); ok "passes (review of #4328): $n" "$([ "$r" = allow ] && echo 1)" "got $r"; done
for n in 'Founder away since 01:45 IST' 'Check 01:45 IST, #4008 merged' 'checked 01:45 IST; target 02:00' \
         'updated: 2026-11-16 01:45 IST due to the restart' 'updated: 2026-11-16 01:45-01:50 IST' 'Correction pushed by Lead 18; updated: 2026-11-16 01:45 IST' \
         'Lead 18 merged #4300 at 01:45 IST due to green CI' "**Lead 18:** applied the founder's correction, merged #4008 at 01:45 IST" \
         'Labels were guesses; merged 01:45 IST' 'Lead 18 updated the lane map, check: 01:45 IST, #4008 merged' \
         '| P-700 | 16 Nov | correction of P-600 by the founder (01:45 IST) |' 'Correction: the stamp was typed. Merged 01:45 IST' \
         'Map updated: lanes listed. Lead 18 merged #4008 at 01:45 IST' '**Map:** lanes listed. Lead 18 took over 01:45 IST' \
         '(Correction: the 00:35 stamp was typed) Lead 18 merged at 01:45 IST'; do
  r=$(edit "$S" "$u" "$n"); ok "still refused (a stamp, not a plan): $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
# LR-155 range-end gap (review of #4340): a range after a done or check word is a stamp, so its end ahead of now is
# refused; a bare window, a planned range and a range that ended before now still pass.
for n in 'worked 00:30-01:45 IST' 'check ~01:45-01:50 IST: all green' 'Lead 18 checked 00:40–01:45 IST' 'ran 00:50-01:45' \
         'merged #4300 00:50-01:45 IST'; do
  n=$(printf "$n"); r=$(edit "$S" "$u" "$n"); ok "a done range ending ahead of now is refused: $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
for n in 'worked 00:30-00:55 IST' 'worked 23:30-00:55 IST' 'next check 01:45-01:50 IST' 'Founder away ~01:45-06:45 IST, worked before' \
         'next check window 01:45-01:50 IST' 'merged #4300 and #4301 00:50-01:45 IST (over two words between: not read as done)' 'worked 00:30-01:45 UTC' 'Account of 15 Nov: worked 00:30-01:45' \
         'worked 00:30-01:45 IST 15 Nov' 'check lines 00:30-01:45 IST 15 Nov, moved word for word' '**Lead 9 check 00:30-01:45 IST 15 Nov:** done' \
         'Founder was away 00:30-06:45 IST, back later' 'Night window: a fixed 23:30-07:30 IST' 'check 08:30-09:45 IST 17 Nov (the restart day)'; do
  r=$(edit "$S" "$u" "$n"); ok "passes (range end): $n" "$([ "$r" = allow ] && echo 1)" "got $r"; done
printf '# State\nupdated: 2026-11-16 00:5x IST by Lead 61\nworked 00:30-01:45 IST\n' > "$S"
r=$(edit "$S" "updated: 2026-11-16 00:5x IST by Lead 61" "updated: 2026-11-16 01:0x IST by Lead 61"); ok "a range end already in the file is not judged again" "$([ "$r" = allow ] && echo 1)" "got $r"
r=$(edit "$S" "worked 00:30-01:45 IST" "worked 00:30-01:45 IST, Lead 61"); ok "... nor when its line is edited around it (the end is a token already written)" "$([ "$r" = allow ] && echo 1)" "got $r"
printf '# State\nupdated: 2026-11-16 00:5x IST by Lead 61\n' > "$S"
# Review of #4352: a planned window's end never excuses a bare stamp of that time typed ahead; a range end written on a
# later day after the range is judged on that day (checked above: 15 Nov passes).
for pair in 'next check 01:45-01:50 IST|checked 01:50, all green' 'next check 01:45-01:50 IST|Lead 18 merged #4300 at 01:50' \
            'Founder away ~01:45-06:45 IST|Founder back 06:45, merged #1'; do
  o=${pair%%|*}; n=${pair#*|}; printf '# State\n%s\n' "$o" > "$S"
  r=$(edit "$S" "$o" "$n"); ok "a planned window's end does not excuse a bare stamp typed ahead: $o -> $n" "$([ "$r" = deny ] && echo 1)" "got $r"; done
printf '# State\nupdated: 2026-11-16 00:5x IST by Lead 61\n' > "$S"
r=$(edit "$S" "$u" 'worked 00:30-01:45 IST 16 Nov'); ok "a done range dated today with its end ahead is refused" "$([ "$r" = deny ] && echo 1)" "got $r"
r=$(edit "$D" "x" "| P-500 | 12 Nov | rule (founder 14:0x IST) |"); ok "a DECISIONS row's bare time is on the row's date (12 Nov 14:0x is past)" "$([ "$r" = allow ] && echo 1)" "got $r"
r=$(edit "$D" "x" "| P-623 | 16 Nov | rule (founder 03:1x IST) |"); ok "... and today's row with a later time is refused" "$([ "$r" = deny ] && echo 1)" "got $r"
out=$(jq -n --arg f "$D" '{tool_name:"Edit", tool_input:{file_path:$f, old_string:"x", new_string:"| P-1 | 31 Dec | a rule (founder 23:5x IST) |"}}' | NOW=1798741800 python3 -I "$G")   # 1 Jan 2027 00:00 IST
ok "on 1 Jan a row dated 31 Dec is last year's, not ahead" "$([ -z "$out" ] && echo 1)" "$out"
r=$(edit "$D" "x" "| P-630 | 16 Nov | the 19:13 IST reset broke it |"); ok "today's DECISIONS row naming yesterday evening's time passes (6 h window)" "$([ "$r" = allow ] && echo 1)" "got $r"
printf '| P-500 | 12 Nov | rule (founder 02:50 IST) |\n| P-631 | 16 Nov | rule (founder 00:50 IST) |\n' > "$D"
r=$(edit "$D" "02:50 IST" "03:00 IST"); ok "editing only an old row's time keeps the row's date (12 Nov 03:00 is past)" "$([ "$r" = allow ] && echo 1)" "got $r"
r=$(edit "$D" "00:50 IST" "03:00 IST"); ok "... and on today's row a later time is refused" "$([ "$r" = deny ] && echo 1)" "got $r"
printf '| P-500 | 12 Nov | rule (founder 00:30 IST) |\n| P-632 | 16 Nov | rule (founder 00:30 IST) |\n' > "$D"
out=$(jq -n --arg f "$D" '{tool_name:"Edit", tool_input:{file_path:$f, old_string:"00:30 IST", new_string:"03:00 IST", replace_all:true}}' | NOW=$NOW python3 -I "$G")
ok "replace_all: every changed row is judged, so today's row with a later time is refused (Devin)" "$(echo "$out" | jq -e '.hookSpecificOutput.permissionDecision == "deny"' >/dev/null 2>&1 && echo 1)" "$out"
out=$(jq -n --arg f "$D" '{tool_name:"MultiEdit", tool_input:{file_path:$f, edits:[{old_string:"| P-500 | 12 Nov |", new_string:"| P-500 | 16 Nov |"}, {old_string:"rule (founder 00:30 IST) |\n| P-632", new_string:"rule (founder 03:00 IST) |\n| P-632"}]}}' | NOW=$NOW python3 -I "$G")
ok "MultiEdit: edits apply in order, so a row moved to today with a later time is refused (Devin)" "$(echo "$out" | jq -e '.hookSpecificOutput.permissionDecision == "deny"' >/dev/null 2>&1 && echo 1)" "$out"
out=$(jq -n --arg f "$D" '{tool_name:"Edit", tool_input:{file_path:$f, old_string:"x", new_string:"| P-640 | 16 Nov | founder confirmed at 00:50 IST |"}}' | NOW=1794850200 python3 -I "$G")   # 16 Nov 23:00 IST
ok "late evening: an early-morning time on today's row is past, not tomorrow (Devin)" "$([ -z "$out" ] && echo 1)" "$out"
rm -f "$D"
r=$(edit "$S" "a 05:00 IST b" "a 05:00 IST b, c"); ok "a time the edit only keeps is not re-judged" "$([ "$r" = allow ] && echo 1)" "got $r"
r=$(edit "$T/$PRODREL/BACKLOG.md" "x" "merged at 05:00 IST"); ok "other files are not guarded" "$([ "$r" = allow ] && echo 1)" "got $r"
out=$(jq -n --arg f "$S" '{tool_name:"Write", tool_input:{file_path:$f, content:"# State\nupdated: 2026-11-16 00:5x IST by Lead 61\nhand-over 16 Nov 04:00 IST\n"}}' | NOW=$NOW python3 -I "$G")
ok "Write: a new line with a time ahead is refused, the kept line is not" "$(echo "$out" | jq -e '.hookSpecificOutput.permissionDecisionReason | test("16 Nov 04:00.*178 min ahead") and (test("00:5x") | not)' >/dev/null && echo 1)" "$out"
out=$(jq -n --arg f "$S" '{tool_name:"MultiEdit", tool_input:{file_path:$f, edits:[{old_string:"a", new_string:"b 01:00 IST"}, {old_string:"c", new_string:"d 16 Nov 01:4x"}]}}' | NOW=$NOW python3 -I "$G")
ok "MultiEdit: each edit is read" "$(echo "$out" | jq -e '.hookSpecificOutput.permissionDecisionReason | test("16 Nov 01:4x")' >/dev/null && echo 1)" "$out"
finish
