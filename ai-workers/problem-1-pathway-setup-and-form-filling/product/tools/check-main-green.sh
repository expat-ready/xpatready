#!/usr/bin/env bash
# Test of MAIN-GREEN-3 (P-1099): main-green.py's rules (its --self-test: a main-only red does not block, a new red blocks,
# an expired quarantine blocks, a never-relaxed suite red on main still blocks, ...), the never-relaxed list (risk-suites.tsv
# holds the four classes), the workflows' wiring, and main-revert.sh on a simulated red push: a scratch git remote and a
# fake gh (no network) -> exactly one revert PR, labelled urgent, whose branch is a plain revert of the one merge; a second
# run opens none; a red already on main opens none. US$0.
#   bash product/tools/check-main-green.sh     exit 0 when every case passes
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"; ROOTD="$(cd "$TOOLS/../../../.." && pwd)"
pass=0; fail=0
ok() { if [ "$2" = 1 ]; then pass=$((pass + 1)); echo "PASS  $1"; else fail=$((fail + 1)); echo "FAIL  $1 — ${3:-}"; fi; }
T=$(mktemp -d "${TMPDIR:-/tmp}/cmg.XXXXXXXX") && [ -d "$T" ] || { echo "no temp dir: nothing was checked"; exit 2; }; trap 'rm -rf "$T"' EXIT

out=$(python3 -I "$TOOLS/main-green.py" --self-test 2>&1); r=$?
ok "main-green.py --self-test (20 rules)" "$([ $r = 0 ] && [ "$(grep -c '^ok      ' <<<"$out")" -ge 20 ] && echo 1)" "$(grep FAILED <<<"$out")"
cls=$(grep -vE '^(#|$)' "$TOOLS/risk-suites.tsv" | cut -f1 | sort -u | xargs)
ok "never relaxed: risk-suites.tsv holds money, sign-in (two-step), permissions (tenant) and migrations" "$([ "$cls" = "migration money tenant two-step" ] && echo 1)" "$cls"
rx=$(python3 -I - "$TOOLS/risk-suites.tsv" <<'EOF'
import re, sys
rows = [l.rstrip("\n").split("\t") for l in open(sys.argv[1]) if l.strip() and not l.startswith("#")]
s = "ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/"
want = {"money": s + "api/src/client-money/x.ts", "two-step": s + "api/src/platform/identity/session/x.ts",
        "tenant": s + "api/src/platform/firm-scope.ts", "migration": s + "prisma/migrations/20261218000000_x/migration.sql"}
print(" ".join(sorted(k for k, f in want.items() if any(r[0] == k and re.search(r[1], f, re.I) for r in rows))))
EOF
)
ok "never relaxed: a money, sign-in, permissions and migration path each hits its line" "$([ "$rx" = "migration money tenant two-step" ] && echo 1)" "$rx"
W="$ROOTD/.github/workflows"
ok "pr-suites.yml: each part uploads its rows; the verdict judges a PR's red parts, never a push's" \
  "$(grep -q 'name: pr-suites-rows-\${{ matrix.shard }}' "$W/pr-suites.yml" && grep -q 'GITHUB_EVENT_NAME" != push ] && \[ "\$PLAN \$VERDICT \$PARTS" = "success run failure" \]' "$W/pr-suites.yml" && echo 1)"
ok "pr-suites.yml: no suite is skipped by pr-suites-quarantine.txt any more" "$(grep -q 'SUITES_QUARANTINE_AUTO=' "$W/pr-suites.yml" || echo 1)"
ok "main-revert.yml: main's copy on a red push run of main, the App opens, no auto-merge" \
  "$(grep -q 'workflows: \[pr-suites\]' "$W/main-revert.yml" && grep -q "conclusion == 'failure'" "$W/main-revert.yml" && grep -q 'permission-pull-requests: write' "$W/main-revert.yml" && ! grep -qiE 'auto_merge|merge --|pulls/.*/merge' "$W/main-revert.yml" "$TOOLS/main-revert.sh" && echo 1)"

# --- a simulated red push: origin with main = c0 (green run 1) -> M1 (merge, changes b.txt; picks check_b.ts) -> red run 2
G="$T/git"; mkdir -p "$G"; git init -q --bare "$G/origin.git"
git clone -q "$G/origin.git" "$G/w" 2>/dev/null; cd "$G/w" || exit 2
gc() { git -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }
gc checkout -q -b main; echo a > a.txt; echo b > b.txt; git add .; gc commit -q -m c0; c0=$(git rev-parse HEAD)
gc checkout -q -b feat; echo b2 > b.txt; gc commit -q -am "feat: change b"; gc checkout -q main
gc merge -q --no-ff feat -m "Merge pull request #9 from o/feat"; m1=$(git rev-parse HEAD)
git push -q origin main 2>/dev/null; git fetch -q origin
mkrows() { mkdir -p "$1/pr-suites-rows-1"; echo "setup=success suites=$2" > "$1/pr-suites-rows-1/status.txt"
  { echo '| Suite | Result | Time | Last line |'; echo '|---|---|---|---|'; shift 2; for x in "$@"; do echo "| ${x%%=*} | ${x#*=} | 1 s | x |"; done; } > "$1/pr-suites-rows-1/suites.md"; }
