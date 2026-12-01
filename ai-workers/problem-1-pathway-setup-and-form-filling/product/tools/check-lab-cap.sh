#!/usr/bin/env bash
# Test of the lab cap (P-863, founder A461): lab-cap.py refuses a lab start (Item: none (tooling) or an LR row) while 2
# lab lanes run (one lane per session, an open lab PR updated in 6 h), and refuses when the open PRs cannot be read;
# lane-preflight.sh --hook denies a planted start over the cap. Planted PR lists; no network, US$0.
#   bash product/tools/check-lab-cap.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/labcap.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
LC="$TOOLS/lab-cap.py"; NOW=2026-11-29T03:00:00+00:00; export LAB_START_MIN=90 LAB_STARTS="$T/starts"   # guard-test-lib turns starts off; this test counts them
pr() { jq -n --argjson n "$1" --arg t "$2" --arg s "$3" --arg u "$4" --arg h "${5:-claude/x-$1}" --argjson l "${6:-[]}" --arg c "${7:-$4}" \
  '{number:$n,title:$t,body:(if $s == "" then "no link" else "https://claude.ai/code/\($s)" end),updated_at:$u,created_at:$c,head:{ref:$h},labels:$l}'; }
plant() { jq -s '.' > "$T/prs.json"; }
lc() { out=$(printf '%s\n' "$1" | LAB_PRS="${2:-$T/prs.json}" LAB_NOW=$NOW python3 -I "$LC" 2>&1); r=$?; }
LAB=$'Row LR-201: x. Model: Opus 5.5, effort: medium.\nItem: none (tooling)'
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 2 "tooling: LR-177 — b" session_A 2026-11-29T01:00:00Z; pr 3 "runtime: R1.9 — product" session_C 2026-11-29T02:30:00Z; } | plant
lc "$LAB"; ok "one lab lane (two PRs, one session) and a product PR: a lab start passes" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-29T02:50:00Z; } | plant
lc "$LAB"; ok "two lab lanes running: a lab start is refused, exit 1, naming both" "$([ $r = 1 ] && grep -q '2 lab lanes already run (cap 2, P-863)' <<<"$out" && grep -q 'session_A (PR #1)' <<<"$out" && grep -q 'session_B (PR #4)' <<<"$out" && echo 1)" "exit $r: $out"
lc $'Row LR-202: y.\nItem: none (records)'; ok "... a records start is not a lab start, even on an LR row (the Item line decides)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Row T-9: a tooling row.\nItem: none (tooling)'; ok "... Item: none (tooling) naming no LR row is a lab start" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
lc $'Row FO-7ts-3: build it.\nItem: R1.4\nDone when: x; stop after 3 tries, LR-121'; ok "... a product start citing an LR rule outside brackets (LR-121's stop rule) is not a lab start, over the cap (review round 2)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Walk the journeys.\nItem: none (qa)\nDone when: journeys pass; stop after 3 tries (LR-121)'; ok "... a qa start citing LR-121 in brackets is not a lab start, over the cap (fresh review)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Build it.\nItem: R1.4'; ok "... a product start (Item: R1.4) is not a lab start" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Take LR-203.\nItem: LR-203'; ok "... an LR row on the Item line is a lab start" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
lc $'Build LR-205 checks.\nItem: none (qa)'; ok "... a brief naming an LR row with Item: none (qa) is a lab start (review round 1: no bypass by Item)" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
lc $'/lead: take over; LR-104 and LR-177 are in the hand-over.\nItem: none (lead)'; ok "... a Lead hand-over naming LR rows is not a lab start" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Row LR-204: z.'; ok "... a brief with no Item line naming Row LR-<n> is a lab start" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-28T20:00:00Z; } | plant
lc "$LAB"; ok "a lab PR not updated in 6 h is not a running lane" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" "" 2026-11-29T02:00:00Z claude/one; pr 4 "tooling: lab LR-105 — d" "" 2026-11-29T02:00:00Z claude/two; } | plant
lc "$LAB"; ok "no session link: each head branch is a lane" "$([ $r = 1 ] && grep -q 'claude/one (PR #1)' <<<"$out" && echo 1)" "exit $r: $out"
{ pr 1 "tooling: LR-191 — a" "" 2026-11-29T02:00:00Z claude/magical-euler-j6q68g-gate-read-errors; pr 2 "tooling: LR-192 — b" session_M 2026-11-29T02:00:00Z claude/magical-euler-j6q68g-held-checks
  pr 3 "pipeline: P-857 — c" "" 2026-11-29T02:00:00Z claude/busy-pasteur-8dfmjx-x; pr 4 "pipeline: A438 — d" "" 2026-11-29T02:00:00Z claude/busy-pasteur-8dfmjx-y; } | plant
