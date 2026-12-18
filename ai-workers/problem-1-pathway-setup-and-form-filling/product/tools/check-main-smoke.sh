#!/usr/bin/env bash
# PIPE-MAIN-SMOKE (recovery b, 8 Dec): queue-blocked.py's main-red ACT line, on fake GitHub answers (QB_GH; no network).
#   red newest push run on main -> an ACT "main red" line (the Enforcer's C09 goes red: Lead + founder push);
#   a green run created while the red one still ran (8 Dec: #5941 beside #5900) -> still ACT (review round 1 on #6016);
#   a green run created after the red one finished -> no ACT, "not held"; none finished -> a note, not measured;
#   cancelled skipped; enforcer.sh's own C09 lines turn the ACT into a red C09 with the revert action;
#   QB_SMOKE_BRANCH reads a main-smoke/ replay branch (the dry run); pr-suites.yml's push range, fail-closed lookup and
#   the push width, always 30 (grep). Usage: bash product/tools/check-main-smoke.sh
set -u
T="$(cd "$(dirname "$0")" && pwd)"; W=$(mktemp -d); trap 'rm -rf "$W"' EXIT; pass=0; fail=0
ok() { if [ "$2" = 1 ]; then echo "PASS  $1"; pass=$((pass + 1)); else echo "FAIL  $1"; printf '%s\n' "$3" | sed 's/^/      /'; fail=$((fail + 1)); fi; }
cat > "$W/gh" <<'G'
#!/usr/bin/env bash
# fake gh: "api <path>" answers from $FX/smoke.json for pr-suites runs, empty lists and objects elsewhere
[ "$1" = api ] || { echo "o/r"; exit 0; }
case "$2" in
  *pr-suites.yml/runs*) cat "$FX/smoke.json";;
  *guards.yml/runs*) echo '{"workflow_runs":[{"id":9,"status":"completed","conclusion":"success","created_at":"2026-12-08T11:00:00Z","head_branch":"main"}]}';;
  *variables*) echo "HTTP 404: Not Found (HTTP 404)" >&2; exit 1;;
  *workflows/*/runs*) echo '{"workflow_runs":[]}';;
  *pulls\?state=open*) cat "$FX/pulls.json" 2>/dev/null || echo '[]';;
  *) echo '[]';;
esac
G
chmod +x "$W/gh"; export QB_GH="$W/gh" FX="$W" REVIEWERS="" QB_LEAD_LOGINS=x
run() { python3 -I "$T/queue-blocked.py" --repo o/r --now 2026-12-08T12:00:00Z 2>&1; }
# r id conclusion created branch sha url [updated]: updated defaults to created
r() { printf '{"id":%s,"status":"completed","conclusion":"%s","created_at":"%s","updated_at":"%s","head_branch":"%s","head_sha":"%s","html_url":"u%s"}' "$1" "$2" "$3" "${7:-$3}" "$4" "$5" "$6"; }
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main 07e5123b104b5878 1)]}" > "$W/smoke.json"
o=$(run); ok "red newest push run on main: one ACT main red line, first" "$(head -1 <<<"$o" | grep -q '^ACT   main red: pr-suites on main 07e5123b104b failed (run 1' && echo 1)" "$o"
ok "red main: the summary line says held, not 'not held' (C09 never passes)" "$(grep -q '^checks queue held by checks (main red' <<<"$o" && ! grep -q 'not held' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main aaa 1),$(r 2 success 2026-12-08T11:00:00Z main bbbbbbbbbbbbbb 2)]}" > "$W/smoke.json"
o=$(run); ok "green after red: no ACT, not held, guards wording kept" "$(! grep -q '^ACT' <<<"$o" && grep -q "^checks main's guards green, no failed .*not held" <<<"$o" && grep -q 'main smoke: pr-suites on main bbbbbbbbbbbb success' <<<"$o" && echo 1)" "$o"
# 8 Dec: #5900 pushed 04:30Z, its run red at 04:51Z; #5941 pushed 04:40Z, a quick run green at 04:41Z
echo "{\"workflow_runs\":[$(r 59 failure 2026-12-08T04:30:30Z main 07e5123b104b 59 2026-12-08T04:51:00Z),$(r 60 success 2026-12-08T04:40:30Z main 0946a936aaaa 60 2026-12-08T04:41:30Z)]}" > "$W/smoke.json"
o=$(run); ok "#5900/#5941 order: a green run started while the red one ran does not clear it" "$(grep -q '^ACT   main red: pr-suites on main 07e5123b104b failed (run 59' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 59 failure 2026-12-08T04:30:30Z main 07e5123b104b 59 2026-12-08T04:51:00Z),$(r 60 success 2026-12-08T04:40:30Z main 0946a936aaaa 60 2026-12-08T04:41:30Z),$(r 61 success 2026-12-08T05:10:00Z main 0dd076ac3a97 61 2026-12-08T05:40:00Z)]}" > "$W/smoke.json"
o=$(run); ok "a green run started after the red one finished clears it" "$(! grep -q '^ACT' <<<"$o" && grep -q 'main smoke: pr-suites on main 0dd076ac3a97 success' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main aaa 1),$(r 2 cancelled 2026-12-08T11:00:00Z main bbb 2)]}" > "$W/smoke.json"
o=$(run); ok "a cancelled newer run does not hide the red" "$(grep -q '^ACT   main red' <<<"$o" && echo 1)" "$o"
echo '{"workflow_runs":[]}' > "$W/smoke.json"
o=$(run); ok "no finished run: a note, not measured, no ACT" "$(grep -q '^main smoke: no finished' <<<"$o" && ! grep -q '^ACT' <<<"$o" && echo 1)" "$o"
echo "{\"workflow_runs\":[$(r 3 failure 2026-12-08T05:00:00Z main-smoke/replay-5900 ccc 3)]}" > "$W/smoke.json"
o=$(run); ok "a replay branch's run is not main's (head_branch must match)" "$(! grep -q '^ACT' <<<"$o" && echo 1)" "$o"
o=$(QB_SMOKE_BRANCH=main-smoke/replay-5900 run); ok "QB_SMOKE_BRANCH (dry run) reads the replay branch: ACT" "$(grep -q '^ACT   main red: pr-suites on main-smoke/replay-5900' <<<"$o" && echo 1)" "$o"
# enforcer.sh's own C09 lines (extracted, not copied) on a main-red answer and on a check-only ACT
echo "{\"workflow_runs\":[$(r 1 failure 2026-12-08T05:00:00Z main 07e5123b104b5878 1)]}" > "$W/smoke.json"
E="$T/../../../../.claude/skills/enforcer/enforcer.sh"
c09=$(sed -n '/^# C09 /,/^# C10 /p' "$E" | grep -vE '^# C10 ')
c09run() { qb=$1; red() { echo "RED $1 $2: $3"; }; pass() { echo "PASS $1 $2: $3"; }; fail() { echo "FAIL $1 $2: $3"; }; python3() { printf '%s\n' "$qb"; }; T=.; eval "$c09"; }
o=$(c09run "$(run)"); ok "enforcer.sh C09: main red -> red C09 with the revert action" "$(grep -q '^RED C09 queue-held: main red: pr-suites on main 07e5123b104b .*-> Lead: open a plain git revert of the merge that broke main now$' <<<"$o" && echo 1)" "$o"
# MAIN-GREEN-3 revert first: an open claude/main-green-revert-* PR is named, and C09 asks for its review, not a revert
echo '[{"number":66,"created_at":"2026-12-07T09:00:00Z","head":{"ref":"claude/main-green-revert-0aa0aa0aa0aa","sha":"z"}}]' > "$W/pulls.json"
o=$(run); ok "an older revert PR left open does not stand for today's red: the ACT line still asks for a revert" "$(head -1 <<<"$o" | grep -q '^ACT   main red: .*: open a plain git revert' && ! grep -q '#66' <<<"$o" && echo 1)" "$o"
echo '[{"number":66,"created_at":"2026-12-07T09:00:00Z","head":{"ref":"claude/main-green-revert-0aa0aa0aa0aa","sha":"z"}},{"number":77,"created_at":"2026-12-08T05:20:00Z","head":{"ref":"claude/main-green-revert-07e5123b104b","sha":"x"}},{"number":5,"created_at":"2026-12-08T05:30:00Z","head":{"ref":"claude/other","sha":"y"}}]' > "$W/pulls.json"
o=$(run); ok "main red with main-revert.yml's PR open: the ACT line names revert PR #77" "$(head -1 <<<"$o" | grep -q '^ACT   main red: pr-suites on main 07e5123b104b failed .*: revert PR #77 is open (claude/main-green-revert-07e5123b104b, urgent)' && echo 1)" "$o"
o=$(c09run "$(run)"); ok "enforcer.sh C09: points at the revert PR instead of asking the Lead" "$(grep -q '^RED C09 queue-held: main red: .*revert PR #77 is open.*-> reviewer: approve the revert PR.s head (it merges on its checks)$' <<<"$o" && echo 1)" "$o"
rm -f "$W/pulls.json"
o=$(c09run "ACT   queue blocked by checks: #1 (x) is a check-only fix"); ok "enforcer.sh C09: a check-only ACT keeps its own action" "$(grep -q '^RED C09 .*-> Lead: read and merge the check-only fix$' <<<"$o" && echo 1)" "$o"
o=$(c09run "checks main's guards green, no failed merge batch or dequeue in 2 h: the queue is not held by checks"); ok "enforcer.sh C09: not held -> PASS" "$(grep -q '^PASS C09' <<<"$o" && echo 1)" "$o"
printf 'nope' > "$W/smoke.json"
o=$(run); ok "unreadable runs: a warn line, never a silent pass" "$(grep -q 'main smoke runs unreadable' <<<"$o" && ! grep -q 'not held' <<<"$o" && echo 1)" "$o"
# pr-suites.yml's push wiring (review round 3 on #6016): grep checks, as check-full-suites-when.sh does for its lines
Y="$T/../../../../.github/workflows/pr-suites.yml"
ok "pr-suites.yml: a push range starts at main's last green smoke, then before, then ^1" "$(grep -q 'if anc "$green"; then main=$green; elif anc "$BEFORE"; then main=$BEFORE; else main=$(git rev-parse "$HEAD_SHA^1")' "$Y" && grep -q 'event=push&status=success' "$Y" && echo 1)" ""
ok "pr-suites.yml: an unreadable last-green lookup is red (verdict fail), never a narrower range" "$(grep 'last green smoke unreadable' "$Y" | grep -q 'echo verdict=fail' && echo 1)" ""
ok "pr-suites.yml: a push run takes the full width, 30, never 3 (PIPE-MAIN-WIDTH-LATCH)" "$(grep -q "max-parallel: \"\${{ github.event_name == 'push' \&\& fromJSON(needs.plan.outputs.width || '30') || (" "$Y" && grep -qx '            width=30' "$Y" && ! grep -q 'width=3;' "$Y" && ! grep -q 'status=completed&per_page=30&branch=$GITHUB_REF_NAME' "$Y" && grep -q 'width: \${{ steps.p.outputs.width }}' "$Y" && grep -q 'verdict=%s\\nwidth=%s' "$Y" && echo 1)" ""
echo "$pass passed, $fail failed"; [ "$fail" = 0 ]
