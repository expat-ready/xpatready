#!/usr/bin/env bash
# Test of lead-blockers.py and its lead-watch.sh step (L-PIPE8 P6): a pass and a fail case for each part.
#   (a) a lane in need_input idle 31 min is one RED line, idle 25 min or ended is none;
#   (b) a PR whose branch's .approve file is "Reviewer: Approve <older sha>" is RED; a .approve that is not one exact line,
#       a line only in pr-comments.md, or one naming the head's parent from a staging-only commit is not (P-964, reviewer-gate.py);
#   (c) ENF-943: CURRENT-LEAD.md's id matches the one "▶ CURRENT Lead" session: none; another id, two CURRENT Leads, no
#       CURRENT Lead: RED; unreadable titles: a warn, never a pass and never a RED.
#       Mixed id kinds (local_ against cse_/session_): the title's "Lead <n>" decides: same number none, another RED.
# Then lead-watch.sh runs it with the saved app view, the open PRs and CURRENT-LEAD.md and counts its ACT lines.
#   bash product/tools/check-lead-blockers.sh      exit 0 when every case passes. US$0, no network.
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/lb.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT
R=ai-workers/problem-1-pathway-setup-and-form-filling/product
LB() { python3 -I "$TOOLS/lead-blockers.py" --repo "$G" --current "$T/cur.md" "$@" 2>&1; }
printf '# Current Lead\n\ncurrent_lead: local_e34e2839-977a Lead 56 · 8 Dec\n' > "$T/cur.md"
view() {  # view <file> <json lanes>
  printf '{"saved_at": "2026-12-08T03:00:00+00:00", "summary": "", "unreadable": false, "lanes": %s}\n' "$2" > "$1"; }
LEAD='{"title": "▶ CURRENT Lead 56 · Opus", "where": "mac", "state": "idle", "waits_for": "", "idle_min": 3, "session_id": "local_e34e2839-977a"}'

# a throwaway repository: two PR branches with staged review files
G="$T/repo"; mkdir -p "$G" && cd "$G" && git init -q -b main && git config user.email t@t && git config user.name t
echo x > a && git add -A && git commit -qm main
git checkout -q -b claude/one; echo 1 > a; git commit -qam one; s1=$(git rev-parse HEAD)
mkdir -p "$R/qa/reviews"; printf 'Reviewer: Approve %s\n' "$s1" > "$R/qa/reviews/claude-one.approve"
echo 1b > a; git add -A && git commit -qm "stage the Approve and change code"; h1=$(git rev-parse HEAD)   # P-964: staged together with other changes
git checkout -q -b claude/five main; echo 5 > a; git commit -qam five; s5=$(git rev-parse HEAD)
mkdir -p "$R/qa/reviews"; printf 'Reviewer: Approve %s\n' "$s5" > "$R/qa/reviews/claude-five.approve"; printf 'Round 1: approved.\n' > "$R/qa/reviews/claude-five.pr-comments.md"
git add -A && git commit -qm "records: stage the Approve"; h5=$(git rev-parse HEAD)   # P-964: names the parent, stages only the file
git checkout -q -b claude/two main; mkdir -p "$R/qa/reviews"; printf 'Reviewer: Approve 1111111111111111111111111111111111111111\nReviewer: Changes 2222222222222222222222222222222222222222\n' > "$R/qa/reviews/claude-two.approve"
git add -A && git commit -qm two; h2=$(git rev-parse HEAD)
git checkout -q -b claude/four main; mkdir -p "$R/qa/reviews"; printf 'Reviewer: Approve 3333333333333333333333333333333333333333\n' > "$R/qa/reviews/claude-four.pr-comments.md"   # only in the prose file: the gate does not read it
git add -A && git commit -qm four; h4=$(git rev-parse HEAD)
git checkout -q -b claude/three main; echo 3 > a; git commit -qam three; h3=$(git rev-parse HEAD)
mkdir -p "$R/qa/reviews"; printf 'Reviewer: Approve %s\n' "$h3" > "$T/three.md"   # the Approve given in the box answer: never committed
git checkout -q main
printf '[{"number": 1, "head": {"ref": "claude/one", "sha": "%s"}}, {"number": 2, "head": {"ref": "claude/two", "sha": "%s"}}, {"number": 3, "head": {"ref": "claude/three", "sha": "%s"}}, {"number": 4, "head": {"ref": "claude/four", "sha": "%s"}}, {"number": 5, "head": {"ref": "claude/five", "sha": "%s"}}]\n' "$h1" "$h2" "$h3" "$h4" "$h5" > "$T/pulls.json"

