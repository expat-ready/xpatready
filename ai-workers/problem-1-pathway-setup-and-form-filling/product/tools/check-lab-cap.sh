#!/usr/bin/env bash
# Test of the lab cap (P-863, founder A461): lab-cap.py refuses a lab start (Item: none (tooling) or an LR row) while 2
# lab lanes run (one lane per session, an open lab PR updated in 6 h), and refuses when the open PRs cannot be read;
# lane-preflight.sh --hook denies a planted start over the cap. Planted PR lists; no network, US$0.
#   bash product/tools/check-lab-cap.sh
set -u
. "$(dirname "$0")/guard-test-lib.sh"
T=$(mktemp -d "${TMPDIR:-/tmp}/labcap.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T" "$SWITCH_DIR"' EXIT
LC="$TOOLS/lab-cap.py"; NOW=2026-11-29T03:00:00+00:00
pr() { jq -n --argjson n "$1" --arg t "$2" --arg s "$3" --arg u "$4" --arg h "${5:-claude/x-$1}" \
  '{number:$n,title:$t,body:(if $s == "" then "no link" else "https://claude.ai/code/\($s)" end),updated_at:$u,head:{ref:$h}}'; }
plant() { jq -s '.' > "$T/prs.json"; }
lc() { out=$(printf '%s\n' "$1" | LAB_PRS="${2:-$T/prs.json}" LAB_NOW=$NOW python3 -I "$LC" 2>&1); r=$?; }
LAB=$'Row LR-201: x. Model: Opus 5.5, effort: medium.\nItem: none (tooling)'
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 2 "tooling: LR-177 — b" session_A 2026-11-29T01:00:00Z; pr 3 "runtime: R1.9 — product" session_C 2026-11-29T02:30:00Z; } | plant
lc "$LAB"; ok "one lab lane (two PRs, one session) and a product PR: a lab start passes" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-29T02:50:00Z; } | plant
lc "$LAB"; ok "two lab lanes running: a lab start is refused, exit 1, naming both" "$([ $r = 1 ] && grep -q '2 lab lanes already run (cap 2, P-863)' <<<"$out" && grep -q 'session_A (PR #1)' <<<"$out" && grep -q 'session_B (PR #4)' <<<"$out" && echo 1)" "exit $r: $out"
lc $'Row LR-202: y.\nItem: none (records)'; ok "... a records start is not a lab start, even on an LR row (the Item line decides)" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Build it.\nItem: R1.4'; ok "... a product start (Item: R1.4) is not a lab start" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc $'Take LR-203.\nItem: LR-203'; ok "... an LR row on the Item line is a lab start" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
lc $'Row LR-204: z.'; ok "... a brief with no Item line naming Row LR-<n> is a lab start" "$([ $r = 1 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-28T20:00:00Z; } | plant
lc "$LAB"; ok "a lab PR not updated in 6 h is not a running lane" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" "" 2026-11-29T02:00:00Z claude/one; pr 4 "tooling: lab LR-105 — d" "" 2026-11-29T02:00:00Z claude/two; } | plant
lc "$LAB"; ok "no session link: each head branch is a lane" "$([ $r = 1 ] && grep -q 'claude/one (PR #1)' <<<"$out" && echo 1)" "exit $r: $out"
LAB_CAP=3 lc "$LAB"; ok "LAB_CAP=3: two lanes are under the cap" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
lc "$LAB" "$T/missing.json"; ok "an unreadable PR list refuses a lab start (exit 2, fails closed)" "$([ $r = 2 ] && grep -q 'could not be read' <<<"$out" && echo 1)" "exit $r: $out"
echo '{"x":1}' > "$T/obj.json"; lc "$LAB" "$T/obj.json"; ok "a PR list that is not a list refuses (exit 2)" "$([ $r = 2 ] && echo 1)" "exit $r: $out"
lc $'Build it.\nItem: R1.4' "$T/missing.json"; ok "a product start reads nothing, so an unreadable list does not refuse it" "$([ $r = 0 ] && echo 1)" "exit $r: $out"
mkdir -p "$T/bin"; printf '#!/bin/sh\necho "HTTP 502" >&2; exit 1\n' > "$T/bin/gh"; chmod +x "$T/bin/gh"
out=$(printf '%s\n' "$LAB" | env -u LAB_PRS PATH="$T/bin:$PATH" python3 -I "$LC" 2>&1); r=$?
ok "gh failing (no LAB_PRS): exit 2" "$([ $r = 2 ] && grep -q 'gh api failed' <<<"$out" && echo 1)" "exit $r: $out"
# The hook (planted start over the cap): lane-preflight.sh --hook denies it with Rule P-863; under the cap it passes.
export BRIEF_MAIN=HEAD; FRESH_DUP="read main $(git rev-parse --short=9 HEAD) at $(TZ=Asia/Kolkata date +%H:%M) IST;"
printf '| Row | Area | What |\n|---|---|---|\n| LR-201 | tooling (P-745) | a lab row |\n' > "$T/BACKLOG.md"; export FOCUS_BACKLOG_DIR="$T"
BRIEF=$'Row LR-201. Model: Opus 5.5, effort: medium.\nDo it yourself: gh and git.\nItem: none (tooling)\nDuplicate check: '"$FRESH_DUP"$' searched open PRs; none\nDone when: check-x.sh exits 0; stop after 3 tries'
hook() { out=$(jq -n --arg p "$BRIEF" '{tool_name:"create_session", tool_input:{prompt:$p}}' | LAB_PRS="$1" LAB_NOW=$NOW bash "$TOOLS/lane-preflight.sh" --hook); r=$?; }
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; pr 4 "pipeline: lab A11 — c" session_B 2026-11-29T02:50:00Z; } | plant
hook "$T/prs.json"; ok "hook: a planted lab start over the cap is denied (Rule P-863)" "$(jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | startswith("Rule P-863: lab lane start refused: 2 lab lanes"))' <<<"$out" >/dev/null && echo 1)" "exit $r: $out"
hook "$T/missing.json"; ok "hook: an unreadable lane list denies the lab start" "$(jq -e '.hookSpecificOutput.permissionDecision == "deny" and (.hookSpecificOutput.permissionDecisionReason | contains("could not be read"))' <<<"$out" >/dev/null && echo 1)" "exit $r: $out"
{ pr 1 "tooling: lab LR-104 — a" session_A 2026-11-29T02:00:00Z; } | plant
hook "$T/prs.json"; ok "hook: one lab lane running: the cloud start passes (no denial at all)" "$([ $r = 0 ] && [ -z "$out" ] && echo 1)" "exit $r: $out"
finish