lc "$LAB"; ok "one lane's PRs share its branch name (a sibling's link names it); pipeline: titles count: 2 lanes, not 4" "$([ $r = 1 ] && grep -q '^2 lab lanes' <<<"$out" && grep -q 'session_M (PR #1, PR #2)' <<<"$out" && grep -q 'claude/busy-pasteur-8dfmjx (PR #3, PR #4)' <<<"$out" && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 5 "lab register batch 26: LR-172 built" session_R 2026-11-29T02:00:00Z; pr 6 "lab: rows" session_S 2026-11-29T02:00:00Z h '[{"name":"records"}]'; } | plant
lc "$LAB"; ok "the register's records batch and a records-labelled PR are not lab lanes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; } | plant; echo 2026-11-29T02:30:00+00:00 > "$T/starts"
lc "$LAB"; ok "a lab start let through 30 min ago with no PR yet counts as a lane: refused" "$([ $r = 1 ] && grep -q 'started 2026-11-29T02:30:00+00:00 (no PR yet)' <<<"$out" && echo 1)" "exit $r: $out"
echo 2026-11-29T01:00:00+00:00 > "$T/starts"; lc "$LAB"; ok "... a start 2 h ago (over 90 min) no longer counts" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:50:00Z h '[]' 2026-11-29T02:40:00Z; } | plant; echo 2026-11-29T02:30:00+00:00 > "$T/starts"
lc "$LAB"; ok "a start whose lane has since opened its lab PR is counted once, not twice (review round 2)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
printf 'not a time\n2026-11-29T02:45:00+00:00\n' > "$T/starts"; lc "$LAB"; ok "a damaged line in the starts file is skipped; the good later start still counts" "$([ $r = 1 ] && grep -q 'started 2026-11-29T02:45:00+00:00' <<<"$out" && echo 1)" "exit $r: $out"
rm -f "$T/starts"
LAB_CAP=3 lc "$LAB"; ok "LAB_CAP=3: two lanes are under the cap" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc "$LAB" "$T/missing.json"; ok "an unreadable PR list refuses a lab start (exit 2, fails closed)" "$([ $r = 2 ] && grep -q 'could not be read' <<<"$out" && echo 1)" "exit $r: $out"
echo '{"x":1}' > "$T/obj.json"; lc "$LAB" "$T/obj.json"; ok "a PR list that is not a list refuses (exit 2)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
lc $'Build it.\nItem: R1.4' "$T/missing.json"; ok "a product start reads the open PRs too (E6): an unreadable list refuses it (fails closed)" "$([ $r = 2 ] && grep -q 'could not be read' <<<"$out" && echo 1)" "exit $r: $out"
lc $'/lead: take over.\nItem: none (lead)' "$T/missing.json"; ok "... a Lead start is never capped, even with the list unreadable" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
# E6 WIP cap (Lead 19, P-866): 12 open lane PRs refuse any start but a Lead's; drafts, records and lead/* do not count
many() { for i in $(seq 1 "$1"); do pr $((100 + i)) "runtime: R1.$i — x" "session_P$i" 2026-11-29T02:00:00Z "claude/p-$i"; done; }
{ many 12; } | plant
lc $'Build it.\nItem: R1.4'; ok "E6: 12 open lane PRs refuse a product start (WIP cap 12)" "$([ $r = 1 ] && grep -q '^12 open lane PRs, at or over the cap of 12 (E6' <<<"$out" && echo 1)" "exit $r: $out"
lc $'/lead: take over.\nItem: none (lead)'; ok "E6: ... never a Lead start" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ many 11; pr 201 "runtime: R1.9 — d" s1 2026-11-29T02:00:00Z claude/d-1 | jq '.draft=true'; pr 202 "lead: records" s2 2026-11-29T02:00:00Z lead/2026-11-29; pr 203 "lab register batch" s3 2026-11-29T02:00:00Z claude/r '[{"name":"records"}]'; } | plant
lc $'Build it.\nItem: R1.4'; ok "E6: 11 lane PRs plus a draft, a lead/* PR and a records PR: under the cap, the start passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ many 11; pr 301 "build(deps): bump x" "" 2026-11-29T02:00:00Z dependabot/npm/x | jq '.user={login:"dependabot[bot]",type:"Bot"}'
  pr 302 "merge queue" "" 2026-11-29T02:00:00Z mergify/merge-queue/abc; pr 303 "runtime: R1.3 — old" s9 2026-11-27T02:00:00Z claude/old-1
  pr 304 "fix" "" 2026-11-29T02:00:00Z fix/elsewhere; pr 305 "auto" "" 2026-11-29T02:00:00Z claude/auto-bot-x | jq '.user={login:"github-actions[bot]",type:"Bot"}'; } | plant