# (a)
view "$T/v1.json" "[$LEAD, {\"title\": \"runtime lane L-X\", \"where\": \"cloud\", \"state\": \"need_input\", \"waits_for\": \"Lead\", \"idle_min\": 31, \"session_id\": \"session_01abc\"}]"
out=$(LB --view "$T/v1.json" --pulls "$T/pulls.json"); r=$?
ok "(a) fail: a lane in need_input idle 31 min is one RED line" "$(grep -q '^ACT   RED lane blocked on the Lead 31 min (over 30): runtime lane L-X .*session_01abc' <<< "$out" && echo 1)" "$out"
view "$T/v2.json" "[$LEAD, {\"title\": \"runtime lane L-X\", \"where\": \"cloud\", \"state\": \"need_input\", \"waits_for\": \"Lead\", \"idle_min\": 25}, {\"title\": \"old lane (ended)\", \"where\": \"cloud\", \"state\": \"need_input\", \"waits_for\": \"\", \"idle_min\": 300}, {\"title\": \"busy\", \"where\": \"cloud\", \"state\": \"running\", \"waits_for\": \"\", \"idle_min\": 90}]"
out=$(LB --view "$T/v2.json" --pulls "$T/pulls.json"); r=$?
ok "(a) pass: idle 25 min, an ended lane and a running lane are no RED line" "$(! grep -q 'lane blocked on the Lead' <<< "$out" && echo 1)" "$out"

# (b)
ok "(b) fail: #1 staged an Approve of the commit before its head, in a commit that changes code too: RED, naming both" "$(grep -q "^ACT   RED #1 staged \"Reviewer: Approve ${s1:0:12}\" is not its head ${h1:0:12}" <<< "$out" && echo 1)" "$out"
ok "(b) pass: #2's .approve is not one exact line, #3 stages nothing, #4 has its line only in pr-comments.md (not read), #5 names its parent from a commit that stages only the review files (P-964): no RED for them" "$(! grep -qE '^ACT   RED #(2|3|4|5) ' <<< "$out" && grep -q 'staged Approve(s) not the head (of 3 PR(s) with a .approve file)' <<< "$out" && echo 1)" "$out"
ok "exit = the number of ACT lines (here 1 staged Approve)" "$([ "$r" = "$(grep -c '^ACT' <<< "$out")" ] && [ "$r" = 1 ] && echo 1)" "exit $r: $out"
out=$(LB --view "$T/v2.json"); r=$?
ok "(b) the open PRs not read: a warn, no RED" "$(grep -q '^warn  (b) staged Approves: the open PRs were not read' <<< "$out" && [ $r = 0 ] && echo 1)" "exit $r: $out"