A="$T/art"; mkrows "$A/1" success check_b.ts=PASS check_a.ts=PASS; mkrows "$A/2" failure check_b.ts=FAIL check_a.ts=PASS
cat > "$T/gh" <<EOF
#!/usr/bin/env bash
# fake gh: runs 1 (green, c0) and 2 (red, M1); records every write
echo "\$*" >> "$T/gh.log"
case "\$1 \$2" in
  "run download") src="$A/\$3"; [ -d "\$src" ] || exit 1; d=""; while [ \$# -gt 0 ]; do [ "\$1" = -D ] && d=\$2; shift; done; mkdir -p "\$d"; cp -r "\$src"/. "\$d"/;;
  "api repos/o/r/actions/runs/2") q=""; while [ \$# -gt 0 ]; do [ "\$1" = --jq ] && q=\$2; shift; done; jq -r "\$q" "$T/run2.json";;
  "api repos/o/r/actions/workflows/pr-suites.yml/runs?event=push&branch=main&status=completed&per_page=30")
    echo '[{"id":1,"created_at":"2026-12-18T01:00:00Z","conclusion":"success","head_sha":"$c0"}]';;
  "api repos/o/r/actions/workflows/pr-suites.yml/runs?event=push&branch=main&per_page=30")   # after the grace (P-1116)
    q=""; while [ \$# -gt 0 ]; do [ "\$1" = --jq ] && q=\$2; shift; done
    jq "{workflow_runs: .}" "$T/newer.json" | jq "\$q";;
  "api repos/o/r/issues/9/comments") echo "\$*" >> "$T/comment.log";;
  "api repos/o/r/pulls?state=open&head=o:"*) echo 0;;
  "api repos/o/r/pulls") echo 41; echo "\$*" >> "$T/pr.log"; echo opened >> "$T/pr.count";;
  "api repos/o/r/issues/41/labels") echo "\$*" >> "$T/label.log";;
  *) echo "fake gh: unexpected \$*" >&2; exit 1;;