lc $'Build it.\nItem: R1.4'; ok "E6: a Dependabot PR, a Mergify batch, a bot on a claude/ branch, a PR not updated in 24 h and a non-claude/ branch are not lane PRs (11 counted): passes (fresh review)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
WIP_ACTIVE_H=100 lc $'Build it.\nItem: R1.4'; ok "E6: ... with a 100 h window the old claude/ PR counts too (12): refused" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
{ many 11; pr 401 "tooling: lab LR-104 — a" s41 2026-11-29T02:00:00Z claude/lab-1; pr 402 "pipeline: A455 E6 brake" s42 2026-11-29T02:00:00Z claude/lab-2; pr 403 "ship-security: x" s43 2026-11-29T02:00:00Z claude/lab-3; } | plant
lc $'Build it.\nItem: R1.4'; ok "E6 (#4299 option 1): 11 product lane PRs plus 3 lab/tooling/pipeline PRs: only product PRs count (11), the start passes" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
out=$(LAB_PRS="$T/prs.json" LAB_NOW=$NOW python3 -I "$LC" wip); r=$?; ok "E6 (#4299): lab-cap.py wip counts product lane PRs only: 11, under the cap" "$([ $r = 0 ] && grep -q '^wip   11 open lane PRs (cap 12, E6: product lane PRs' <<<"$out" && echo 1)" "exit $r: $out"
{ many 12; pr 404 "tooling: lab LR-1 — b" s44 2026-11-29T02:00:00Z claude/lab-4; } | plant
lc $'Build it.\nItem: R1.4'; ok "E6 (#4299): 12 product lane PRs still refuse a product start, a lab PR on top or not" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
{ many 11; } | plant   # back to 11 lane PRs for the wip lines below
out=$(LAB_PRS="$T/prs.json" LAB_NOW=$NOW python3 -I "$LC" wip); r=$?; ok "E6: lab-cap.py wip under the cap: one wip line, exit 0" "$([ $r = 0 ] && grep -q '^wip   11 open lane PRs (cap 12' <<<"$out" && echo 1)" "exit $r: $out"
{ many 12; } | plant; out=$(LAB_PRS="$T/prs.json" LAB_NOW=$NOW python3 -I "$LC" wip); r=$?
ok "E6: lab-cap.py wip at the cap: an ACT, exit 1 (report only)" "$([ $r = 1 ] && grep -q '^ACT   wip: 12 open lane PRs, at or over the cap of 12' <<<"$out" && echo 1)" "exit $r: $out"
out=$(LAB_PRS="$T/missing.json" python3 -I "$LC" wip); r=$?; ok "E6: lab-cap.py wip unreadable: an ACT, exit 2" "$([ $r = 2 ] && grep -q '^ACT   wip: the open PRs could not be read' <<<"$out" && echo 1)" "exit $r: $out"
ok "E6: lead-watch.sh step 2h3 prints it every check and counts its ACT" "$(grep -qF 'wipl=$(python3 -I "$TOOLS/lab-cap.py" wip 2>&1); echo "$wipl"; act=$((act + $(grep -c '"'"'^ACT'"'"' <<<"$wipl")))' "$TOOLS/lead-watch.sh" && echo 1)" "step 2h3"
mkdir -p "$T/bin"; printf '#!/bin/sh\necho "HTTP 502" >&2; exit 1\n' > "$T/bin/gh"; chmod +x "$T/bin/gh"
out=$(printf '%s\n' "$LAB" | env -u LAB_PRS PATH="$T/bin:$PATH" python3 -I "$LC" 2>&1); r=$?
ok "gh failing (no LAB_PRS): exit 2" "$([ $r = 2 ] && grep -q 'gh api failed' <<<"$out" && echo 1)" "exit $r: $out"
# The hook (planted start over the cap): lane-preflight.sh --hook denies it with Rule P-863; under the cap it passes.
export BRIEF_MAIN=HEAD; FRESH_DUP="read main $(git rev-parse --short=9 HEAD) at $(TZ=Asia/Kolkata date +%H:%M) IST;"
printf '| Row | Area | What |\n|---|---|---|\n| LR-201 | tooling (P-745) | a lab row |\n' > "$T/BACKLOG.md"; export FOCUS_BACKLOG_DIR="$T"
BRIEF=$'Row LR-201. Model: Opus 5.5, effort: medium.\nDo it yourself: gh and git.\nItem: none (tooling)\nDuplicate check: '"$FRESH_DUP"$' searched open PRs; none\nDone when: check-x.sh exits 0; stop after 3 tries'
hook() { out=$(jq -n --arg p "$BRIEF" '{tool_name:"create_session", tool_input:{prompt:$p}}' | LAB_PRS="$1" LAB_NOW=$NOW bash "$TOOLS/lane-preflight.sh" --hook); r=$?; }
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-29T02:50:00Z; } | plant
hook "$T/prs.json"; ok "hook: a planted lab start over the cap is denied (Rule P-863)" "$(jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | startswith("Rule P-863: lane start refused") and contains("2 lab lanes already run"))' <<<"$out" >/dev/null && echo 1)" "exit $r: $out"
hook "$T/missing.json"; ok "hook: an unreadable lane list denies the lab start" "$(jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | contains("could not be read"))' <<<"$out" >/dev/null && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; } | plant; rm -f "$T/starts"
hook "$T/prs.json"; ok "hook: one lab lane running: the cloud start passes (no denial at all) and is recorded" "$([ $r = 0 ] && [ -z "$out" ] && [ "$(grep -c . "$T/starts" 2>/dev/null)" = 1 ] && echo 1)" "exit $r: $out"
hook "$T/prs.json"; ok "hook: a second lab start right after it (no PR yet) is refused: two back-to-back starts cannot both pass" "$(jq -e '.hookSpecificOutput.permissionDecisionReason | contains("2 lab lanes already run")' <<<"$out" >/dev/null && [ "$(grep -c . "$T/starts")" = 1 ] && echo 1)" "exit $r: $out"
{ many 12; } | plant; rm -f "$T/starts"
hook "$T/prs.json"; ok "hook: E6: with 12 open lane PRs the lane start is denied, naming the WIP cap" "$(jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | contains("12 open lane PRs, at or over the cap of 12"))' <<<"$out" >/dev/null && echo 1)" "exit $r: $out"
finish
