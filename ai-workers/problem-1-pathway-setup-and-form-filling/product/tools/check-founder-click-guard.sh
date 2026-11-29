#!/usr/bin/env bash
# Guard 31 (ENF-763, founder 20 Nov; P-752, P-763): the Lead's turn may not end asking the founder to click on GitHub,
# claude.ai or a console, unless the same message names a step only the founder can do (P-551, P-387); lead-watch flags
# STATE's asks to the founder that are clicks. Feeds founder-click-guard.sh the Stop hook's JSON as Claude Code does, from
# a throwaway copy whose lane.sh answers FAKE_LANE. US$0, no network.
#   bash product/tools/check-founder-click-guard.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
command -v jq >/dev/null || { echo "jq is missing; nothing was checked"; exit 2; }
T=$(mktemp -d "${TMPDIR:-/tmp}/fc.XXXXXXXX"); trap 'rm -rf "$T"' EXIT
git init -q "$T/copy" && mkdir -p "$T/copy/$PRODREL/tools" && printf '#!/bin/bash\necho "$FAKE_LANE"\n' > "$T/copy/$PRODREL/tools/lane.sh"
G="$TOOLS/founder-click-guard.sh"
stop() {  # $1 lane, $2 last assistant message, [$3 via=transcript] → block | pass
  local out j
  if [ "${3:-}" = transcript ]; then
    jq -nc --arg m "$2" '{type:"assistant",message:{content:[{type:"text",text:$m}]}}' > "$T/t.jsonl"
    j=$(jq -n --arg d "$T/copy" --arg t "$T/t.jsonl" '{hook_event_name:"Stop",stop_hook_active:false,cwd:$d,transcript_path:$t}')
  else j=$(jq -n --arg d "$T/copy" --arg m "$2" '{hook_event_name:"Stop",stop_hook_active:false,cwd:$d,last_assistant_message:$m}'); fi
  out=$(printf '%s' "$j" | FAKE_LANE="$1" bash "$G")
  if printf '%s' "$out" | jq -e '.decision == "block"' >/dev/null 2>&1; then echo block; else echo pass; fi; }
click='The shell call was refused. Please open #2413 on GitHub and click "Convert to draft", then add the label review: approved.'
r=$(stop lead "$click"); ok "a click ask ends no Lead turn" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop lead "$click" transcript); ok "... read from the transcript when the hook sends no message" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop lead 'Could you mark #2322 Ready for review?'); ok "a Ready for review ask is refused" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop lead 'Two PRs left. Reopen #2210 when you can; I will label the rest.'); ok "an imperative reopen is refused" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop lead 'Can you set the variable in the AWS console?'); ok "a console ask is refused" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop lead 'GitHub signed the built-in browser out. Please sign in on github.com and click Continue; I will then add the label myself.')
ok "a sign-in ask passes (only the founder can, P-551)" "$([ "$r" = pass ] && echo 1)" "got $r"
r=$(stop lead 'Please click Approve on the 2FA prompt on your phone.'); ok "a 2FA ask passes" "$([ "$r" = pass ] && echo 1)" "got $r"
r=$(stop lead 'Widening the permission is yours (P-387): click Allow in settings.'); ok "a permission widening passes (P-387)" "$([ "$r" = pass ] && echo 1)" "got $r"
r=$(stop lead 'I clicked Convert to draft on #2413 in the built-in browser and added the label. #2322 is ready for review.')
ok "a report of what the Lead did itself passes" "$([ "$r" = pass ] && echo 1)" "got $r"
for m in 'Please add the `review: approved` label to #2413.' 'Please convert #2413 to a draft.' 'Please label #2413 review: approved.' \
         'Please merge #2413 on GitHub.' 'Go to github.com/expat-ready/xpatready/pull/1 and press Merge.'; do
  r=$(stop lead "$m"); ok "refused: $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'Founder: #2322 is ready for review and green.' 'You will see #2322 ready for review in a minute.' 'You can see #2322 is now ready for review.' \
         'The founder asked me to reopen #2210; done.' 'Open #2413 and you will see the green checks.' 'I merged #2413 and reopened #2210 myself.'; do
  r=$(stop lead "$m"); ok "a status line to the founder passes: $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