# (c)
ok "(c) pass: CURRENT-LEAD.md's id is the one \"▶ CURRENT Lead\" session" "$(grep -q 'ENF-943 ok' <<< "$out" && echo 1)" "$out"
view "$T/v3.json" '[{"title": "▶ CURRENT Lead 57 · Opus", "where": "mac", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "local_ffff0000"}]'
out=$(LB --view "$T/v3.json"); r=$?
ok "(c) fail: the CURRENT Lead session is another id: RED" "$(grep -q '^ACT   RED ENF-943: CURRENT-LEAD.md names Lead 56 .* is ffff0000' <<< "$out" && [ $r = 1 ] && echo 1)" "exit $r: $out"
view "$T/v4.json" "[$LEAD, {\"title\": \"▶ CURRENT Lead 55 · Opus\", \"where\": \"mac\", \"state\": \"idle\", \"waits_for\": \"\", \"idle_min\": 50, \"session_id\": \"local_280efc97\"}]"
out=$(LB --view "$T/v4.json"); r=$?
ok "(c) fail: two sessions carry \"▶ CURRENT Lead\": RED" "$(grep -q '^ACT   RED ENF-943: 2 sessions carry "▶ CURRENT lead"' <<< "$out" && echo 1)" "exit $r: $out"
view "$T/v5.json" '[{"title": "Lead 56 · Opus", "where": "mac", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "local_e34e2839-977a"}]'
out=$(LB --view "$T/v5.json"); r=$?
ok "(c) fail: no session titled \"▶ CURRENT Lead\": RED" "$(grep -q '^ACT   RED ENF-943: no session is titled "▶ CURRENT Lead"' <<< "$out" && echo 1)" "exit $r: $out"
# ENF-943 mixed ids (SETUP-DRIFT-ENF943): CURRENT-LEAD.md holds the desktop app's local_ id, the view the claude.ai cse_ id
view "$T/v7.json" '[{"title": "▶ CURRENT Lead 56 · Opus", "where": "cloud", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "cse_018BSQJrEPso8Fyq3Xudj7H5"}]'
out=$(LB --view "$T/v7.json"); r=$?
ok "(c) pass: mixed ids (local_ in CURRENT-LEAD.md, cse_ in the view), the title names the same Lead 56: no RED" "$(grep -q 'ENF-943 ok' <<< "$out" && ! grep -q '^ACT' <<< "$out" && [ $r = 0 ] && echo 1)" "exit $r: $out"
view "$T/v8.json" '[{"title": "▶ CURRENT Lead 57 · Opus", "where": "cloud", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "session_018BSQJrEPso8Fyq3Xudj7H5"}]'
out=$(LB --view "$T/v8.json"); r=$?
ok "(c) fail: mixed ids, the title names another Lead (57): RED" "$(grep -q '^ACT   RED ENF-943: CURRENT-LEAD.md names Lead 56 .* but the session titled "▶ CURRENT Lead 57' <<< "$out" && [ $r = 1 ] && echo 1)" "exit $r: $out"
view "$T/v9.json" '[{"title": "▶ CURRENT Lead 56 · Opus", "where": "cloud", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "cse_018BSQJrEPso8Fyq3Xudj7H5"}, {"title": "▶ CURRENT Lead 56 · Opus", "where": "mac", "state": "idle", "waits_for": "", "idle_min": 1, "session_id": "local_ffff0000"}]'
out=$(LB --view "$T/v9.json"); r=$?
ok "(c) fail: mixed ids do not hide two CURRENT Leads: RED" "$(grep -q '^ACT   RED ENF-943: 2 sessions carry "▶ CURRENT lead"' <<< "$out" && echo 1)" "exit $r: $out"
printf 'local_e34e2839-977a\t▶ CURRENT Lead 56 · Opus\nlocal_3fa768b1\t▶ CURRENT Founder desk 5\nlocal_d4c43f33\t▶ CURRENT Founder desk 4\n' > "$T/sessions.tsv"
out=$(LB --view "$T/v5.json" --sessions "$T/sessions.tsv"); r=$?
ok "(c) the saved list_sessions titles count: the Lead matches, two CURRENT Founder desks are RED" "$(grep -q '^ACT   RED ENF-943: 2 sessions carry "▶ CURRENT founder desk"' <<< "$out" && ! grep -q 'no session is titled' <<< "$out" && [ $r = 1 ] && echo 1)" "exit $r: $out"
printf '{"saved_at": "x", "unreadable": true, "lanes": []}\n' > "$T/v6.json"
out=$(LB --view "$T/v6.json"); r=$?
ok "(c) unreadable titles (app view UNREADABLE, no list): warn, no RED, exit 0" "$(grep -q '^warn  (c) ENF-943: no session titles readable' <<< "$out" && grep -q '^warn  (a)' <<< "$out" && [ $r = 0 ] && echo 1)" "exit $r: $out"
printf 'no lead line\n' > "$T/cur.md"; out=$(LB --view "$T/v1.json"); r=$?
ok "(c) a CURRENT-LEAD.md without its line: RED" "$(grep -q '^ACT   RED ENF-943: CURRENT-LEAD.md has no' <<< "$out" && echo 1)" "exit $r: $out"
out=$(python3 -I "$TOOLS/lead-blockers.py" --current "$ROOTD/$R/CURRENT-LEAD.md" 2>&1); r=$?
ok "the real CURRENT-LEAD.md has a readable current_lead line (no view: warns only)" "$([ $r = 0 ] && ! grep -q 'has no "current_lead' <<< "$out" && echo 1)" "exit $r: $out"

# the wiring in lead-watch.sh
W="$TOOLS/lead-watch.sh"
step=$(grep -n 'lead-blockers.py' "$W" | head -1)
ok "lead-watch.sh runs lead-blockers.py with the app view, the open PRs, CURRENT-LEAD.md and the saved session list, and counts its ACT lines" "$(grep -q 'lb=$(python3 -I "$TOOLS/lead-blockers.py" --view "${APP_VIEW_JSON:-$TOOLS/../state/app-view-latest.json}" --pulls "$STATE_DIR/open-pulls.json" --current "$TOOLS/../CURRENT-LEAD.md" --sessions "${LEAD_SESSIONS_TSV:-$STATE_DIR/sessions.tsv}" --repo "$ROOT" 2>&1)' "$W" && grep -q 'act=$((act + $(grep -c .^ACT. <<<"$lb")))' "$W" && echo 1)" "$step"
ok "... after open-pulls.json is fetched (step 13a)" "$(a=$(grep -n 'open-pulls.json" 2>/dev/null' "$W" | head -1 | cut -d: -f1); b=$(grep -n 'lead-blockers.py' "$W" | head -1 | cut -d: -f1); [ -n "$a" ] && [ -n "$b" ] && [ "$b" -gt "$a" ] && echo 1)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