esac
EOF
chmod +x "$T/gh"
cat > "$T/pick" <<'EOF'
#!/usr/bin/env bash
# fake pick: a change to b.txt picks check_b.ts
git diff --name-only "$1" | grep -q '^b.txt$' && echo check_b.ts; echo check_smoke.ts
EOF
chmod +x "$T/pick"
RUN2='{"id":2,"created_at":"2026-12-18T02:00:00Z","updated_at":"2026-12-18T02:00:00Z","status":"completed","conclusion":"failure","run_attempt":1}'
echo "$RUN2" > "$T/run2.json"   # the red run itself, as it reads after the grace (a re-run keeps its id)
echo '[]' > "$T/newer.json"   # main's push runs after the red one (none: still red after the grace)
RED_END=$(date -u -d 2026-12-18T02:00:00Z +%s)   # the fake red run ends 02:00 UTC; MR_NOW is the clock, MR_SLEEP=true
run() { RED_RUN=$1 RED_SHA=$2 REPO=o/r MR_GH="$T/gh" MR_PICK="$T/pick" MR_NO_PUSH_AUTH=1 MR_NOW="${NOW:-$RED_END}" MR_SLEEP=true GITHUB_STEP_SUMMARY=/dev/stdout bash "$TOOLS/main-revert.sh" 2>&1; }
o=$(run 2 "$m1"); r=$?
br=claude/main-green-revert-${m1:0:12}
ok "a simulated red push opens one revert PR, labelled urgent" "$([ $r = 0 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && grep -q "head=$br" "$T/pr.log" && grep -q 'title=Revert "Merge pull request #9' "$T/pr.log" && grep -q 'labels\[\]=urgent' "$T/label.log" && echo 1)" "exit $r: $o"
ok "P-1116: red for 30+ min (no newer run) -> it waited the 30-min grace first, then opened the PR" "$(grep -q 'grace: waiting 30 min, to 02:30 UTC' <<<"$o" && grep -q 'still red after the grace: no newer' <<<"$o" && echo 1)" "$o"
ok "P-1116: the PR body says no reviewer line is needed and pr-rules proves the inverse" "$(grep -q 'no reviewer line is needed' "$T/pr.log" && ! grep -q 'a reviewer still posts' "$T/pr.log" "$TOOLS/main-revert.sh" && echo 1)"
ok "P-1116: the reverted PR (#9) is told: the red suite, the run id, re-open with the fix" "$(grep -q 'check_b.ts' "$T/comment.log" && grep -q 'actions/runs/2' "$T/comment.log" && grep -q 'Re-open with the fix' "$T/comment.log" && grep -q 'reverted in #41' "$T/comment.log" && echo 1)" "$(cat "$T/comment.log" 2>/dev/null)"
git fetch -q origin "$br" 2>/dev/null
ok "... its branch is a plain git revert of that merge (main's tree before it, one commit)" "$([ "$(git rev-parse "FETCH_HEAD^{tree}")" = "$(git rev-parse "$c0^{tree}")" ] && [ "$(git rev-list --count "$m1..FETCH_HEAD")" = 1 ] && git log -1 --format=%B FETCH_HEAD | grep -q "This reverts commit $m1" && echo 1)"
rh=$(git rev-parse FETCH_HEAD)
o=$(TITLE="Revert \"Merge pull request #9 from o/feat\"" BODY="" RC_NO_FETCH=1 bash "$TOOLS/revert-clean.sh" "$rh" 2>&1); r=$?
ok "... pr-rules' PIPE-CLEAN-REVERT step passes it (revert-clean.sh)" "$([ $r = 0 ] && echo 1)" "exit $r: $o"
ok "... and the PR body names the reverted merge (PIPE-CLEAN-REVERT can read it)" "$(grep -q "This reverts commit $m1" "$T/pr.log" && echo 1)"
gc checkout -q main
o=$(run 2 "$m1"); r=$?
ok "a second run for the same red opens no second PR" "$([ $r = 0 ] && [ "$(grep -c . "$T/pr.count")" = 1 ] && grep -q 'already exists' <<<"$o" && echo 1)" "exit $r: $o"
# P-1116 grace cases: fresh state each (no branch, no PR yet)
fresh() { gc checkout -q main; git branch -q -D "$br" 2>/dev/null; git push -q origin --delete "$br" 2>/dev/null; rm -f "$T/pr.log" "$T/pr.count" "$T/comment.log"; }
fresh; echo '[{"id":3,"head_branch":"main","created_at":"2026-12-18T02:10:00Z","status":"completed","conclusion":"success","head_sha":"'"$m1"'"}]' > "$T/newer.json"
o=$(run 2 "$m1"); r=$?
ok "P-1116: red, then a green push run on main within 30 min -> no revert PR, the summary says why" "$([ $r = 0 ] && [ ! -s "$T/pr.count" ] && grep -q 'main went green again within the grace (pr-suites run 3' <<<"$o" && echo 1)" "exit $r: $o"
fresh; echo '[{"id":4,"head_branch":"main","created_at":"2026-12-18T02:10:00Z","status":"completed","conclusion":"failure","head_sha":"'"$m1"'"}]' > "$T/newer.json"; mkrows "$A/4" failure check_b.ts=FAIL check_a.ts=PASS
o=$(run 2 "$m1"); r=$?
ok "P-1116: a newer run still red on the same suite after 30 min -> the revert PR now" "$([ $r = 0 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && grep -q 'still red on the same suite after the grace: newer run 4' <<<"$o" && echo 1)" "exit $r: $o"
fresh; mkrows "$A/4" failure check_b.ts=PASS check_a.ts=FAIL check_c.ts=FAIL
o=$(run 2 "$m1"); r=$?
ok "P-1116: a newer red run showing our suite green (another suite red) -> no PR here (its own run decides)" "$([ $r = 0 ] && [ ! -s "$T/pr.count" ] && grep -q 'newer run 4 shows check_b.ts green again' <<<"$o" && echo 1)" "exit $r: $o"
fresh; rm -rf "$A/4"
o=$(run 2 "$m1"); r=$?
ok "round 1 I2: a newer red run with no rows -> nothing new about check_b: the PR" "$([ $r = 0 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && grep -q 'newer red run 4 has no rows' <<<"$o" && echo 1)" "exit $r: $o"
fresh; mkrows "$A/4" failure
o=$(run 2 "$m1"); r=$?
ok "round 1 I2: a newer red run with no suite row (set-up fault) -> the PR" "$([ $r = 0 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && grep -q 'does not show check_b.ts green' <<<"$o" && echo 1)" "exit $r: $o"
fresh; echo '[]' > "$T/newer.json"; echo "$RUN2" | jq '.conclusion = "success" | .run_attempt = 2' > "$T/run2.json"
o=$(run 2 "$m1"); r=$?
ok "round 1 I1: the red run re-run and passed within the grace -> no revert PR" "$([ $r = 0 ] && [ ! -s "$T/pr.count" ] && grep -q 'was re-run and passed (attempt 2)' <<<"$o" && echo 1)" "exit $r: $o"
fresh; echo "$RUN2" | jq '.status = "in_progress" | .conclusion = null | .run_attempt = 2' > "$T/run2.json"
o=$(MR_POLL=600 run 2 "$m1"); r=$?
ok "round 1 I1: the red run being re-run counts as still running (reads again, then the PR after 30 more min)" "$([ $r = 0 ] && [ "$(grep -c 'still running; reading again' <<<"$o")" = 3 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && echo 1)" "exit $r: $o"
echo "$RUN2" > "$T/run2.json"
fresh; echo '[{"id":5,"head_branch":"main","created_at":"2026-12-18T02:20:00Z","status":"in_progress","conclusion":null,"head_sha":"'"$m1"'"}]' > "$T/newer.json"
o=$(MR_POLL=600 run 2 "$m1"); r=$?
ok "P-1116: a newer run still running -> reads again, at most 30 more min, then opens the PR" "$([ $r = 0 ] && [ "$(grep -c 'still running; reading again' <<<"$o")" = 3 ] && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && grep -q 'waited 60 min in all' <<<"$o" && echo 1)" "exit $r: $o"
fresh; echo '[]' > "$T/newer.json"
o=$(NOW=$((RED_END + 3600)) run 2 "$m1"); r=$?
ok "P-1116: a job that starts after the grace has passed waits no more" "$([ $r = 0 ] && ! grep -q 'grace: waiting' <<<"$o" && [ "$(grep -c . "$T/pr.count" 2>/dev/null)" = 1 ] && echo 1)" "exit $r: $o"
git fetch -q origin "$br" 2>/dev/null; rh=$(git rev-parse FETCH_HEAD)
gc checkout -q -b edited "$rh"; echo extra > z.txt; git add z.txt; gc commit -q -m "edit by hand"; eh=$(git rev-parse HEAD); gc checkout -q main
o=$(TITLE="Fix main" BODY="" HEAD_REF="$br" RC_NO_FETCH=1 bash "$TOOLS/revert-clean.sh" "$eh" 2>&1); r=$?
ok "P-1116: a revert branch edited by hand fails pr-rules even with a title that is not \"Revert\" (it never merges without a person)" "$([ $r = 1 ] && grep -q 'claude/main-green-revert-' <<<"$o" && echo 1)" "exit $r: $o"
o=$(TITLE="Revert \"Merge pull request #9 from o/feat\"" BODY="" HEAD_REF="$br" RC_NO_FETCH=1 bash "$TOOLS/revert-clean.sh" "$eh" 2>&1); r=$?
ok "P-1116: ... and with its Revert title (an extra file)" "$([ $r = 1 ] && grep -q 'Files not in the merge: z.txt' <<<"$o" && echo 1)" "exit $r: $o"
o=$(TITLE="Fix main" BODY="" HEAD_REF="$br" RC_NO_FETCH=1 bash "$TOOLS/revert-clean.sh" "$rh" 2>&1); r=$?
ok "P-1116: the untouched revert branch passes whatever its title" "$([ $r = 0 ] && echo 1)" "exit $r: $o"
ok "P-1116: pr-rules passes the head branch to revert-clean.sh" "$(grep -A6 'PIPE-CLEAN-REVERT)$' "$W/pr-rules.yml" | grep -q 'HEAD_REF: "\${{ github.event.pull_request.head.ref }}"' && echo 1)"
ok "P-1116: main-revert.yml: grace 30 + extra 30, job time-out above both" "$(grep -q 'GRACE_MIN: "30"' "$W/main-revert.yml" && grep -q 'EXTRA_MIN: "30"' "$W/main-revert.yml" && grep -qE 'timeout-minutes: (7[5-9]|[89][0-9])' "$W/main-revert.yml" && echo 1)"
echo '[]' > "$T/newer.json"; fresh
mkrows "$A/1" failure check_b.ts=FAIL check_a.ts=PASS; rm -f "$T/pr.log" "$T/pr.count"
git push -q origin --delete "$br" 2>/dev/null
o=$(run 2 "$m1"); r=$?
ok "a red already on main before the merge opens no revert PR" "$([ $r = 0 ] && [ ! -s "$T/pr.count" ] && grep -q 'red on main before' <<<"$o" && echo 1)" "exit $r: $o"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