# 21 Nov (Lead 6, founder: "to add one line, please do yourself"): a link to open, Edit on a description, a line to add.
for m in 'Recommend: at 07:00, open https://github.com/expat-ready/xpatready/pull/2578, press Edit on the description, and add this line at the top:' \
         'Will you add the "Done when" line to #2578 at 07:00, or leave it parked?' 'Please edit the PR description of #2578.' \
         'Open https://claude.ai/code and press Return in the lane.'; do
  r=$(stop lead "$m"); ok "refused (21 Nov): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'Next step: add the Done when line to #2578 (I will do it in the built-in browser).' 'I edited the PR description of #2578 in the built-in browser.' 'I added the Done when line to #2578 in the built-in browser.' 'The lane fixed one line in #2452.' 'Open https://github.com/expat-ready/xpatready/pull/2578 to see it merged.'; do
  r=$(stop lead "$m"); ok "passes (21 Nov): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
r=$(stop qa "$click"); ok "LR-176: a lane's copy (qa) is refused too (every session, not only the Lead's)" "$([ "$r" = block ] && echo 1)" "got $r"
r=$(stop unbound "$click"); ok "LR-176: ... and an unbound copy" "$([ "$r" = block ] && echo 1)" "got $r"
out=$(jq -n --arg d "$T/copy" --arg m "$click" '{cwd:$d,last_assistant_message:$m}' | FAKE_LANE=lead bash "$G")
ok "the refusal says the fix text: do it yourself now, with the session's own tools (P-752, LR-176)" "$(jq -e '.reason | contains("Rule LR-176:") and contains("Fix: do it yourself now (P-752") and contains("its own tools")' <<<"$out" >/dev/null && echo 1)" "$out"
# ENF-778a E-c (P-778): close, archive, reopen, label, dispatch, "Run workflow", merge and press, in a message or an ask line
for m in 'Please close #2413, it is superseded.' 'Could you archive the session of lane forms-2?' 'You need to merge the PR when green.' \
         'Please press Run workflow on the nightly.' 'Can you dispatch the nightly workflow?' 'Please hit Run workflow on lead-watch.' \
         'Reopen #2210 please.' 'Please label it review: approved.' 'Could you press the green button?'; do
  r=$(stop lead "$m"); ok "refused (E-c): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'I closed #2413 and archived the forms-2 session in the built-in browser.' 'I dispatched the nightly myself (run 4551).' \
         'The merge queue merged #2413.' 'I pressed Run workflow on the nightly; it is running.'; do
  r=$(stop lead "$m"); ok "passes (E-c, the Lead's own report): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
# Review of #3665: a verb needs its own object (no false block on a report), and the E-c verbs as plain commands
for m in 'Press coverage is fine for now.' 'Dispatching the qa lane now, so you need not wait.' 'No need for you to press anything; I did it in the built-in browser.' \
         'You should see the nightly dispatch result by 03:00.' 'Merge conflicts on the branch were fixed.' 'I will dispatch it next.' \
         'Run workflow was pressed by the Lead.' 'Could you confirm the wording? I will merge the PR after that.'; do
  r=$(stop lead "$m"); ok "passes (#3665 review, a report): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in 'Archive the forms-2 session.' 'Merge #2413.' 'Dispatch the nightly.' 'Run workflow on the nightly.' 'Label #2413 blocked.' \
         'Please archive it.' 'Could you merge it?' 'Please label the issue blocked.' 'Please run the workflow.' 'Could you dispatch it?'; do
  r=$(stop lead "$m"); ok "refused (#3665 review): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'Merge of #2413 landed at 10:02.' 'Dispatch of the nightly finished; run 4551 is green.' 'Would you like me to merge it now?' \
         'You should not merge it yourself; the queue merges it on green.'; do
  r=$(stop lead "$m"); ok "passes (#3665 review 2, a report or an offer): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in 'No need to wait: please merge #12 now.' 'I can'"'"'t, so could you archive it?' 'I can see CI is green, so please merge #12.' \
         'Never mind the earlier note, please close #3601.' 'Please merge #12, there is no need to wait for me.' 'Could you merge it before the demo, I should not touch it?' \
         'Please close all of the old branches.'; do
  r=$(stop lead "$m"); ok "refused (#3665 review 3, an offer or no-need clause beside an ask): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'No need to wait, merge #12.' 'Never mind me please merge #12.' "You don't need to wait please merge #12." 'Do not forget to merge #12 please.' \
         'No need to wait - merge #12 please.' 'Do not wait for me, just merge #12.'; do
  r=$(stop lead "$m"); ok "refused (#3665 review 4, the cut stops before the ask): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'I can close the stale issues and archive both sessions if you agree.' 'You should not have to click anything today.' \
         'You never need to merge the PR yourself; the queue does it.'; do
  r=$(stop lead "$m"); ok "passes (#3665 review 5, an offer or a reassurance): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in 'Do you want me to? Otherwise close all of the stale PRs.' 'If not, merge #12.' 'Do not hesitate to merge #12 please.' \
         'No need to wait - dispatch the nightly workflow by hand please.' 'If you do not mind, close #3601 for me.'; do
  r=$(stop lead "$m"); ok "refused (#3665 review 5): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'I can wait while you close #3601 and archive the lane yourself.' 'Do you want me to look at it first or will you merge #12?' \
         'I can wait if you archive both sessions yourself.' 'Shall I explain why you have to dispatch the nightly workflow by hand?'; do
  r=$(stop lead "$m"); ok "refused (#3665 review 6, an ask after an offer): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'Never click Convert to draft yourself; I handle it.' "You don't have to label the PR; Mergify does it."; do
  r=$(stop lead "$m"); ok "passes (#3665 review 6): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
# Lead 7 on #3665 (13:29 IST), the last round: a command after a leading clause or after first, kindly, go ahead and;
# "you can" and "if you ...ed" as request words; past-tense verbs; an offer's cut carries through ", then"
for m in 'When you get a moment, merge #12.' 'First, archive the forms-2 session, then tell me.' 'Kindly close all of the stale PRs.' \
         'Go ahead and merge the PR when CI is green.' 'I can prepare it so you can merge #12 tonight.' 'It would help if you reopened #3601.'; do
  r=$(stop lead "$m"); ok "refused (Lead 7, last round): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'You can check that I closed #3601.' 'You can tell the queue merged #12 because CI is green.' 'You can relax: Mergify will merge the PR.' \
         'Once you are back, you can trust that the queue will merge the PR.' 'If you checked, the queue closed the stale PRs.' 'If you approved, it merged #12 automatically.'; do
  r=$(stop lead "$m"); ok "passes (Lead 7 round review, a report): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in 'I can merge #12 now, then archive the forms lane.' 'You can see #2322 is now ready for review.' 'The queue merged #2413, then closed the issue.'; do
  r=$(stop lead "$m"); ok "passes (Lead 7, last round): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
q=$(sed -n '/python3 -I -c /,/^. "\$1"; }/p' "$G" | sed '1d;$d' | grep -c "'")
ok "the Python program inside the bash single quotes has no ' (one would end it, and every check would pass silently)" "$([ "$q" = 0 ] && echo 1)" "$q line(s) with '"
# LR-176 (founder A455, 15:5x IST): every session; asks to the founder or the Lead for a step the session's own tools can do
for m in 'Could you re-run the failed ci job on #4087?' 'Waiting for the Lead to label #4084.' 'Please start a session for the forms lane.' \
         'Can you post the Approve line on #4085?' 'The founder needs to open the PR from the Create PR button.' \
         'Ask the tech lead to re-run the pr-suites parts.' 'Lead: please comment on #4086 with the reviewer line.' \
         'Could you set the variable READY_GATE in the repository settings?' 'Please open a PR for this branch.'; do
  for ln in screens lead; do r=$(stop $ln "$m"); ok "LR-176 refused ($ln copy): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done; done
for m in 'I re-ran the failed ci job on #4087; it is green.' 'Ready for Lead read 1291e0113a4a4120856edb58af5b9a3b81866b83' \
         'The Lead labels it after the read.' 'Question for the tech lead: keep LR-169 narrow or wide? I recommend narrow.' \
         'Opening the PR was refused: "Permission for this action was denied by the Claude Code auto mode classifier." Please open it from the Create PR button.' \
         '> Permission for this action was denied.
Please open #4090 from the Create PR button.' \
         'Please sign in to claude.ai again; then I start the forms session myself.' 'I started the forms session and posted the Approve line on #4085.'; do
  r=$(stop screens "$m"); ok "LR-176 passes (lane copy): ${m%%$'\n'*}" "$([ "$r" = pass ] && echo 1)" "got $r"; done
r=$(stop screens 'Opening the PR was refused, please open it from the Create PR button.'); ok "LR-176: a refusal named but not quoted word for word is still refused" "$([ "$r" = block ] && echo 1)" "got $r"
# review of LR-176: a quoted status word is no refused call; reports of what someone else was asked pass; more asks block
for m in 'The board says "this lane is blocked by a red merge batch since noon". Please label #12.' 'The ci "blocked" status is gone. Please label #12.' 'Please label #12. See the `blocked` column in the board.' \
         'Note: auto-merge stays "not allowed" for drafts. Please open a PR for this branch.' \
         'Could the Lead re-run the ci job on #12?' 'Over to you to re-run the ci job on #12.' 'Over to you: re-run the ci job on #12.' \
         '#12 needs your label.' 'Lead: label it when green.' 'Over to you to label #12.'; do
  r=$(stop screens "$m"); ok "LR-176 r1 refused: $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
for m in 'The founder asked the Lead to start a session for forms; I started it.' 'The founder told the Lead to re-run the ci job; it is green now.' \
         'I reminded the Lead to set the variable; done.'; do
  r=$(stop screens "$m"); ok "LR-176 r1 passes (a report): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
# LR-170 (founder A455, 28 Nov): past-tense reports pass; a present-tense wait for the founder's click still asks.
for m in "The app's lane starts sat as cards waiting for your click" 'Each became a card waiting for your click'; do
  r=$(stop lead "$m"); ok "passes (LR-170, a report, not a request): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in '#12 is waiting for your click on Merge.' 'It is your turn: click Merge on #12.' '#12 was rebased and is waiting for your click on Merge.' \
         'The checks had passed, so #12 now waits for your click.' 'I had a look: #12 waits for your click on Merge.'; do
  r=$(stop lead "$m"); ok "refused (LR-170, still a request): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
r=$(stop lead 'Nothing for you to do: I will close #3601 myself.'); ok "passes (#3665 review 4): nothing for you to do" "$([ "$r" = pass ] && echo 1)" "got $r"
for m in 'I can merge it now if you want.' 'Shall I close the stale issue?' 'Archive of the old lanes is done.' 'Next I merge #12 and archive the forms-2 session.'; do
  r=$(stop lead "$m"); ok "passes (#3665 review 3): $m" "$([ "$r" = pass ] && echo 1)" "got $r"; done
for m in 'Can you archive the two old forms sessions?' 'Please archive both stale forms-2 and runtime-1 sessions.' 'Please dispatch lead-watch by hand.' \
         'Could you trigger the nightly from the Actions tab?'; do
  r=$(stop lead "$m"); ok "refused (#3665 review 2): $m" "$([ "$r" = block ] && echo 1)" "got $r"; done
printf '%s\n' '**Needs you:** archive the forms-2 session; dispatch the nightly' '- ask: Run workflow on lead-watch by hand' '| A300 | the Lead archives its own lanes | not an ask |' > "$T/STATE2.md"
out=$(bash "$G" --state "$T/STATE2.md")
ok "lead-watch (E-c): Needs you and ask lines with archive, dispatch, Run workflow are flagged" "$([ "$(grep -c '^ACT' <<<"$out")" -ge 3 ] && grep -q 'archive the forms-2' <<<"$out" && grep -q 'dispatch the nightly' <<<"$out" && grep -q 'Run workflow on lead-watch' <<<"$out" && ! grep -q A300 <<<"$out" && echo 1)" "$out"
# lead-watch: STATE's asks to the founder that are clicks.
cat > "$T/STATE.md" <<'EOF'
**For the founder (open):** (a) R1.20 vs PF-4c invite rule: done; (b) close #2088; (c) sign in to claude.ai again (signed out)
(4) **Founder asks open:** staging domain answered; click Ready for review on #2372
| A219 | 20 Nov: close #2026 when green | Lead's own row, not an ask to the founder |
EOF
out=$(bash "$G" --state "$T/STATE.md")
ok "lead-watch counts STATE's click asks to the founder" "$(grep -q 'clicks: 2 ' <<<"$out" && echo 1)" "$out"
ok "... and flags each one" "$([ "$(grep -c '^ACT' <<<"$out")" = 2 ] && grep -q 'close #2088' <<<"$out" && grep -q '#2372' <<<"$out" && echo 1)" "$out"
ok "... a sign-in ask and a row not addressed to the founder are not flagged" "$(! grep -qE 'sign in|#2026' <<<"$out" && echo 1)" "$out"
ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
grep -q 'founder-click-guard.sh" --state "$RECS/STATE.md"' "$TOOLS/lead-watch.sh" && grep -q "grep -c '^ACT' <<<\"\$fc\"" "$TOOLS/lead-watch.sh"
ok "lead-watch.sh runs the STATE count and counts its ACT lines" "$([ $? = 0 ] && echo 1)"
grep -q '^fc=$(printf .%s. "\$input" | bash "\$PH/tools/founder-click-guard.sh"' "$TOOLS/stop-check.sh"
ok "stop-check.sh runs the guard in every copy (LR-176; was the Lead's only)" "$([ $? = 0 ] && echo 1)"
jq -e '[.hooks.Stop[].hooks[].command | select(test("stop-check.sh"))] | length == 1' "$ROOTD/.claude/settings.json" >/dev/null
ok "settings.json runs stop-check.sh on Stop" "$([ $? = 0 ] && echo 1)"
# A467 (founder 29 Nov: "you have to do yourself in the inbuilt browser"): a quoted refusal exempts the message only when a
# browser tool ran in the same turn (after the last typed user message); a browser call in an earlier turn does not count.
stopt() {  # $1 transcript lines file → block | pass (the hook reads the message and the tool calls from the transcript)
  local out j; j=$(jq -n --arg d "$T/copy" --arg t "$1" '{hook_event_name:"Stop",stop_hook_active:false,cwd:$d,transcript_path:$t}')
  out=$(printf '%s' "$j" | FAKE_LANE=lead bash "$G")
  if printf '%s' "$out" | jq -e '.decision == "block"' >/dev/null 2>&1; then echo block; else echo pass; fi; }
rq='Closing it was refused, word for word: "Permission for this action was denied by the Claude Code auto mode classifier." Please close #4272 yourself.'
u() { jq -nc --arg m "$1" '{type:"user",message:{role:"user",content:$m}}'; }
tu() { jq -nc --arg n "$1" '{type:"assistant",message:{content:[{type:"tool_use",id:"t1",name:$n,input:{}}]}}'; }
tr() { jq -nc '{type:"user",message:{role:"user",content:[{type:"tool_result",tool_use_id:"t1",content:"ok"}]}}'; }
a() { jq -nc --arg m "$1" '{type:"assistant",message:{content:[{type:"text",text:$m}]}}'; }
{ u 'check'; tu Bash; tr; a "$rq"; } > "$T/a1.jsonl"
r=$(stopt "$T/a1.jsonl"); ok "A467: a quoted refusal with no browser try in the turn is refused" "$([ "$r" = block ] && echo 1)" "got $r"
{ u 'check'; tu Bash; tr; tu mcp__Claude_Browser__navigate; tr; a "$rq"; } > "$T/a2.jsonl"
r=$(stopt "$T/a2.jsonl"); ok "A467: a quoted refusal after the built-in browser was tried passes" "$([ "$r" = pass ] && echo 1)" "got $r"
{ u 'earlier'; tu mcp__Claude_Browser__navigate; tr; a 'done'; u 'check'; tu Bash; tr; a "$rq"; } > "$T/a3.jsonl"
r=$(stopt "$T/a3.jsonl"); ok "A467: a browser call in an earlier turn does not count" "$([ "$r" = block ] && echo 1)" "got $r"
{ u 'check'; tu mcp__claude-in-chrome__navigate; tr; a "$rq"; } > "$T/a4.jsonl"
r=$(stopt "$T/a4.jsonl"); ok "A467: Claude in Chrome counts as a browser try" "$([ "$r" = pass ] && echo 1)" "got $r"
r=$(printf '%s' "$rq" | bash "$G" --text); ok "A467: --text mode keeps the old reading (no transcript)" "$([ -z "$r" ] && echo 1)" "got $r"
finish
